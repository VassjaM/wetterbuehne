/** React-Query-Hooks für Wetter und Ortssuche (Caching, automatisches Nachladen, Entprellen der Suche). */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { fetchForecast } from './openMeteo'
import { searchPlaces } from './geocoding'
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

export function usePlaceSearch(query: string) {
  const q = useDebounced(query.trim(), 250)
  return useQuery({
    queryKey: ['search', q.toLowerCase()],
    queryFn: ({ signal }) => searchPlaces(q, signal),
    enabled: q.length >= 2,
    staleTime: 60 * 60 * 1000,
    placeholderData: keepPreviousData,
  })
}
