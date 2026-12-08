/**
 * Ortssuche über die Open-Meteo-Geocoding-API (Name → Orte mit Koordinaten) und Ortsnamen je Sprache.
 *
 * Die API gleicht nur gegen Namen in der angefragten Sprache ab (plus Ortsname/Englisch): „Кёльн" mit `de` findet
 * nichts, „Milano" mit `de` nur Milano in Texas. Deshalb sucht `searchAllLanguages` in allen Sprachen parallel und
 * `mergeSearch` führt die Treffer über die ID zusammen – so findet man Orte in der Sprache, in der man tippt,
 * und sieht sie trotzdem in der Anzeigesprache.
 */
import type { Place } from './types'

const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search'
const GET_URL = 'https://geocoding-api.open-meteo.com/v1/get'

interface RawResult {
  id: number
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
  population?: number
}

export interface SearchResult extends Place {
  id: number
  population: number
}

/** Name + Region eines Ortes in einer Sprache. */
export interface PlaceNames {
  name: string
  region?: string
}

const regionOf = (r: Pick<RawResult, 'admin1' | 'country'>) =>
  [r.admin1, r.country].filter(Boolean).join(', ') || undefined

export function parseSearch(raw: { results?: RawResult[] }): SearchResult[] {
  return (raw.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    region: regionOf(r),
    lat: r.latitude,
    lon: r.longitude,
    population: r.population ?? 0,
    source: 'search' as const,
  }))
}

/** Suche in einer Sprache (`lang` = ISO-639-1, z. B. „de", „ru"); die Namen kommen in dieser Sprache zurück. */
export async function searchPlaces(
  query: string,
  lang = 'de',
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const params = new URLSearchParams({ name: q, count: '8', language: lang, format: 'json' })
  const res = await fetch(`${SEARCH_URL}?${params.toString()}`, { signal })
  if (!res.ok) throw new Error(`Ortssuche nicht erreichbar (${res.status})`)
  return parseSearch(await res.json())
}

export type SearchByLang = Record<string, SearchResult[]>

/** Sucht parallel in allen `langs`. Einzelne Fehlschläge zählen als leer; schlagen alle fehl, gibt es einen Fehler. */
export async function searchAllLanguages(
  query: string,
  langs: readonly string[],
  signal?: AbortSignal,
): Promise<SearchByLang> {
  const settled = await Promise.allSettled(langs.map((l) => searchPlaces(query, l, signal)))
  if (settled.every((s) => s.status === 'rejected')) {
    const first = settled[0]
    throw first?.status === 'rejected' ? first.reason : new Error('Ortssuche nicht erreichbar')
  }
  return Object.fromEntries(
    langs.map((l, i) => [l, settled[i]?.status === 'fulfilled' ? settled[i].value : []]),
  )
}

/** Für den Vergleich: klein, ohne Akzente/Umlaute-Punkte („Köln" → „koln", „Кёльн" → „кельн"). */
export function normalizeName(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

/** Wie gut passt der Name zur Eingabe? 3 = genau, 2 = Wortanfang, 1 = enthalten, 0 = nur unscharf gefunden. */
export function matchScore(name: string, query: string): number {
  const n = normalizeName(name)
  const q = normalizeName(query)
  if (!q) return 0
  if (n === q) return 3
  if (n.startsWith(q)) return 2
  return n.includes(q) ? 1 : 0
}

export interface SearchHit {
  id: number
  lat: number
  lon: number
  population: number
  /** Namen in allen Sprachen, in denen die Suche diesen Ort geliefert hat */
  names: Record<string, PlaceNames>
  /** Sprache und Name, die am besten zur Eingabe passen („geschriebene Sprache") */
  matchLang: string
  matchName: string
  score: number
}

/**
 * Führt die Treffer aller Sprachen über die ID zusammen und sortiert: wie gut der Name in irgendeiner Sprache zur
 * Eingabe passt (die geschriebene Sprache gewinnt), dann Einwohnerzahl, bei Gleichstand die Anzeigesprache.
 */
export function mergeSearch(
  byLang: SearchByLang,
  query: string,
  displayLang: string,
  limit = 8,
): SearchHit[] {
  const hits = new Map<number, SearchHit>()
  for (const [lang, results] of Object.entries(byLang)) {
    for (const r of results) {
      const score = matchScore(r.name, query)
      const hit = hits.get(r.id) ?? {
        id: r.id,
        lat: r.lat,
        lon: r.lon,
        population: r.population,
        names: {},
        matchLang: lang,
        matchName: r.name,
        score: -1,
      }
      hit.names[lang] = { name: r.name, region: r.region }
      const better = score > hit.score || (score === hit.score && lang === displayLang)
      if (better) Object.assign(hit, { matchLang: lang, matchName: r.name, score })
      hits.set(r.id, hit)
    }
  }
  return [...hits.values()]
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.population - a.population ||
        Number(b.matchLang === displayLang) - Number(a.matchLang === displayLang),
    )
    .slice(0, limit)
}

/** Name + Region eines Ortes per GeoNames-ID in der Sprache `lang`. */
export async function getPlaceNames(id: number, lang: string, signal?: AbortSignal): Promise<PlaceNames> {
  const params = new URLSearchParams({ id: String(id), language: lang })
  const res = await fetch(`${GET_URL}?${params.toString()}`, { signal })
  if (!res.ok) throw new Error(`Ort nicht erreichbar (${res.status})`)
  const r = (await res.json()) as RawResult
  return { name: r.name, region: regionOf(r) }
}
