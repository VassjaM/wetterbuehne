import { useEffect, useState } from 'react'

/** Etwas länger als --sky-duration (2,4 s): erst danach steht die Endfarbe. */
const AFTER_SKY_MS = 2600
/** Etwas länger als die längste Overlay-Schließ-Animation. */
const AFTER_OVERLAY_MS = 500

/**
 * Farbquellen für Safaris Leisten (iPhone, ab iOS 26): oben an der Dynamic Island, unten an der Suchleiste.
 *
 * Safari ignoriert theme-color und liest die Hintergrundfarbe fixierter Elemente am Rand – aber offenbar nur, wenn
 * solche Elemente neu auftauchen (Laden, DOM-Änderung), NICHT wenn sich nur ihre Farbe ändert. Auf dem iPhone
 * gemessen: nach einem Stadtwechsel hatten unsere Elemente die neue Farbe, Safaris Leiste blieb bei der alten.
 *
 * Deshalb werden beide Streifen nach jedem Himmelswechsel (wenn die Überblendung fertig ist) und nach jedem
 * Schließen eines Overlays über einen neuen `key` komplett neu erzeugt. Für Safari sind das neue fixierte
 * Elemente, die es einlesen muss. Die Farbe kommt aus --sky-top/--sky-bottom (blendet mit, optisch unsichtbar).
 */
export function BarTint({
  skyTop,
  skyBottom,
  overlayOpen,
}: {
  skyTop: string
  skyBottom: string
  overlayOpen: boolean
}) {
  const [generation, setGeneration] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setGeneration((g) => g + 1), AFTER_SKY_MS)
    return () => clearTimeout(t)
  }, [skyTop, skyBottom])

  useEffect(() => {
    if (overlayOpen) return
    const t = setTimeout(() => setGeneration((g) => g + 1), AFTER_OVERLAY_MS)
    return () => clearTimeout(t)
  }, [overlayOpen])

  return (
    <>
      <div key={`top-${generation}`} className="tint-edge tint-edge--top" aria-hidden="true" />
      <div key={`bottom-${generation}`} className="tint-edge tint-edge--bottom" aria-hidden="true" />
    </>
  )
}
