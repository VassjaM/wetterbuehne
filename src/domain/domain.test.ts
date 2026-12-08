import { describe, expect, it } from 'vitest'
import { describeWeather, wmoEntry, WMO } from './wmo'
import { compass, formatClock, formatHour, nextHours, roundTemp, windWord } from './format'
import { getSceneState, lerpSceneState, type SceneInput } from './sceneState'
import { mix } from './color'

const KOELN = { lat: 50.94, lon: 6.96 }
const base: SceneInput = {
  weatherCode: 0,
  cloudCover: 0,
  precipitation: 0,
  snowfall: 0,
  windSpeed: 5,
  windGusts: 10,
  windDirection: 270,
  ...KOELN,
}
// 21. Juni, 13:30 MESZ = 11:30 UTC → Sonne hoch über Köln
const NOON = new Date('2026-06-21T11:30:00Z')
// 21. Dezember, Mitternacht MEZ
const MIDNIGHT = new Date('2026-12-20T23:00:00Z')

describe('wmo', () => {
  it('hat für jeden Code einen deutschen Text', () => {
    for (const [code, e] of Object.entries(WMO)) {
      expect(describeWeather(Number(code)), `Code ${code}`).not.toBe('Wetter unbekannt')
      expect(e.scene.clouds).toBeGreaterThanOrEqual(0)
    }
  })
  it('unterscheidet Tag und Nacht', () => {
    expect(describeWeather(0, true)).toBe('Klarer Himmel')
    expect(describeWeather(0, false)).toBe('Klare Nacht')
    expect(describeWeather(63, false)).toBe('Regen')
  })
  it('liefert für unbekannte Codes einen Ersatz', () => {
    expect(describeWeather(1234)).toBe('Wetter unbekannt')
    expect(wmoEntry(1234).scene.clouds).toBeGreaterThan(0)
  })
})

describe('format', () => {
  it('rechnet Einheiten um und vermeidet −0', () => {
    expect(roundTemp(20, 'c')).toBe(20)
    expect(roundTemp(20, 'f')).toBe(68)
    expect(Object.is(roundTemp(-0.3, 'c'), 0)).toBe(true)
  })
  it('wandelt Windrichtungen um', () => {
    expect(compass(0)).toBe('N')
    expect(compass(359)).toBe('N')
    expect(compass(225)).toBe('SW')
    expect(compass(-90)).toBe('W')
  })
  it('beschreibt Windstärken', () => {
    expect(windWord(0)).toBe('Windstill')
    expect(windWord(40)).toBe('Frischer Wind')
  })
  it('formatiert Uhrzeiten in der Ortszeitzone', () => {
    expect(formatClock(new Date('2026-06-21T03:15:00Z'), 'Europe/Berlin')).toBe('05:15')
  })
  it('wählt die nächsten Stunden ab der laufenden Stunde', () => {
    const hourly = Array.from({ length: 24 }, (_, i) => ({
      time: new Date(Date.UTC(2026, 5, 21, i)),
      temperature: i,
      precipitationProbability: 0,
      precipitation: 0,
      weatherCode: 0,
      windSpeed: 0,
      isDay: true,
    }))
    const r = nextHours(hourly, new Date(Date.UTC(2026, 5, 21, 10, 30)), 3)
    expect(r.map((h) => h.temperature)).toEqual([10, 11, 12])
  })
})

