import { useT } from '../i18n/useT'
import { useApp } from '../state/store'
import { PinIcon } from './icons'
import { usePlaceLabel } from './placeLabel'

/**
 * Ort klein und zentriert oben (wie ein Etikett), darunter der Hinweis zur Herkunft.
 * Der Standort-Knopf sitzt als Pille unten neben der Suche (`LocatePill`).
 */
export function LocationLabel() {
  const place = useApp((s) => s.place)
  const { t } = useT()
  const label = usePlaceLabel(place)

  return (
    <div className="location">
      {/* aria-live: Screenreader hören den Ortswechsel */}
      <h1 className="location__name" aria-live="polite">
        {label.name}
      </h1>
      <div className="location__hint">
        {place.source === 'geolocation' && <PinIcon size={10} />}
        <span>{t.placeSource[place.source]}</span>
      </div>
    </div>
  )
}
