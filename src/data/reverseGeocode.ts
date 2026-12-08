/**
 * Koordinaten → Stadtname.
 * 1. BigDataCloud „reverse-geocode-client" (kostenlos, ohne Key, für Browser-Geolocation gedacht)
 * 2. Fallback: Nominatim (OpenStreetMap, © OSM-Mitwirkende, ODbL)
 * 3. Letzter Fallback: null → UI zeigt „Mein Standort"
 */
export interface ReverseResult {
  name: string
  region?: string
}

export function parseBigDataCloud(raw: {
  city?: string
  locality?: string
  principalSubdivision?: string
  countryName?: string
}): ReverseResult | null {
  const name = raw.city || raw.locality
  if (!name) return null
  return { name, region: [raw.principalSubdivision, raw.countryName].filter(Boolean).join(', ') || undefined }
}

export function parseNominatim(raw: { address?: Record<string, string | undefined> }): ReverseResult | null {
  const a = raw.address ?? {}
  const name = a.city || a.town || a.village || a.municipality || a.suburb || a.county
  if (!name) return null
  return { name, region: [a.state, a.country].filter(Boolean).join(', ') || undefined }
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

export async function reverseGeocode(
  lat: number,
  lon: number,
  /** Sprache der Ortsnamen (ISO-639-1) */
  lang = 'de',
  signal?: AbortSignal,
): Promise<ReverseResult | null> {
  try {
    const p = new URLSearchParams({ latitude: String(lat), longitude: String(lon), localityLanguage: lang })
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${p.toString()}`, {
      signal,
    })
    if (res.ok) {
      const r = parseBigDataCloud(await res.json())
      if (r) return r
    }
  } catch (e) {
    if (isAbort(e)) throw e
  }
  try {
    const p = new URLSearchParams({ lat: String(lat), lon: String(lon), format: 'jsonv2', zoom: '10' })
    p.set('accept-language', lang)
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${p.toString()}`, { signal })
    if (res.ok) return parseNominatim(await res.json())
  } catch (e) {
    if (isAbort(e)) throw e
  }
  return null
}