describe('getSceneState', () => {
  it('klarer Mittag: hell, keine Niederschläge, dunkle Schrift', () => {
    const s = getSceneState(base, NOON)
    expect(s.daylight).toBe(1)
    expect(s.sunElevation).toBeGreaterThan(0.9)
    expect(s.rain).toBe(0)
    expect(s.snow).toBe(0)
    expect(s.clouds).toBe(0)
    expect(s.textTone).toBe('dark')
  })
  it('Sonnenwinkel in Radiant, Mittag ≈ Süden, Abend im Westen', () => {
    const noon = getSceneState(base, NOON)
    // Köln am 21. Juni: Höchststand ≈ 62°
    expect(noon.sunAltitude).toBeGreaterThan(1.0)
    expect(noon.sunAltitude).toBeLessThan(Math.PI / 2)
    expect(Math.abs(noon.sunAzimuth)).toBeLessThan(0.35)
    const evening = getSceneState(base, new Date('2026-06-21T18:00:00Z'))
    expect(evening.sunAzimuth).toBeGreaterThan(1) // westlich → positiv
    expect(getSceneState(base, MIDNIGHT).sunAltitude).toBeLessThan(0)
  })
  it('Dämmerung um Sonnenuntergang', () => {
    // Köln 21. Juni Sonnenuntergang ≈ 21:52 MESZ = 19:52 UTC
    const s = getSceneState(base, new Date('2026-06-21T19:50:00Z'))
    expect(s.twilight).toBeGreaterThan(0.7)
    expect(s.daylight).toBeGreaterThan(0.2)
    expect(s.daylight).toBeLessThan(0.8)
  })
  it('Mitternacht: Nacht, helle Schrift', () => {
    const s = getSceneState(base, MIDNIGHT)
    expect(s.daylight).toBe(0)
    expect(s.sunElevation).toBe(0)
    expect(s.textTone).toBe('light')
  })
  it('Code 63 (Regen) tagsüber: Regen ≈ 0.6, bewölkt', () => {
    const s = getSceneState({ ...base, weatherCode: 63, cloudCover: 95, precipitation: 1.2 }, NOON)
    expect(s.rain).toBeCloseTo(0.6, 1)
    expect(s.clouds).toBeGreaterThan(0.9)
    expect(s.snow).toBe(0)
  })
  it('starker gemessener Niederschlag hebt die Regenintensität an', () => {
    const s = getSceneState({ ...base, weatherCode: 61, precipitation: 6 }, NOON)
    expect(s.rain).toBe(1)
  })
  it('Code 71 → Schnee, kein Regen', () => {
    const s = getSceneState({ ...base, weatherCode: 71 }, NOON)
    expect(s.snow).toBeGreaterThan(0)
    expect(s.rain).toBe(0)
  })
  it('Nebel und Gewitter werden durchgereicht', () => {
    expect(getSceneState({ ...base, weatherCode: 45 }, NOON).fog).toBeGreaterThan(0.5)
    expect(getSceneState({ ...base, weatherCode: 99 }, NOON).thunder).toBe(1)
  })
  it('Wind skaliert und ist begrenzt', () => {
    expect(getSceneState({ ...base, windSpeed: 25, windGusts: 0 }, NOON).wind).toBeCloseTo(0.5)
    expect(getSceneState({ ...base, windSpeed: 200, windGusts: 200 }, NOON).wind).toBe(1)
  })
  describe('Sonnenschein & Regenbogen', () => {
    // Köln 21. Juni: Sonne ≈ 15° um 18:00 UTC (Regenbogen möglich), ≈ 62° mittags (zu hoch)
    const EVENING = new Date('2026-06-21T18:00:00Z')
    const shower = { ...base, weatherCode: 80, cloudCover: 50, precipitation: 1 }
    it('Sonnenschein aus Direktstrahlung, sonst geschätzt', () => {
      expect(getSceneState({ ...base, dni: 400 }, NOON).sunshine).toBe(1)
      expect(getSceneState({ ...base, dni: 0 }, NOON).sunshine).toBe(0)
      expect(getSceneState(base, NOON).sunshine).toBe(1) // klar, ohne Daten
      expect(getSceneState({ ...base, weatherCode: 3, cloudCover: 100 }, NOON).sunshine).toBe(0)
      expect(getSceneState(base, MIDNIGHT).sunshine).toBe(0)
    })
    it('Schauer mit Sonne bei tiefer Sonne → kräftig', () => {
      expect(getSceneState(shower, EVENING).rainbow).toBeGreaterThan(0.6)
      expect(getSceneState({ ...shower, dni: 400 }, EVENING).rainbow).toBeGreaterThan(0.85)
    })
    it('Sonne über 42° (Sommer mittags) → keiner', () => {
      expect(getSceneState({ ...shower, dni: 400 }, NOON).rainbow).toBe(0)
    })
    it('nachts nie', () => {
      expect(getSceneState(shower, MIDNIGHT).rainbow).toBe(0)
    })
    it('Landregen ohne Direktstrahlung → keiner, mit Lücke → ja', () => {
      expect(getSceneState({ ...base, weatherCode: 63, cloudCover: 100, dni: 0 }, EVENING).rainbow).toBe(0)
      expect(
        getSceneState({ ...base, weatherCode: 63, cloudCover: 90, dni: 300 }, EVENING).rainbow,
      ).toBeGreaterThan(0.6)
    })
    it('Niesel blass, Schnee/Nebel/trocken nie', () => {
      const drizzle = getSceneState({ ...base, weatherCode: 53, cloudCover: 60, dni: 300 }, EVENING).rainbow
      expect(drizzle).toBeGreaterThan(0.3)
      expect(drizzle).toBeLessThan(0.6)
      for (const code of [0, 2, 45, 71, 73, 85]) {
        expect(getSceneState({ ...base, weatherCode: code, dni: 300 }, EVENING).rainbow, `Code ${code}`).toBe(
          0,
        )
      }
    })
    it('nach dem Regen: Nachlauf über rainNearby', () => {
      const after = { ...base, weatherCode: 2, cloudCover: 50, dni: 300, liquid: 'rain' as const }
      expect(getSceneState({ ...after, rainNearby: 1 }, EVENING).rainbow).toBeGreaterThan(0.85)
      expect(getSceneState({ ...after, rainNearby: 0 }, EVENING).rainbow).toBe(0)
    })
  })
  it('alle 0–1-Werte bleiben im Bereich', () => {
    for (const code of Object.keys(WMO).map(Number)) {
      const s = getSceneState({ ...base, weatherCode: code, precipitation: 50, snowfall: 50 }, NOON)
      for (const k of [
        'rain',
        'snow',
        'clouds',
        'wind',
        'fog',
        'thunder',
        'sunshine',
        'rainbow',
        'daylight',
        'twilight',
      ] as const) {
        expect(s[k]).toBeGreaterThanOrEqual(0)
        expect(s[k]).toBeLessThanOrEqual(1)
      }
    }
  })
  it('lerpSceneState blendet weich über', () => {
    const a = getSceneState(base, NOON)
    const b = getSceneState({ ...base, weatherCode: 65, precipitation: 8 }, NOON)
    const m = lerpSceneState(a, b, 0.5)
    expect(m.rain).toBeCloseTo(0.5)
    const evening = new Date('2026-06-21T18:00:00Z')
    const dry = getSceneState(base, evening)
    const c = getSceneState({ ...base, weatherCode: 80, cloudCover: 50, dni: 300 }, evening)
    expect(c.rainbow).toBeGreaterThan(0.5)
    expect(lerpSceneState(dry, c, 0.5).rainbow).toBeCloseTo(c.rainbow / 2)
    expect(lerpSceneState(a, b, 0).skyTop).toBe(a.skyTop)
    expect(lerpSceneState(a, b, 1).skyTop).toBe(b.skyTop)
  })
})

describe('color', () => {
  it('mischt Farben', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
  })
})

describe('formatHour', () => {
  it('liefert nur die Stundenzahl, in jeder Sprache', () => {
    const d = new Date('2026-06-21T09:00:00Z')
    for (const loc of ['de-DE', 'fr-FR', 'en-GB', 'ru-RU', 'pl-PL'])
      expect(formatHour(d, 'Europe/Berlin', loc)).toBe('11')
  })
})
