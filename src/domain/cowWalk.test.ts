import { describe, expect, it } from 'vitest'
import {
  clampToWalk,
  COW_START,
  grazePose,
  headingTo,
  pickTuft,
  shelterPose,
  TUFTS,
  turnToward,
  UMBRELLA,
  WALK_CENTER,
  WALK_RADIUS,
  wrapAngle,
} from './cowWalk'

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

describe('Kuh-Laufwege', () => {
  it('Blickrichtung passt zu three.js rotation.y (vorwärts = cos h, −sin h)', () => {
    expect(headingTo({ x: 0, z: 0 }, { x: 1, z: 0 })).toBeCloseTo(0)
    expect(headingTo({ x: 0, z: 0 }, { x: 0, z: -1 })).toBeCloseTo(Math.PI / 2)
  })

  it('jeder Grasplatz liegt im Laufkreis und weit genug vom Schirm weg', () => {
    for (const t of TUFTS)
      for (const from of [COW_START, WALK_CENTER, ...TUFTS]) {
        const p = grazePose(t, from)
        expect(d(p, WALK_CENTER)).toBeLessThanOrEqual(WALK_RADIUS + 1e-9)
        expect(d(p, UMBRELLA)).toBeGreaterThan(0.7)
      }
  })

  it('beim Grasen schaut die Kuh zum Büschel', () => {
    const p = grazePose(TUFTS[0]!, WALK_CENTER)
    expect(wrapAngle(p.heading - headingTo(p, TUFTS[0]!))).toBeCloseTo(0)
  })

  it('pickTuft wählt nie dasselbe Büschel', () => {
    for (let cur = 0; cur < TUFTS.length; cur++)
      for (let r = 0; r < 1; r += 0.05) {
        const k = pickTuft(r, cur)
        expect(k).not.toBe(cur)
        expect(k).toBeGreaterThanOrEqual(0)
        expect(k).toBeLessThan(TUFTS.length)
      }
  })

  it('Regenplatz: Kopf zum Schirm, Drehpunkt nicht im Stock', () => {
    const p = shelterPose()
    expect(d(p, UMBRELLA)).toBeGreaterThan(0.6)
    expect(d(p, UMBRELLA)).toBeLessThan(1)
    expect(Math.abs(wrapAngle(p.heading - headingTo(p, UMBRELLA)))).toBeLessThan(0.5)
  })

  it('clampToWalk und turnToward', () => {
    const far = clampToWalk({ x: 10, z: 0 })
    expect(d(far, WALK_CENTER)).toBeCloseTo(WALK_RADIUS)
    expect(turnToward(0, 1, 0.3)).toBeCloseTo(0.3)
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1) // kurzer Weg über ±π (0,28 rad), nicht 6 rad zurück
    expect(turnToward(0, 0.1, 0.3)).toBe(0.1)
  })
})
