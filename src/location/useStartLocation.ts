import { useCallback, useEffect } from 'react'
import { reverseGeocode } from '../data/reverseGeocode'
import { useApp } from '../state/store'
import { messagesFor } from '../i18n'
import { GeoError, getPosition, queryGeoPermission } from './geolocation'
import { browserLang, DEFAULT_PLACE, readLangFromUrl, readPlaceFromUrl, writeUrl } from './urlState'

/** Holt den Standort, löst ihn in einen Stadtnamen auf und wechselt dorthin. */
export function useLocateMe() {
  return useCallback(async () => {
    const { setLocationStatus, setPlace, showToast } = useApp.getState()
    setLocationStatus('locating')
    try {
      const { lat, lon } = await getPosition()
      const name = await reverseGeocode(lat, lon, useApp.getState().lang).catch(() => null)
      // Ohne Namen zeigt die UI „Mein Standort" in der gewählten Sprache (placeLabel)
      setPlace({ name: name?.name ?? '', region: name?.region, lat, lon, source: 'geolocation' })
      setLocationStatus('located')
      writeUrl(useApp.getState(), 'replace')
    } catch (e) {
      const kind = e instanceof GeoError ? e.kind : 'unavailable'
      setLocationStatus(kind === 'denied' ? 'denied' : kind === 'unsupported' ? 'unsupported' : 'error')
      showToast(messagesFor(useApp.getState().lang).geoError[kind])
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

    // Zurück/Vor im Browser: Ort und Sprache aus der URL übernehmen.
    const onPop = () => {
      const p = readPlaceFromUrl(window.location.search)
      useApp.getState().setPlace(p ?? DEFAULT_PLACE)
      useApp.getState().setLang(readLangFromUrl(window.location.search) ?? browserLang())
    }
    window.addEventListener('popstate', onPop)
    return () => {
      cancelled = true
      window.removeEventListener('popstate', onPop)
    }
  }, [locate])
}
