/**
 * Ort und Einheit in der URL (?ort=…&lat=…&lon=…&einheit=f): lesen beim Start, schreiben bei Änderungen.
 * So lässt sich ein Ort als Link teilen – ohne jede Speicherung im Browser.
 */
import type { Place, TemperatureUnit } from '../data/types'

export const DEFAULT_PLACE: Place = {
  name: 'Köln',
  region: 'Nordrhein-Westfalen, Deutschland',
  lat: 50.9375,
  lon: 6.9603,
  source: 'default',
}

/** Liest `?ort=…&lat=…&lon=…` – nur gültig, wenn Koordinaten plausibel sind. */
export function readPlaceFromUrl(search: string): Place | null {
  const p = new URLSearchParams(search)
  const lat = Number(p.get('lat'))
  const lon = Number(p.get('lon'))
  if (!p.has('lat') || !p.has('lon') || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const name = p.get('ort')?.trim() || `${lat.toFixed(2)}, ${lon.toFixed(2)}`
  return { name, region: p.get('region')?.trim() || undefined, lat, lon, source: 'url' }
}

export function readUnitFromUrl(search: string): TemperatureUnit {
  return new URLSearchParams(search).get('einheit') === 'f' ? 'f' : 'c'
}

/**
 * Baut den neuen Query-String. Eigener Standort landet bewusst NICHT in der URL (Privatsphäre),
 * ebenso die Standardstadt – damit bleibt die Start-URL sauber.
 */
export function buildSearch(place: Place, unit: TemperatureUnit): string {
  const p = new URLSearchParams()
  if (place.source === 'search' || place.source === 'url') {
    p.set('ort', place.name)
    if (place.region) p.set('region', place.region)
    p.set('lat', place.lat.toFixed(4))
    p.set('lon', place.lon.toFixed(4))
  }
  if (unit === 'f') p.set('einheit', 'f')
  const s = p.toString()
  return s ? `?${s}` : ''
}

export function writeUrl(place: Place, unit: TemperatureUnit, mode: 'push' | 'replace'): void {
  const search = buildSearch(place, unit)
  if (search === window.location.search) return
  const url = `${window.location.pathname}${search}${window.location.hash}`
  if (mode === 'push') window.history.pushState(null, '', url)
  else window.history.replaceState(null, '', url)
}
