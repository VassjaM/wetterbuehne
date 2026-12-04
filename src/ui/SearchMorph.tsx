import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { usePlaceSearch } from '../data/queries'
import type { Place } from '../data/types'
import { useLocateMe } from '../location/useStartLocation'
import { writeUrl } from '../location/urlState'
import { useApp } from '../state/store'
import { CloseIcon, PinIcon, SearchIcon } from './icons'
import { useDialog } from './useDialog'
import { useKeyboardInset } from './useKeyboardInset'
import { useLocateVisible } from './LocatePill'

type Option = { key: string; kind: 'locate' } | { key: string; kind: 'place'; place: Place }

const FAB = 60
/** Ohne Standort-Pille rückt die Knopfreihe so weit nach links (muss zu --row-shift in global.css passen). */
const ROW_SHIFT = 94
const MAX_W = 560

/**
 * Endbreite des Panels = Inhaltsbreite des Docks. Den Randabstand (responsiv, inkl. Safe-Area) legt
 * `.search-dock` per CSS-padding fest – hier wird nur gemessen.
 */
function usePanelWidth(dock: React.RefObject<HTMLDivElement | null>) {
  const [w, setW] = useState(() =>
    Math.min(MAX_W, (typeof window !== 'undefined' ? window.innerWidth : 400) - 48),
  )
  useEffect(() => {
    const el = dock.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setW(Math.min(MAX_W, Math.floor(entry.contentRect.width)))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [dock])
  return w
}

/**
 * Such-Icon unten mittig, das sich in eine ausfahrende Suchleiste verwandelt.
 * EIN Element, unten mittig verankert, animiert nur Breite/Höhe/Rundung – dadurch wächst es nach oben auf
 * und schrumpft beim Schließen direkt zurück an seinen Platz (kein Umweg über die Panel-Mitte).
 * Schließen: nach unten wischen, daneben tippen oder Esc.
 */
export function SearchMorph() {
  const open = useApp((s) => s.searchOpen)
  const setOpen = useApp((s) => s.setSearchOpen)
  const reduced = useApp((s) => s.reducedMotion)
  const locateVisible = useLocateVisible()
  const close = useCallback(() => setOpen(false), [setOpen])
  const ref = useRef<HTMLDivElement>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const width = usePanelWidth(dockRef)
  // Bildschirmtastatur (iOS + Android): Suche darüber anheben, sonst tippt man blind.
  useKeyboardInset(dockRef, open)

  // Beim Schließen bleibt der Panel-Inhalt stehen, bis die Schrumpf-Animation fertig ist –
  // sonst würde die Höhe sofort auf die Button-Größe springen. (Abgeleiteter Zustand, synchron im Render.)
  const [closing, setClosing] = useState(false)
  const [lastOpen, setLastOpen] = useState(open)
  if (open !== lastOpen) {
    setLastOpen(open)
    setClosing(!open)
  }
  const showPanel = open || closing

  const spring = reduced
    ? { duration: 0.15 }
    : { type: 'spring' as const, stiffness: 520, damping: 42, mass: 0.9 }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 80 || info.velocity.y > 500) close()
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            className="backdrop"
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>
      <div className="search-dock" ref={dockRef}>
        <motion.div
          ref={ref}
          className="search-morph"
          data-open={open}
          role={open ? 'dialog' : undefined}
          aria-modal={open ? true : undefined}
          aria-label={open ? 'Ort suchen' : undefined}
          initial={false}
          animate={{
            // geschlossen: Platz für [Standort] [Suche] [Insel] bzw. [Suche] [Insel auswählen]; offen: mittig
            x: open || locateVisible ? 0 : -ROW_SHIFT,
            width: open ? width : FAB,
            height: open ? 'auto' : FAB,
            borderRadius: open ? 22 : FAB / 2,
          }}
          transition={spring}
          drag={open ? 'y' : false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.6 }}
          dragSnapToOrigin
          onDragEnd={onDragEnd}
          onAnimationComplete={() => {
            if (!open) setClosing(false)
          }}
        >
          {showPanel ? (
            <SearchPanel onClose={close} containerRef={ref} shown={open} width={width} />
          ) : (
            <motion.button
              type="button"
              className="search-fab"
              aria-label="Ort suchen"
              aria-haspopup="dialog"
              onClick={() => setOpen(true)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: reduced ? 0 : 0.08 } }}
              whileTap={reduced ? undefined : { scale: 0.9 }}
            >
              <SearchIcon size={24} />
            </motion.button>
          )}
        </motion.div>
      </div>
    </>
  )
}

