import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector2, Vector3, type Object3D } from 'three'
import {
  GAGS,
  gagForPart,
  hasGag,
  ISLANDS,
  smallGagsOf,
  surprisesOf,
  type GagId,
  type IslandId,
} from '../domain/islands'
import paletteJson from '../domain/palette.json'
import { createFx, Particles } from './islandFx'
import { BEHAVIOUR, GAG_IMPL, type GagContext } from './islands'
import { live, PREVIEW, SHOT } from './live'
import { ps1 } from './ps1'

const modelUrl = (id: IslandId) => `${import.meta.env.BASE_URL}models/${id}.glb`
const TILT_AXIS = new Vector3(1, 0, -1).normalize() // „nach vorn kippen" aus Sicht der Iso-Kamera
const SPRING = 7 // Rückfederung: Steifigkeit (kritisch gedämpft → sanft, ohne Überschwingen)
const GLIDE_MS = 450 // so lange gleitet die Insel nach dem Loslassen mit Schwung weiter

/**
 * Die Wetterinsel. Liest benannte Teile aus dem GLB (aus tools/build-placeholders.mjs bzw. Blockbench) und animiert
 * sie einzeln: Bäume im Wind, Fahne, Ranken, Pfütze bei Regen, Schnee, leuchtende Fenster & Kristalle, Rauch.
 * Dazu: frei drehbar per Ziehen (federt zurück) und versteckte Animationen beim Antippen einzelner Teile.
 */
