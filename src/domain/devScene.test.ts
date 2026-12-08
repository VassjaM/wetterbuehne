import { describe, expect, it } from 'vitest'
import {
  dateAtHour,
  DEV_DEFAULTS,
  DEV_RAINBOW,
  devWeatherOptions,
  devSceneState,
  formatDevHour,
  nextDevHour,
} from './devScene'
import { WMO } from './wmo'

const KOELN = { lat: 50.9375, lon: 6.9603 }
const BASE = new Date(2026, 5, 21, 9, 0, 0)
/** Ortszeit-Stunde (Zeitzone des Testrechners) eines festen UTC-Zeitpunkts – Tests laufen so auch in CI (UTC). */
const localHour = (iso: string) => {
  const d = new Date(iso)
  return d.getHours() + d.getMinutes() / 60
}
// Köln, 21. Juni: 18:00 UTC Sonne ≈ 15° (Regenbogen möglich), 11:30 UTC ≈ 62° (zu hoch), 23:00 UTC Nacht
const EVENING = localHour('2026-06-21T18:00:00Z')
const NOON = localHour('2026-06-21T11:30:00Z')
const NIGHT = localHour('2026-06-21T23:00:00Z')

describe('devScene', () => {
  it('listet alle WMO-Codes sortiert mit Text, dazu die Wetterlage Regenbogen', () => {
    expect(devWeatherOptions()).toHaveLength(Object.keys(WMO).length + 1)
    expect(devWeatherOptions()[0]).toEqual({ code: 0, label: 'Klarer Himmel' })
    expect(devWeatherOptions().at(-1)?.label).toBe('Regenbogen (Sonne + Regen)')
    const codes = devWeatherOptions()
      .map((o) => o.code)
      .filter((c) => c !== DEV_RAINBOW)
    expect([...codes].sort((a, b) => a - b)).toEqual(codes)
    expect(devWeatherOptions().at(-1)?.code).toBe(DEV_RAINBOW)
  })

  it('Wetterlage Regenbogen: abends kräftig, mittags im Sommer (> 42°) und nachts keiner', () => {
    const evening = devSceneState({ ...DEV_DEFAULTS, code: DEV_RAINBOW, hour: EVENING }, KOELN, BASE)
    expect(evening.rainbow).toBeGreaterThan(0.6)
    expect(evening.rain).toBeGreaterThan(0.3)
    expect(devSceneState({ ...DEV_DEFAULTS, code: DEV_RAINBOW, hour: NOON }, KOELN, BASE).rainbow).toBe(0)
    expect(devSceneState({ ...DEV_DEFAULTS, code: DEV_RAINBOW, hour: NIGHT }, KOELN, BASE).rainbow).toBe(0)
  })

  it('„Regen vorbei vor": kein Regen mehr, Regenbogen blendet über 45 min aus', () => {
    const at = (rainAgo: number) =>
      devSceneState({ ...DEV_DEFAULTS, code: DEV_RAINBOW, hour: EVENING, rainAgo }, KOELN, BASE)
    expect(at(10).rain).toBe(0)
    expect(at(10).rainbow).toBeGreaterThan(0.6)
    expect(at(30).rainbow).toBeLessThan(at(10).rainbow)
    expect(at(30).rainbow).toBeGreaterThan(0)
    expect(at(50).rainbow).toBe(0)
    // Bei anderen Wetterlagen wirkt der (dort ausgeblendete) Regler nicht
    expect(
      devSceneState({ ...DEV_DEFAULTS, code: 81, hour: EVENING, rainAgo: 10 }, KOELN, BASE).rain,
    ).toBeGreaterThan(0)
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
        sunshine: 0.3,
        rainbow: 0.8,
      },
      KOELN,
      BASE,
    )
    expect(s).toMatchObject({
      rain: 0.4,
      snow: 0.3,
      clouds: 0.7,
      wind: 0.9,
      fog: 0.2,
      thunder: 0.6,
      sunshine: 0.3,
    })
    // Nebel 0.2 dämpft den Regenbogen-Regler
    expect(s.rainbow).toBeGreaterThan(0)
    expect(s.rainbow).toBeLessThan(0.8)
  })

  it('manuell: Nebel dreht den Regenbogen herunter, dichter Nebel blendet ihn aus', () => {
    const at = (fog: number) =>
      devSceneState(
        { ...DEV_DEFAULTS, code: DEV_RAINBOW, hour: EVENING, manual: true, rainbow: 0.8, fog },
        KOELN,
        BASE,
      ).rainbow
    expect(at(0)).toBe(0.8)
    expect(at(0.4)).toBeGreaterThan(0)
    expect(at(0.4)).toBeLessThan(0.8)
    expect(at(0.9)).toBe(0)
  })
})
