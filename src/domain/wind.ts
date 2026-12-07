/**
 * Wind für die ganze Szene: Richtung, Böen und Sturmanteil. Reine Funktionen, damit Insel, Regen, Schnee und
 * Windlinien dieselbe Rechnung benutzen und der Wind überall in dieselbe Richtung und im selben Takt bläst.
 *
 * Richtung in der Szene: Winkel `a` → Vektor (cos a, 0, −sin a). Konvention der Szene: +X = Osten, −Z = Norden.
 */

const DEG = 180 / Math.PI

/**
 * Meteorologische Windrichtung (Grad, **woher** der Wind kommt, 0 = Nord, im Uhrzeigersinn) → Szenenwinkel
 * (Radiant, **wohin** er weht). Beispiel: Westwind (270°) weht nach Osten (+X) → 0.
 */
export function windAngleFromDirection(fromDeg: number): number {
  const toDeg = fromDeg + 180 // wohin, Kompass
  // Kompass → Szene: Nord (0°) = −Z → Winkel 90°, Ost (90°) = +X → 0°
  return ((((90 - toDeg) % 360) + 360) % 360) / DEG
}

/** Einheitsvektor der Windrichtung in der Szene (x, z). */
export function windDir(angle: number): { x: number; z: number } {
  return { x: Math.cos(angle), z: -Math.sin(angle) }
}

/** Kürzester Weg zwischen zwei Winkeln (Radiant) – sonst dreht die Windrichtung bei 350° → 10° fast ganz herum. */
export function lerpAngle(a: number, b: number, t: number): number {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  return a + d * t
}

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** Sturmanteil 0–1: bei leichtem Wind 0, ab etwa halbem Wind steigend, bei vollem Wind 1. */
export function storm(wind: number): number {
  return smoothstep(0.4, 1, wind)
}

/**
 * Böenfaktor zur Zeit `t` (s): um 1 herum. Bei leichtem Wind sanftes Auf und Ab (0,6–1), bei Sturm kommen
 * kräftige, kurze Böen dazu (bis etwa 1,6).
 */
export function gust(t: number, wind: number): number {
  const base = 0.6 + 0.4 * Math.sin(t * 1.7) * Math.sin(t * 0.63)
  const spike = Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 2.3 + 1)) ** 2
  return base + storm(wind) * 0.8 * spike
}
