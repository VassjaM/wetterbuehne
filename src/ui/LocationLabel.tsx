import { useApp } from '../state/store'
import { PinIcon } from './icons'

const HINT: Record<string, string> = {
  default: 'Standardstadt',
  url: 'Aus Link',
  search: 'Gesuchte Stadt',
  geolocation: 'Dein Standort',
}

/**
 * Ort klein und zentriert oben (wie ein Etikett), darunter der Hinweis zur Herkunft.
 * Der Standort-Knopf sitzt als Pille unten neben der Suche (`LocatePill`).
 */
export function LocationLabel() {
  const place = useApp((s) => s.place)

  return (
    <div className="location">
      {/* aria-live: Screenreader hören den Ortswechsel */}
      <h1 className="location__name" aria-live="polite">
        {place.name}
      </h1>
      <div className="location__hint">
        {place.source === 'geolocation' && <PinIcon size={10} />}
        <span>{HINT[place.source]}</span>
      </div>
    </div>
  )
}
