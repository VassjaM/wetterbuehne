import type { QuarterHourPoint } from '../data/types'
import { de, type Messages, type PrecipKind } from '../i18n/de'
import { formatClock } from './format'

export interface Nowcast {
  /** z. B. „Regen hört um 14:45 auf" */
  text: string
  /** Niederschlag je 15 Minuten (mm), max. 8 Werte = 2 Stunden */
  bars: number[]
  raining: boolean
}

/** Ab dieser Menge (mm / 15 min) zählt es als Niederschlag. */
const WET = 0.05

/**
 * Kurzvorhersage aus den 15-Minuten-Daten (für Mitteleuropa echt gerechnet).
 * Liefert null, wenn für den Ort keine 15-Minuten-Daten vorliegen. Texte in der Sprache `m` (Standard Deutsch).
 */
export function rainNowcast(
  points: Pick<QuarterHourPoint, 'time' | 'precipitation'>[],
  now: Date,
  timeZone: string,
  kind: PrecipKind = 'rain',
  m: Messages = de,
  locale = 'de-DE',
): Nowcast | null {
  const start = now.getTime() - 15 * 60 * 1000
  const next = points.filter((p) => p.time.getTime() > start).slice(0, 8)
  if (next.length === 0) return null
  const bars = next.map((p) => p.precipitation)
  const raining = (next[0]?.precipitation ?? 0) >= WET
  const clock = (d: Date) => formatClock(d, timeZone, locale)

  if (raining) {
    const stop = next.find((p) => p.precipitation < WET)
    return { raining, bars, text: stop ? m.precipStops(kind, clock(stop.time)) : m.precipLasts(kind) }
  }
  const begin = next.find((p) => p.precipitation >= WET)
  return { raining, bars, text: begin ? m.precipFrom(kind, clock(begin.time)) : m.precipNone(kind) }
}

/** Länger passt „Heute" nicht in die Pille der 7-Tage-Reihe (mobil ~46 px je Tag) – dann steht dort der Wochentag. */
export const TODAY_MAX = 5

/**
 * „HEUTE", „SA", „SO" … für die 7-Tage-Reihe. Wochentage höchstens 3 Zeichen (pt: „quarta" → „qua"), damit sieben
 * Tage in jeder Sprache nebeneinander passen.
 */
export function dayLabel(
  date: Date,
  index: number,
  timeZone: string,
  m: Messages = de,
  locale = 'de-DE',
): string {
  if (index === 0 && m.today.length <= TODAY_MAX) return m.today
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone }).format(date).replace('.', '')
  return short.slice(0, 3)
}
