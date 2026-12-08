import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef } from 'react'
import { ISLANDS, type IslandId } from '../domain/islands'
import { useT } from '../i18n/useT'
import { useApp } from '../state/store'
import { useDialog } from './useDialog'

const MENU_EASE = [0.32, 0.72, 0, 1] as const
const MENU_IN = { duration: 0.32, ease: MENU_EASE }
const MENU_OUT = { duration: 0.18, ease: MENU_EASE }

const previewUrl = (id: IslandId) => `${import.meta.env.BASE_URL}islands/${id}.png`

/**
 * Inselauswahl: kleines Menü über der unteren Knopfreihe (Stil wie die Einstellungen).
 * Je Insel eine 2D-Vorschau (Standbild des echten Modells, tools/island-previews.mjs) plus Name und Kurzbeschreibung.
 * Auswählen schließt das Menü; die Insel wechselt mit dem Flug (alte fliegt hinaus, neue fällt herein).
 */
export function IslandPicker() {
  const open = useApp((s) => s.islandPickerOpen)
  const setOpen = useApp((s) => s.setIslandPickerOpen)
  const searchOpen = useApp((s) => s.searchOpen)
  const close = useCallback(() => setOpen(false), [setOpen])

  // Suche geht auf → Auswahl zu (beide teilen sich die untere Bildschirmhälfte)
  useEffect(() => {
    if (searchOpen) close()
  }, [searchOpen, close])

  return (
    <AnimatePresence>
      {open && (
        <div
          key="island-backdrop"
          className="backdrop"
          style={{ background: 'transparent' }}
          onClick={close}
        />
      )}
      {open && <Panel key="island-panel" onClose={close} />}
    </AnimatePresence>
  )
}

function Panel({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const island = useApp((s) => s.island)
  const { t } = useT()
  const reduced = useApp((s) => s.reducedMotion)
  useDialog(ref, true, onClose)

  const choose = (id: IslandId) => {
    useApp.getState().setIsland(id)
    onClose()
  }

  return (
    <motion.div
      ref={ref}
      className="island-picker"
      role="dialog"
      aria-modal="true"
      aria-labelledby="island-picker-title"
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0, transition: reduced ? { duration: 0.12 } : MENU_IN }}
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.1 } }
          : { opacity: 0, scale: 0.94, y: 8, transition: MENU_OUT }
      }
    >
      <h2 id="island-picker-title">{t.chooseIsland}</h2>
      <div className="island-options" role="radiogroup" aria-labelledby="island-picker-title">
        {ISLANDS.map((i, n) => (
          <button
            key={i.id}
            type="button"
            role="radio"
            aria-checked={i.id === island}
            className="island-option"
            data-autofocus={
              i.id === island || (n === 0 && !ISLANDS.some((x) => x.id === island)) ? true : undefined
            }
            onClick={() => choose(i.id)}
          >
            <img className="island-option__preview" src={previewUrl(i.id)} alt="" width={64} height={64} />
            <span className="island-option__text">
              <span className="island-option__name">{t.islands[i.id].name}</span>
              <span className="island-option__note">{t.islands[i.id].note}</span>
            </span>
            {i.id === island && <span className="island-option__badge">{t.active}</span>}
          </button>
        ))}
      </div>
    </motion.div>
  )
}
