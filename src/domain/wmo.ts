/**
 * WMO-Wettercodes (wie von Open-Meteo geliefert) → Szenen-Grundwerte. Die Texte je Sprache stehen in
 * `src/i18n/<sprache>.ts` (`wmo`, `wmoNight`).
 * Die Szenenwerte sind Grundintensitäten 0–1; echte Messwerte (mm, %, km/h) verfeinern sie in getSceneState.
 */
import { de, type Messages } from '../i18n/de'

export interface WmoScene {
  clouds: number
  rain: number
  snow: number
  fog: number
  thunder: number
}

export type Liquid = 'drizzle' | 'rain'

export interface WmoEntry {
  /**
   * Flüssige Tropfen in der Luft (für den Regenbogen): Niesel = kleine Tropfen → blasser Bogen, Regen = kräftig.
   * Schnee, Graupel und Nebel haben keinen Eintrag (Eis bricht das Licht zu Halos, nicht zu Regenbögen).
   */
  liquid?: Liquid
  scene: WmoScene
}

const s = (clouds: number, rain = 0, snow = 0, fog = 0, thunder = 0): WmoScene => ({
  clouds,
  rain,
  snow,
  fog,
  thunder,
})

// Kommentar = deutscher Text (siehe i18n/de.ts)
export const WMO: Record<number, WmoEntry> = {
  0: { scene: s(0) }, // Klarer Himmel
  1: { scene: s(0.2) }, // Überwiegend sonnig
  2: { scene: s(0.5) }, // Teils bewölkt
  3: { scene: s(0.9) }, // Bedeckt
  45: { scene: s(0.6, 0, 0, 0.8) }, // Nebel
  48: { scene: s(0.6, 0, 0.05, 0.9) }, // Gefrierender Nebel
  51: { scene: s(0.8, 0.15), liquid: 'drizzle' }, // Leichter Nieselregen
  53: { scene: s(0.85, 0.25), liquid: 'drizzle' }, // Nieselregen
  55: { scene: s(0.9, 0.35), liquid: 'drizzle' }, // Dichter Nieselregen
  56: { scene: s(0.85, 0.2, 0.05), liquid: 'drizzle' }, // Gefrierender Niesel
  57: { scene: s(0.9, 0.35, 0.1), liquid: 'drizzle' }, // Starker gefrierender Niesel
  61: { scene: s(0.85, 0.35), liquid: 'rain' }, // Leichter Regen
  63: { scene: s(0.9, 0.6), liquid: 'rain' }, // Regen
  65: { scene: s(1, 0.9), liquid: 'rain' }, // Starker Regen
  66: { scene: s(0.9, 0.45, 0.1), liquid: 'rain' }, // Gefrierender Regen
  67: { scene: s(1, 0.8, 0.15), liquid: 'rain' }, // Starker gefrierender Regen
  71: { scene: s(0.85, 0, 0.35) }, // Leichter Schneefall
  73: { scene: s(0.9, 0, 0.6) }, // Schneefall
  75: { scene: s(1, 0, 0.9) }, // Starker Schneefall
  77: { scene: s(0.85, 0, 0.3) }, // Schneegriesel
  80: { scene: s(0.6, 0.35), liquid: 'rain' }, // Leichte Regenschauer
  81: { scene: s(0.7, 0.6), liquid: 'rain' }, // Regenschauer
  82: { scene: s(0.85, 0.95), liquid: 'rain' }, // Heftige Regenschauer
  85: { scene: s(0.65, 0, 0.35) }, // Leichte Schneeschauer
  86: { scene: s(0.85, 0, 0.8) }, // Starke Schneeschauer
  95: { scene: s(1, 0.7, 0, 0, 0.7), liquid: 'rain' }, // Gewitter
  96: { scene: s(1, 0.75, 0.1, 0, 0.85), liquid: 'rain' }, // Gewitter mit Hagel
  99: { scene: s(1, 0.95, 0.15, 0, 1), liquid: 'rain' }, // Schweres Gewitter mit Hagel
}

const UNKNOWN: WmoEntry = { scene: s(0.3) }

export function wmoEntry(code: number): WmoEntry {
  return WMO[code] ?? UNKNOWN
}

/** Satzbaustein für einen Code in der Sprache `m` (Standard Deutsch), abhängig von Tag/Nacht. */
export function describeWeather(code: number, isDay = true, m: Messages = de): string {
  const day = (m.wmo as Record<number, string | undefined>)[code]
  if (!day) return m.wmoUnknown
  const night = (m.wmoNight as Record<number, string | undefined>)[code]
  return !isDay && night ? night : day
}
