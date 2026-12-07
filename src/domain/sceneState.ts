/**
 * Übersetzt Wetter + Uhrzeit in den Zustand der 3D-Szene: Werte von 0 bis 1 (Regen, Schnee, Wolken, Wind,
 * Tageslicht …), Sonnenstand sowie Himmels-, Licht- und Nebelfarben. Reine Funktionen, ohne React/Three.
 */
import { getPosition } from 'suncalc'
import { luminance, mix } from './color'
import { rainbowAmount, sunshineFromDni } from './rainbow'
import { lerpAngle, windAngleFromDirection } from './wind'
import { wmoEntry, type Liquid } from './wmo'

/** Was die Szene vom Wetter wissen muss – bewusst schmal, damit Tests einfach bleiben. */
export interface SceneInput {
  /**
   * Optional (echte Daten): direkte Normalstrahlung in W/m². Fehlt sie (`undefined`/`null`), wird der
   * Sonnenschein aus Bewölkung, Niederschlag und Tageslicht geschätzt.
   */
  dni?: number | null
  /** Optional: Regen in Sichtweite 0–1 (`domain/rainbow.ts → rainNearby`). Ersatz: regnet es laut Code? */
  rainNearby?: number
  /** Optional: Tropfenart in der Luft. Ersatz: aus dem Wettercode. */
  liquid?: Liquid | null
  weatherCode: number
  /** 0–100 % */
  cloudCover: number
  /** mm in der letzten Stunde */
  precipitation: number
  /** cm in der letzten Stunde */
  snowfall: number
  /** km/h */
  windSpeed: number
  /** km/h */
  windGusts: number
  /** Grad, woher der Wind kommt */
  windDirection: number
  lat: number
  lon: number
}

