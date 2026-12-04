/*
 * Gemeinsame Bausteine für Low-Poly-Icons (Anklang an PS1, aber ohne Pixeltreppen):
 * kantige Polygone + Facetten, Licht von links oben. Grundform in currentColor/Farbe, Facetten als leichte
 * Weiß- (Licht) bzw. Schwarz-Überlagerung (Schatten) – wirkt auf hellen und dunklen Flächen.
 */

export type Pt = [number, number]
export interface Facet {
  pts: Pt[]
  /** Flächennormale in der Bildebene – bestimmt hell/dunkel */
  n: Pt
}

export const LIGHT: Pt = [-Math.SQRT1_2, -Math.SQRT1_2] // von links oben
export const TAU = Math.PI * 2

export const path = (pts: Pt[]) => `M${pts.map(([x, y]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`).join('L')}Z`
export const polar = (cx: number, cy: number, r: number, a: number): Pt => [
  cx + Math.cos(a) * r,
  cy + Math.sin(a) * r,
]
export const ring = (cx: number, cy: number, r: number, n: number, rot = 0) =>
  Array.from({ length: n }, (_, i) => polar(cx, cy, r, rot + (i / n) * TAU))
export const norm = ([x, y]: Pt): Pt => {
  const l = Math.hypot(x, y) || 1
  return [x / l, y / l]
}

/** Ring als Band aus Facetten: äußere Hälfte zeigt nach außen, innere nach innen (wie eine Fase). */
export function bevelRing(cx: number, cy: number, rOut: number, rIn: number, n: number, rot = 0): Facet[] {
  const rMid = (rOut + rIn) / 2
  const o = ring(cx, cy, rOut, n, rot)
  const m = ring(cx, cy, rMid, n, rot)
  const i = ring(cx, cy, rIn, n, rot)
  const out: Facet[] = []
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n
    const a = rot + ((k + 0.5) / n) * TAU
    const dir: Pt = [Math.cos(a), Math.sin(a)]
    out.push({ pts: [o[k]!, o[k1]!, m[k1]!, m[k]!], n: dir })
    out.push({ pts: [m[k]!, m[k1]!, i[k1]!, i[k]!], n: [-dir[0], -dir[1]] })
  }
  return out
}

/** Facettierte Kugel (Vieleck, Dreiecke zur Mitte – wie eine flach schattierte Low-Poly-Kugel). */
export function dome(
  cx: number,
  cy: number,
  r: number,
  n = 9,
  rot = -Math.PI / 2,
): { base: Pt[]; facets: Facet[] } {
  const base = ring(cx, cy, r, n, rot)
  // Kuppe leicht zum Licht versetzt → Lichtseite kleiner und heller, wie bei einer Kugel
  const peak: Pt = [cx - r * 0.22, cy - r * 0.22]
  const facets = base.map((p, k) => {
    const a = rot + ((k + 0.5) / n) * TAU
    return { pts: [peak, p, base[(k + 1) % n]!], n: [Math.cos(a), Math.sin(a)] as Pt }
  })
  return { base, facets }
}

/** Balken von a nach b, längs geteilt in zwei Facetten (Grat in der Mitte), Enden abgeschrägt. */
export function bar(a: Pt, b: Pt, w: number, bevel = 0.35): { base: Pt[]; facets: Facet[] } {
  const d = norm([b[0] - a[0], b[1] - a[1]])
  const n: Pt = [-d[1], d[0]]
  const h = w / 2
  const c = w * bevel
  const at = (p: Pt, along: number, side: number): Pt => [
    p[0] + d[0] * along + n[0] * side,
    p[1] + d[1] * along + n[1] * side,
  ]
  const base = [
    at(a, 0, h - c),
    at(a, c, h),
    at(b, -c, h),
    at(b, 0, h - c),
    at(b, 0, -h + c),
    at(b, -c, -h),
    at(a, c, -h),
    at(a, 0, -h + c),
  ]
  return {
    base,
    facets: [
      { pts: [at(a, 0, 0), at(a, 0, h - c), at(a, c, h), at(b, -c, h), at(b, 0, h - c), at(b, 0, 0)], n },
      {
        pts: [at(a, 0, 0), at(a, 0, -h + c), at(a, c, -h), at(b, -c, -h), at(b, 0, -h + c), at(b, 0, 0)],
        n: [-n[0], -n[1]],
      },
    ],
  }
}

/** Sichel: Kreis C1 ohne Kreis C2, als Polygon (für den Mond). Facetten zeigen nach außen. */
export function crescent(c1: Pt, r1: number, c2: Pt, r2: number, steps = 7): { base: Pt[]; facets: Facet[] } {
  const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1])
  const phi = Math.atan2(c2[1] - c1[1], c2[0] - c1[0])
  const alpha = Math.acos((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d))
  const beta = Math.acos((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d))
  const outer: Pt[] = []
  const inner: Pt[] = []
  for (let k = 0; k <= steps; k++) {
    const t = k / steps
    outer.push(polar(c1[0], c1[1], r1, phi + alpha + t * (TAU - 2 * alpha)))
    inner.push(polar(c2[0], c2[1], r2, phi + Math.PI - beta + t * 2 * beta))
  }
  // outer und inner laufen beide von P1 nach P2; fürs Polygon inner rückwärts anhängen
  const base = [...outer, ...[...inner].reverse().slice(1, -1)]
  const facets: Facet[] = []
  for (let k = 0; k < steps; k++) {
    const a = phi + alpha + ((k + 0.5) / steps) * (TAU - 2 * alpha)
    facets.push({ pts: [outer[k]!, outer[k + 1]!, inner[k + 1]!, inner[k]!], n: [Math.cos(a), Math.sin(a)] })
  }
  return { base, facets }
}

/** Facetten als Licht/Schatten-Überlagerung zeichnen. */
export function Shaded({ facets, strength = 1 }: { facets: Facet[]; strength?: number }) {
  return (
    <>
      {facets.map((f, k) => {
        const s = f.n[0] * LIGHT[0] + f.n[1] * LIGHT[1]
        if (Math.abs(s) < 0.15) return null
        return (
          <path
            key={k}
            d={path(f.pts)}
            fill={s > 0 ? '#fff' : '#000'}
            fillOpacity={(s > 0 ? 0.3 * s : 0.22 * -s) * strength}
          />
        )
      })}
    </>
  )
}

/** Grundform + Facetten in einer Farbe. */
export function Solid({
  shape,
  fill,
  strength,
}: {
  shape: { base: Pt[]; facets: Facet[] }
  fill?: string
  strength?: number
}) {
  return (
    <>
      <path d={path(shape.base)} fill={fill} />
      <Shaded facets={shape.facets} strength={strength} />
    </>
  )
}
