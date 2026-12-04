/**
 * Zahnrad-Knopf oben rechts und das Einstellungsmenü: Einheit °C/°F, Animationen reduzieren, Entwicklermodus,
 * Quellenangaben.
 */
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useRef } from 'react'
import { writeUrl } from '../location/urlState'
import { useApp } from '../state/store'
import { DevDriver, DevSettings } from './DevSettings'
import { GearIcon } from './icons'
import { useDialog } from './useDialog'

const MENU_EASE = [0.32, 0.72, 0, 1] as const
const MENU_IN = { duration: 0.32, ease: MENU_EASE }
const MENU_OUT = { duration: 0.18, ease: MENU_EASE }

export function SettingsButton() {
  const open = useApp((s) => s.settingsOpen)
  const setOpen = useApp((s) => s.setSettingsOpen)
  return (
    <button
      type="button"
      className="round-button"
      aria-label="Einstellungen"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
    >
      <GearIcon size={21} />
    </button>
  )
}

export function SettingsMenu() {
  const open = useApp((s) => s.settingsOpen)
  const setOpen = useApp((s) => s.setSettingsOpen)
  const close = useCallback(() => setOpen(false), [setOpen])
  return (
    <>
      <DevDriver />
      <SettingsLayer open={open} close={close} />
    </>
  )
}

function SettingsLayer({ open, close }: { open: boolean; close: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <div
          key="settings-backdrop"
          className="backdrop"
          style={{ background: 'transparent', backdropFilter: 'none' }}
          onClick={close}
        />
      )}
      {open && <Panel key="settings-panel" onClose={close} />}
    </AnimatePresence>
  )
}

function Panel({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const unit = useApp((s) => s.unit)
  const reduced = useApp((s) => s.reducedMotion)
  const devMode = useApp((s) => s.devMode)
  useDialog(ref, true, onClose)

  const setUnit = (u: 'c' | 'f') => {
    const s = useApp.getState()
    s.setUnit(u)
    writeUrl(s.place, u, 'replace')
  }

  return (
    <motion.div
      ref={ref}
      className="settings"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      // Aufklappen aus dem Zahnrad heraus: weich auslaufend, Schließen kürzer. Nur transform + opacity (GPU).
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0, transition: reduced ? { duration: 0.12 } : MENU_IN }}
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.1 } }
          : { opacity: 0, scale: 0.94, y: -6, transition: MENU_OUT }
      }
    >
      <h2 id="settings-title">Einstellungen</h2>
      <div className="setting">
        <span id="unit-label">Einheit</span>
        <div className="segmented" role="group" aria-labelledby="unit-label">
          <button type="button" aria-pressed={unit === 'c'} onClick={() => setUnit('c')}>
            °C
          </button>
          <button type="button" aria-pressed={unit === 'f'} onClick={() => setUnit('f')}>
            °F
          </button>
        </div>
      </div>
      <div className="setting">
        <span id="motion-label">Animationen reduzieren</span>
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={reduced}
          aria-labelledby="motion-label"
          onClick={() => useApp.getState().setReducedMotion(!reduced)}
        />
      </div>
      <div className="setting">
        <span id="dev-label">Entwicklermodus</span>
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={devMode}
          aria-labelledby="dev-label"
          onClick={() => useApp.getState().setDevMode(!devMode)}
        />
      </div>
      {devMode && <DevSettings onClose={onClose} />}
      <p className="attribution">
        Wetter: <a href="https://open-meteo.com/">Open-Meteo</a> · Orte: Open-Meteo, BigDataCloud, ©{' '}
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
        <br />
        Nichts wird gespeichert. Inspiriert von (Not Boring) Weather.
      </p>
    </motion.div>
  )
}