export function Island({ model: modelId }: { model: IslandId }) {
  const { scene } = useGLTF(modelUrl(modelId))
  const model = useMemo(() => scene.clone(true), [scene])

  const transition = useRef<Group>(null) // App-Start: einmal von unten auftauchen
  const bounce = useRef<Group>(null) // Antippen: Squash & Salto
  const tilt = useRef<Group>(null) // Nutzer kippt die Insel
  const user = useRef<Group>(null) // Nutzer dreht die Insel
  const spin = useRef<Group>(null) // langsame Eigendrehung

  const fx = useMemo(createFx, [])
  const particles = useMemo(() => new Particles(), [])

  const parts = useMemo(() => {
    const get = (n: string) => model.getObjectByName(n) ?? null
    model.traverse((o) => {
      const m = o as Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
        ps1(m.material as MeshStandardMaterial)
      }
    })
    const own = (node: Object3D | null, edit: (mat: MeshStandardMaterial, mesh: Mesh) => void) => {
      const mats: MeshStandardMaterial[] = []
      node?.traverse((o) => {
        const m = o as Mesh
        if (!m.isMesh) return
        // Idempotent: StrictMode ruft useMemo doppelt auf – sonst animieren wir einen Klon, der gar nicht am Mesh hängt.
        let mat = m.userData.ownMat as MeshStandardMaterial | undefined
        if (!mat) {
          mat = ps1((m.material as MeshStandardMaterial).clone())
          edit(mat, m)
          m.material = mat
          m.userData.ownMat = mat
        }
        mats.push(mat)
      })
      return mats
    }
    // Schnee: alle Teile „Schnee…" (auf Wiese, Dach, Kronen, Felsbrocken) blenden gemeinsam ein.
    const snowNodes: Object3D[] = []
    model.traverse((o) => {
      if (o.name.startsWith('Schnee')) snowNodes.push(o)
    })
    const snowMats = snowNodes.flatMap((n) =>
      own(n, (mat, mesh) => {
        mat.transparent = true
        mat.opacity = 0
        mesh.castShadow = false
      }),
    )
    const [windowMat] = own(get('Fenster'), (mat) => {
      mat.emissive.set('#ffb347')
      mat.emissiveIntensity = 0
    })
    const [crystalMat] = own(get('Kristall'), (mat) => {
      mat.emissive.set(paletteJson.colors.kristall)
      mat.emissiveIntensity = 0
    })
    // Ausgangslagen merken, damit Animationen dorthin zurückkehren
    for (const n of ['Haus', 'Frosch', 'Felsbrocken', 'Vogel']) {
      const o = get(n)
      if (o) Object.assign(o.userData, { baseX: o.position.x, baseY: o.position.y, baseZ: o.position.z })
    }
    return {
      get,
      trees: ['Baum_1', 'Baum_2', 'Baum_3'].map(get),
      cloth: get('Fahne_Tuch'),
      puddle: get('Pfuetze'),
      vines: get('Ranken'),
      chunk: get('Felsbrocken'),
      bird: get('Vogel'),
      snowNodes,
      snowMats,
      windowMat: windowMat ?? null,
      crystalMat: crystalMat ?? null,
      chimney: get('Schornstein'),
    }
  }, [model])

  // App-Start: Insel taucht einmal von unten auf. Den Stadtwechsel übernimmt der Flug in scene/Flight.tsx
  // (ganze Szene fliegt nach oben hinaus) – hier KEINE eigene Wechsel-Animation, sonst laufen beide gegeneinander.
  useEffect(() => {
    const g = transition.current
    if (!g || live.reduced || SHOT) return
    gsap.fromTo(g.position, { y: -4 }, { y: 0, duration: 1.4, ease: 'back.out(1.2)' })
  }, [])

  // Rauch aus dem Schornstein: ein paar Voxel, die aufsteigen und verblassen.
  const smoke = useMemo(() => {
    const geo = new BoxGeometry(0.14, 0.14, 0.14)
    return Array.from({ length: 6 }, (_, i) => {
      const mat = ps1(
        new MeshStandardMaterial({ color: '#e9e4da', transparent: true, opacity: 0.8, roughness: 1 }),
      )
      const m = new Mesh(geo, mat)
      m.userData.phase = i / 6
      return m
    })
  }, [])
  useEffect(() => {
    const c = parts.chimney
    if (!c) return
    smoke.forEach((m) => c.add(m))
    return () => smoke.forEach((m) => c.remove(m))
  }, [parts.chimney, smoke])

  // Dauer-Verhalten der Insel (z. B. die Kuh), aus dem Register – eins pro geladenem Modell.
  const behaviour = useMemo(() => BEHAVIOUR[modelId]?.({ get: parts.get, particles }) ?? null, [modelId, parts, particles])
  useEffect(() => () => behaviour?.dispose?.(), [behaviour])

  const seen = useRef({ tap: 0, surprise: 0 })
  const spinFactor = useRef(1)
  const ndc = useMemo(() => new Vector2(), [])

  useFrame((state, rawDt) => {
    const s = live.state
    if (!s) return
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime
    const reduced = live.reduced
    const inp = live.input

    // --- Antippen: Strahl in die Szene → welches Teil? → versteckte Animation (Register: domain/islands.ts)
    const sp = spin.current
    const bn = bounce.current
    const makeCtx = (at: Vector3, part: string | null, forced: boolean): GagContext => {
      const ctx: GagContext = {
        get: parts.get,
        bounce: bn!,
        fx,
        particles,
        reduced,
        at,
        part,
        forced,
        behaviour,
        state: s,
        run: (g) => {
          if (hasGag(modelId, g)) GAG_IMPL[g].run({ ...ctx, part: GAGS[g].parts[0] ?? null })
        },
      }
      return ctx
    }
    /** Gag ohne Tap starten (Überraschung, Entwicklermenü oder von selbst): am Hauptteil des Gags. */
    const runNamed = (gag: GagId, forced: boolean) => {
      if (!sp || !bn || !hasGag(modelId, gag)) return
      const part = GAGS[gag].parts.find((p) => parts.get(p)) ?? null
      const o = part ? parts.get(part) : null
      const at = o ? sp.worldToLocal(o.getWorldPosition(new Vector3())).add(new Vector3(0, 0.3, 0)) : new Vector3()
      GAG_IMPL[gag].run(makeCtx(at, part, forced))
      live.lastGag = gag
    }
    if (sp && bn && inp.tap.n !== seen.current.tap) {
      seen.current.tap = inp.tap.n
      ndc.set((inp.tap.x / state.size.width) * 2 - 1, -(inp.tap.y / state.size.height) * 2 + 1)
      state.raycaster.setFromCamera(ndc, state.camera)
      const hit = state.raycaster.intersectObject(model, true).find((h) => isShown(h.object))
      if (hit) {
        let found = findGag(modelId, hit.object, model)
        // Wiese getroffen? Kleine Teile in der Nähe gewinnen – sonst sind sie auf dem Handy kaum zu treffen.
        if (found?.gag === 'Insel_Basis') found = nearestSmallPart(modelId, hit.point, parts.get) ?? found
        const ctx = makeCtx(sp.worldToLocal(hit.point.clone()), found?.part ?? hit.object.name, false)
        if (found) GAG_IMPL[found.gag].run(ctx)
        behaviour?.onTap?.(found?.gag ?? null, ctx)
        live.lastGag = found?.gag ?? hit.object.name
      }
    }
    if (sp && bn && inp.surprise !== seen.current.surprise) {
      seen.current.surprise = inp.surprise
      const named = inp.surpriseName
      inp.surpriseName = undefined // sonst bliebe ein einmal gewählter Gag für Enter & Co. hängen
      const pool = surprisesOf(modelId, s.daylight < 0.3)
      const gag: GagId | undefined =
        named && hasGag(modelId, named) ? named : named ? undefined : pool[Math.floor(Math.random() * pool.length)]
      if (gag) runNamed(gag, !!named)
    }

    // --- Drehen durch den Nutzer: erst Schwung, dann sanft (kritisch gedämpft) zurück auf 0
    if (!inp.dragging) {
      if (performance.now() - inp.releasedAt < GLIDE_MS && !reduced) {
        const k = Math.exp(-dt * 5)
        inp.velYaw *= k
        inp.velPitch *= k
      } else {
        const c = 2 * Math.sqrt(SPRING)
        inp.velYaw += (-SPRING * inp.yaw - c * inp.velYaw) * dt
        inp.velPitch += (-SPRING * inp.pitch - c * inp.velPitch) * dt
      }
      inp.yaw += inp.velYaw * dt
      inp.pitch = Math.max(-0.5, Math.min(0.6, inp.pitch + inp.velPitch * dt))
      if (Math.abs(inp.yaw) < 1e-4 && Math.abs(inp.velYaw) < 1e-3) inp.yaw = inp.velYaw = 0
      if (Math.abs(inp.pitch) < 1e-4 && Math.abs(inp.velPitch) < 1e-3) inp.pitch = inp.velPitch = 0
    }
    user.current?.rotation.set(0, inp.yaw, 0)
    tilt.current?.quaternion.setFromAxisAngle(TILT_AXIS, inp.pitch)

    // Eigendrehung pausiert, solange der Nutzer dreht, und läuft danach weich wieder an
    const interacting = inp.dragging || Math.abs(inp.yaw) > 0.02 || Math.abs(inp.pitch) > 0.02
    spinFactor.current += ((interacting ? 0 : 1) - spinFactor.current) * Math.min(1, dt * 2)
    if (spin.current && !reduced && !PREVIEW) spin.current.rotation.y += dt * 0.12 * spinFactor.current
    if (bounce.current && !reduced) bounce.current.position.y = Math.sin(t * 0.9) * 0.05

    const islandRot = (spin.current?.rotation.y ?? 0) + inp.yaw
    // Windrichtung relativ zur gedrehten Insel
    const localWind = s.windAngle - islandRot
    const gust = 0.6 + 0.4 * Math.sin(t * 1.7) * Math.sin(t * 0.63)

    // Dauer-Verhalten der Insel (Kuh grast, läuft, schläft …)
    behaviour?.tick({
      s,
      t,
      dt,
      reduced,
      localWind,
      camera: state.camera,
      forceState: inp.forceState,
      run: (g) => runNamed(g, false),
    })

    // Bäume: Neigung in Windrichtung + Wackeln (der große Baum ist schwer und neigt sich weniger)
    parts.trees.forEach((tree, i) => {
      if (!tree) return
      const stiff = i === 0 ? 0.3 : 1
      const lean = s.wind * 0.14 * gust * stiff
      const wob = reduced ? 0 : Math.sin(t * (1.5 + s.wind * 3) + i * 1.3) * (0.015 + s.wind * 0.05) * stiff
      const shake = i === 0 ? Math.sin(t * 38) * fx.treeShake * 0.06 : 0
      tree.rotation.x = Math.cos(localWind) * (lean + wob) + shake * 0.5
      tree.rotation.z = -Math.sin(localWind) * (lean + wob) + shake
    })

    // Vogel: sitzt in der Krone, fliegt beim Antippen eine Runde um die Insel
    if (parts.bird) {
      const b = parts.bird
      const p = fx.bird
      const out = Math.sin(Math.PI * p)
      const a = p * Math.PI * 2 * 1.25
      b.position.set(
        (b.userData.baseX as number) + Math.cos(a) * 2.4 * out,
        (b.userData.baseY as number) + out * 0.9,
        (b.userData.baseZ as number) + Math.sin(a) * 2.4 * out,
      )
      b.rotation.set(0, p > 0 && p < 1 ? -a : 0, p > 0 && p < 1 ? Math.sin(t * 28) * 0.5 : 0)
    }

    // Fahne: dreht sich in den Wind, hängt bei Flaute
    if (parts.cloth) {
      const flap = reduced ? 0 : Math.sin(t * (4 + s.wind * 10)) * (0.06 + 0.22 * s.wind)
      parts.cloth.rotation.y = -localWind + Math.PI / 2 + flap + fx.flagSpin
      parts.cloth.rotation.z = -(1 - Math.min(1, s.wind * 1.6)) * 1.25
    }

    // Ranken schaukeln im Wind
    if (parts.vines) {
      const sway = reduced ? 0 : Math.sin(t * (1.2 + s.wind * 2)) * (0.03 + s.wind * 0.08)
      parts.vines.rotation.z = sway + Math.sin(t * 7) * fx.vineSwing * 0.25
      parts.vines.rotation.x = Math.cos(t * 5) * fx.vineSwing * 0.12
    }

    // Kleiner Felsbrocken schwebt
    if (parts.chunk) {
      const bob = reduced ? 0 : Math.sin(t * 0.7 + 1) * 0.06
      parts.chunk.position.y = (parts.chunk.userData.baseY as number) + bob + fx.chunkDrop
    }

    // Pfütze wächst mit Regen
    if (parts.puddle) {
      const p = Math.min(1, s.rain * 1.3)
      parts.puddle.visible = p > 0.02 || fx.puddle > 0.02
      const sc = (0.3 + 0.8 * p) * (1 + fx.puddle * 0.35)
      parts.puddle.scale.set(sc, 1, sc)
    }

    // Schnee blendet ein
    const snowA = Math.min(1, s.snow * 2)
    for (const n of parts.snowNodes) n.visible = snowA > 0.01
    for (const m of parts.snowMats) m.opacity = snowA

    // Fenster leuchten in Dämmerung/Nacht oder bei düsterem Wetter, Kristalle glimmen nachts
    if (parts.windowMat)
      parts.windowMat.emissiveIntensity =
        (1 - s.daylight) * 1.8 + s.clouds * s.rain * 0.6 + fx.windowFlash * 2
    if (parts.crystalMat) parts.crystalMat.emissiveIntensity = (1 - s.daylight) * 0.9 + fx.crystalGlow * 2.5

    // Rauch: folgt dem Wind; beim Antippen des Hauses kurz kräftig
    smoke.forEach((m) => {
      const ph = ((reduced ? 0 : t * (0.25 + fx.smokeBoost * 0.35)) + (m.userData.phase as number)) % 1
      m.position.set(
        Math.cos(localWind) * ph * s.wind * 1.4,
        0.45 + ph * 1.2,
        -Math.sin(localWind) * ph * s.wind * 1.4,
      )
      m.scale.setScalar((0.6 + ph * 1.6) * (1 + fx.smokeBoost * 0.8))
      ;(m.material as MeshStandardMaterial).opacity = (1 - ph) * (0.7 + fx.smokeBoost * 0.3)
    })

    particles.update(dt)
  })

  return (
    <group ref={transition}>
      <group ref={bounce}>
        <group ref={tilt}>
          <group ref={user}>
            <group ref={spin} rotation={[0, -0.35, 0]}>
              <primitive object={model} />
              <primitive object={particles.mesh} />
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}

