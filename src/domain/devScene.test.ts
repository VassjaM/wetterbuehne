import { describe, expect, it } from 'vitest'
import {
  dateAtHour,
  DEV_DEFAULTS,
  DEV_WEATHER_OPTIONS,
  devSceneState,
  formatDevHour,
  nextDevHour,
} from './devScene'
import { WMO } from './wmo'

const KOELN = { lat: 50.9375, lon: 6.9603 }
const BASE = new Date(2026, 5, 21, 9, 0, 0)

describe('devScene', () => {
  it('listet alle WMO-Codes sortiert mit Text', () => {
    expect(DEV_WEATHER_OPTIONS).toHaveLength(Object.keys(WMO).length)
    expect(DEV_WEATHER_OPTIONS[0]).toEqual({ code: 0, label: 'Klarer Himmel' })
    const codes = DEV_WEATHER_OPTIONS.map((o) => o.code)
    expect([...codes].sort((a, b) => a - b)).toEqual(codes)
  })

  it('formatiert Uhrzeiten', () => {
    expect(formatDevHour(0)).toBe('00:00')
    expect(formatDevHour(13.25)).toBe('13:15')
    expect(formatDevHour(24)).toBe('24:00')
  })

  it('Zeitraffer läuft über Mitternacht', () => {
    expect(nextDevHour(12)).toBe(12.25)
    expect(nextDevHour(23.75)).toBe(0)
  })

  it('setzt die Uhrzeit, ohne das Basisdatum zu ändern', () => {
    const d = dateAtHour(BASE, 22.5)
    expect(d.getHours()).toBe(22)
    expect(d.getMinutes()).toBe(30)
    expect(BASE.getHours()).toBe(9)
  })

  it('Mittag ist Tag, Mitternacht ist Nacht', () => {
    const noon = devSceneState({ ...DEV_DEFAULTS, hour: 13 }, KOELN, BASE)
    const night = devSceneState({ ...DEV_DEFAULTS, hour: 0 }, KOELN, BASE)
    expect(noon.daylight).toBeGreaterThan(0.9)
    expect(night.daylight).toBeLessThan(0.1)
  })

  it('Wettercode bestimmt Regen/Schnee/Gewitter', () => {
    expect(devSceneState({ ...DEV_DEFAULTS, code: 65 }, KOELN, BASE).rain).toBeGreaterThan(0.5)
    expect(devSceneState({ ...DEV_DEFAULTS, code: 75 }, KOELN, BASE).snow).toBeGreaterThan(0.5)
    expect(devSceneState({ ...DEV_DEFAULTS, code: 99 }, KOELN, BASE).thunder).toBeGreaterThan(0.5)
    expect(devSceneState({ ...DEV_DEFAULTS, code: 0 }, KOELN, BASE).rain).toBe(0)
  })

  it('manuelle Regler überschreiben die Codewerte', () => {
    const s = devSceneState(
      {
        ...DEV_DEFAULTS,
        code: 0,
        manual: true,
        rain: 0.4,
        snow: 0.3,
        clouds: 0.7,
        wind: 0.9,
        fog: 0.2,
        thunder: 0.6,
      },
      KOELN,
      BASE,
    )
    expect(s).toMatchObject({ rain: 0.4, snow: 0.3, clouds: 0.7, wind: 0.9, fog: 0.2, thunder: 0.6 })
  })
})
