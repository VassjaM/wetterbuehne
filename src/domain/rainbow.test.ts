import { describe, expect, it } from 'vitest'
import { fogFade, rainbowAmount, rainNearby, recentLiquid, sunshineFromDni, type RainbowInput } from './rainbow'

const NOW = new Date('2026-06-21T16:00:00Z')
const min = (m: number) => new Date(NOW.getTime() + m * 60_000)
/** Ein 15-Minuten-Wert mit Regen, der zum Zeitpunkt `endMin` (relativ zu NOW) endet. */
const wetUntil = (endMin: number) => [{ time: min(endMin), rain: 0.3 }]

describe('rainNearby', () => {
  it('regnet gerade → 1', () => {
    expect(rainNearby(wetUntil(10), NOW, 0)).toBe(1)
    expect(rainNearby([], NOW, 0.2)).toBe(1)
  })
  it('Nachlauf: voll bis 15 min, dann bis 45 min ausblenden', () => {
    expect(rainNearby(wetUntil(-10), NOW, 0)).toBe(1)
    const half = rainNearby(wetUntil(-30), NOW, 0)
    expect(half).toBeGreaterThan(0.3)
    expect(half).toBeLessThan(0.7)
    expect(rainNearby(wetUntil(-50), NOW, 0)).toBe(0)
  })
  it('nimmt nicht 1–2 Stunden mit', () => {
    expect(rainNearby(wetUntil(-90), NOW, 0)).toBe(0)
  })
  it('ankommender Regen zeigt ihn schwächer', () => {
    // Regen beginnt in 5 min (Intervall endet in 20 min)
    expect(rainNearby(wetUntil(20), NOW, 0)).toBeCloseTo(0.6)
    expect(rainNearby(wetUntil(45), NOW, 0)).toBe(0)
  })
  it('trockene Werte zählen nicht, ohne Daten nur der aktuelle Regen', () => {
    expect(rainNearby([{ time: min(-5), rain: 0 }], NOW, 0)).toBe(0)
    expect(rainNearby([], NOW, 0)).toBe(0)
  })
})

describe('recentLiquid', () => {
  const hourly = (code: number, offsetMin: number) => [{ time: min(offsetMin), weatherCode: code }]
  it('nimmt den aktuellen Code, wenn flüssig', () => {
    expect(recentLiquid(81, [], NOW)).toBe('rain')
    expect(recentLiquid(53, [], NOW)).toBe('drizzle')
  })
  it('sonst die nächste nasse Stunde in ±90 min', () => {
    expect(recentLiquid(2, hourly(81, -60), NOW)).toBe('rain')
    expect(recentLiquid(2, hourly(81, -120), NOW)).toBeNull()
  })
  it('Schnee ist keine Flüssigkeit', () => {
    expect(recentLiquid(73, hourly(71, 0), NOW)).toBeNull()
  })
})

describe('sunshineFromDni', () => {
  it('WMO-Schwelle 120 W/m² = voller Sonnenschein', () => {
    expect(sunshineFromDni(0)).toBe(0)
    expect(sunshineFromDni(120)).toBe(1)
    expect(sunshineFromDni(75)).toBeGreaterThan(0.3)
  })
})

describe('fogFade', () => {
  it('kein Nebel → 1, dichter Nebel → 0', () => {
    expect(fogFade(0)).toBe(1)
    expect(fogFade(0.8)).toBe(0)
    expect(fogFade(0.3)).toBeGreaterThan(0)
    expect(fogFade(0.3)).toBeLessThan(1)
  })
})

describe('rainbowAmount', () => {
  const base: RainbowInput = { rainNearby: 1, liquid: 'rain', sunshine: 1, sunAltDeg: 15, fog: 0, snow: 0 }
  it('Sonne + Regen bei tiefer Sonne → kräftig', () => {
    expect(rainbowAmount(base)).toBeGreaterThan(0.85)
  })
  it('über 42° Sonnenhöhe nie', () => {
    expect(rainbowAmount({ ...base, sunAltDeg: 45 })).toBe(0)
    expect(rainbowAmount({ ...base, sunAltDeg: 60 })).toBe(0)
  })
  it('höhere Sonne → blasser', () => {
    expect(rainbowAmount({ ...base, sunAltDeg: 30 })).toBeLessThan(rainbowAmount(base))
  })
  it('Sonne unter dem Horizont → nie', () => {
    expect(rainbowAmount({ ...base, sunAltDeg: -3 })).toBe(0)
  })
  it('Niesel ist blasser als Regen', () => {
    const d = rainbowAmount({ ...base, liquid: 'drizzle' })
    expect(d).toBeGreaterThan(0.3)
    expect(d).toBeLessThan(rainbowAmount(base))
  })
  it('Nebel dämpft, dichter Nebel → keiner', () => {
    expect(rainbowAmount({ ...base, fog: 0.3 })).toBeLessThan(rainbowAmount(base))
    expect(rainbowAmount({ ...base, fog: 0.3 })).toBeGreaterThan(0)
    expect(rainbowAmount({ ...base, fog: 0.9 })).toBe(0)
  })
  it('ohne Sonne, ohne Tropfen oder bei Schnee keiner', () => {
    expect(rainbowAmount({ ...base, sunshine: 0 })).toBe(0)
    expect(rainbowAmount({ ...base, rainNearby: 0 })).toBe(0)
    expect(rainbowAmount({ ...base, liquid: null })).toBe(0)
    expect(rainbowAmount({ ...base, snow: 1 })).toBe(0)
  })
})
