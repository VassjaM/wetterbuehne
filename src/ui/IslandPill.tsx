import { useT } from '../i18n/useT'
import { useApp } from '../state/store'
import { IslandIcon } from './icons'
import { useLocateVisible } from './LocatePill'

/**
 * „Insel" als Pille unten rechts neben dem Such-Button – öffnet die Inselauswahl.
 * Ist die Standort-Pille weg, heißt sie „Insel auswählen" und wird breiter (die Suche rückt dafür nach links).
 */
export function IslandPill() {
  const searchOpen = useApp((s) => s.searchOpen)
  const pickerOpen = useApp((s) => s.islandPickerOpen)
  const setPickerOpen = useApp((s) => s.setIslandPickerOpen)
  const wide = !useLocateVisible()
  const { t } = useT()
  const hidden = searchOpen

  return (
    <button
      type="button"
      className="chip-button bottom-pill island-pill"
      data-wide={wide}
      data-hidden={hidden}
      tabIndex={hidden ? -1 : undefined}
      aria-haspopup="dialog"
      aria-expanded={pickerOpen}
      onClick={() => setPickerOpen(!pickerOpen)}
    >
      <IslandIcon size={16} />
      {wide ? t.chooseIslandShort : t.island}
    </button>
  )
}
