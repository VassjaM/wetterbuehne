/**
 * Bildschirmtastatur: iOS Safari und Chrome Android (ab 108, „resizes-visual") verkleinern bei offener Tastatur
 * nur den sichtbaren Bereich (VisualViewport), nicht das Layout. `position: fixed; bottom` landet dann UNTER der
 * Tastatur. Diese Funktion rechnet aus, wie viele Layout-Pixel unten verdeckt sind.
 *
 * Browser, die das Layout selbst verkleinern (ältere Android-Versionen, Firefox), liefern hier 0 – passt ebenfalls.
 */
export function keyboardInset(layoutHeight: number, visualHeight: number, visualOffsetTop: number): number {
  const covered = layoutHeight - (visualHeight + visualOffsetTop)
  // Kleine Abweichungen kommen vom Ein-/Ausblenden der Browserleisten, nicht von einer Tastatur.
  return covered > KEYBOARD_MIN ? Math.round(covered) : 0
}

/** Ab dieser Höhe (px) gilt ein verdeckter Streifen als Tastatur. */
export const KEYBOARD_MIN = 80
