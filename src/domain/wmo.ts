/**
 * WMO-Wettercodes (wie von Open-Meteo geliefert) → Szenen-Grundwerte und deutsche Satzbausteine.
 * Die Szenenwerte sind Grundintensitäten 0–1; echte Messwerte (mm, %, km/h) verfeinern sie in getSceneState.
 */
export interface WmoScene {
  clouds: number
  rain: number
  snow: number
  fog: number
  thunder: number
}

export type Liquid = 'drizzle' | 'rain'

export interface WmoEntry {
  /** Tagsüber, z. B. „Leichter Regen" */
  text: string
  /** Optionaler Text für die Nacht, z. B. „Klare Nacht" */
  nightText?: string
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

export const WMO: Record<number, WmoEntry> = {
  0: { text: 'Klarer Himmel', nightText: 'Klare Nacht', scene: s(0) },
  1: { text: 'Überwiegend sonnig', nightText: 'Überwiegend klar', scene: s(0.2) },
  2: { text: 'Teils bewölkt', scene: s(0.5) },
  3: { text: 'Bedeckt', scene: s(0.9) },
  45: { text: 'Nebel', scene: s(0.6, 0, 0, 0.8) },
  48: { text: 'Gefrierender Nebel', scene: s(0.6, 0, 0.05, 0.9) },
  51: { text: 'Leichter Nieselregen', scene: s(0.8, 0.15), liquid: 'drizzle' },
  53: { text: 'Nieselregen', scene: s(0.85, 0.25), liquid: 'drizzle' },
  55: { text: 'Dichter Nieselregen', scene: s(0.9, 0.35), liquid: 'drizzle' },
  56: { text: 'Gefrierender Niesel', scene: s(0.85, 0.2, 0.05), liquid: 'drizzle' },
  57: { text: 'Starker gefrierender Niesel', scene: s(0.9, 0.35, 0.1), liquid: 'drizzle' },
  61: { text: 'Leichter Regen', scene: s(0.85, 0.35), liquid: 'rain' },
  63: { text: 'Regen', scene: s(0.9, 0.6), liquid: 'rain' },
  65: { text: 'Starker Regen', scene: s(1, 0.9), liquid: 'rain' },
  66: { text: 'Gefrierender Regen', scene: s(0.9, 0.45, 0.1), liquid: 'rain' },
  67: { text: 'Starker gefrierender Regen', scene: s(1, 0.8, 0.15), liquid: 'rain' },
  71: { text: 'Leichter Schneefall', scene: s(0.85, 0, 0.35) },
  73: { text: 'Schneefall', scene: s(0.9, 0, 0.6) },
  75: { text: 'Starker Schneefall', scene: s(1, 0, 0.9) },
  77: { text: 'Schneegriesel', scene: s(0.85, 0, 0.3) },
  80: { text: 'Leichte Regenschauer', scene: s(0.6, 0.35), liquid: 'rain' },
  81: { text: 'Regenschauer', scene: s(0.7, 0.6), liquid: 'rain' },
  82: { text: 'Heftige Regenschauer', scene: s(0.85, 0.95), liquid: 'rain' },
  85: { text: 'Leichte Schneeschauer', scene: s(0.65, 0, 0.35) },
  86: { text: 'Starke Schneeschauer', scene: s(0.85, 0, 0.8) },
  95: { text: 'Gewitter', scene: s(1, 0.7, 0, 0, 0.7), liquid: 'rain' },
  96: { text: 'Gewitter mit Hagel', scene: s(1, 0.75, 0.1, 0, 0.85), liquid: 'rain' },
  99: { text: 'Schweres Gewitter mit Hagel', scene: s(1, 0.95, 0.15, 0, 1), liquid: 'rain' },
}

const UNKNOWN: WmoEntry = { text: 'Wetter unbekannt', scene: s(0.3) }

export function wmoEntry(code: number): WmoEntry {
  return WMO[code] ?? UNKNOWN
}

/** Deutscher Satzbaustein für einen Code, abhängig von Tag/Nacht. */
export function describeWeather(code: number, isDay = true): string {
  const e = wmoEntry(code)
  return !isDay && e.nightText ? e.nightText : e.text
}