const MAGNET = 0.28 // Welteinheiten (≈ 4–5 Modellpixel)
const box = new Box3()

interface Found {
  gag: GagId
  part: string
}

/** Getroffenes Teil → zuständiger Gag dieser Insel (Unterteile zählen über ihre Eltern mit). */
function findGag(id: IslandId, hit: Object3D, root: Object3D): Found | null {
  for (let o: Object3D | null = hit; o && o !== root; o = o.parent) {
    const gag = gagForPart(id, o.name)
    if (gag) return { gag, part: o.name }
  }
  return null
}

/** Kleines Teil, dessen Hülle nahe am Trefferpunkt liegt (großzügige Trefferfläche für Finger). */
function nearestSmallPart(id: IslandId, point: Vector3, get: (n: string) => Object3D | null): Found | null {
  let best: Found | null = null
  let bestD = MAGNET
  for (const gag of smallGagsOf(id))
    for (const part of GAGS[gag].parts) {
      const o = get(part)
      if (!o || !isShown(o)) continue
      const d = box.setFromObject(o).distanceToPoint(point)
      if (d < bestD) {
        bestD = d
        best = { gag, part }
      }
    }
  return best
}

/** Unsichtbare Teile (z. B. Schnee im Sommer) nicht antippbar machen. */
function isShown(o: Object3D) {
  for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false
  return true
}

// Alle Inseln vorladen – der Tausch beim Inselwechsel passiert unsichtbar oben, ohne Ladepause.
for (const i of ISLANDS) useGLTF.preload(modelUrl(i.id))
