/**
 * Kuhinsel: Dauer-Verhalten der Kuh (Zustandsautomat) und ihre versteckten Animationen.
 *
 * Der Automat legt jedes Frame die Grundhaltung fest (grasen, laufen, liegen …). Gags animieren nie direkt die
 * Knoten, sondern Zusatzwerte in `rig.g` (Höhe, Salto, Propeller …) – `tick` setzt beides zusammen. So kommen sich
 * Automat und gsap nicht in die Quere.
 */
import gsap from 'gsap'
import { DoubleSide, MeshStandardMaterial, Quaternion, Vector3, type Mesh, type Object3D } from 'three'
import {
  COW_START,
  grazePose,
  pickTuft,
  shelterPose,
  TUFTS,
  turnToward,
  type Pose,
} from '../../domain/cowWalk'
import type { GagId } from '../../domain/islands'
import { storm as stormOf } from '../../domain/wind'
import { ps1 } from '../ps1'
import { burst, isBusy, once, resetSeries, squash, tapSeries } from './common'
import { smallTree } from './gags'
import { createSleepZ } from './sleepZ'
import type { BehaviourFactory, BehaviourFrame, GagContext, GagImpl, IslandBehaviour } from './types'

export type CowMode = 'grasen' | 'laufen' | 'wiederkaeuen' | 'liegen' | 'schlafen' | 'frieren'
const MODES: readonly CowMode[] = ['grasen', 'laufen', 'wiederkaeuen', 'liegen', 'schlafen', 'frieren']

const PX = 1 / 16
const COW_K = 1.3 // wie im Generator
const LIE_DROP = 4.6 * COW_K * PX // so weit sinkt die Kuh beim Hinlegen
const CENTER_H = 7 * COW_K * PX // Höhe der Körpermitte (Drehpunkt für den Salto)
const WALK_SPEED = 0.32 // Welteinheiten/s
const TURN_SPEED = 1.8 // rad/s
const Z_AXIS = new Vector3(0, 0, 1)
const FLIP_FALL = 'cow-flipfall' // once-Schlüssel: Kuh fällt bei der Inseldrehung herunter
const NIGHT = 0.3 // daylight darunter = Nacht (UFO möglich)
const UFO_EVERY_S: readonly [number, number] = [120, 300] // nachts kommt das UFO von selbst alle 2–5 min
const ufoDelay = () => UFO_EVERY_S[0] + Math.random() * (UFO_EVERY_S[1] - UFO_EVERY_S[0])

/** Zusatzwerte der Gags (per gsap getweent, in tick angewendet). */
export interface CowGagValues {
  y: number // Anheben (Welteinheiten)
  flip: number // Salto um die Körpermitte (rad)
  spin: number // zusätzliche Drehung um die Hochachse (rad)
  headUp: number // 0–1: Kopf hoch (Muh)
  mouth: number // 0–1: Maul auf
  bell: number // 0–1: Glocke bimmelt
  prop: number // 0–1: Schwanz als Propeller
  paddle: number // 0–1: Beine rudern in der Luft
  wake: number // 0–1: steht trotz Liegen/Schlafen
  squash: number // Stauchen beim Landen
  umbrella: number // Schirm: −1 zu … 0 Wetter … +1 auf
  umbrellaSpin: number
  tremble: number // 0–1: Zittern (Schreck)
  fall: number // Inseldrehung: so weit ist die losgelöste Kuh in Weltrichtung nach unten gefallen
  tumble: number // Inseldrehung: Überschlag der losgelösten Kuh (rad)
  blown: number // Sturmböe: so weit wird die Kuh zusätzlich mit dem Wind weggeschoben (Welteinheiten)
}

export interface CowRig extends IslandBehaviour {
  g: CowGagValues
  /** Automat für `ms` anhalten (Gag läuft) – die Kuh bleibt stehen, wo sie ist. */
  lock: (ms: number) => void
  locked: () => boolean
  mode: () => CowMode
  /** Kuh zu einem bestimmten Grasbüschel schicken. */
  goEat: (tuft: number) => void
  /** Kopfposition in Insel-Koordinaten (für Partikel). */
  headAt: () => Vector3
  /** UFO-Teile (versteckt, bis der Gag sie braucht). */
  ufo: { node: Object3D | null; beam: Object3D | null; beamMat: MeshStandardMaterial | null; baseY: number }
}

