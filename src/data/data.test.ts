import { describe, expect, it } from 'vitest'
import { buildForecastUrl, parseForecast, type RawForecast } from './openMeteo'
import { matchScore, mergeSearch, normalizeName, parseSearch, type SearchResult } from './geocoding'
import { parseBigDataCloud, parseNominatim } from './reverseGeocode'

const RAW: RawForecast = {
  timezone: 'Europe/Berlin',
  utc_offset_seconds: 3600,
  current: {
    time: 1796212800,
    temperature_2m: 4.3,
    apparent_temperature: 1.2,
    relative_humidity_2m: 88,
    is_day: 1,
    precipitation: 0.4,
    rain: 0.4,
    snowfall: 0,
    weather_code: 61,
    cloud_cover: 100,
    wind_speed_10m: 14.2,
    wind_direction_10m: 230,
    wind_gusts_10m: 31,
    direct_normal_irradiance: 210,
  },
  hourly: {
    time: [1796212800, 1796216400],
    temperature_2m: [4.3, null],
    precipitation_probability: [70, 55],
    precipitation: [0.4, 0.1],
    weather_code: [61, 3],
    wind_speed_10m: [14, 12],
    is_day: [1, 0],
  },
  daily: {
    time: [1796166000],
    weather_code: [61],
    temperature_2m_max: [6.1],
    temperature_2m_min: [1.8],
    sunrise: [1796195160],
    sunset: [1796225460],
    uv_index_max: [0.9],
    precipitation_sum: [3.2],
    precipitation_probability_max: [80],
  },
  minutely_15: { time: [1796212800], precipitation: [0.1], rain: [0.08] },
}

describe('openMeteo', () => {
  it('baut die URL mit allen Blöcken', () => {
    const url = new URL(buildForecastUrl(50.9375, 6.9603))
    expect(url.searchParams.get('latitude')).toBe('50.9375')
    expect(url.searchParams.get('minutely_15')).toBe('precipitation,rain')
    expect(url.searchParams.get('past_minutely_15')).toBe('4')
    expect(url.searchParams.get('current')).toContain('direct_normal_irradiance')
    expect(url.searchParams.get('daily')).toContain('sunrise')
    expect(url.searchParams.get('timezone')).toBe('auto')
  })
  it('wandelt die Antwort in eigene Typen', () => {
    const f = parseForecast(RAW)
    expect(f.current.temperature).toBe(4.3)
    expect(f.current.isDay).toBe(true)
    expect(f.current.time).toBeInstanceOf(Date)
    expect(f.hourly).toHaveLength(2)
    expect(f.hourly[1]!.temperature).toBe(0) // null → 0
    expect(f.hourly[1]!.isDay).toBe(false)
    expect(f.daily[0]!.sunrise.getTime()).toBe(1796195160 * 1000)
    expect(f.minutely15[0]!.precipitation).toBe(0.1)
    expect(f.minutely15[0]!.rain).toBe(0.08)
    expect(f.current.directNormalIrradiance).toBe(210)
  })
  it('fehlende Direktstrahlung bleibt null (nicht 0 = „keine Sonne")', () => {
    const raw: RawForecast = { ...RAW, current: { ...RAW.current, direct_normal_irradiance: null } }
    expect(parseForecast(raw).current.directNormalIrradiance).toBeNull()
  })
  it('kommt ohne minutely_15 aus', () => {
    const rest: RawForecast = { ...RAW, minutely_15: undefined }
    expect(parseForecast(rest).minutely15).toEqual([])
  })
})

describe('geocoding', () => {
  it('formatiert Suchergebnisse', () => {
    const r = parseSearch({
      results: [
        { id: 1, name: 'Köln', latitude: 50.9, longitude: 6.9, admin1: 'NRW', country: 'Deutschland' },
      ],
    })
    expect(r[0]).toMatchObject({ name: 'Köln', region: 'NRW, Deutschland', source: 'search' })
    expect(parseSearch({})).toEqual([])
  })
  it('liest BigDataCloud und Nominatim', () => {
    expect(parseBigDataCloud({ city: '', locality: 'Ehrenfeld', countryName: 'Deutschland' })).toEqual({
      name: 'Ehrenfeld',
      region: 'Deutschland',
    })
    expect(parseBigDataCloud({})).toBeNull()
    expect(parseNominatim({ address: { town: 'Brühl', state: 'NRW' } })).toEqual({
      name: 'Brühl',
      region: 'NRW',
    })
  })
})

describe('Suche in mehreren Sprachen', () => {
  const r = (id: number, name: string, population: number, region?: string): SearchResult => ({
    id,
    name,
    region,
    lat: 0,
    lon: 0,
    population,
    source: 'search',
  })

  it('vergleicht ohne Akzente und Groß-/Kleinschreibung', () => {
    expect(normalizeName(' Köln ')).toBe('koln')
    expect(normalizeName('Кёльн')).toBe('кельн')
    expect(matchScore('Milano', 'milano')).toBe(3)
    expect(matchScore('Milano', 'Mil')).toBe(2)
    expect(matchScore('Mailandhalli', 'land')).toBe(1)
    expect(matchScore('Mailand', 'xyz')).toBe(0)
  })

  it('die getippte Sprache gewinnt: „Milano" in deutscher Anzeige findet Mailand vor Milano/Texas', () => {
    const hits = mergeSearch(
      {
        de: [r(4711281, 'Milano', 400, 'Texas'), r(3173435, 'Mailand', 1_300_000, 'Lombardei')],
        it: [r(3173435, 'Milano', 1_300_000, 'Lombardia')],
      },
      'Milano',
      'de',
    )
    expect(hits[0]).toMatchObject({ id: 3173435, matchLang: 'it', matchName: 'Milano' })
    // Name in der Anzeigesprache ist bekannt
    expect(hits[0]!.names.de).toEqual({ name: 'Mailand', region: 'Lombardei' })
    expect(hits[1]!.id).toBe(4711281)
  })

  it('„Cologne" findet Köln (englisch) vor kleinen Orten gleichen Namens', () => {
    const hits = mergeSearch(
      {
        de: [r(3178287, 'Cologne', 1000)],
        en: [r(2886242, 'Cologne', 1_000_000), r(3178287, 'Cologne', 1000)],
        ru: [r(2886242, 'Кёльн', 1_000_000)],
      },
      'Cologne',
      'ru',
    )
    expect(hits.map((h) => h.id)).toEqual([2886242, 3178287])
    expect(hits[0]!.names.ru?.name).toBe('Кёльн')
  })

  it('bei Gleichstand zählt die Anzeigesprache', () => {
    const hits = mergeSearch({ en: [r(1, 'Paris', 5)], fr: [r(1, 'Paris', 5)] }, 'Paris', 'fr')
    expect(hits[0]!.matchLang).toBe('fr')
  })
})
