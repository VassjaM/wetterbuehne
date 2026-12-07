/**
 * Wettervorhersage über die Open-Meteo-API: lädt aktuelle Werte, 15-Minuten-, Stunden- und Tageswerte
 * und wandelt die Rohantwort sofort in die eigenen Typen aus types.ts um.
 */
import type { Forecast } from './types'

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'

const CURRENT = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'is_day',
  'precipitation',
  'rain',
  'snowfall',
  'weather_code',
  'cloud_cover',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
  // Direkte Sonnenstrahlung senkrecht zur Sonne (W/m²) – „Sonnenschein" nach WMO ab 120 W/m²
  'direct_normal_irradiance',
]
const HOURLY = [
  'temperature_2m',
  'precipitation_probability',
  'precipitation',
  'weather_code',
  'wind_speed_10m',
  'is_day',
]
const DAILY = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'sunrise',
  'sunset',
  'uv_index_max',
  'precipitation_sum',
  'precipitation_probability_max',
]

export function buildForecastUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: CURRENT.join(','),
    hourly: HOURLY.join(','),
    daily: DAILY.join(','),
    // `rain` = nur flüssiger Niederschlag (für den Regenbogen)
    minutely_15: 'precipitation,rain',
    timezone: 'auto',
    forecast_days: '7',
    forecast_minutely_15: '16',
    // Die letzte Stunde dazu: Regenbogen leuchtet noch in der abziehenden Schauerwand
    past_minutely_15: '4',
    timeformat: 'unixtime',
    wind_speed_unit: 'kmh',
  })
  return `${FORECAST_URL}?${params.toString()}`
}

/** Rohantwort (nur die angeforderten Felder). Zeiten als Unix-Sekunden. */
export interface RawForecast {
  timezone: string
  utc_offset_seconds: number
  current: Record<string, number | null>
  hourly: Record<string, (number | null)[]>
  daily: Record<string, (number | null)[]>
  minutely_15?: Record<string, (number | null)[]>
}

const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const date = (unix: number | null | undefined) => new Date(num(unix) * 1000)
/** Wie `num`, aber fehlende Werte bleiben `null` (wenn 0 eine falsche Aussage wäre). */
const numOrNull = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function parseForecast(raw: RawForecast): Forecast {
  const c = raw.current
  const h = raw.hourly
  const dl = raw.daily
  const m = raw.minutely_15 ?? {}

  return {
    timezone: raw.timezone,
    utcOffsetSeconds: raw.utc_offset_seconds,
    current: {
      time: date(c.time),
      temperature: num(c.temperature_2m),
      apparentTemperature: num(c.apparent_temperature),
      humidity: num(c.relative_humidity_2m),
      isDay: c.is_day === 1,
      precipitation: num(c.precipitation),
      rain: num(c.rain),
      snowfall: num(c.snowfall),
      weatherCode: num(c.weather_code),
      cloudCover: num(c.cloud_cover),
      windSpeed: num(c.wind_speed_10m),
      windDirection: num(c.wind_direction_10m),
      windGusts: num(c.wind_gusts_10m),
      directNormalIrradiance: numOrNull(c.direct_normal_irradiance),
    },
    hourly: (h.time ?? []).map((t, i) => ({
      time: date(t),
      temperature: num(h.temperature_2m?.[i]),
      precipitationProbability: num(h.precipitation_probability?.[i]),
      precipitation: num(h.precipitation?.[i]),
      weatherCode: num(h.weather_code?.[i]),
      windSpeed: num(h.wind_speed_10m?.[i]),
      isDay: h.is_day?.[i] === 1,
    })),
    daily: (dl.time ?? []).map((t, i) => ({
      date: date(t),
      weatherCode: num(dl.weather_code?.[i]),
      temperatureMax: num(dl.temperature_2m_max?.[i]),
      temperatureMin: num(dl.temperature_2m_min?.[i]),
      sunrise: date(dl.sunrise?.[i]),
      sunset: date(dl.sunset?.[i]),
      uvIndexMax: num(dl.uv_index_max?.[i]),
      precipitationSum: num(dl.precipitation_sum?.[i]),
      precipitationProbabilityMax: num(dl.precipitation_probability_max?.[i]),
    })),
    minutely15: (m.time ?? []).map((t, i) => ({
      time: date(t),
      precipitation: num(m.precipitation?.[i]),
      rain: num(m.rain?.[i]),
    })),
  }
}

export async function fetchForecast(lat: number, lon: number, signal?: AbortSignal): Promise<Forecast> {
  const res = await fetch(buildForecastUrl(lat, lon), { signal })
  if (!res.ok) throw new Error(`Wetterdaten nicht erreichbar (${res.status})`)
  return parseForecast((await res.json()) as RawForecast)
}