export const cowBehaviour: BehaviourFactory = ({ get, particles }) => {
  const kuh = get('Kuh')
  const rumpf = get('Kuh_Rumpf')
  const kopf = get('Kuh_Kopf')
  const maul = get('Kuh_Maul')
  const augen = get('Kuh_Augen')
  const ohrL = get('Kuh_Ohr_L')
  const ohrR = get('Kuh_Ohr_R')
  const glocke = get('Kuh_Glocke')
  const schwanz = get('Kuh_Schwanz')
  const beine = ['Kuh_Bein_VL', 'Kuh_Bein_VR', 'Kuh_Bein_HL', 'Kuh_Bein_HR'].map(get)
  const gras = TUFTS.map((_, i) => get(`Gras_${i + 1}`))
  const buesche = ['Busch_1', 'Busch_2', 'Busch_3', 'Busch_4'].map(get)
  const schirm = get('Schirm')
  const dach = get('Schirm_Dach')
  if (schwanz) schwanz.rotation.order = 'YXZ' // erst kippen (z), dann um die Hochachse drehen (Propeller)
  if (kuh) kuh.rotation.order = 'YXZ' // Gegen-den-Wind-Lehnen (x/z) im eigenen Rahmen, dann Blickrichtung (y)

  // UFO: unsichtbar, Lichtkegel mit eigenem, durchsichtigem Material (idempotent – StrictMode)
  const ufoNode = get('UFO')
  const beam = get('UFO_Strahl')
  if (ufoNode) ufoNode.visible = false
  let beamMat: MeshStandardMaterial | null = null
  beam?.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh) return
    let mat = m.userData.ownMat as MeshStandardMaterial | undefined
    if (!mat) {
      mat = ps1((m.material as MeshStandardMaterial).clone())
      mat.transparent = true
      mat.opacity = 0
      mat.side = DoubleSide
      mat.depthWrite = false
      mat.emissive.set('#fff2b0')
      mat.emissiveIntensity = 0.8
      m.material = mat
      m.userData.ownMat = mat
      m.castShadow = false
      m.receiveShadow = false
    }
    beamMat = mat
  })

  const g: CowGagValues = {
    y: 0,
    flip: 0,
    spin: 0,
    headUp: 0,
    mouth: 0,
    bell: 0,
    prop: 0,
    paddle: 0,
    wake: 0,
    squash: 0,
    umbrella: 0,
    umbrellaSpin: 0,
    tremble: 0,
    fall: 0,
    tumble: 0,
    blown: 0,
  }

  // --- Zustand
  const pose: Pose = { ...COW_START }
  let mode: CowMode = 'grasen'
  let modeUntil = 0 // Uhrzeit (s), bis zu der der aktuelle Zustand mindestens dauert
  let nextWalk = 12 + Math.random() * 10
  let tuft = -1 // Büschel, an dem sie gerade frisst
  let target: Pose | null = null
  let targetTuft = -1
  let lockedUntil = 0
  let now = 0
  let reducedNow = false
  // weiche Werte
  let lie = 0
  let headPitch = 0
  let walkAmt = 0
  let phase = 0
  let tailAngle = 0
  let umbrellaOpen = 0
  let nextBlink = 2
  let nextPuff = 0
  let earTwitch = 0
  let nextUfo = 0 // Uhrzeit (s) des nächsten UFO-Besuchs von selbst; 0 = nicht geplant (Tag)
  // Sturm: die Kuh stemmt sich gegen den Wind, wird ein Stück geschoben, kneift die Augen zu …
  let windPush = 0
  let brace = 0
  let inside = 0 // Schirm umgestülpt (0–1)
  let nextHop = 0
  const eaten = TUFTS.map(() => 0)

  const tmp = new Vector3()
  // Inseldrehung: Welt-Pose der Kuh im Moment, in dem sie sich von der Insel löst (null = sitzt auf der Insel)
  let detached: { pos: Vector3; quat: Quaternion } | null = null
  const wq = new Quaternion()
  const tq = new Quaternion()
  const zzz = kuh?.parent ? createSleepZ(kuh.parent) : null
  const headAt = () => {
    if (!kopf || !kuh?.parent) return new Vector3()
    kopf.localToWorld(tmp.set(5 * COW_K * PX, 0, 0))
    return kuh.parent.worldToLocal(tmp.clone())
  }

  const walkTo = (p: Pose, toTuft: number) => {
    target = p
    targetTuft = toTuft
    mode = 'laufen'
  }

  const desiredMode = (f: BehaviourFrame): CowMode | null => {
    const forced = f.forceState && f.forceState !== 'auto' ? (f.forceState as CowMode) : null
    if (forced && MODES.includes(forced)) return forced
    const s = f.s
    if (s.daylight < 0.15) return 'schlafen'
    if (s.rain > 0.3) return 'liegen'
    if (s.snow > 0.3 || s.thunder > 0.3) return 'frieren'
    return null // freie Wahl: grasen / wiederkäuen / laufen
  }

  const rig: CowRig = {
    g,
    ufo: { node: ufoNode, beam, beamMat, baseY: ufoNode?.position.y ?? 4.5 },
    lock: (ms) => void (lockedUntil = Math.max(lockedUntil, now + ms / 1000)),
    locked: () => now < lockedUntil,
    mode: () => mode,
    headAt,
    goEat: (i) => {
      if (reducedNow) {
        tuft = i
        eaten[i] = Math.max(eaten[i]!, 0.7)
        return
      }
      walkTo(grazePose(TUFTS[i]!, pose), i)
      nextWalk = now + 25
    },

    tick(f) {
      const { s, t, dt, reduced } = f
      now = t
      reducedNow = reduced
      const locked = now < lockedUntil
      const want = desiredMode(f)

      // --- Nachts schaut ab und zu von selbst ein UFO vorbei (tagsüber nie)
      if (s.daylight < NIGHT && !reduced) {
        if (!nextUfo) nextUfo = t + ufoDelay()
        else if (t > nextUfo) {
          if (locked || isBusy(FLIP_FALL)) nextUfo = t + 5 // Kuh beschäftigt → gleich noch mal versuchen
          else {
            f.run('UFO')
            nextUfo = t + ufoDelay()
          }
        }
      } else nextUfo = 0

      // --- Zustand wählen (nicht während eines Gags)
      if (!locked) {
        const forced = !!f.forceState && f.forceState !== 'auto'
        const randomWalk = () => {
          const next = pickTuft(Math.random(), tuft)
          walkTo(grazePose(TUFTS[next]!, pose), next)
        }
        if (want === 'laufen') {
          if (mode !== 'laufen' || !target) randomWalk()
        } else if (want) {
          const sp = shelterPose()
          const atShelter = Math.hypot(sp.x - pose.x, sp.z - pose.z) < 0.05
          if (want === 'liegen' && s.rain > 0.6 && !forced && !atShelter && !reduced) {
            // Starkregen: erst mit dem Kopf unter den Schirm, dann hinlegen
            if (!(mode === 'laufen' && targetTuft === -1)) walkTo(sp, -1)
          } else if (mode !== want) {
            target = null
            mode = want
          }
        } else if (mode === 'liegen' || mode === 'schlafen' || mode === 'frieren') {
          mode = 'grasen'
          modeUntil = now + 4
        } else if (mode !== 'laufen' && now > nextWalk && !reduced) {
          randomWalk()
        } else if (mode !== 'laufen' && now > modeUntil) {
          mode = mode === 'grasen' ? 'wiederkaeuen' : 'grasen'
          modeUntil = now + (mode === 'grasen' ? 8 + Math.random() * 6 : 4 + Math.random() * 3)
        }
      }

      // --- Laufen: erst drehen, dann gehen, am Ziel zum Büschel drehen
      let moving = false
      if (mode === 'laufen' && target && !locked && !reduced) {
        const dx = target.x - pose.x
        const dz = target.z - pose.z
        const d = Math.hypot(dx, dz)
        if (d > 0.02) {
          const h = Math.atan2(-dz, dx)
          pose.heading = turnToward(pose.heading, h, TURN_SPEED * dt)
          if (Math.abs(Math.atan2(Math.sin(h - pose.heading), Math.cos(h - pose.heading))) < 0.35) {
            const step = Math.min(d, WALK_SPEED * dt)
            pose.x += (dx / d) * step
            pose.z += (dz / d) * step
            moving = true
          }
        } else {
          pose.heading = turnToward(pose.heading, target.heading, TURN_SPEED * dt)
          if (Math.abs(Math.atan2(Math.sin(target.heading - pose.heading), Math.cos(target.heading - pose.heading))) < 0.02) {
            const shelter = targetTuft === -1
            tuft = targetTuft
            target = null
            mode = shelter ? 'liegen' : want === 'laufen' ? 'laufen' : 'grasen'
            modeUntil = now + 8 + Math.random() * 6
            nextWalk = now + 15 + Math.random() * 15
          }
        }
      }

      // --- weiche Grundhaltung
      const k = (rate: number) => 1 - Math.exp(-dt * rate)
      const lying = (mode === 'liegen' || mode === 'schlafen') && g.wake < 0.5
      lie += ((lying ? 1 : 0) - lie) * k(reduced ? 20 : 2.2)
      walkAmt += ((moving ? 1 : 0) - walkAmt) * k(6)
      const pitchTarget =
        mode === 'grasen' && !moving
          ? -1.1
          : mode === 'laufen'
            ? -0.2
            : mode === 'schlafen'
              ? -0.35 * lie
              : mode === 'frieren'
                ? 0.12
                : 0.02
      headPitch += (pitchTarget - headPitch) * k(reduced ? 20 : 2.5)
      const shiver = mode === 'frieren' ? 1 : 0

      // --- Sturm: wie sehr die Kuh zu kämpfen hat (0 = gar nicht). Liegend bietet sie dem Wind kaum Fläche.
      const storm = reduced ? 0 : stormOf(s.wind)
      const standing = 1 - lie
      const windCow = f.localWind - pose.heading // Windrichtung im Rahmen der Kuh (Kopf = +X)
      const gustOver = Math.max(0, Math.min(1, (f.gust - 0.95) * 2)) // nur in kräftigen Böen
      brace += (storm * f.gust * standing - brace) * k(4)
      windPush += (storm * (0.05 + 0.12 * gustOver) * standing - windPush) * k(2.5)
      // Ab und zu hebt eine Böe sie kurz an – sie rudert und landet ein Stück weiter (zurück schiebt sie der Wind nicht)
      if (storm > 0.7 && !locked && standing > 0.9 && t > nextHop) {
        if (nextHop && gustOver > 0.5) {
          rig.lock(1500)
          gsap
            .timeline()
            .to(g, { y: 0.28, paddle: 1, blown: 0.22, duration: 0.4, ease: 'power2.out' })
            .to(g, { y: 0, duration: 0.45, ease: 'bounce.out' })
            .to(g, { paddle: 0, duration: 0.2 }, '<0.2')
            .to(g, { blown: 0, duration: 1.4, ease: 'sine.inOut' })
          nextHop = t + 7 + Math.random() * 7
        } else if (!nextHop) nextHop = t + 3 + Math.random() * 4
      } else if (storm <= 0.7) nextHop = 0

      // --- Kuh platzieren: Laufposition + Hinlegen + Gags (Salto um die Körpermitte)
      if (kuh) {
        const fs = Math.sin(g.flip)
        const fc = Math.cos(g.flip)
        const ox = CENTER_H * fs // Ausgleich, damit sich die Kuh um ihre Mitte dreht statt um die Hufe
        const oy = CENTER_H - CENTER_H * fc
        const h = pose.heading + g.spin
        const push = windPush + g.blown
        kuh.position.set(
          pose.x + Math.cos(h) * ox + Math.cos(f.localWind) * push,
          -LIE_DROP * lie + g.y + oy,
          pose.z - Math.sin(h) * ox - Math.sin(f.localWind) * push,
        )
        // Gegen den Wind lehnen: Oberseite zeigt gegen die Windrichtung (−cos wc, +sin wc im Rahmen der Kuh)
        const leanIn = brace * 0.2
        kuh.rotation.set(Math.sin(windCow) * leanIn, h, g.flip + Math.cos(windCow) * leanIn)
        const sq = g.squash
        kuh.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5)

        // Losgelöst (Inseldrehung): senkrecht in Weltrichtung fallen, egal wie die Insel gerade steht
        if (detached && kuh.parent) {
          kuh.parent.updateWorldMatrix(true, false)
          kuh.position.copy(kuh.parent.worldToLocal(tmp.copy(detached.pos).setY(detached.pos.y - g.fall)))
          kuh.parent.getWorldQuaternion(wq).invert()
          kuh.quaternion.copy(wq.multiply(detached.quat).multiply(tq.setFromAxisAngle(Z_AXIS, g.tumble)))
        }
      }

      // Rumpf: atmen, zittern, beim Grasen leicht nach vorn
      if (rumpf) {
        const breathe = reduced ? 0 : Math.sin(t * (mode === 'schlafen' ? 1.2 : 2)) * 0.012
        const tr = reduced ? 0 : Math.sin(t * 47) * 0.035 * Math.max(shiver, g.tremble)
        rumpf.rotation.set(tr, 0, headPitch < -0.5 ? -0.05 : 0)
        rumpf.scale.set(1, 1 + breathe, 1 + breathe)
      }

      // Kopf: grasen (unten), Muh (oben), wiederkäuen (schaut sich um)
      if (kopf) {
        const look = mode === 'wiederkaeuen' && !reduced ? Math.sin(t * 0.4) * 0.35 : 0
        kopf.rotation.set(0, look * (1 - g.headUp), headPitch * (1 - g.headUp) + g.headUp * 0.45)
      }
      if (maul) {
        const chewing = (mode === 'grasen' && !moving) || mode === 'wiederkaeuen' || mode === 'liegen'
        const chew = chewing && !reduced ? (0.5 + 0.5 * Math.sin(t * 9)) * 0.22 : 0
        const flap = reduced ? 0 : brace * gustOver * (0.5 + 0.5 * Math.sin(t * 31)) * 0.35 // Backen flattern
        maul.rotation.z = -Math.max(chew, g.mouth * 0.6, flap)
      }
      if (augen) {
        if (t > nextBlink + 0.13) nextBlink = t + 2 + Math.random() * 3
        const blink = t > nextBlink && !reduced
        const closed = (mode === 'schlafen' && g.wake < 0.5) || blink
        augen.scale.y = closed ? 0.15 : 1 - 0.6 * brace // im Sturm kneift sie die Augen zusammen
      }

      // Ohren: hängen leicht, zucken ab und zu, flattern im Wind – im Sturm wie kleine Flügel
      if (!reduced && Math.random() < dt * 0.4) earTwitch = 1
      earTwitch = Math.max(0, earTwitch - dt * 4)
      const flutter = reduced ? 0 : Math.sin(t * (11 + storm * 16)) * (s.wind * 0.15 + brace * 0.35)
      const tw = Math.sin(earTwitch * Math.PI * 3) * earTwitch * 0.5
      const spread = brace * 0.6
      if (ohrL) ohrL.rotation.set(-0.35 - tw + flutter - spread - lie * 0.3, 0, 0)
      if (ohrR) ohrR.rotation.set(0.35 + flutter * 0.7 + spread + lie * 0.3, 0, 0)

      // Glocke pendelt beim Laufen und bimmelt beim Muh
      if (glocke)
        glocke.rotation.z = reduced
          ? 0
          : Math.sin(t * 9) * (walkAmt * 0.25 + g.bell * 0.6 + brace * 0.35) + Math.sin(t * 23) * (g.bell * 0.15 + brace * gustOver * 0.2)

      // Schwanz: wedelt; Wind drückt ihn zur Seite und weht ihn im Sturm hoch wie eine Fahne; Propeller-Gag
      if (schwanz) {
        const wag = reduced ? 0 : Math.sin(t * (mode === 'schlafen' ? 0.8 : 2.4)) * 0.35 * (1 - brace)
        const push = Math.sin(windCow) * (s.wind * 0.6 + brace * 0.5) + (reduced ? 0 : Math.sin(t * 19) * brace * 0.2)
        const lift = brace * 1.1
        tailAngle += dt * g.prop * 28
        schwanz.rotation.set(
          (wag + push) * (1 - g.prop),
          tailAngle * Math.min(1, g.prop * 3),
          -Math.max(g.prop * 1.85, lift),
        )
      }

      // Beine: Schrittfolge (diagonal), einknicken beim Liegen, rudern in der Luft
      phase += dt * walkAmt * 7
      beine.forEach((b, i) => {
        if (!b) return
        const front = i < 2
        const diag = i === 0 || i === 3 ? 1 : -1
        const step = Math.sin(phase) * 0.45 * walkAmt * diag
        const fold = (front ? -1.35 : 1.35) * lie
        const pad = reduced ? 0 : Math.sin(t * 22 + i * 1.6) * 0.7 * g.paddle
        // In Böen trippelt sie auf der Stelle, um nicht umzufallen
        const scrab = reduced ? 0 : Math.sin(t * 17 + i * 1.9) * 0.3 * brace * gustOver
        b.rotation.set(0, 0, step + fold + pad + scrab)
      })

      // Gras: wiegt im Wind; angefressene Büschel wachsen wieder nach
      gras.forEach((gr, i) => {
        if (!gr) return
        if (i === tuft && mode === 'grasen' && !moving && headPitch < -0.8) eaten[i] = Math.min(0.75, eaten[i]! + dt * 0.08)
        else eaten[i] = Math.max(0, eaten[i]! - dt * 0.06)
        const sway = reduced
          ? 0
          : Math.sin(t * (1.6 + s.wind * 3 + storm * 5) + i * 1.7) * (0.04 + s.wind * 0.12 + storm * 0.12)
        const bend = s.wind * 0.18 + storm * 0.3 * f.gust + sway
        // Kippen in Windrichtung (wx, wz): rotation.x = wz·Winkel, rotation.z = −wx·Winkel
        gr.rotation.set(-Math.sin(f.localWind) * bend, 0, -Math.cos(f.localWind) * bend)
        gr.scale.set(1, 1 - eaten[i]!, 1)
      })

      // Büsche schaukeln im Wind
      buesche.forEach((b, i) => {
        if (!b) return
        const wob = reduced
          ? 0
          : Math.sin(t * (1.5 + s.wind * 3 + storm * 5) + i * 1.3) * (0.015 + s.wind * 0.05 + storm * 0.06)
        const lean = s.wind * 0.12 + storm * 0.16 * f.gust
        b.rotation.x = -Math.sin(f.localWind) * (lean + wob)
        b.rotation.z = -Math.cos(f.localWind) * (lean + wob)
      })

      // Schirm: bei Regen/Schnee aufgespannt, sonst zu; schaukelt im Wind
      const wantOpen = Math.max(0, Math.min(1, (s.rain > 0.12 || s.snow > 0.2 ? 1 : 0) + g.umbrella))
      umbrellaOpen += (wantOpen - umbrellaOpen) * k(reduced ? 20 : 4)
      // Im Sturm stülpt eine kräftige Böe den offenen Schirm um
      inside += ((umbrellaOpen > 0.6 && storm * f.gust > 1.05 ? 1 : 0) - inside) * k(inside > 0.5 ? 1.5 : 8)
      if (dach) {
        const o = 0.18 + 0.82 * umbrellaOpen
        dach.scale.set(o, 1 - 2 * inside, o)
        dach.rotation.y = g.umbrellaSpin
      }
      if (schirm) {
        const sw = reduced
          ? 0
          : Math.sin(t * (1.3 + s.wind * 4 + storm * 6)) * (0.02 + s.wind * 0.08 + storm * 0.08) * (0.4 + umbrellaOpen)
        const lean = (s.wind * 0.08 + storm * 0.2 * f.gust) * (0.3 + umbrellaOpen)
        schirm.rotation.x = -Math.sin(f.localWind) * (lean + sw)
        schirm.rotation.z = -Math.cos(f.localWind) * (lean + sw)
      }

      // Schlaf-„Z" (wachsen beim Aufsteigen und verblassen), Atemwölkchen beim Frieren
      zzz?.update(dt, f.camera, s.daylight)
      if (!reduced && t > nextPuff) {
        if (mode === 'schlafen' && lie > 0.8 && g.wake < 0.5) {
          zzz?.spawn(headAt().add(tmp.set(0, 0.3, 0)))
          nextPuff = t + 1.1
        } else if (mode === 'frieren') {
          particles.spawn(headAt(), ['wolke_hell', 'eis'], 2, { speed: 0.12, up: 0.15, gravity: 0.1, life: 1, size: 0.045 })
          nextPuff = t + 1.1 + Math.random() * 0.6
        } else nextPuff = t + 0.5
      }
    },

    onTap(gag, ctx) {
      if (gag === 'Insel_Basis' && !ctx.reduced && !rig.locked()) {
        // Die Kuh hüpft mit, wenn die Insel federt
        gsap.timeline().to(g, { y: 0.12, duration: 0.12, ease: 'power2.out' }).to(g, { y: 0, duration: 0.4, ease: 'bounce.out' })
      }
      // Nachts: 3× hintereinander auf die kleine schwebende Insel (Felsbrocken) → UFO
      if (gag !== 'Felsbrocken') resetSeries('ufo')
      else if (ctx.state.daylight < NIGHT && tapSeries('ufo', 3, 2000) && !rig.locked())
        setTimeout(() => ctx.run('UFO'), 900)
    },

    onIslandFlip(ctx, d) {
      if (ctx.reduced || !kuh) return
      once(FLIP_FALL, (d + 2) * 1000, () => {
        // Die Inseldrehung hat Vorrang: laufende Kuh-Gags abbrechen
        gsap.killTweensOf(g)
        ufoTimeline?.kill()
        if (ufoNode) ufoNode.visible = false
        Object.assign(g, {
          y: 0,
          flip: 0,
          headUp: 0,
          mouth: 0,
          bell: 0,
          prop: 0,
          paddle: 0,
          squash: 0,
          tremble: 0,
          fall: 0,
          tumble: 0,
          blown: 0,
        })
        rig.lock((d + 1.9) * 1000)
        wakeUp(rig, d + 1.9)

        const letGo = d * 0.3 // Insel steht schon deutlich schräg
        const back = d + 0.3 // Insel steht wieder richtig (plus kurze Pause)
        const tl = gsap
          .timeline()
          .call(
            () => {
              kuh.updateWorldMatrix(true, false)
              detached = {
                pos: kuh.getWorldPosition(new Vector3()),
                quat: kuh.getWorldQuaternion(new Quaternion()),
              }
            },
            undefined,
            letGo,
          )
          .to(g, { paddle: 1, duration: 0.2 }, letGo)
          .set(g, { bell: 1 }, letGo)
          .to(g, { bell: 0, duration: 0.8 }, letGo + 0.01)
          // erst ein wenig weggeschleudert, dann hinunter
          .to(g, { fall: -0.25, duration: 0.2, ease: 'power2.out' }, letGo)
          .to(g, { fall: 8, duration: 0.8, ease: 'power2.in' }, '>')
          .to(g, { tumble: Math.PI * 1.5, duration: 1, ease: 'none' }, letGo)
          .call(() => {
            kuh.visible = false
            detached = null
            Object.assign(g, { fall: 0, tumble: 0 })
          })
          // … und von oben zurück auf ihren Platz
          .set(g, { y: 5, paddle: 1 }, back)
          .call(() => void (kuh.visible = true), undefined, back)
          .to(g, { y: 0, duration: 0.6, ease: 'power2.in' }, back)
          .set(g, { paddle: 0 })
        land(tl, rig, ctx, { settle: 0.7, bell: 1.2 })
      })
    },

    dispose() {
      gsap.killTweensOf(g)
      detached = null
      if (kuh) kuh.visible = true
    },
  }
  return rig
}

