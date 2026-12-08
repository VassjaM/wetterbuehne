/**
 * Anzeige-Helfer: Temperatur-Einheiten, Uhrzeiten, Himmelsrichtungen, Wind-/UV-Wörter, Niederschlag.
 * Sprache über `locale` (Intl) bzw. `m` (Texte aus src/i18n) – Standard ist Deutsch.
 */
import type { HourlyPoint, TemperatureUnit } from '../data/types'
import { de, type Messages } from '../i18n/de'

export function toUnit(celsius: number, unit: TemperatureUnit): number {
  return unit === 'f' ? (celsius * 9) / 5 + 32 : celsius
}

/** Gerundete Temperatur in der gewünschten Einheit (−0 wird zu 0). */
export function roundTemp(celsius: number, unit: TemperatureUnit): number {
  const r = Math.round(toUnit(celsius, unit))
  return r === 0 ? 0 : r
}

/** Uhrzeit in der Zeitzone des Ortes, z. B. „07:42" (immer 24 h – hält die Reihen schmal und einheitlich). */
export function formatClock(date: Date, timeZone: string, locale = 'de-DE'): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(date)
}

/** Nur die Stunde als Zahl, z. B. „14" (ohne „Uhr"). */
export function formatHour(date: Date, timeZone: string, locale = 'de-DE'): string {
  // Nur der Zahlenteil: Intl hängt je nach Sprache „Uhr", „h" o. Ä. an
  const parts = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(date)
  return parts.find((p) => p.type === 'hour')?.value ?? ''
}

/** Zahl mit höchstens `digits` Nachkommastellen im Format der Sprache (Komma/Punkt). */
export function formatNumber(n: number, digits: number, locale = 'de-DE'): string {
  return n.toLocaleString(locale, { maximumFractionDigits: digits })
}

/** Windrichtung in Grad (woher der Wind kommt) → Himmelsrichtung in der Sprache `m`. */
export function compass(deg: number, m: Messages = de): string {
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8
  return m.compass[i] ?? ''
}

/** Beaufort-artige Worte für die Windstärke in km/h. */
export function windWord(kmh: number, m: Messages = de): string {
  const i = kmh < 2 ? 0 : kmh < 12 ? 1 : kmh < 29 ? 2 : kmh < 50 ? 3 : kmh < 75 ? 4 : 5
  return m.windWords[i] ?? ''
}

export function uvWord(uv: number, m: Messages = de): string {
  const i = uv < 3 ? 0 : uv < 6 ? 1 : uv < 8 ? 2 : uv < 11 ? 3 : 4
  return m.uvWords[i] ?? ''
}

export function formatMm(mm: number, locale = 'de-DE'): string {
  return `${formatNumber(mm, 1, locale)} mm`
}

/** Die nächsten `count` Stunden ab der aktuellen (angefangenen) Stunde. */
export function nextHours(hourly: HourlyPoint[], now: Date, count = 12): HourlyPoint[] {
  const start = now.getTime() - 60 * 60 * 1000
  return hourly.filter((h) => h.time.getTime() > start).slice(0, count)
}
