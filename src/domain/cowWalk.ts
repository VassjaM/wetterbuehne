/**
 * Laufwege der Kuh auf der Kuhinsel – reine Geometrie in Welteinheiten (16 Modellpixel = 1), Insel-Koordinaten
 * (+X = Osten, +Z = Süden). Die Positionen müssen zum Modell in tools/build-placeholders.mjs passen
 * (TUFTS, SCHIRM_AT, COW_AT dort in Pixeln).
 *
 * Blickrichtung `heading` wie three.js `rotation.y` eines nach +X gebauten Modells: vorwärts = (cos h, −sin h).
 */

const PX = 1 / 16

export interface Point {
  x: number
  z: number
}
export interface Pose extends Point {
  heading: number
}

/** Grasbüschel (Gras_1…6). */
export const TUFTS: readonly Point[] = [
  [-12, -3],
  [-3, -13],
  [9, 10],
  [-15, 12],
  [9, -7],
  [1, 17],
].map(([x, z]) => ({ x: x! * PX, z: z! * PX }))

/** Fuß des Schirms. */
export const UMBRELLA: Point = { x: 19 * PX, z: -9 * PX }

/** Startplatz der Kuh (Drehpunkt zwischen den Hufen) – seitlich zur Iso-Kamera, gut lesbar. */
export const COW_START: Pose = { x: -2 * PX, z: 3 * PX, heading: Math.PI / 4 }

/** Hier darf der Drehpunkt der Kuh stehen: Kreis in der Inselmitte (Büsche und Schirm liegen außerhalb). */
export const WALK_CENTER: Point = { x: -1 * PX, z: 2 * PX }
export const WALK_RADIUS = 11 * PX

/** Abstand Drehpunkt → Maul beim Grasen. */
export const GRAZE_REACH = 0.55
/** Abstand Drehpunkt → Kopf im Liegen (Kopf unter dem Schirm). */
const SHELTER_REACH = 0.8

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

/** Blickrichtung von `from` nach `to`. */
export function headingTo(from: Point, to: Point): number {
  return Math.atan2(-(to.z - from.z), to.x - from.x)
}

/** Winkel auf (−π, π]. */
export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

/** Punkt in den Laufkreis holen. */
export function clampToWalk(p: Point): Point {
  const d = dist(p, WALK_CENTER)
  if (d <= WALK_RADIUS) return { x: p.x, z: p.z }
  const k = WALK_RADIUS / d
  return { x: WALK_CENTER.x + (p.x - WALK_CENTER.x) * k, z: WALK_CENTER.z + (p.z - WALK_CENTER.z) * k }
}

/** Wo die Kuh stehen muss, um vom Weg aus `from` an Büschel `tuft` zu grasen (Maul am Büschel). */
export function grazePose(tuft: Point, from: Point): Pose {
  let dx = tuft.x - from.x
  let dz = tuft.z - from.z
  const len = Math.hypot(dx, dz)
  if (len < 1e-6) {
    dx = 1
    dz = 0
  } else {
    dx /= len
    dz /= len
  }
  const p = clampToWalk({ x: tuft.x - dx * GRAZE_REACH, z: tuft.z - dz * GRAZE_REACH })
  return { ...p, heading: headingTo(p, tuft) }
}

/** Zufälliges anderes Büschel als `current` (rand ∈ [0, 1)). */
export function pickTuft(rand: number, current: number): number {
  const n = TUFTS.length
  if (current < 0 || current >= n) return Math.min(n - 1, Math.floor(rand * n))
  const k = Math.floor(rand * (n - 1)) % (n - 1)
  return k >= current && current >= 0 ? k + 1 : k
}

/**
 * Platz bei Regen: Kopf unter dem Schirm, knapp neben dem Stock (sonst steckt der Stock in den Hörnern).
 * Der Rumpf bleibt im Regen – das ist der Witz.
 */
export function shelterPose(): Pose {
  const h = headingTo(WALK_CENTER, UMBRELLA)
  const side = { x: Math.sin(h) * 0.22, z: Math.cos(h) * 0.22 } // quer zur Laufrichtung
  const aim = { x: UMBRELLA.x + side.x, z: UMBRELLA.z + side.z }
  const p = { x: aim.x - Math.cos(h) * SHELTER_REACH, z: aim.z + Math.sin(h) * SHELTER_REACH }
  return { ...p, heading: headingTo(p, aim) }
}

/** Schrittweise auf einen Winkel zudrehen (max. `step` Radiant). */
export function turnToward(current: number, target: number, step: number): number {
  const d = wrapAngle(target - current)
  return Math.abs(d) <= step ? target : current + Math.sign(d) * step
}