// ---------------------------------------------------------------------------
// Gags
// ---------------------------------------------------------------------------
/** Während die Kuh bei der Inseldrehung herunterfällt, spielen ihre anderen Gags nicht mit. */
const rigOf = (ctx: GagContext) => (isBusy(FLIP_FALL) ? null : (ctx.behaviour as CowRig | null))

/** Läuft gerade ein UFO-Besuch? (Die Inseldrehung bricht ihn ab.) */
let ufoTimeline: gsap.core.Timeline | null = null

interface LandOpts {
  squash?: number
  settle?: number // Dauer des elastischen Ausfederns (s)
  colors?: string[]
  speed?: number
  up?: number
  bell?: number // 0 = keine Glocke, sonst Ausklingdauer (s)
}

/** Aufprall der Kuh: stauchen, Erde spritzt, elastisch ausfedern (optional mit Glocke). */
function land(tl: gsap.core.Timeline, rig: CowRig, ctx: GagContext, o: LandOpts = {}) {
  const { squash = 0.3, settle = 0.6, colors = ['erde', 'moos'], speed = 1, up = 0.7, bell = 0 } = o
  const g = rig.g
  tl.to(g, { squash, duration: 0.07 })
    .call(() => {
      const at = rig.headAt().setY(0.05)
      ctx.particles.spawn(at, colors, 10, { speed, up, gravity: -4, life: 0.7, size: 0.06 })
    })
    .to(g, { squash: 0, duration: settle, ease: 'elastic.out(1.1, 0.35)' })
  if (bell) tl.to(g, { bell: 1, duration: 0.01 }, '<').to(g, { bell: 0, duration: bell })
  return tl
}

