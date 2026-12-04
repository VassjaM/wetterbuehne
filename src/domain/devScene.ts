import { getSceneState, type SceneState } from './sceneState'
import { describeWeather, WMO } from './wmo'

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
  timelapse: false,
}

export const MANUAL_KEYS = ['rain', 'snow', 'clouds', 'wind', 'fog', 'thunder'] as const
export type ManualKey = (typeof MANUAL_KEYS)[number]

/** Alle bekannten WMO-Codes mit deutschem Text, aufsteigend. */
export const DEV_WEATHER_OPTIONS: { code: number; label: string }[] = Object.keys(WMO)
  .map(Number)
  .sort((a, b) => a - b)
  .map((code) => ({ code, label: describeWeather(code) }))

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
  const entry = WMO[c.code] ?? WMO[0]!
  const s = getSceneState(
    {
      weatherCode: c.code,
      cloudCover: entry.scene.clouds * 100,
      precipitation: entry.scene.rain * 4,
      snowfall: entry.scene.snow * 2,
      windSpeed: c.manual ? c.wind * 50 : 10,
      windGusts: 0,
      windDirection: c.windDirection,
      lat: place.lat,
      lon: place.lon,
    },
    dateAtHour(base, c.hour),
  )
  if (!c.manual) return s
  return { ...s, rain: c.rain, snow: c.snow, clouds: c.clouds, wind: c.wind, fog: c.fog, thunder: c.thunder }
}
