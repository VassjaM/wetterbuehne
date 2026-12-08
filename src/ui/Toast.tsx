import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { useT } from '../i18n/useT'
import { useApp } from '../state/store'
import { CloseIcon } from './icons'

/** Dezenter Hinweis (z. B. Standort abgelehnt). Verschwindet nach 7 s. */
export function Toast() {
  const toast = useApp((s) => s.toast)
  const hide = useApp((s) => s.hideToast)
  const { t } = useT()

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(hide, 7000)
    return () => clearTimeout(t)
  }, [toast, hide])

  return (
    <div role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="toast"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          >
            <p>{toast.text}</p>
            <button type="button" onClick={hide} aria-label={t.closeHint}>
              <CloseIcon size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