/** Kuh liegt? Dann erst aufspringen. Gibt die Verzögerung (s) zurück. */
function wakeUp(rig: CowRig, holdS: number): number {
  const m = rig.mode()
  if (m !== 'liegen' && m !== 'schlafen') return 0
  gsap.killTweensOf(rig.g, 'wake')
  gsap.timeline().set(rig.g, { wake: 1 }).to(rig.g, { wake: 0, duration: 0.01, delay: holdS })
  return 0.5
}

const muh: GagImpl = {
  run(ctx) {
    const rig = rigOf(ctx)
    if (!rig) return
    // 3× schnell auf die Kuh → Mondsprung
    if (ctx.part !== null && !ctx.forced && tapSeries('cow', 3, 1300)) {
      ctx.run('Kuh_Mondsprung')
      return
    }
    const g = rig.g
    const lying = rig.mode() === 'liegen' || rig.mode() === 'schlafen'
    rig.lock(lying ? 3200 : 1800)
    const d = wakeUp(rig, 2.6)
    if (lying && !ctx.reduced) {
      // Schreck: zuckt hoch
      gsap.timeline().to(g, { y: 0.18, duration: 0.15, ease: 'power2.out' }).to(g, { y: 0, duration: 0.35, ease: 'bounce.out' })
      gsap.fromTo(g, { tremble: 1 }, { tremble: 0, duration: 0.8 })
    }
    gsap
      .timeline({ delay: d })
      .to(g, { headUp: 1, mouth: 1, duration: 0.25, ease: 'back.out(2)' })
      .to(g, { headUp: 0, mouth: 0, duration: 0.6, ease: 'power2.inOut' }, '+=0.8')
    gsap.fromTo(g, { bell: 1 }, { bell: 0, duration: 1.6, delay: d, ease: 'power2.out' })
    // „Muh"-Ringe aus dem Maul
    if (!ctx.reduced)
      setTimeout(() => {
        const at = rig.headAt()
        ctx.particles.spawn(at, ['wolke_hell', 'schnee'], 8, { speed: 0.7, up: 0.5, gravity: 0.2, life: 0.9, size: 0.05 })
      }, (d + 0.25) * 1000)
  },
}

