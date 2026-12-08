import { useLocateMe } from '../location/useStartLocation'
import { useT } from '../i18n/useT'
import { useApp } from '../state/store'
import { PinIcon } from './icons'

/**
 * Ist die Standort-Pille gerade da? Nur solange der eigene Standort noch nicht genutzt wird.
 * Bestimmt die ganze untere Knopfreihe: ohne sie rückt die Suche nach links und die Insel-Pille wird breiter.
 */
export function useLocateVisible() {
  const source = useApp((s) => s.place.source)
  const status = useApp((s) => s.locationStatus)
  return source !== 'geolocation' && (status === 'prompt' || status === 'locating')
}

/**
 * „Standort" als Pille unten links neben dem Such-Button (Daumenzone).
 * Blendet aus, wenn die Suche aufgeht.
 */
export function LocatePill() {
  const status = useApp((s) => s.locationStatus)
  const searchOpen = useApp((s) => s.searchOpen)
  const locate = useLocateMe()
  const { t } = useT()
  if (!useLocateVisible()) return null

  return (
    <button
      type="button"
      className="chip-button bottom-pill locate-pill"
      data-hidden={searchOpen}
      tabIndex={searchOpen ? -1 : undefined}
      onClick={() => void locate()}
      aria-busy={status === 'locating'}
      disabled={status === 'locating'}
      aria-label={t.useMyLocation}
    >
      <PinIcon size={13} />
      {status === 'locating' ? t.locating : t.location}
    </button>
  )
}
