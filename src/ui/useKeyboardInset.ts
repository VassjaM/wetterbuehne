import { useEffect, type RefObject } from 'react'
import { keyboardInset } from '../domain/viewport'

/**
 * Solange `active`: misst die Bildschirmtastatur über die VisualViewport-API und schreibt
 * `--kb` (verdeckte Höhe) und `--vv-h` (sichtbare Höhe) als CSS-Variablen an `ref`, plus `data-kb`, wenn eine
 * Tastatur offen ist. Direkt am DOM statt über React-State: kein Re-Render pro Viewport-Ereignis.
 */
export function useKeyboardInset(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current
    const vv = window.visualViewport
    if (!active || !el || !vv) return

    const update = () => {
      // iOS schiebt beim Fokussieren gern das ganze Dokument hoch – wir heben die Suche selbst an.
      if (window.scrollY !== 0) window.scrollTo(0, 0)
      const kb = keyboardInset(window.innerHeight, vv.height, vv.offsetTop)
      el.style.setProperty('--kb', `${kb}px`)
      el.style.setProperty('--vv-h', `${Math.round(vv.height)}px`)
      el.toggleAttribute('data-kb', kb > 0)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      el.removeAttribute('data-kb')
      el.style.removeProperty('--kb')
      el.style.removeProperty('--vv-h')
      // Suche zu: eine von iOS hinterlassene Verschiebung zurücksetzen. Sonst zeigt Safari oben echte Seitenpixel
      // statt der Hintergrundfarbe → Leiste an der Dynamic Island passt nicht mehr zum Himmel.
      if (window.scrollY !== 0) window.scrollTo(0, 0)
    }
  }, [ref, active])
}
