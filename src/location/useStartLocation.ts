import { useCallback, useEffect } from 'react'
import { reverseGeocode } from '../data/reverseGeocode'
import { useApp } from '../state/store'
import { GeoError, geoErrorMessage, getPosition, queryGeoPermission } from './geolocation'
import { DEFAULT_PLACE, readPlaceFromUrl, writeUrl } from './urlState'

/** Holt den Standort, löst ihn in einen Stadtnamen auf und wechselt dorthin. */
export function useLocateMe() {
  return useCallback(async () => {
    const { setLocationStatus, setPlace, showToast } = useApp.getState()
    setLocationStatus('locating')
    try {
      const { lat, lon } = await getPosition()
      const name = await reverseGeocode(lat, lon).catch(() => null)
      setPlace({ name: name?.name ?? 'Mein Standort', region: name?.region, lat, lon, source: 'geolocation' })
      setLocationStatus('located')
      writeUrl(useApp.getState().place, useApp.getState().unit, 'replace')
    } catch (e) {
      const kind = e instanceof GeoError ? e.kind : 'unavailable'
      setLocationStatus(kind === 'denied' ? 'denied' : kind === 'unsupported' ? 'unsupported' : 'error')
      showToast(e instanceof GeoError ? e.message : geoErrorMessage('unavailable'))
    }
  }, [])
}

/**
 * Startlogik – Priorität: Ort in URL > Standort > Standardstadt.
 * 1. URL hat Koordinaten → fertig (schon im Store-Initialwert).
 * 2. Sonst steht sofort Köln da; Permissions-API prüfen:
 *    granted → direkt orten; prompt/unbekannt → Button anzeigen; denied → still bei Köln bleiben.
 */
export function useStartLocation() {
  const locate = useLocateMe()

  useEffect(() => {
    let cancelled = false
    const fromUrl = readPlaceFromUrl(window.location.search)
    if (fromUrl) {
      // Auch bei URL-Ort den Button anbieten, falls Standort später gewünscht ist.
      queryGeoPermission().then((s) => {
        if (!cancelled) useApp.getState().setLocationStatus(s === 'unsupported' ? 'unsupported' : 'prompt')
      })
    } else {
      queryGeoPermission().then((s) => {
        if (cancelled) return
        if (s === 'granted') void locate()
        else if (s === 'denied') useApp.getState().setLocationStatus('denied')
        else if (s === 'unsupported') useApp.getState().setLocationStatus('unsupported')
        else useApp.getState().setLocationStatus('prompt')
      })
    }

    // Zurück/Vor im Browser: Ort aus der URL übernehmen.
    const onPop = () => {
      const p = readPlaceFromUrl(window.location.search)
      useApp.getState().setPlace(p ?? DEFAULT_PLACE)
    }
    window.addEventListener('popstate', onPop)
    return () => {
      cancelled = true
      window.removeEventListener('popstate', onPop)
    }
  }, [locate])
}