const propeller: GagImpl = {
  run(ctx) {
    const rig = rigOf(ctx)
    if (!rig || ctx.reduced) {
      burst(ctx, ['wolke_hell'], 4, { speed: 0.4, up: 0.6 })
      return
    }
    once('cow-prop', 4200, () => {
      const g = rig.g
      rig.lock(4200)
      const d = wakeUp(rig, 3.6)
      const tl = gsap
        .timeline({ delay: d })
        .to(g, { prop: 1, duration: 0.9, ease: 'power2.in' })
        .to(g, { y: 0.7, paddle: 1, duration: 0.9, ease: 'power2.out' })
        .to(g, { spin: `+=${Math.PI * 2}`, duration: 1.4, ease: 'sine.inOut' }, '<')
        .to(g, { y: 0.6, duration: 0.3, ease: 'sine.inOut', yoyo: true, repeat: 1 })
        // Motor aus …
        .to(g, { prop: 0, duration: 0.25 })
        .to(g, { y: 0, paddle: 0, duration: 0.35, ease: 'power2.in' }, '<0.15')
      land(tl, rig, ctx, { squash: 0.25, colors: ['erde', 'moos', 'laub_hell'], up: 0.8 })
    })
  },
}

const mondsprung: GagImpl = {
  run(ctx) {
    const rig = rigOf(ctx)
    if (!rig || ctx.reduced) return
    once('cow-jump', 2600, () => {
      const g = rig.g
      const high = ctx.state.daylight < 0.3 ? 2.4 : 1.5 // nachts „über den Mond"
      rig.lock(2600)
      const d = wakeUp(rig, 2.2)
      const tl = gsap
        .timeline({ delay: d })
        .to(g, { squash: 0.3, duration: 0.15, ease: 'power2.out' })
        .to(g, { squash: 0, duration: 0.1 })
        .to(g, { y: high, duration: 0.65, ease: 'power2.out' }, '<')
        .to(g, { paddle: 1, duration: 0.2 }, '<')
        .to(g, { flip: Math.PI * 2, duration: 1.2, ease: 'power1.inOut' }, '<')
        .to(g, { y: 0, duration: 0.55, ease: 'power2.in' }, '>-0.55')
        .set(g, { flip: 0, paddle: 0 })
      land(tl, rig, ctx, { speed: 1.1, settle: 0.7, bell: 1.2 })
    })
  },
}

