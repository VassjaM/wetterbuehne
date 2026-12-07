/**
 * Gemeinsame versteckte Animationen (Wiesen- und Palmeninsel, teils auch Kuhinsel). Sie arbeiten über Teilnamen –
 * fehlt ein Teil auf einer Insel, wird es übersprungen.
 */
import gsap from 'gsap'
import { burst, once, squash, tapSeries } from './common'
import type { GagContext, GagImpl } from './types'

const gag = (run: (ctx: GagContext) => void): GagImpl => ({ run })

export const baum1 = gag((ctx) => {
  // Baum schüttelt sich, Blätter rieseln – und der Vogel fliegt eine Runde
  const { fx, reduced } = ctx
  gsap.fromTo(fx, { treeShake: 1 }, { treeShake: 0, duration: 1.4, ease: 'power2.out' })
  burst(ctx, ['laub', 'laub_hell', 'laub_dunkel'], 14, { speed: 0.9, up: 0.6, gravity: -1.6, life: 2, size: 0.07 })
  if (!reduced && ctx.get('Vogel'))
    once('bird', 3600, () => gsap.fromTo(fx, { bird: 0 }, { bird: 1, duration: 3.4, ease: 'sine.inOut' }))
})

/** Kleiner Baum / Busch: Squash + ein paar Blätter. Das Teil ist das getroffene (oder das erste vorhandene). */
export const smallTree = (names: string[]) =>
  gag((ctx) => {
    const name = ctx.part && names.includes(ctx.part) ? ctx.part : names.find((n) => ctx.get(n))
    squash(ctx, name ? ctx.get(name) : null, 0.3)
    burst(ctx, ['laub', 'laub_hell'], 7, { speed: 0.7, up: 1.2, gravity: -3 })
  })

export const haus = gag((ctx) => {
  const { fx, reduced } = ctx
  const h = ctx.get('Haus')
  const door = ctx.get('Tuer')
  if (h && !reduced) {
    const y = h.userData.baseY as number
    gsap.killTweensOf(h.position)
    gsap
      .timeline()
      .to(h.position, { y: y + 0.12, duration: 0.12, ease: 'power2.out' })
      .to(h.position, { y, duration: 0.5, ease: 'bounce.out' })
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
})

export const fahne = gag((ctx) => {
  once('flag', 1500, () =>
    gsap.fromTo(ctx.fx, { flagSpin: 0 }, { flagSpin: Math.PI * 2, duration: 1.3, ease: 'power3.inOut' }),
  )
  burst(ctx, ['rot', 'gold'], 6, { speed: 0.6, up: 1.4, gravity: -3 })
})

export const pfuetze = gag((ctx) => {
  gsap.fromTo(ctx.fx, { puddle: 1 }, { puddle: 0, duration: 1, ease: 'elastic.out(1, 0.3)' })
  burst(ctx, ['wasser', 'eis'], 12, { speed: 0.9, up: 2.2, gravity: -7, life: 0.8, size: 0.05 })
})

export const steine = gag((ctx) => {
  squash(ctx, ctx.get('Steine'), 0.2)
  const frog = ctx.get('Frosch')
  if (frog && !ctx.reduced)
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
})

export const kristall = gag((ctx) => {
  gsap.fromTo(ctx.fx, { crystalGlow: 1 }, { crystalGlow: 0, duration: 1.8, ease: 'power2.out' })
  const k = ctx.get('Kristall')
  if (k && !ctx.reduced) gsap.to(k.rotation, { y: `+=${Math.PI / 2}`, duration: 0.9, ease: 'back.out(2)' })
  burst(ctx, ['kristall', 'schnee'], 12, { speed: 0.5, up: 1.6, gravity: -0.6, life: 1.6, size: 0.045 })
})

export const ranken = gag((ctx) => {
  gsap.fromTo(ctx.fx, { vineSwing: 1 }, { vineSwing: 0, duration: 2.4, ease: 'power2.out' })
})

export const felsbrocken = gag((ctx) => {
  const c = ctx.get('Felsbrocken')
  if (!ctx.reduced)
    once('chunk', 1600, () => {
      gsap
        .timeline()
        .to(ctx.fx, { chunkDrop: -0.5, duration: 0.35, ease: 'power2.in' })
        .to(ctx.fx, { chunkDrop: 0, duration: 1, ease: 'elastic.out(1, 0.4)' })
      if (c) gsap.to(c.rotation, { y: `+=${Math.PI * 2}`, duration: 1.2, ease: 'power2.inOut' })
    })
  burst(ctx, ['fels', 'moos'], 6, { speed: 0.6, up: 0.4, gravity: -4 })
})

const FLIP_S = 1.3 // so lange dauert die Drehung der ganzen Insel

/** Wiese: die ganze Insel federt. Geheimnis: fünfmal schnell tippen → die ganze Insel dreht sich einmal um. */
export const inselBasis = (colors: string[] = ['moos', 'laub_hell']) =>
  gag((ctx) => {
    squash(ctx, ctx.bounce, 0.18)
    burst(ctx, colors, 5, { speed: 0.6, up: 1.4, gravity: -5, size: 0.05 })
    if (tapSeries('base', 5, 2500) && !ctx.reduced)
      once('flip', 1600, () => {
        ctx.behaviour?.onIslandFlip?.(ctx, FLIP_S)
        gsap.fromTo(
          ctx.bounce.rotation,
          { x: 0 },
          {
            x: Math.PI * 2,
            duration: FLIP_S,
            ease: 'power2.inOut',
            onComplete: () => void (ctx.bounce.rotation.x = 0),
          },
        )
      })
  })
