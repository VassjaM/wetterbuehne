/** Ortssuche über die Open-Meteo-Geocoding-API (Name → Orte mit Koordinaten). */
import type { Place } from './types'

const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search'

interface RawResult {
  id: number
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
}

export interface SearchResult extends Place {
  id: number
}

export function parseSearch(raw: { results?: RawResult[] }): SearchResult[] {
  return (raw.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', ') || undefined,
    lat: r.latitude,
    lon: r.longitude,
    source: 'search' as const,
  }))
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const params = new URLSearchParams({ name: q, count: '8', language: 'de', format: 'json' })
  const res = await fetch(`${SEARCH_URL}?${params.toString()}`, { signal })
  if (!res.ok) throw new Error(`Ortssuche nicht erreichbar (${res.status})`)
  return parseSearch(await res.json())
}
