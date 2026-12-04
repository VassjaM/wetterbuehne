import { describe, expect, it } from 'vitest'
import {
  easeInBack,
  easeOutQuint,
  FLY_IN,
  FLY_OUT,
  IDLE,
  MAX_WAIT,
  startFlight,
  stepFlight,
  type Flight,
} from './flight'

/** Lässt den Flug in kleinen Schritten laufen und sammelt die Versätze. */
function run(f: Flight, from: number, to: number, arrived: (t: number) => boolean) {
  const out: { t: number; offset: number; snap: boolean; phase: string }[] = []
  for (let t = from; t <= to + 1e-9; t += 0.01) {
    const r = stepFlight(f, t, arrived(t))
    f = r.flight
    out.push({ t, offset: r.offset, snap: r.snap, phase: f.phase })
  }
  return { f, out }
}

describe('Easing', () => {
  it('easeInBack holt kurz Schwung (negativ) und endet bei 1', () => {
    expect(easeInBack(0.2)).toBeLessThan(0)
    expect(easeInBack(1)).toBeCloseTo(1)
  })
  it('easeOutQuint ist am Anfang schnell, am Ende sanft', () => {
    expect(easeOutQuint(0.2)).toBeGreaterThan(0.6)
    expect(easeOutQuint(1)).toBe(1)
  })
})

describe('Ortswechsel-Flug', () => {
  it('ohne Wechsel bleibt die Insel an ihrem Platz', () => {
    expect(stepFlight(IDLE, 5, true)).toEqual({ flight: IDLE, offset: 0, snap: false })
  })

  it('fliegt hinaus, wartet oben auf Daten, wechselt genau einmal und fällt wieder herein', () => {
    const f = startFlight(IDLE, 0)
    const { f: end, out } = run(f, 0, 3, (t) => t >= 1.2)
    // oben angekommen, bevor gewechselt wird
    expect(out.find((o) => o.t >= FLY_OUT && o.t < 1.2)?.offset).toBe(1)
    const snaps = out.filter((o) => o.snap)
    expect(snaps).toHaveLength(1)
    expect(snaps[0]!.t).toBeCloseTo(1.2, 1)
    expect(snaps[0]!.offset).toBe(1)
    expect(end).toEqual(IDLE)
    expect(out.at(-1)!.offset).toBe(0)
  })

  it('sind die Daten schon da, wird erst nach dem Hinausfliegen gewechselt', () => {
    const { out } = run(startFlight(IDLE, 0), 0, FLY_OUT + FLY_IN + 0.1, () => true)
    const snap = out.find((o) => o.snap)!
    expect(snap.t).toBeGreaterThanOrEqual(FLY_OUT - 1e-9)
  })

  it('kommen keine Daten, kehrt die Insel nach MAX_WAIT trotzdem zurück', () => {
    const { out } = run(startFlight(IDLE, 0), 0, FLY_OUT + MAX_WAIT + 0.05, () => false)
    expect(out.some((o) => o.snap)).toBe(true)
  })

  it('Hereinfallen: schnell und dann sanft', () => {
    const inFlight: Flight = { phase: 'in', t0: 0, from: 0 }
    const a = stepFlight(inFlight, FLY_IN * 0.2, false).offset
    const b = stepFlight(inFlight, FLY_IN * 0.8, false).offset
    expect(1 - a).toBeGreaterThan(0.6) // nach 20 % schon über 60 % des Wegs
    expect(b).toBeLessThan(0.01) // am Ende nur noch Feinschliff
  })

  it('neuer Wechsel mitten im Hereinfallen kehrt ohne Sprung um', () => {
    const inFlight: Flight = { phase: 'in', t0: 0, from: 0 }
    const now = FLY_IN * 0.1
    const before = stepFlight(inFlight, now, false).offset
    const restarted = startFlight(inFlight, now)
    expect(restarted.phase).toBe('out')
    expect(stepFlight(restarted, now, false).offset).toBeCloseTo(before)
  })

  it('neuer Wechsel während die Insel schon oben wartet: kein Neustart', () => {
    const waiting: Flight = { phase: 'wait', t0: 1, from: 0 }
    expect(startFlight(waiting, 2)).toBe(waiting)
  })
})
