/**
 * Schlaf-„Z": kleine 3D-Buchstaben aus drei Quadern (PS1-Look, kein Text im Canvas), die aus dem Kopf aufsteigen,
 * dabei wachsen, zur Seite schaukeln und ausblenden. Sie drehen sich immer zur Kamera.
 *
 * Der Vorrat hängt am Modell (`userData`), damit StrictMode (doppeltes useMemo) keine zweite Garnitur anhängt.
 */
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Camera, type Object3D } from 'three'
import paletteJson from '../../domain/palette.json'
import { ps1 } from '../ps1'

const COUNT = 4
const LIFE = 2.6 // Sekunden pro Z
const RISE = 1.05 // so hoch steigt ein Z (Welteinheiten)
const SIZE_FROM = 0.1
const SIZE_TO = 0.42

interface Z {
  group: Group
  mat: MeshStandardMaterial
  age: number
  from: Vector3
  side: number
}

const bar = new BoxGeometry(1, 0.26, 0.2)
const NIGHT = new Color(paletteJson.colors.wand)
const DAY = new Color(paletteJson.colors.tinte)
const diag = new BoxGeometry(1.04, 0.26, 0.2)

function makeZ(): Z {
  const mat = ps1(
    new MeshStandardMaterial({
      color: paletteJson.colors.wand,
      emissive: paletteJson.colors.wand,
      emissiveIntensity: 0.35, // nachts noch lesbar
      roughness: 1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  )
  const group = new Group()
  const top = new Mesh(bar, mat)
  top.position.y = 0.39
  const bottom = new Mesh(bar, mat)
  bottom.position.y = -0.39
  const mid = new Mesh(diag, mat)
  mid.rotation.z = Math.atan2(0.78, 0.82) // von unten links nach oben rechts
  mid.scale.x = Math.hypot(0.78, 0.82) / 1.04
  for (const m of [top, bottom, mid]) {
    m.castShadow = false
    group.add(m)
  }
  group.visible = false
  group.renderOrder = 2
  return { group, mat, age: LIFE, from: new Vector3(), side: 1 }
}

export interface SleepZ {
  /** Neues Z am Punkt (Koordinaten des Elternteils). */
  spawn: (at: Vector3) => void
  /** Jedes Frame: steigen, wachsen, ausblenden, zur Kamera drehen. `daylight` 0–1: nachts hell, am Tag dunkel. */
  update: (dt: number, camera: Camera, daylight: number) => void
}

export function createSleepZ(parent: Object3D): SleepZ {
  const list: Z[] =
    (parent.userData.sleepZ as Z[] | undefined) ??
    (parent.userData.sleepZ = Array.from({ length: COUNT }, () => {
      const z = makeZ()
      parent.add(z.group)
      return z
    }))
  let next = 0
  let flip = 1
  const parentQ = new Quaternion()
  const camQ = new Quaternion()

  return {
    spawn(at) {
      const z = list[next]!
      next = (next + 1) % list.length
      z.age = 0
      z.from.copy(at)
      z.side = flip
      flip = -flip
    },
    update(dt, camera, daylight) {
      parent.getWorldQuaternion(parentQ).invert()
      camera.getWorldQuaternion(camQ)
      for (const z of list) {
        if (z.age >= LIFE) {
          z.group.visible = false
          continue
        }
        z.age += dt
        const p = Math.min(1, z.age / LIFE)
        z.group.visible = p < 1
        // schräg nach oben, leicht schaukelnd, abwechselnd nach links/rechts
        z.group.position.set(
          z.from.x + Math.sin(p * Math.PI * 1.5) * 0.12 * z.side,
          z.from.y + p * RISE,
          z.from.z + p * 0.15 * z.side,
        )
        z.group.scale.setScalar(SIZE_FROM + (SIZE_TO - SIZE_FROM) * p)
        z.group.quaternion.copy(parentQ).multiply(camQ) // Billboard: Vorderseite zur Kamera
        z.group.rotateZ(-0.25 * z.side + Math.sin(p * 6) * 0.08)
        // kurz einblenden, am Ende ausblenden
        z.mat.color.lerpColors(NIGHT, DAY, daylight)
        z.mat.emissive.copy(z.mat.color)
        z.mat.emissiveIntensity = 0.35 * (1 - daylight)
        z.mat.opacity = Math.min(1, p / 0.12) * Math.min(1, (1 - p) / 0.4)
      }
    },
  }
}
