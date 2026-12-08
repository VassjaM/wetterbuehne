/** React-Query-Hooks für Wetter und Ortssuche (Caching, automatisches Nachladen, Entprellen der Suche). */
import { keepPreviousData, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { fetchForecast } from './openMeteo'
import { getPlaceNames, mergeSearch, normalizeName, searchAllLanguages, type PlaceNames } from './geocoding'
import { reverseGeocode } from './reverseGeocode'
import type { Place } from './types'

export function useForecast(place: Place) {
  return useQuery({
    queryKey: ['forecast', place.lat.toFixed(3), place.lon.toFixed(3)],
    queryFn: ({ signal }) => fetchForecast(place.lat, place.lon, signal),
    staleTime: 10 * 60 * 1000,
    refetchInterval: 15 * 60 * 1000,
    refetchOnWindowFocus: true,
    // Beim Stadtwechsel die alten Daten zeigen, bis die neuen da sind (keine Lücke).
    placeholderData: keepPreviousData,
    retry: 2,
  })
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Cache-Schlüssel für den Namen eines Ortes in einer Sprache (gefüllt von der Suche, sonst nachgeladen). */
const placeKey = (key: string | number, lang: string) => ['place', key, lang] as const

/** Schon geladener Name eines Ortes in einer Sprache (oder undefined). */
export function cachedPlaceNames(client: QueryClient, id: number, lang: string): PlaceNames | undefined {
  return client.getQueryData<PlaceNames>(placeKey(id, lang))
}

/**
 * Ortssuche in allen Sprachen (`langs`), sortiert für die Anzeigesprache `lang`: die Sprache, in der getippt wurde,
 * gewinnt (siehe `mergeSearch`). Die gefundenen Namen je Sprache landen gleich im Cache von `usePlaceNames`.
 */
export function usePlaceSearch(query: string, lang: string, langs: readonly string[]) {
  const q = useDebounced(query.trim(), 300)
  const client = useQueryClient()
  const res = useQuery({
    queryKey: ['search', normalizeName(q)],
    queryFn: async ({ signal }) => {
      const byLang = await searchAllLanguages(q, langs, signal)
      for (const [l, results] of Object.entries(byLang))
        for (const r of results) client.setQueryData(placeKey(r.id, l), { name: r.name, region: r.region })
      return byLang
    },
    enabled: q.length >= 2,
    staleTime: 60 * 60 * 1000,
    placeholderData: keepPreviousData,
  })
  const hits = useMemo(() => (res.data ? mergeSearch(res.data, q, lang) : undefined), [res.data, q, lang])
  return { hits, isFetching: res.isFetching, isError: res.isError }
}

/**
 * Name + Region eines Ortes in der Sprache `lang`: über die GeoNames-ID (gesuchte Orte, Links mit `id`) oder per
 * Rückwärtssuche (eigener Standort). Ohne beides – oder solange es lädt – `undefined`; dann zeigt die UI den
 * gespeicherten Namen.
 */
export function usePlaceNames(place: Place, lang: string): PlaceNames | undefined {
  const byId = place.id !== undefined
  const byPosition = !byId && place.source === 'geolocation'
  const { data } = useQuery({
    queryKey: placeKey(byId ? place.id! : `${place.lat.toFixed(3)},${place.lon.toFixed(3)}`, lang),
    queryFn: ({ signal }) =>
      byId ? getPlaceNames(place.id!, lang, signal) : reverseGeocode(place.lat, place.lon, lang, signal),
    enabled: byId || byPosition,
    staleTime: Infinity,
    retry: 1,
  })
  return data ?? undefined
}
