/**
 * Regenbogen-Physik mit den Daten, die wir haben (Open-Meteo, Sonnenstand):
 *
 * Ein (Haupt-)Regenbogen entsteht, wenn die **Sonne direkt scheint** und ihr gegenüber **Wassertropfen** in der Luft
 * sind. Er steht als Kreis mit 42° Radius um den Gegenpunkt der Sonne – steht die Sonne höher als 42°, liegt er
 * komplett unter dem Horizont. Je höher die Sonne, desto flacher und blasser wirkt er.
 * Tropfengröße bestimmt die Farbkraft: Niesel (kleine Tropfen) gibt einen blassen Bogen, Regen einen kräftigen.
 * Schnee/Graupel (Eis) erzeugen keinen Regenbogen.
 *
 * Typisch ist der Bogen in der **abziehenden Schauerwand**: am Ort hat es gerade aufgehört, die Sonne kommt heraus.
 * Nach etwa 30–45 Minuten ist der Schauer zu weit weg. Ein ankommender Schauer kann ihn auch kurz vorher zeigen,
 * aber nur, wenn er auf der sonnenabgewandten Seite liegt – deshalb schwächer.
 */
import type { HourlyPoint, QuarterHourPoint } from '../data/types'
import { wmoEntry, type Liquid } from './wmo'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

const MIN = 60_000
const QUARTER = 15 * MIN
/** Ab dieser Menge flüssigen Niederschlags (mm / 15 min) sind genug Tropfen in der Luft. */
const WET = 0.01

/** Nach Regenende: bis hier voll sichtbar (min) … */
export const AFTER_FULL_MIN = 15
/** … und bis hier ausgeblendet (min). */
export const AFTER_END_MIN = 45
/** Vor ankommendem Regen: bis hier mit `BEFORE_MAX` (min) … */
export const BEFORE_FULL_MIN = 10
/** … und bis hier ausgeblendet (min). */
export const BEFORE_END_MIN = 25
const BEFORE_MAX = 0.6

/** Hauptregenbogen: Radius 42° um den Gegenpunkt der Sonne. */
export const RAINBOW_MAX_SUN_DEG = 42

/**
 * Wie viel Regen „in Sichtweite" ist (0–1), aus den 15-Minuten-Werten des flüssigen Niederschlags.
 * Open-Meteo liefert je Zeitpunkt t die Summe der **vorangehenden** 15 Minuten, also das Intervall [t − 15 min, t].
 * Ohne 15-Minuten-Daten zählt nur, ob es gerade regnet.
 */
export function rainNearby(
  points: Pick<QuarterHourPoint, 'time' | 'rain'>[],
  now: Date,
  currentRain: number,
): number {
  let best = currentRain > 0 ? 1 : 0
  const n = now.getTime()
  for (const p of points) {
    if (p.rain < WET) continue
    const end = p.time.getTime()
    const start = end - QUARTER
    let v: number
    if (n >= start && n <= end) v = 1 // regnet gerade
    else if (end < n) {
      const ago = (n - end) / MIN // Minuten seit Regenende
      v = 1 - smoothstep(AFTER_FULL_MIN, AFTER_END_MIN, ago)
    } else {
      const until = (start - n) / MIN // Minuten bis Regenbeginn
      v = BEFORE_MAX * (1 - smoothstep(BEFORE_FULL_MIN, BEFORE_END_MIN, until))
    }
    if (v > best) best = v
  }
  return best
}

/**
 * Welche Tropfen in der Luft sind: aktueller Wettercode, sonst der zeitlich nächste Stunden-Code (±90 min)
 * mit flüssigem Niederschlag. `null`, wenn nichts davon flüssig ist.
 */
export function recentLiquid(
  currentCode: number,
  hourly: Pick<HourlyPoint, 'time' | 'weatherCode'>[],
  now: Date,
): Liquid | null {
  const own = wmoEntry(currentCode).liquid
  if (own) return own
  const n = now.getTime()
  const near = hourly
    .filter((h) => Math.abs(h.time.getTime() - n) <= 90 * MIN)
    .sort((a, b) => Math.abs(a.time.getTime() - n) - Math.abs(b.time.getTime() - n))
  for (const h of near) {
    const l = wmoEntry(h.weatherCode).liquid
    if (l) return l
  }
  return null
}

/**
 * Sonnenschein 0–1 aus der direkten Normalstrahlung (W/m²). Die WMO zählt ab 120 W/m² als „Sonnenschein";
 * die weiche Kante ab 30 W/m² lässt die tiefe Abendsonne (wenig Strahlung trotz klarem Himmel) nicht verschwinden.
 */
export function sunshineFromDni(dni: number): number {
  return smoothstep(30, 120, dni)
}

/**
 * Dämpfung durch Nebel 0–1: Nebel schirmt die direkte Sonne ab und streut Licht zwischen Betrachter und Bogen –
 * der Kontrast sinkt. Leichter Dunst schwächt nur etwas, dichter Nebel (≈ 0,8) lässt keinen Bogen mehr sehen.
 */
export function fogFade(fog: number): number {
  return 1 - smoothstep(0, 0.8, fog)
}

export interface RainbowInput {
  /** 0–1, siehe `rainNearby` */
  rainNearby: number
  liquid: Liquid | null
  /** 0–1, direkte Sonne am Ort */
  sunshine: number
  /** Sonnenhöhe in Grad */
  sunAltDeg: number
  fog: number
  /** fallender Schnee 0–1 */
  snow: number
}

/**
 * Regenbogen-Stärke 0–1 (in der Szene = Deckkraft; der Bogen selbst ist immer ganz).
 * Über 42° Sonnenhöhe nie; darunter wird er mit sinkender Sonne kräftiger.
 */
export function rainbowAmount(i: RainbowInput): number {
  if (!i.liquid) return 0
  const drop = i.liquid === 'drizzle' ? 0.55 : 1
  const sunUp = smoothstep(0, 2, i.sunAltDeg)
  const below42 = 1 - smoothstep(RAINBOW_MAX_SUN_DEG - 4, RAINBOW_MAX_SUN_DEG, i.sunAltDeg)
  const pale = 0.55 + 0.45 * (1 - smoothstep(10, RAINBOW_MAX_SUN_DEG, i.sunAltDeg))
  return clamp01(
    i.rainNearby * i.sunshine * drop * sunUp * below42 * pale * fogFade(i.fog) * (1 - i.snow),
  )
}
