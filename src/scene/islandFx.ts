/**
 * Bausteine der versteckten Animationen: kleine Partikel (Blätter, Tropfen, Funken) und die Zusatzwerte `Fx`, die
 * Island.tsx jedes Frame auf die Teile anwendet. Die Animationen selbst und welches Teil welche auslöst:
 * `src/domain/islands.ts` (Register) und `src/scene/islands/` (Umsetzung).
 */
import {
  BoxGeometry,
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three'
import paletteJson from '../domain/palette.json'
import { ps1 } from './ps1'

const palette = paletteJson.colors as Record<string, string>

// ---------------------------------------------------------------------------
// Partikel: kleine Voxel (Blätter, Tropfen, Funken), die wegfliegen, mit der Schwerkraft fallen und vom Wind
// mitgenommen werden.
// ---------------------------------------------------------------------------
const MAX = 160

interface Particle {
  life: number
  max: number
  p: Vector3
  v: Vector3
  g: number
  s: number
  /** Wie stark die Luft das Teilchen mitnimmt (1/s): Blätter viel, Erde wenig. */
  drag: number
  /** Taumeln (rad/s), 0 = keins. */
  spin: number
  rot: Euler
}

export class Particles {
  readonly mesh: InstancedMesh
  private list: Particle[]
  private next = 0
  private m = new Matrix4()
  private q = new Quaternion()
  private sc = new Vector3()
  private c = new Color()
  /** Luftbewegung (Wind) in Insel-Koordinaten, Welteinheiten/s – von Island.tsx jedes Frame gesetzt. */
  readonly air = new Vector3()

  constructor() {
    const mat = ps1(new MeshStandardMaterial({ roughness: 1 }))
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), mat, MAX)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = false
    this.list = Array.from({ length: MAX }, (_, i) => {
      this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0))
      this.mesh.setColorAt(i, this.c.set('#ffffff'))
      return { life: 0, max: 1, p: new Vector3(), v: new Vector3(), g: 0, s: 0.06, drag: 0.8, spin: 0, rot: new Euler() }
    })
  }

  /** origin in Insel-Koordinaten (Welteinheiten, innerhalb der Dreh-Gruppe). */
  spawn(
    origin: Vector3,
    colors: string[],
    count: number,
    { speed = 1.2, up = 1.6, gravity = -5, life = 1.1, size = 0.07, drag = 0.8, spin = 0 } = {},
  ) {
    for (let k = 0; k < count; k++) {
      const i = this.next
      this.next = (this.next + 1) % MAX
      const pt = this.list[i]!
      const a = Math.random() * Math.PI * 2
      const sp = speed * (0.4 + Math.random() * 0.6)
      pt.p.copy(origin)
      pt.v.set(Math.cos(a) * sp, up * (0.5 + Math.random() * 0.7), Math.sin(a) * sp)
      pt.g = gravity
      pt.max = pt.life = life * (0.7 + Math.random() * 0.5)
      pt.s = size * (0.7 + Math.random() * 0.6)
      pt.drag = drag
      pt.spin = spin * (0.5 + Math.random())
      pt.rot.set(Math.random() * 6, Math.random() * 6, 0)
      this.mesh.setColorAt(i, this.c.set(palette[colors[k % colors.length]!] ?? colors[k % colors.length]!))
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }

  update(dt: number) {
    for (let i = 0; i < MAX; i++) {
      const pt = this.list[i]!
      if (pt.life <= 0) continue
      pt.life -= dt
      pt.v.y += pt.g * dt
      // Luftwiderstand: waagerecht nimmt die Luft (der Wind) das Teilchen mit, senkrecht bremst sie nur
      const k = 1 - Math.exp(-dt * pt.drag)
      pt.v.x += (this.air.x - pt.v.x) * k
      pt.v.z += (this.air.z - pt.v.z) * k
      pt.v.y *= Math.exp(-dt * 0.8)
      pt.p.addScaledVector(pt.v, dt)
      const s = pt.life > 0 ? pt.s * Math.min(1, (pt.life / pt.max) * 2.5) : 0
      if (pt.spin) {
        pt.rot.x += pt.spin * dt
        pt.rot.y += pt.spin * 0.7 * dt
        this.q.setFromEuler(pt.rot)
      } else this.q.identity()
      this.m.compose(pt.p, this.q, this.sc.set(s, s, s))
      this.mesh.setMatrixAt(i, this.m)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

// ---------------------------------------------------------------------------
// Zusatzwerte der versteckten Animationen (per gsap getweent, in Island.tsx angewendet).
// ---------------------------------------------------------------------------

/** Animierbare Zusatzwerte, die Island.tsx jedes Frame auf die Teile anwendet (zusätzlich zu Wind & Co.). */
export interface Fx {
  treeShake: number
  bird: number
  flagSpin: number
  vineSwing: number
  chunkDrop: number
  crystalGlow: number
  windowFlash: number
  smokeBoost: number
  puddle: number
}
export const createFx = (): Fx => ({
  treeShake: 0,
  bird: 0,
  flagSpin: 0,
  vineSwing: 0,
  chunkDrop: 0,
  crystalGlow: 0,
  windowFlash: 0,
  smokeBoost: 0,
  puddle: 0,
})