const grasGag: GagImpl = {
  run(ctx) {
    const rig = rigOf(ctx)
    const m = ctx.part?.match(/^Gras_(\d)$/)
    const i = m ? Number(m[1]) - 1 : Math.floor(Math.random() * TUFTS.length)
    squash(ctx, ctx.get(`Gras_${i + 1}`), 0.35)
    burst(ctx, ['laub_hell', 'moos'], 6, { speed: 0.5, up: 1, gravity: -3, size: 0.045 })
    if (rig && !rig.locked()) rig.goEat(i)
  },
}

const schirmGag: GagImpl = {
  run(ctx) {
    const rig = rigOf(ctx)
    if (!rig) return
    const g = rig.g
    const open = ctx.state.rain > 0.12 || ctx.state.snow > 0.2
    once('umbrella', 2200, () => {
      if (ctx.reduced) return
      gsap.to(g, { umbrellaSpin: `+=${Math.PI * 2}`, duration: 1.4, ease: 'power3.inOut' })
      // zu → kurz auf; auf → kurz zu und wieder auf
      gsap
        .timeline()
        .to(g, { umbrella: open ? -1 : 1, duration: 0.3, ease: 'back.out(2)' })
        .to(g, { umbrella: 0, duration: 0.4, ease: 'power2.in', delay: open ? 0.4 : 1.4 })
    })
    if (open) burst(ctx, ['wasser', 'eis'], 12, { speed: 1.2, up: 0.8, gravity: -6, life: 0.7, size: 0.045 })
    else burst(ctx, ['rot', 'wand'], 5, { speed: 0.6, up: 1.2, gravity: -3, size: 0.05 })
  },
}

