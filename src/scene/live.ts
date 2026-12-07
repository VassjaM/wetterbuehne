import type { SceneState } from '../domain/sceneState'
import type { GagId } from '../domain/islands'

/** Nur Entwicklung: ?shot macht Screenshots reproduzierbar (sofortige Übergänge, kein Pausieren). */
export const SHOT = import.meta.env.DEV && typeof location !== 'undefined' && location.search.includes('shot')
/**
 * Nur Entwicklung: ?shot&preview rendert nur die Insel (ohne Sonne, Wolken, Niederschlag, Sterne, ohne Eigendrehung)
 * – für die 2D-Vorschaubilder der Inselauswahl (tools/island-previews.mjs).
 */
export const PREVIEW = SHOT && location.search.includes('preview')

/**
 * Eingaben auf der Insel (aus dem HTML-Overlay `IslandHit`), gelesen von `Island.tsx` im Frame-Loop.
 * yaw/pitch = Drehung durch den Nutzer (Radiant), federt nach dem Loslassen sanft auf 0 zurück.
 */
export interface IslandInput {
  dragging: boolean
  yaw: number
  pitch: number
  velYaw: number
  velPitch: number
  /** performance.now() beim Loslassen – kurz gleitet die Insel noch, dann federt sie zurück. */
  releasedAt: number
  /** Letztes Antippen in Bildschirmkoordinaten; `n` zählt hoch, damit jeder Tap genau einmal wirkt. */
  tap: { x: number; y: number; n: number }
  /** Tastatur: zufällige versteckte Animation auslösen (zählt hoch). */
  surprise: number
  /** Optional: bestimmte Animation statt einer zufälligen (Entwicklermenü, Tests). Wird nach dem Auslösen gelöscht. */
  surpriseName?: GagId
  /** Entwicklermenü: Dauer-Zustand der Insel festsetzen (z. B. Kuh "schlafen"); undefined/'auto' = automatisch. */
  forceState?: string
}

/**
 * Der „lebende" Szenenzustand: wird jedes Frame weich Richtung Zielzustand geblendet (SceneDriver)
 * und von allen 3D-Teilen gelesen – ohne React-Re-Renders.
 */
export const live: {
  state: SceneState | null
  particleFactor: number
  reduced: boolean
  /** Ortswechsel: alte Insel fliegt gerade hinaus / wartet oben → SceneDriver hält das alte Wetter fest. */
  flying: boolean
  input: IslandInput
  /** Zuletzt angetipptes Teil (für Tests). */
  lastGag: string
} = {
  lastGag: '',
  state: null,
  particleFactor: 1,
  reduced: false,
  flying: false,
  input: {
    dragging: false,
    yaw: 0,
    pitch: 0,
    velYaw: 0,
    velPitch: 0,
    releasedAt: 0,
    tap: { x: 0, y: 0, n: 0 },
    surprise: 0,
  },
}
// Nur Entwicklung: für Tests per Skript (tools/shot.mjs EVAL), z. B. Insel drehen oder antippen.
if (import.meta.env.DEV && typeof window !== 'undefined')
  (window as unknown as { __live: typeof live }).__live = live
