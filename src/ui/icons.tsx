/*
 * Button-Icons im Low-Poly-Stil (Anklang an PS1, aber ohne Treppchen; Bausteine in lowPoly.tsx): kantige Polygone,
 * dazu Facetten wie flach schattierte Flächen – Licht von links oben. Die Grundform ist einfarbig (currentColor),
 * Facetten legen sich als leichtes Weiß (Lichtseite) bzw. Schwarz (Schattenseite) darüber → wirkt auf hellen
 * und dunklen Buttons. Dekorativ → aria-hidden.
 */
import type { SVGProps } from 'react'
import { bar, bevelRing, path, polar, ring, Shaded, TAU, type Facet, type Pt } from './lowPoly'

type P = SVGProps<SVGSVGElement> & { size?: number }

function Icon({ size = 22, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      strokeLinejoin="miter"
      {...rest}
    >
      {children}
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Lupe: achteckiges Glas + kantiger Griff
const LENS = { cx: 10, cy: 10, rOut: 7.6, rIn: 4.6, n: 8, rot: Math.PI / 8 }
const LENS_FACETS = bevelRing(LENS.cx, LENS.cy, LENS.rOut, LENS.rIn, LENS.n, LENS.rot)
const LENS_PATH =
  path(ring(LENS.cx, LENS.cy, LENS.rOut, LENS.n, LENS.rot)) +
  path(ring(LENS.cx, LENS.cy, LENS.rIn, LENS.n, LENS.rot))
const HANDLE = bar([14.6, 14.6], [21.2, 21.2], 3.6, 0.3)

export const SearchIcon = (p: P) => (
  <Icon {...p}>
    <path d={LENS_PATH} fillRule="evenodd" />
    <path d={path(HANDLE.base)} />
    <Shaded facets={[...LENS_FACETS, ...HANDLE.facets]} />
    {/* Glanzlicht im Glas */}
    <path d="M7.2 8.4 9 6.6h1.6L7.2 10z" fill="#fff" fillOpacity={0.35} />
  </Icon>
)

// ---------------------------------------------------------------------------
// Zahnrad: Achteck-Körper mit Loch, acht trapezförmige Zähne
const GEAR = { c: 12, body: 7.4, hole: 3.4, tip: 11, n: 8 }
const GEAR_TEETH: Facet[] = Array.from({ length: GEAR.n }, (_, k) => {
  const a = (k / GEAR.n) * TAU
  const pts: Pt[] = [
    polar(GEAR.c, GEAR.c, GEAR.body - 0.6, a - 0.36),
    polar(GEAR.c, GEAR.c, GEAR.tip, a - 0.22),
    polar(GEAR.c, GEAR.c, GEAR.tip, a + 0.22),
    polar(GEAR.c, GEAR.c, GEAR.body - 0.6, a + 0.36),
  ]
  return { pts, n: [Math.cos(a), Math.sin(a)] }
})
const GEAR_BODY =
  path(ring(GEAR.c, GEAR.c, GEAR.body, GEAR.n, Math.PI / 8)) +
  path(ring(GEAR.c, GEAR.c, GEAR.hole, 6, Math.PI / 6))
const GEAR_FACETS = [
  ...GEAR_TEETH,
  ...bevelRing(GEAR.c, GEAR.c, GEAR.body, GEAR.hole + 0.1, GEAR.n, Math.PI / 8),
]

export const GearIcon = (p: P) => (
  <Icon {...p}>
    <path d={GEAR_BODY} fillRule="evenodd" />
    {GEAR_TEETH.map((t, k) => (
      <path key={k} d={path(t.pts)} />
    ))}
    <Shaded facets={GEAR_FACETS} />
  </Icon>
)

// ---------------------------------------------------------------------------
// Schließen: zwei abgeschrägte Balken
const X1 = bar([5, 5], [19, 19], 3.6)
const X2 = bar([19, 5], [5, 19], 3.6)

export const CloseIcon = (p: P) => (
  <Icon {...p}>
    <path d={path(X1.base)} />
    <path d={path(X2.base)} />
    <Shaded facets={[...X1.facets, ...X2.facets]} />
  </Icon>
)

// ---------------------------------------------------------------------------
// Ortsmarke: kantiger Tropfen mit rautenförmigem Loch, links Licht, rechts Schatten
const PIN: Pt[] = [
  [12, 2.2],
  [16.8, 4.2],
  [18.8, 9],
  [17, 13.6],
  [12, 21.8],
  [7, 13.6],
  [5.2, 9],
  [7.2, 4.2],
]
const PIN_HOLE: Pt[] = [
  [12, 6.2],
  [14.8, 9],
  [12, 11.8],
  [9.2, 9],
]

export const PinIcon = (p: P) => (
  <Icon {...p}>
    <path d={path(PIN) + path(PIN_HOLE)} fillRule="evenodd" />
    <Shaded
      facets={[
        {
          pts: [
            [12, 2.2],
            [7.2, 4.2],
            [5.2, 9],
            [9.2, 9],
            [12, 6.2],
          ],
          n: [-0.6, -0.8],
        },
        {
          pts: [
            [5.2, 9],
            [7, 13.6],
            [12, 21.8],
            [12, 11.8],
            [9.2, 9],
          ],
          n: [-1, 0.1],
        },
        {
          pts: [
            [18.8, 9],
            [17, 13.6],
            [12, 21.8],
            [12, 11.8],
            [14.8, 9],
          ],
          n: [1, 0.3],
        },
      ]}
    />
  </Icon>
)

// ---------------------------------------------------------------------------
// Windpfeil (Kompass): zeigt nach oben, wird per CSS gedreht
const ARROW: Pt[] = [
  [12, 1.8],
  [20.5, 11],
  [15, 11],
  [15, 22],
  [9, 22],
  [9, 11],
  [3.5, 11],
]

export const ArrowIcon = (p: P) => (
  <Icon {...p}>
    <path d={path(ARROW)} />
    <Shaded
      facets={[
        {
          pts: [
            [12, 1.8],
            [3.5, 11],
            [9, 11],
            [9, 22],
            [12, 22],
          ],
          n: [-1, -0.2],
        },
        {
          pts: [
            [12, 1.8],
            [20.5, 11],
            [15, 11],
            [15, 22],
            [12, 22],
          ],
          n: [1, 0.2],
        },
      ]}
    />
  </Icon>
)

// ---------------------------------------------------------------------------
// Schwebende Insel: flache Platte, spitzer Fels darunter, runde Baumkrone links, Häuschen rechts
const ISLE_TOP: Pt[] = [
  [2.6, 14],
  [5.6, 12.2],
  [18.4, 12.2],
  [21.4, 14],
  [18.4, 15.6],
  [5.6, 15.6],
]
const ISLE_ROCK: Pt[] = [
  [6, 15.4],
  [18, 15.4],
  [14, 20],
  [12, 22.6],
  [10.2, 19.6],
]
const ISLE_TRUNK = bar([8.4, 12.6], [8.4, 8.6], 1.6, 0.2)
const ISLE_CROWN = ring(8.4, 6.6, 3.9, 8, Math.PI / 8)
const ISLE_HOUSE: Pt[] = [
  [12.8, 12.6],
  [12.8, 9.4],
  [15.4, 7],
  [18, 9.4],
  [18, 12.6],
]

export const IslandIcon = (p: P) => (
  <Icon {...p}>
    <path
      d={path(ISLE_TOP) + path(ISLE_ROCK) + path(ISLE_TRUNK.base) + path(ISLE_CROWN) + path(ISLE_HOUSE)}
    />
    <Shaded
      facets={[
        // Oberseite im Licht
        {
          pts: [
            [2.6, 14],
            [5.6, 12.2],
            [18.4, 12.2],
            [21.4, 14],
          ],
          n: [0, -1],
        },
        // rechte Felsseite im Schatten
        {
          pts: [
            [12, 15.4],
            [18, 15.4],
            [14, 20],
            [12, 22.6],
          ],
          n: [1, 0.25],
        },
        // Krone: obere linke Hälfte im Licht, untere rechte im Schatten
        {
          pts: [ISLE_CROWN[3]!, ISLE_CROWN[4]!, ISLE_CROWN[5]!, ISLE_CROWN[6]!, [8.4, 6.6]],
          n: [-0.7, -0.7],
        },
        { pts: [ISLE_CROWN[7]!, ISLE_CROWN[0]!, ISLE_CROWN[1]!, ISLE_CROWN[2]!, [8.4, 6.6]], n: [0.7, 0.7] },
        // Dachseite im Licht
        {
          pts: [
            [12.8, 9.4],
            [15.4, 7],
            [15.4, 9.4],
          ],
          n: [-0.7, -0.7],
        },
        ...ISLE_TRUNK.facets,
      ]}
    />
  </Icon>
)
