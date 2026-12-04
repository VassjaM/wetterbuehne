import { describe, expect, it } from 'vitest'
import { dayLabel, rainNowcast } from './nowcast'

const TZ = 'Europe/Berlin'
// 2. Dezember 2026, 14:00 MEZ = 13:00 UTC
const NOW = new Date('2026-12-02T13:00:00Z')
const series = (values: number[]) =>
  values.map((precipitation, i) => ({ time: new Date(NOW.getTime() + i * 15 * 60 * 1000), precipitation }))

describe('rainNowcast', () => {
  it('meldet, wann laufender Regen aufhört', () => {
    const r = rainNowcast(series([0.4, 0.3, 0.2, 0, 0, 0, 0, 0]), NOW, TZ)
    expect(r?.raining).toBe(true)
    expect(r?.text).toBe('Regen hört um 14:45 auf')
    expect(r?.bars).toHaveLength(8)
  })
  it('meldet anhaltenden Regen', () => {
    expect(rainNowcast(series([0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3]), NOW, TZ)?.text).toBe(
      'Regen hält mindestens 2 Stunden an',
    )
  })
  it('meldet, wann Regen beginnt', () => {
    expect(rainNowcast(series([0, 0, 0, 0, 0.2, 0.5]), NOW, TZ)?.text).toBe('Regen ab etwa 15:00')
  })
  it('meldet trockene zwei Stunden', () => {
    const r = rainNowcast(series([0, 0, 0.01, 0, 0, 0, 0, 0]), NOW, TZ)
    expect(r?.raining).toBe(false)
    expect(r?.text).toBe('Kein Regen in den nächsten 2 Stunden')
  })
  it('kann Schnee sagen', () => {
    expect(rainNowcast(series([0.2, 0]), NOW, TZ, 'Schnee')?.text).toBe('Schnee hört um 14:15 auf')
  })
  it('ignoriert Vergangenes und liefert null ohne Daten', () => {
    const old = series([1, 1]).map((p) => ({ ...p, time: new Date(p.time.getTime() - 3 * 3600_000) }))
    expect(rainNowcast(old, NOW, TZ)).toBeNull()
    expect(rainNowcast([], NOW, TZ)).toBeNull()
  })
})

describe('dayLabel', () => {
  it('heute und Wochentage', () => {
    expect(dayLabel(NOW, 0, TZ)).toBe('Heute')
    expect(dayLabel(new Date('2026-12-05T12:00:00Z'), 3, TZ)).toBe('Sa')
  })
})
