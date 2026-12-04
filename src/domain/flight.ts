/**
 * Ortswechsel-Flug der Insel: alte Insel fliegt nach oben aus dem Bild, wartet dort auf die neuen Wetterdaten,
 * dann fällt die neue Insel von oben herein – schnell und sanft auslaufend.
 *
 * Reine Zustandsmaschine ohne Three/React: `stepFlight` liefert pro Frame den Versatz 0–1
 * (0 = an ihrem Platz, 1 = ganz oben aus dem Bild) und ob der Szenenzustand jetzt hart wechseln soll.
 */

/** Dauer Hinausfliegen (s) */
export const FLY_OUT = 0.45
/** Dauer Hereinfallen (s) */
export const FLY_IN = 0.95
/** So lange (s) wartet die Insel oben höchstens auf neue Daten, dann kommt sie trotzdem wieder. */
export const MAX_WAIT = 4

export type FlightPhase = 'idle' | 'out' | 'wait' | 'in'

export interface Flight {
  phase: FlightPhase
  /** Startzeit der Phase (s) */
  t0: number
  /** Versatz, bei dem das Hinausfliegen begann (Neustart mitten im Hereinfallen) */
  from: number
}

export const IDLE: Flight = { phase: 'idle', t0: 0, from: 0 }

/**
 * Kurz Schwung holen (leicht nach unten), dann beschleunigt nach oben. Der Flugweg ist lang (ganzer Bildschirm),
 * deshalb ist `s` klein: s = 0,7 → tiefster Punkt ≈ −1,8 % des Wegs ≈ 25 px auf dem Handy.
 */
export function easeInBack(p: number, s = 0.7): number {
  return p * p * ((s + 1) * p - s)
}

/** Schnell los, lang und sanft auslaufend. */
export function easeOutQuint(p: number): number {
  return 1 - Math.pow(1 - p, 5)
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Aktueller Versatz eines Flugs zur Zeit `now` (ohne Phasenwechsel). */
export function flightOffset(f: Flight, now: number): number {
  switch (f.phase) {
    case 'idle':
      return 0
    case 'out': {
      const p = clamp01((now - f.t0) / FLY_OUT)
      return f.from + (1 - f.from) * easeInBack(p)
    }
    case 'wait':
      return 1
    case 'in':
      return 1 - easeOutQuint(clamp01((now - f.t0) / FLY_IN))
  }
}

/**
 * Neuer Ortswechsel. Fliegt die Insel schon hinaus oder wartet oben, läuft das einfach weiter;
 * fällt sie gerade herein, kehrt sie von ihrer aktuellen Höhe aus um.
 */
export function startFlight(f: Flight, now: number): Flight {
  if (f.phase === 'out' || f.phase === 'wait') return f
  return { phase: 'out', t0: now, from: f.phase === 'in' ? flightOffset(f, now) : 0 }
}

/**
 * Ein Frame. `arrived` = Daten des neuen Orts sind da.
 * `snap` ist genau in dem Frame true, in dem die Insel oben unsichtbar ist und das neue Wetter übernehmen soll.
 */
export function stepFlight(
  f: Flight,
  now: number,
  arrived: boolean,
): { flight: Flight; offset: number; snap: boolean } {
  if (f.phase === 'out' && now - f.t0 >= FLY_OUT) f = { phase: 'wait', t0: f.t0 + FLY_OUT, from: 0 }
  if (f.phase === 'wait' && (arrived || now - f.t0 >= MAX_WAIT)) {
    return { flight: { phase: 'in', t0: now, from: 0 }, offset: 1, snap: true }
  }
  if (f.phase === 'in' && now - f.t0 >= FLY_IN) f = IDLE
  return { flight: f, offset: flightOffset(f, now), snap: false }
}