function SearchPanel({
  onClose,
  containerRef,
  shown,
  width,
}: {
  onClose: () => void
  containerRef: React.RefObject<HTMLDivElement | null>
  /** false während der Schließ-Animation: Inhalt blendet aus, Fokus-Falle ist aus */
  shown: boolean
  /** Endbreite – fest, damit die Höhe nicht am schmalen Startzustand gemessen wird */
  width: number
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const recent = useApp((s) => s.recent)
  const status = useApp((s) => s.locationStatus)
  const place = useApp((s) => s.place)
  const locate = useLocateMe()
  const { data, isFetching, isError } = usePlaceSearch(query)
  useDialog(containerRef, shown, onClose)

  const searching = query.trim().length >= 2
  const places: Place[] = searching ? (data ?? []) : recent
  const canLocate = status !== 'unsupported' && place.source !== 'geolocation'
  const options: Option[] = [
    ...(canLocate && !searching ? [{ key: 'locate', kind: 'locate' as const }] : []),
    ...places.map((p) => ({ key: `${p.lat},${p.lon}`, kind: 'place' as const, place: p })),
  ]

  const choose = (o: Option | undefined) => {
    if (!o) return
    const s = useApp.getState()
    if (o.kind === 'locate') {
      void locate()
    } else {
      const p: Place = { ...o.place, source: 'search' }
      s.setPlace(p)
      s.addRecent(p)
      writeUrl(p, s.unit, 'push')
    }
    onClose()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(options.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choose(options[active])
    }
  }

  const optionId = (i: number) => `${listId}-opt-${i}`

  return (
    <motion.div
      className="search-panel"
      // Feste Endbreite: Die Hülle animiert height 'auto' und misst dafür den Inhalt beim Start. Wäre der Inhalt
      // so schmal wie der Button (60 px), bräche er in viele Zeilen um → Suche schießt hoch und springt dann zurück.
      style={{ width }}
      initial={{ opacity: 0 }}
      animate={
        shown
          ? { opacity: 1, transition: { delay: 0.1, duration: 0.18 } }
          : { opacity: 0, transition: { duration: 0.1 } }
      }
      inert={!shown}
    >
      <div className="search-panel__grip" aria-hidden="true" />
      <ul
        id={listId}
        role="listbox"
        aria-label="Suchergebnisse"
        className="search-results"
        onPointerDownCapture={(e) => e.stopPropagation()}
      >
        {!searching && recent.length > 0 && (
          <li role="presentation" className="label search-results__label">
            Zuletzt gesucht
          </li>
        )}
        {options.map((o, i) => (
          <li
            key={o.key}
            id={optionId(i)}
            role="option"
            tabIndex={-1}
            aria-selected={i === active}
            className="search-option"
            // pointermove statt pointerenter: Liste, die unter stillstehender Maus neu erscheint, verschiebt die Auswahl nicht
            onPointerMove={() => i !== active && setActive(i)}
            onClick={() => choose(o)}
          >
            {o.kind === 'locate' ? (
              <>
                <PinIcon size={16} />
                <span className="search-option__name">Meinen Standort verwenden</span>
              </>
            ) : (
              <span>
                <span className="search-option__name">{o.place.name}</span>
                {o.place.region && <span className="search-option__region">{o.place.region}</span>}
              </span>
            )}
          </li>
        ))}
        {searching && !isFetching && !isError && data?.length === 0 && (
          <li role="presentation" className="search-empty">
            Keine Orte für „{query.trim()}" gefunden.
          </li>
        )}
        {isError && (
          <li role="presentation" className="search-empty">
            Suche gerade nicht erreichbar. Bitte später erneut versuchen.
          </li>
        )}
        {!searching && recent.length === 0 && (
          <li role="presentation" className="search-empty">
            Tippe einen Stadtnamen ein – z. B. Hamburg, Wien oder Lissabon.
          </li>
        )}
      </ul>

      {/* Eingabe unten in der Daumenzone, Ergebnisse wachsen nach oben */}
      <div className="search-input-row">
        <SearchIcon size={20} />
        <input
          data-autofocus
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Stadt suchen …"
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={options[active] ? optionId(active) : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          onPointerDownCapture={(e) => e.stopPropagation()}
        />
        <button
          type="button"
          className="round-button round-button--small"
          aria-label="Suche schließen"
          onClick={onClose}
        >
          <CloseIcon size={14} />
        </button>
      </div>
    </motion.div>
  )
}
