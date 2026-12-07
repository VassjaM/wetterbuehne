/** Kleine Bausteine für versteckte Animationen: Partikel-Stoß, Squash, Sperre gegen Selbstüberholen, Tap-Serien. */
import gsap from 'gsap'
import type { Object3D } from 'three'
import type { Particles } from '../islandFx'
import type { GagContext } from './types'

type SpawnOpts = Parameters<Particles['spawn']>[3]

/** Partikel am Ort des Gags (bei reduzierter Bewegung keine). */
export function burst(ctx: GagContext, colors: string[], count: number, opts?: SpawnOpts) {
  if (!ctx.reduced) ctx.particles.spawn(ctx.at, colors, count, opts)
}

/** Kurz gestaucht, dann elastisch zurück. */
export function squash(ctx: GagContext, o: Object3D | null, amount = 0.25) {
  if (!o || ctx.reduced) return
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

const busy = new Set<string>()
/** Verhindert, dass dieselbe Animation sich selbst überholt. */
export function once(key: string, ms: number, run: () => void) {
  if (busy.has(key)) return
  busy.add(key)
  run()
  setTimeout(() => busy.delete(key), ms)
}
export const isBusy = (key: string) => busy.has(key)

const series = new Map<string, number[]>()
/** Zählt schnelle Taps hintereinander; true, sobald `n` Taps in `withinMs` zusammenkommen (Zähler beginnt neu). */
export function tapSeries(key: string, n: number, withinMs: number): boolean {
  const now = performance.now()
  const list = [...(series.get(key) ?? []).filter((t) => now - t < withinMs), now]
  if (list.length >= n) {
    series.set(key, [])
    return true
  }
  series.set(key, list)
  return false
}

/** Tap-Serie abbrechen (z. B. weil zwischendurch etwas anderes angetippt wurde). */
export function resetSeries(key: string) {
  series.delete(key)
}