const ufoGag: GagImpl = {
  run(ctx) {
    const rig = rigOf(ctx)
    if (!rig || ctx.reduced) return
    const { node, beam, beamMat, baseY } = rig.ufo
    const kuh = ctx.get('Kuh')
    if (!node || !kuh) return
    once('ufo', 9000, () => {
      const g = rig.g
      rig.lock(8500)
      const d = wakeUp(rig, 7)
      const hover = 2.3 // Höhe über der Insel (Welteinheiten)
      const ufo = { y: baseY + 2.5, x: kuh.position.x, z: kuh.position.z, wobble: 0, beam: 0 }
      const apply = () => {
        node.visible = true
        node.position.set(ufo.x, ufo.y, ufo.z)
        node.rotation.set(Math.sin(ufo.wobble * 20) * 0.15 * ufo.wobble, node.rotation.y + 0.06, 0)
        if (beam) {
          beam.visible = ufo.beam > 0.01
          beam.scale.set(1, Math.max(0.01, ufo.y - 0.12 - (g.y + 0.6)), 1)
        }
        if (beamMat) beamMat.opacity = ufo.beam * 0.45
      }
      const tl = gsap
        .timeline({ delay: d, onUpdate: apply, onComplete: () => void (node.visible = false) })
        .to(ufo, { y: hover, duration: 1.4, ease: 'power2.out' })
        .to(ufo, { beam: 1, duration: 0.4 })
        // Kuh schwebt hoch, rudert mit den Beinen und dreht sich langsam
        .to(g, { y: 0.9, paddle: 1, duration: 2, ease: 'sine.inOut' })
        .to(g, { spin: `+=${Math.PI}`, duration: 2, ease: 'sine.inOut' }, '<')
        // „Zu schwer!" – das UFO ächzt …
        .to(ufo, { wobble: 1, duration: 0.6 })
        .to(ufo, { y: hover - 0.25, duration: 0.6, ease: 'sine.inOut' }, '<')
        // … und lässt sie fallen
        .to(ufo, { beam: 0, duration: 0.15 })
        .to(g, { y: 0, paddle: 0, duration: 0.45, ease: 'power2.in' }, '<')
      land(tl, rig, ctx, { bell: 1 })
        // UFO wackelt davon
        .to(ufo, { x: '+=4', y: baseY + 3, wobble: 0.4, duration: 1.4, ease: 'power2.in' }, '<-0.4')
      ufoTimeline = tl
    })
  },
}

export const cowGags: Pick<
  Record<GagId, GagImpl>,
  'Kuh_Muh' | 'Kuh_Propeller' | 'Kuh_Mondsprung' | 'Gras' | 'Schirm' | 'Busch' | 'UFO'
> = {
  Kuh_Muh: muh,
  Kuh_Propeller: propeller,
  Kuh_Mondsprung: mondsprung,
  Gras: grasGag,
  Schirm: schirmGag,
  Busch: smallTree(['Busch_1', 'Busch_2', 'Busch_3', 'Busch_4']),
  UFO: ufoGag,
}
