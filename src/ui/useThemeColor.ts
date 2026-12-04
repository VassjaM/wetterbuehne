import { useEffect } from 'react'

/** Etwas länger als --sky-duration (2,4 s), damit der Endwert sicher ankommt. */
const FOLLOW_MS = 2800

/**
 * Android/Chrome färbt die Statusleiste nach `<meta name="theme-color">`. Der Himmel blendet per CSS-Transition
 * weich über – würde die Meta-Farbe sofort springen, passt die Leiste 2,4 s lang nicht zur Seite. Deshalb nach jeder
 * Änderung Bild für Bild den aktuell interpolierten Wert von --sky-top übernehmen.
 * (iPhone-Safari ab iOS 26 ignoriert theme-color – dafür gibt es `BarTint`.)
 */
export function useThemeColor(skyTop: string) {
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) return
    let raf = 0
    const until = performance.now() + FOLLOW_MS
    const step = () => {
      // body trägt die Transition – dort steht der gerade interpolierte Wert
      const now = getComputedStyle(document.body).getPropertyValue('--sky-top').trim()
      if (performance.now() < until) {
        if (now) meta.setAttribute('content', now)
        raf = requestAnimationFrame(step)
      } else {
        meta.setAttribute('content', skyTop)
      }
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [skyTop])
}
