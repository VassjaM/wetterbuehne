/** Anzeige-Helfer: Temperatur-Einheiten, Uhrzeiten, Himmelsrichtungen, Wind-/UV-Wörter, Niederschlag. */
import type { HourlyPoint, TemperatureUnit } from '../data/types'

export function toUnit(celsius: number, unit: TemperatureUnit): number {
  return unit === 'f' ? (celsius * 9) / 5 + 32 : celsius
}

/** Gerundete Temperatur in der gewünschten Einheit (−0 wird zu 0). */
export function roundTemp(celsius: number, unit: TemperatureUnit): number {
  const r = Math.round(toUnit(celsius, unit))
  return r === 0 ? 0 : r
}

/** Uhrzeit in der Zeitzone des Ortes, z. B. „07:42". */
export function formatClock(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone }).format(date)
}

/** Nur die Stunde, z. B. „14 Uhr". */
export function formatHour(date: Date, timeZone: string): string {
  const h = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(date)
  return `${h} Uhr`
}

const COMPASS = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'] as const

/** Windrichtung in Grad (woher der Wind kommt) → Himmelsrichtung. */
export function compass(deg: number): (typeof COMPASS)[number] {
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8
  return COMPASS[i]!
}

/** Beaufort-artige Worte für die Windstärke in km/h. */
export function windWord(kmh: number): string {
  if (kmh < 2) return 'Windstill'
  if (kmh < 12) return 'Leichte Brise'
  if (kmh < 29) return 'Mäßiger Wind'
  if (kmh < 50) return 'Frischer Wind'
  if (kmh < 75) return 'Stürmisch'
  return 'Sturm'
}

export function uvWord(uv: number): string {
  if (uv < 3) return 'niedrig'
  if (uv < 6) return 'mäßig'
  if (uv < 8) return 'hoch'
  if (uv < 11) return 'sehr hoch'
  return 'extrem'
}

export function formatMm(mm: number): string {
  return `${mm.toLocaleString('de-DE', { maximumFractionDigits: 1 })} mm`
}

/** Die nächsten `count` Stunden ab der aktuellen (angefangenen) Stunde. */
export function nextHours(hourly: HourlyPoint[], now: Date, count = 12): HourlyPoint[] {
  const start = now.getTime() - 60 * 60 * 1000
  return hourly.filter((h) => h.time.getTime() > start).slice(0, count)
}
