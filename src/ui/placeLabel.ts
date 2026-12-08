import { usePlaceNames } from '../data/queries'
import type { PlaceNames } from '../data/geocoding'
import type { Place } from '../data/types'
import { useT } from '../i18n/useT'

/**
 * Anzeigename eines Ortes in der gewählten Sprache:
 * - Standardstadt (Köln) und unbenannter eigener Standort kommen aus den Texten,
 * - gesuchte Orte (GeoNames-ID) und der eigene Standort werden in der Sprache nachgeladen (Cache, einmal je Sprache),
 * - bis dahin – oder ohne ID (alte Links) – steht der gespeicherte Name da.
 */
export function usePlaceLabel(place: Place): PlaceNames {
  const { t, lang } = useT()
  const names = usePlaceNames(place, lang)
  if (place.source === 'default') return t.defaultPlace
  if (names) return names
  if (place.source === 'geolocation' && !place.name) return { name: t.myLocation, region: place.region }
  return { name: place.name, region: place.region }
}
