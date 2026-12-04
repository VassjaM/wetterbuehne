/**
 * Versteckte Animationen beim Antippen der Insel (Baum schütteln, Tür auf, Frosch springt …) und die kleinen
 * Partikel dazu. Welche Animation zu welchem Modellteil gehört, steht in GAG_OF.
 */
import gsap from 'gsap'
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from 'three'
import paletteJson from '../domain/palette.json'
import { ps1 } from './ps1'

const palette = paletteJson.colors as Record<string, string>

// ---------------------------------------------------------------------------
// Partikel: kleine Voxel (Blätter, Tropfen, Funken), die wegfliegen und mit der Schwerkraft fallen.
// ---------------------------------------------------------------------------
const MAX = 72

interface Particle {
  life: number
  max: number
  p: Vector3
  v: Vector3
  g: number
  s: number
}

export class Particles {
  readonly mesh: InstancedMesh
  private list: Particle[]
  private next = 0
  private m = new Matrix4()
  private q = new Quaternion()
  private sc = new Vector3()
  private c = new Color()

  constructor() {
    const mat = ps1(new MeshStandardMaterial({ roughness: 1 }))
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), mat, MAX)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = false
    this.list = Array.from({ length: MAX }, (_, i) => {
      this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0))
      this.mesh.setColorAt(i, this.c.set('#ffffff'))
      return { life: 0, max: 1, p: new Vector3(), v: new Vector3(), g: 0, s: 0.06 }
    })
  }

  /** origin in Insel-Koordinaten (Welteinheiten, innerhalb der Dreh-Gruppe). */
  spawn(
    origin: Vector3,
    colors: string[],
    count: number,
    { speed = 1.2, up = 1.6, gravity = -5, life = 1.1, size = 0.07 } = {},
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
      pt.v.multiplyScalar(Math.exp(-dt * 0.8))
      pt.p.addScaledVector(pt.v, dt)
      const s = pt.life > 0 ? pt.s * Math.min(1, (pt.life / pt.max) * 2.5) : 0
      this.m.compose(pt.p, this.q, this.sc.set(s, s, s))
      this.mesh.setMatrixAt(i, this.m)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

// ---------------------------------------------------------------------------
// Versteckte Animationen: Antippen eines Teils → kleine Überraschung.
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

export type GagName =
  | 'Baum_1'
  | 'Baum_2'
  | 'Baum_3'
  | 'Haus'
  | 'Fahne'
  | 'Pfuetze'
  | 'Steine'
  | 'Kristall'
  | 'Ranken'
  | 'Felsbrocken'
  | 'Insel_Basis'

/** Getroffenes Teil → zuständige Animation (Unterteile zählen zum Ganzen, Schnee zu seinem Träger). */
const GAG_OF: Record<string, GagName> = {
  Baum_1: 'Baum_1',
  Vogel: 'Baum_1',
  Baum_2: 'Baum_2',
  Baum_3: 'Baum_3',
  Haus: 'Haus',
  Tuer: 'Haus',
  Fenster: 'Haus',
  Schornstein: 'Haus',
  Fahne: 'Fahne',
  Fahne_Tuch: 'Fahne',
  Pfuetze: 'Pfuetze',
  Steine: 'Steine',
  Frosch: 'Steine',
  Kristall: 'Kristall',
  Ranken: 'Ranken',
  Felsbrocken: 'Felsbrocken',
  Insel_Basis: 'Insel_Basis',
  Schneedecke: 'Insel_Basis',
}

export function gagFor(hit: Object3D, root: Object3D): GagName | null {
  for (let o: Object3D | null = hit; o && o !== root; o = o.parent) {
    const g = GAG_OF[o.name]
    if (g) return g
  }
  return null
}

/** Für die Tastatur (Enter auf der Insel): eine zufällige Überraschung. */
export const SURPRISES: GagName[] = [
  'Baum_1',
  'Haus',
  'Fahne',
  'Steine',
  'Kristall',
  'Felsbrocken',
  'Ranken',
  'Pfuetze',
]

export interface GagParts {
  get: (name: string) => Object3D | null
  bounce: Object3D
  fx: Fx
  particles: Particles
  reduced: boolean
}

const busy = new Set<string>()
/** Verhindert, dass dieselbe Animation sich selbst überholt. */
function once(key: string, ms: number, run: () => void) {
  if (busy.has(key)) return
  busy.add(key)
  run()
  setTimeout(() => busy.delete(key), ms)
}

let baseTaps: number[] = []

export function runGag(name: GagName, at: Vector3, ctx: GagParts) {
  const { get, fx, particles, reduced } = ctx
  const burst = (colors: string[], count: number, opts?: Parameters<Particles['spawn']>[3]) => {
    if (!reduced) particles.spawn(at, colors, count, opts)
  }
  const squash = (o: Object3D | null, amount = 0.25) => {
    if (!o || reduced) return
    gsap.killTweensOf(o.scale)
    gsap
      .timeline()
      .to(o.scale, {
        x: 1 + amount * 0.5,
        y: 1 - amount,
        z: 1 + amount * 0.5,
        duration: 0.08,
        ease: 'power2.out',
      })
      .to(o.scale, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'elastic.out(1.1, 0.35)' })
  }

  switch (name) {
    case 'Baum_1': {
      // Baum schüttelt sich, Blätter rieseln – und der Vogel fliegt eine Runde
      gsap.fromTo(fx, { treeShake: 1 }, { treeShake: 0, duration: 1.4, ease: 'power2.out' })
      burst(['laub', 'laub_hell', 'laub_dunkel'], 14, {
        speed: 0.9,
        up: 0.6,
        gravity: -1.6,
        life: 2,
        size: 0.07,
      })
      if (!reduced)
        once('bird', 3600, () => gsap.fromTo(fx, { bird: 0 }, { bird: 1, duration: 3.4, ease: 'sine.inOut' }))
      break
    }
    case 'Baum_2':
    case 'Baum_3': {
      squash(get(name), 0.3)
      burst(['laub', 'laub_hell'], 7, { speed: 0.7, up: 1.2, gravity: -3 })
      break
    }
    case 'Haus': {
      const haus = get('Haus')
      const door = get('Tuer')
      if (haus && !reduced) {
        const y = haus.userData.baseY as number
        gsap.killTweensOf(haus.position)
        gsap
          .timeline()
          .to(haus.position, { y: y + 0.12, duration: 0.12, ease: 'power2.out' })
          .to(haus.position, { y, duration: 0.5, ease: 'bounce.out' })
      }
      if (door)
        once('door', 2600, () =>
          gsap
            .timeline()
            .to(door.rotation, { y: -1.7, duration: 0.35, ease: 'back.out(2)' })
            .to(door.rotation, { y: 0, duration: 0.5, ease: 'power2.in', delay: 1.4 }),
        )
      gsap.fromTo(fx, { windowFlash: 1 }, { windowFlash: 0, duration: 1.6, ease: 'power2.out' })
      gsap.fromTo(fx, { smokeBoost: 1 }, { smokeBoost: 0, duration: 3, ease: 'power1.in' })
      break
    }
    case 'Fahne': {
      once('flag', 1500, () =>
        gsap.fromTo(fx, { flagSpin: 0 }, { flagSpin: Math.PI * 2, duration: 1.3, ease: 'power3.inOut' }),
      )
      burst(['rot', 'gold'], 6, { speed: 0.6, up: 1.4, gravity: -3 })
      break
    }
    case 'Pfuetze': {
      gsap.fromTo(fx, { puddle: 1 }, { puddle: 0, duration: 1, ease: 'elastic.out(1, 0.3)' })
      burst(['wasser', 'eis'], 12, { speed: 0.9, up: 2.2, gravity: -7, life: 0.8, size: 0.05 })
      break
    }
    case 'Steine': {
      squash(get('Steine'), 0.2)
      const frog = get('Frosch')
      if (frog && !reduced)
        once('frog', 4200, () => {
          const y = frog.userData.baseY as number
          const z = frog.userData.baseZ as number
          gsap
            .timeline()
            .to(frog.position, { y: y + 0.75, duration: 0.3, ease: 'power2.out' })
            .to(frog.position, { y: y + 0.45, z: z + 0.25, duration: 0.25, ease: 'power2.in' })
            .to(frog.rotation, { y: Math.PI * 2, duration: 0.5, ease: 'power2.inOut' }, '+=0.5')
            .to(frog.position, { y: y + 0.6, duration: 0.15, ease: 'power2.out' }, '<')
            .to(frog.position, { y: y + 0.45, duration: 0.15, ease: 'power2.in' })
            .to(frog.position, { y, z, duration: 0.45, ease: 'power2.in' }, '+=1.4')
            .set(frog.rotation, { y: 0 })
        })
      break
    }
    case 'Kristall': {
      gsap.fromTo(fx, { crystalGlow: 1 }, { crystalGlow: 0, duration: 1.8, ease: 'power2.out' })
      const k = get('Kristall')
      if (k && !reduced) gsap.to(k.rotation, { y: `+=${Math.PI / 2}`, duration: 0.9, ease: 'back.out(2)' })
      burst(['kristall', 'schnee'], 12, { speed: 0.5, up: 1.6, gravity: -0.6, life: 1.6, size: 0.045 })
      break
    }
    case 'Ranken': {
      gsap.fromTo(fx, { vineSwing: 1 }, { vineSwing: 0, duration: 2.4, ease: 'power2.out' })
      break
    }
    case 'Felsbrocken': {
      const c = get('Felsbrocken')
      if (!reduced)
        once('chunk', 1600, () => {
          gsap
            .timeline()
            .to(fx, { chunkDrop: -0.5, duration: 0.35, ease: 'power2.in' })
            .to(fx, { chunkDrop: 0, duration: 1, ease: 'elastic.out(1, 0.4)' })
          if (c) gsap.to(c.rotation, { y: `+=${Math.PI * 2}`, duration: 1.2, ease: 'power2.inOut' })
        })
      burst(['fels', 'moos'], 6, { speed: 0.6, up: 0.4, gravity: -4 })
      break
    }
    case 'Insel_Basis': {
      squash(ctx.bounce, 0.18)
      burst(['moos', 'laub_hell'], 5, { speed: 0.6, up: 1.4, gravity: -5, size: 0.05 })
      // Geheimnis: fünfmal schnell auf die Wiese tippen → Salto
      const now = performance.now()
      baseTaps = [...baseTaps.filter((t) => now - t < 2500), now]
      if (baseTaps.length >= 5 && !reduced) {
        baseTaps = []
        once('flip', 1600, () =>
          gsap.fromTo(
            ctx.bounce.rotation,
            { x: 0 },
            {
              x: Math.PI * 2,
              duration: 1.3,
              ease: 'power2.inOut',
              onComplete: () => void (ctx.bounce.rotation.x = 0),
            },
          ),
        )
      }
      break
    }
  }
}
