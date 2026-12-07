import type { QuarterHourPoint } from '../data/types'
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
 * Liefert null, wenn für den Ort keine 15-Minuten-Daten vorliegen.
 */
export function rainNowcast(
  points: Pick<QuarterHourPoint, 'time' | 'precipitation'>[],
  now: Date,
  timeZone: string,
  kind: 'Regen' | 'Schnee' = 'Regen',
): Nowcast | null {
  const start = now.getTime() - 15 * 60 * 1000
  const next = points.filter((p) => p.time.getTime() > start).slice(0, 8)
  if (next.length === 0) return null
  const bars = next.map((p) => p.precipitation)
  const raining = (next[0]?.precipitation ?? 0) >= WET

  if (raining) {
    const stop = next.find((p) => p.precipitation < WET)
    return {
      raining,
      bars,
      text: stop
        ? `${kind} hört um ${formatClock(stop.time, timeZone)} auf`
        : `${kind} hält mindestens 2 Stunden an`,
    }
  }
  const begin = next.find((p) => p.precipitation >= WET)
  return {
    raining,
    bars,
    text: begin
      ? `${kind} ab etwa ${formatClock(begin.time, timeZone)}`
      : `Kein ${kind} in den nächsten 2 Stunden`,
  }
}

/** „HEUTE", „SA", „SO" … für die 7-Tage-Reihe. */
export function dayLabel(date: Date, index: number, timeZone: string): string {
  if (index === 0) return 'Heute'
  return new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone }).format(date).replace('.', '')
}
