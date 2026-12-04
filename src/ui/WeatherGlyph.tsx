/*
 * Wettersymbole im Low-Poly-Stil (Leitbild pic/: Wolken als Haufen anthrazitfarbener Kugeln, rote Sonnenscheibe
 * dahinter, Sichelmond). Kugeln sind facettierte Vielecke – PS1-Anklang ohne Pixeltreppen (Bausteine: lowPoly.tsx).
 * Wolke/Mond nutzen CSS-Variablen, damit sie nachts hell werden. Dekorativ → aria-hidden.
 */
import { bar, crescent, dome, path, ring, Solid, type Pt } from './lowPoly'

type Kind = 'sun' | 'moon' | 'partly-day' | 'partly-night' | 'cloud' | 'fog' | 'rain' | 'snow' | 'thunder'

export function glyphKind(code: number, isDay: boolean): Kind {
  if (code === 0) return isDay ? 'sun' : 'moon'
  if (code === 1 || code === 2) return isDay ? 'partly-day' : 'partly-night'
  if (code === 3) return 'cloud'
  if (code === 45 || code === 48) return 'fog'
  if (code >= 95) return 'thunder'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 51) return 'rain'
  return 'cloud'
}

const SUN = 'var(--rot, #ff3b2f)'
const CLOUD = 'var(--glyph-cloud, #1c1c1e)'
const MOON = 'var(--glyph-moon, #1c1c1e)'
const RAIN = 'var(--rain-ink, #2f8bff)'
const BOLT = 'var(--gelb, #ffc94a)'
const SNOW = 'var(--ink-soft, #85847f)'

// Formen einmal berechnen (24er-Raster)
const SUN_FULL = dome(12, 12, 8, 10)
const SUN_SMALL = dome(15.5, 8, 6, 9)
const MOON_FULL = crescent([11, 12.5], 8.2, [14.6, 9.4], 7.6, 8) // Dicke ≈ r1 + Abstand − r2
const MOON_SMALL = crescent([15, 8], 5.8, [17.6, 5.8], 5.4, 6)

/** Wolke aus Kugeln, hinten nach vorn gezeichnet – die vordere deckt die Facetten der hinteren ab. */
const PUFFS = [dome(16.6, 14.2, 4.6, 9), dome(10.6, 12.6, 5.8, 10), dome(5.6, 16, 3.5, 8)]
const MINI = dome(2.2, 19.6, 1.4, 6)

function Cloud({ dy = 0, s = 1 }: { dy?: number; s?: number }) {
  return (
    <g fill={CLOUD} transform={`translate(${12 - 12 * s} ${dy + 12 - 12 * s}) scale(${s})`}>
      {PUFFS.map((p, i) => (
        <Solid key={i} shape={p} />
      ))}
      <Solid shape={MINI} />
    </g>
  )
}

/** schräge Regentropfen als schmale Parallelogramme */
const drop = (x: number, y: number): Pt[] => [
  [x, y],
  [x + 1.5, y],
  [x + 0.4, y + 4],
  [x - 1.1, y + 4],
]
const DROPS = [drop(8, 18.6), drop(12.6, 19.6), drop(17.2, 18.6)]
const FLAKES = [ring(8, 20.2, 1.5, 6), ring(12.6, 21.8, 1.5, 6), ring(17.2, 20.2, 1.5, 6)]
const BOLT_PATH: Pt[] = [
  [13.8, 15.6],
  [9.4, 20.6],
  [12, 20.6],
  [10.4, 23.8],
  [16, 18.4],
  [13.2, 18.4],
  [15, 15.6],
]
// Nebel: kleine Wolke über zwei Nebelbändern (reine Streifen sähen aus wie ein Menü-Icon)
const FOG = [bar([4, 17.4], [20, 17.4], 2.6), bar([7, 21.6], [22, 21.6], 2.6)]

export function WeatherGlyph({ code, isDay, size = 26 }: { code: number; isDay: boolean; size?: number }) {
  const k = glyphKind(code, isDay)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {k === 'sun' && <Solid shape={SUN_FULL} fill={SUN} />}
      {k === 'moon' && <Solid shape={MOON_FULL} fill={MOON} />}
      {(k === 'partly-day' || k === 'partly-night') && (
        <>
          {k === 'partly-day' ? (
            <Solid shape={SUN_SMALL} fill={SUN} />
          ) : (
            <Solid shape={MOON_SMALL} fill={MOON} />
          )}
          <Cloud dy={1.5} s={0.92} />
        </>
      )}
      {k === 'cloud' && <Cloud dy={0.5} />}
      {k === 'fog' && (
        <g fill={CLOUD}>
          <Cloud dy={-4.5} s={0.78} />
          {FOG.map((b, i) => (
            <Solid key={i} shape={b} />
          ))}
        </g>
      )}
      {(k === 'rain' || k === 'snow' || k === 'thunder') && (
        <>
          <Cloud dy={-3.5} s={0.9} />
          {k === 'rain' && (
            <g fill={RAIN}>
              {DROPS.map((d, i) => (
                <path key={i} d={path(d)} />
              ))}
            </g>
          )}
          {k === 'snow' && (
            <g fill={SNOW}>
              {FLAKES.map((f, i) => (
                <path key={i} d={path(f)} />
              ))}
            </g>
          )}
          {k === 'thunder' && <path d={path(BOLT_PATH)} fill={BOLT} />}
        </>
      )}
    </svg>
  )
}
