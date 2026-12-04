import { describe, expect, it } from 'vitest'
import { temperatureWeight } from './typography'

const ruhig = { wind: 0, fog: 0, thunder: 0 }

describe('temperatureWeight', () => {
  it('liegt bei mildem, ruhigem Wetter beim Grundgewicht', () => {
    expect(temperatureWeight(12, ruhig)).toBe(560)
  })

  it('wird bei Hitze und Gewitter kräftiger, bei Nebel leichter', () => {
    expect(temperatureWeight(35, ruhig)).toBeGreaterThan(560)
    expect(temperatureWeight(12, { ...ruhig, thunder: 1 })).toBeGreaterThan(560)
    expect(temperatureWeight(12, { ...ruhig, fog: 1 })).toBeLessThan(560)
  })

  it('bleibt im Bereich der Oswald-Schrift (400–700)', () => {
    expect(temperatureWeight(45, { wind: 1, fog: 0, thunder: 1 })).toBe(700)
    expect(temperatureWeight(-30, { wind: 0, fog: 1, thunder: 0 })).toBe(400)
  })
})