/** Alles 0–1, außer Winkel (Radiant) und Farben (Hex). */
export interface SceneState {
  rain: number
  snow: number
  clouds: number
  wind: number
  fog: number
  thunder: number
  /** Direkte Sonne am Ort: 0 = keine (Nacht, dichte Wolken), 1 = volle Sonne */
  sunshine: number
  /** Regenbogen-Stärke (Deckkraft): direkte Sonne + Tropfen in Sichtweite, Sonne unter 42° (domain/rainbow.ts) */
  rainbow: number
  /** 0 = Horizont oder darunter, 1 = Sonne ≥ 60° hoch */
  sunElevation: number
  /** weicher Tag-Anteil inkl. Dämmerung: 0 = Nacht, 1 = Tag */
  daylight: number
  /** 1 bei Sonnenauf-/-untergang, sonst gegen 0 */
  twilight: number
  /** Sonnenstand (suncalc): Höhe und Azimut in Radiant */
  sunAltitude: number
  sunAzimuth: number
  /** Windrichtung in Radiant (wohin der Wind weht): Vektor (cos, 0, −sin), siehe `domain/wind.ts` */
  windAngle: number
  lightColor: string
  lightIntensity: number
  ambientColor: string
  skyTop: string
  skyBottom: string
  fogColor: string
  /** Ob HTML-Text darüber hell oder dunkel sein sollte */
  textTone: 'dark' | 'light'
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const DEG = 180 / Math.PI

/**
 * Hintergrund bewusst neutral („Papier" am Tag, Anthrazit nachts) – das Wetter erzählt die Insel,
 * der Hintergrund tönt nur leicht: warm in der Dämmerung, kühler/dunkler bei Bedeckung.
 */
const SKY = {
  day: { top: '#f3f2ee', bottom: '#e7e6e1' },
  twilight: { top: '#efe4de', bottom: '#f2d3c6' },
  night: { top: '#121214', bottom: '#1f1f22' },
  overcastDay: { top: '#e2e2df', bottom: '#d6d6d2' },
  overcastNight: { top: '#18181b', bottom: '#26262a' },
}

const LIGHT = {
  noon: '#fff4e0',
  lowSun: '#ffb36b',
  moon: '#8fa3ff',
}

/**
 * Geschätzter Sonnenschein ohne Strahlungsdaten (Testpult, Tests): Tag, keine geschlossene Decke,
 * dichter Niederschlag schluckt Licht.
 */
export function estimateSunshine(daylight: number, clouds: number, precip: number): number {
  return clamp01(daylight * (1 - smoothstep(0.75, 0.95, clouds)) * (1 - precip * 0.5))
}

/**
 * Zielzustand der Szene für ein Wetter (Code, Bewölkung, Niederschlag, Wind) an einem Ort zu einer Uhrzeit.
 * Die Szene blendet jedes Frame weich dorthin (SceneDriver in scene/Stage.tsx).
 */
export function getSceneState(input: SceneInput, date: Date): SceneState {
  const entry = wmoEntry(input.weatherCode)
  const base = entry.scene
  // suncalc v2 liefert Grad; Azimut im Uhrzeigersinn ab Nord.
  const sun = getPosition(date, input.lat, input.lon)
  const altDeg = sun.altitude
  // Intern: Radiant, Azimut ab Süden, nach Westen positiv (Konvention der Szene: +Z = Süden, −X = Westen)
  const sunAltitude = altDeg / DEG
  const sunAzimuth = (sun.azimuth - 180) / DEG

  const daylight = smoothstep(-6, 6, altDeg)
  const twilight = clamp01(1 - Math.abs(altDeg) / 10) * (altDeg > -12 ? 1 : 0)
  const sunElevation = clamp01(altDeg / 60)

  const clouds = clamp01(Math.max(base.clouds, input.cloudCover / 100))
  const rain = base.rain > 0 ? clamp01(Math.max(base.rain, input.precipitation / 6)) : 0
  const snow = base.snow > 0 ? clamp01(Math.max(base.snow, input.snowfall / 3)) : 0
  const wind = clamp01(Math.max(input.windSpeed / 50, input.windGusts / 90))
  const fog = base.fog
  const thunder = base.thunder
  const sunshine =
    input.dni != null ? sunshineFromDni(input.dni) : estimateSunshine(daylight, clouds, Math.max(rain, snow))
  const rainbow = rainbowAmount({
    rainNearby: input.rainNearby ?? (rain > 0 ? 1 : 0),
    liquid: input.liquid !== undefined ? input.liquid : (entry.liquid ?? null),
    sunshine,
    sunAltDeg: altDeg,
    fog,
    snow,
  })

  // Himmel: Tag ↔ Nacht, Dämmerung darübergelegt, dann Richtung grau je nach Bedeckung/Niederschlag.
  const gloom = clamp01(clouds * 0.7 + Math.max(rain, snow) * 0.3 + fog * 0.4)
  let skyTop = mix(SKY.night.top, SKY.day.top, daylight)
  let skyBottom = mix(SKY.night.bottom, SKY.day.bottom, daylight)
  skyTop = mix(skyTop, SKY.twilight.top, twilight * 0.6 * (1 - gloom))
  skyBottom = mix(skyBottom, SKY.twilight.bottom, twilight * 0.8 * (1 - gloom))
  const overcastTop = mix(SKY.overcastNight.top, SKY.overcastDay.top, daylight)
  const overcastBottom = mix(SKY.overcastNight.bottom, SKY.overcastDay.bottom, daylight)
  skyTop = mix(skyTop, overcastTop, gloom * 0.85)
  skyBottom = mix(skyBottom, overcastBottom, gloom * 0.85)
  const sunColor = mix(LIGHT.lowSun, LIGHT.noon, smoothstep(0, 30, altDeg))
  const lightColor = mix(LIGHT.moon, sunColor, daylight)
  // Nachts bleibt ein kräftiges, kühles Mondlicht, damit die Insel lesbar bleibt.
  const lightIntensity = (0.9 + 1.9 * daylight * (0.4 + 0.6 * sunElevation)) * (1 - gloom * 0.45)
  const ambientColor = mix(skyBottom, '#ffffff', 0.3)

  const avgLum = (luminance(skyTop) + luminance(skyBottom) * 2) / 3

  return {
    rain,
    snow,
    clouds,
    wind,
    fog,
    thunder,
    sunshine,
    rainbow,
    sunElevation,
    daylight,
    twilight,
    sunAltitude,
    sunAzimuth,
    windAngle: windAngleFromDirection(input.windDirection),
    lightColor,
    lightIntensity,
    ambientColor,
    skyTop,
    skyBottom,
    fogColor: skyBottom,
    textTone: avgLum > 0.33 ? 'dark' : 'light',
  }
}

/** Numerische Felder, die zwischen zwei Zuständen weich überblendet werden. */
export const NUMERIC_KEYS = [
  'rain',
  'snow',
  'clouds',
  'wind',
  'fog',
  'thunder',
  'sunshine',
  'rainbow',
  'sunElevation',
  'daylight',
  'twilight',
  'sunAltitude',
  'sunAzimuth',
  'windAngle',
  'lightIntensity',
] as const satisfies readonly (keyof SceneState)[]

export const COLOR_KEYS = ['lightColor', 'ambientColor', 'skyTop', 'skyBottom', 'fogColor'] as const

/** Linearer Übergang zwischen zwei Szenenzuständen (t = 0…1). */
export function lerpSceneState(a: SceneState, b: SceneState, t: number): SceneState {
  const out = { ...b }
  for (const k of NUMERIC_KEYS) out[k] = a[k] + (b[k] - a[k]) * t
  out.windAngle = lerpAngle(a.windAngle, b.windAngle, t) // kürzester Weg, nicht einmal ganz herum
  for (const k of COLOR_KEYS) out[k] = mix(a[k], b[k], t)
  out.textTone = t < 0.5 ? a.textTone : b.textTone
  return out
}
