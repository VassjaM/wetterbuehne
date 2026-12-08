/**
 * Ort, Einheit und Sprache in der URL (?place=…&lat=…&lon=…&id=…&unit=f&lang=en): lesen beim Start, schreiben bei
 * Änderungen. So lässt sich ein Ort als Link teilen – ohne jede Speicherung im Browser.
 */
import type { Place, TemperatureUnit } from '../data/types'
import { DEFAULT_LANG, detectLang, toLang, type Lang } from '../i18n'

/**
 * URL-Parameter sind englisch. Ältere Links nutzten deutsche Namen (`ort`, `einheit`, `sprache`) – die werden weiter
 * gelesen, aber nicht mehr geschrieben.
 */
const LEGACY = { place: 'ort', unit: 'einheit', lang: 'sprache' } as const

function param(p: URLSearchParams, key: keyof typeof LEGACY): string | null {
  return p.get(key) ?? p.get(LEGACY[key])
}

export const DEFAULT_PLACE: Place = {
  name: 'Köln',
  region: 'Nordrhein-Westfalen, Deutschland',
  lat: 50.9375,
  lon: 6.9603,
  source: 'default',
}

/** Liest `?place=…&lat=…&lon=…&id=…` – nur gültig, wenn Koordinaten plausibel sind (`id` optional). */
export function readPlaceFromUrl(search: string): Place | null {
  const p = new URLSearchParams(search)
  const lat = Number(p.get('lat'))
  const lon = Number(p.get('lon'))
  if (!p.has('lat') || !p.has('lon') || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const name = param(p, 'place')?.trim() || `${lat.toFixed(2)}, ${lon.toFixed(2)}`
  const id = Number(p.get('id'))
  return {
    name,
    region: p.get('region')?.trim() || undefined,
    lat,
    lon,
    ...(Number.isInteger(id) && id > 0 && { id }),
    source: 'url',
  }
}

export function readUnitFromUrl(search: string): TemperatureUnit {
  return param(new URLSearchParams(search), 'unit') === 'f' ? 'f' : 'c'
}

/** `?lang=xx` – null, wenn nicht gesetzt oder unbekannt. */
export function readLangFromUrl(search: string): Lang | null {
  return toLang(param(new URLSearchParams(search), 'lang'))
}

/** Sprache, mit der die App ohne `?lang=` startet (Browsersprache, sonst Deutsch). */
export function browserLang(): Lang {
  return typeof navigator === 'undefined'
    ? DEFAULT_LANG
    : detectLang(navigator.languages ?? [navigator.language])
}

/**
 * Baut den neuen Query-String. Eigener Standort landet bewusst NICHT in der URL (Privatsphäre),
 * ebenso die Standardstadt – damit bleibt die Start-URL sauber. Die Sprache steht nur drin, wenn sie von der
 * Startsprache (`startLang`, = Browsersprache) abweicht.
 */
export function buildSearch(
  place: Place,
  unit: TemperatureUnit,
  lang: Lang = DEFAULT_LANG,
  startLang: Lang = DEFAULT_LANG,
): string {
  const p = new URLSearchParams()
  if (place.source === 'search' || place.source === 'url') {
    p.set('place', place.name)
    if (place.region) p.set('region', place.region)
    p.set('lat', place.lat.toFixed(4))
    p.set('lon', place.lon.toFixed(4))
    // GeoNames-ID: damit zeigt ein geteilter Link den Ortsnamen in der Sprache des Empfängers
    if (place.id !== undefined) p.set('id', String(place.id))
  }
  if (unit === 'f') p.set('unit', 'f')
  if (lang !== startLang) p.set('lang', lang)
  const s = p.toString()
  return s ? `?${s}` : ''
}

/** Schreibt den Zustand in die URL; nimmt direkt `useApp.getState()` (oder eine Kopie mit anderem Ort). */
export function writeUrl(
  s: { place: Place; unit: TemperatureUnit; lang: Lang },
  mode: 'push' | 'replace',
): void {
  const search = buildSearch(s.place, s.unit, s.lang, browserLang())
  if (search === window.location.search) return
  const url = `${window.location.pathname}${search}${window.location.hash}`
  if (mode === 'push') window.history.pushState(null, '', url)
  else window.history.replaceState(null, '', url)
}
