import { describe, expect, it } from 'vitest'
import { gust, lerpAngle, storm, windAngleFromDirection, windDir } from './wind'

describe('Wind', () => {
  // Szene: +X = Osten, −Z = Norden, +Z = Süden
  it('Windrichtung zeigt, wohin der Wind weht (passend zum Sonnenstand)', () => {
    const west = windDir(windAngleFromDirection(270)) // Westwind weht nach Osten
    expect(west.x).toBeCloseTo(1)
    expect(west.z).toBeCloseTo(0)
    const north = windDir(windAngleFromDirection(0)) // Nordwind weht nach Süden
    expect(north.x).toBeCloseTo(0)
    expect(north.z).toBeCloseTo(1)
    const east = windDir(windAngleFromDirection(90)) // Ostwind weht nach Westen
    expect(east.x).toBeCloseTo(-1)
  })

  it('blendet Winkel über den kürzesten Weg', () => {
    const a = (350 / 180) * Math.PI
    const b = (10 / 180) * Math.PI
    const m = lerpAngle(a, b, 0.5)
    expect(Math.cos(m)).toBeCloseTo(1)
    expect(Math.sin(m)).toBeCloseTo(0)
  })

  it('Sturm erst bei kräftigem Wind, Böen nur bei Sturm stark', () => {
    expect(storm(0.2)).toBe(0)
    expect(storm(1)).toBe(1)
    let calmMax = 0
    let stormMax = 0
    for (let t = 0; t < 60; t += 0.05) {
      calmMax = Math.max(calmMax, gust(t, 0.2))
      stormMax = Math.max(stormMax, gust(t, 1))
    }
    expect(calmMax).toBeLessThanOrEqual(1)
    expect(stormMax).toBeGreaterThan(1.3)
  })
})
