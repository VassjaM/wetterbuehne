import { fogFade, rainNearby } from './rainbow'
import { getSceneState, type SceneState } from './sceneState'
import { describeWeather, WMO } from './wmo'
import { de, type Messages } from '../i18n/de'

/**
 * Entwicklermodus (Einstellungen): simuliertes Wetter + Uhrzeit → Szenenzustand.
 * Rechnet genauso wie das Leva-Testpult, damit beide dasselbe zeigen.
 */
export interface DevControls {
  /** Simulation aktiv – sonst zeigt die Szene das echte Wetter. */
  active: boolean
  code: number
  /** Uhrzeit 0–24 (Viertelstunden) */
  hour: number
  /** Grad, woher der Wind kommt */
  windDirection: number
  /** Regler unten überschreiben die Werte aus dem Wettercode. */
  manual: boolean
  rain: number
  snow: number
  clouds: number
  wind: number
  fog: number
  thunder: number
  sunshine: number
  rainbow: number
  /** Regen vorbei vor … Minuten (0 = regnet noch) – zum Prüfen des Regenbogen-Nachlaufs. */
  rainAgo: number
  /** Zeitraffer: Uhrzeit läuft automatisch weiter. */
  timelapse: boolean
}

export const DEV_DEFAULTS: DevControls = {
  active: true,
  code: 0,
  hour: 13,
  windDirection: 240,
  manual: false,
  rain: 0,
  snow: 0,
  clouds: 0,
  wind: 0.2,
  fog: 0,
  thunder: 0,
  sunshine: 1,
  rainbow: 0,
  rainAgo: 0,
  timelapse: false,
}

export const MANUAL_KEYS = [
  'rain',
  'snow',
  'clouds',
  'wind',
  'fog',
  'thunder',
  'sunshine',
  'rainbow',
] as const
export type ManualKey = (typeof MANUAL_KEYS)[number]

/**
 * Eigene Wetterlage nur fürs Testen (kein WMO-Code): leichte Regenschauer (80) mit Sonnenlücken – klassisches
 * Regenbogenwetter. Die Physik gilt trotzdem: nachts und bei Sonne über 42° kein Bogen.
 */
export const DEV_RAINBOW = -1
const RAINBOW_BASE_CODE = 80
/** Wettercode, wenn der Regen vorbei ist: teils bewölkt, Sonne kommt heraus. */
const AFTER_RAIN_CODE = 2

/** Alle wählbaren Wetterlagen: bekannte WMO-Codes aufsteigend, am Ende die Test-Wetterlage „Regenbogen". */
export const DEV_WEATHER_CODES: number[] = [
  ...Object.keys(WMO)
    .map(Number)
    .sort((a, b) => a - b),
  DEV_RAINBOW,
]

/** Die Wetterlagen mit Text in der Sprache `m` (Standard Deutsch). */
export function devWeatherOptions(m: Messages = de): { code: number; label: string }[] {
  return DEV_WEATHER_CODES.map((code) => ({
    code,
    label: code === DEV_RAINBOW ? m.dev.rainbowOption : describeWeather(code, true, m),
  }))
}

/** 13.25 → „13:15", 24 → „24:00". */
export function formatDevHour(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Nächste Zeitraffer-Stufe: Viertelstunde weiter, nach 24 wieder 0. */
export function nextDevHour(hour: number, step = 0.25): number {
  const n = hour + step
  return n >= 24 ? 0 : n
}

/** Uhrzeit (0–24) auf das Datum `base` setzen, ohne `base` zu verändern. */
export function dateAtHour(base: Date, hour: number): Date {
  const d = new Date(base)
  const h = Math.min(24, Math.max(0, hour))
  d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0)
  return d
}

export function devSceneState(c: DevControls, place: { lat: number; lon: number }, base: Date): SceneState {
  const rainbowMode = c.code === DEV_RAINBOW
  const code = rainbowMode ? RAINBOW_BASE_CODE : c.code
  const entry = WMO[code] ?? WMO[0]!
  const date = dateAtHour(base, c.hour)
  // „Regen vorbei vor …": nur bei der Wetterlage Regenbogen (der Regler ist sonst ausgeblendet). Am Ort regnet es
  // nicht mehr, die Sonne kommt heraus – die Tropfen in Sichtweite rechnet dieselbe Funktion wie bei echten Daten,
  // aus künstlichen 15-Minuten-Werten.
  const after = rainbowMode && c.rainAgo > 0 && entry.liquid !== undefined
  const lastWet = new Date(date.getTime() - c.rainAgo * 60_000)
  const sceneCode = after ? AFTER_RAIN_CODE : code
  const sceneEntry = WMO[sceneCode]!
  const s = getSceneState(
    {
      weatherCode: sceneCode,
      // Regenbogen-Lage und nach dem Regen: lockere Wolken, damit die Sonne durchkommt
      cloudCover: rainbowMode || after ? 50 : sceneEntry.scene.clouds * 100,
      precipitation: sceneEntry.scene.rain * 4,
      snowfall: sceneEntry.scene.snow * 2,
      windSpeed: c.manual ? c.wind * 50 : 10,
      windGusts: 0,
      windDirection: c.windDirection,
      lat: place.lat,
      lon: place.lon,
      // Keine Strahlungsdaten: Sonnenschein wird aus Wolken, Niederschlag und Tageslicht geschätzt.
      ...(after && {
        rainNearby: rainNearby([{ time: lastWet, rain: 1 }], date, 0),
        liquid: entry.liquid,
      }),
    },
    date,
  )
  if (!c.manual) return s
  return {
    ...s,
    rain: c.rain,
    snow: c.snow,
    clouds: c.clouds,
    wind: c.wind,
    fog: c.fog,
    thunder: c.thunder,
    sunshine: c.sunshine,
    // Regler = Stärke ohne Nebel; Nebel dämpft wie bei echten Daten (rainbowAmount)
    rainbow: c.rainbow * fogFade(c.fog),
  }
}
