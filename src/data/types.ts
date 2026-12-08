/** Ein Ort, wie ihn die App intern kennt. */
export interface Place {
  name: string
  /** z. B. „Nordrhein-Westfalen, Deutschland" */
  region?: string
  lat: number
  lon: number
  /** GeoNames-ID (Open-Meteo-Geocoding) – damit lässt sich der Name in jeder Sprache nachladen. */
  id?: number
  /** Woher der Ort kommt – für den Hinweis unter dem Stadtnamen. */
  source: 'default' | 'url' | 'search' | 'geolocation'
}

export interface CurrentWeather {
  time: Date
  temperature: number
  apparentTemperature: number
  humidity: number
  isDay: boolean
  precipitation: number
  rain: number
  snowfall: number
  weatherCode: number
  cloudCover: number
  windSpeed: number
  windDirection: number
  windGusts: number
  /** Direkte Sonnenstrahlung (W/m²); `null`, wenn die API keinen Wert liefert */
  directNormalIrradiance: number | null
}

export interface HourlyPoint {
  time: Date
  temperature: number
  precipitationProbability: number
  precipitation: number
  weatherCode: number
  windSpeed: number
  isDay: boolean
}

export interface DailyPoint {
  date: Date
  weatherCode: number
  temperatureMax: number
  temperatureMin: number
  sunrise: Date
  sunset: Date
  uvIndexMax: number
  precipitationSum: number
  precipitationProbabilityMax: number
}

export interface QuarterHourPoint {
  time: Date
  /** Niederschlag gesamt (mm / 15 min) */
  precipitation: number
  /** Nur flüssiger Anteil (mm / 15 min) */
  rain: number
}

export interface Forecast {
  timezone: string
  /** Abweichung der Ortszeit von UTC in Sekunden */
  utcOffsetSeconds: number
  current: CurrentWeather
  hourly: HourlyPoint[]
  daily: DailyPoint[]
  minutely15: QuarterHourPoint[]
}

export type TemperatureUnit = 'c' | 'f'
