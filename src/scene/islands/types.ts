import type { Camera, Object3D, Vector3 } from 'three'
import type { GagId } from '../../domain/islands'
import type { SceneState } from '../../domain/sceneState'
import type { Fx, Particles } from '../islandFx'

/** Alles, was eine versteckte Animation braucht. Wird pro Auslösung neu gebaut (billig). */
export interface GagContext {
  /** Modellteil per Name (oder null, wenn diese Insel es nicht hat). */
  get: (name: string) => Object3D | null
  /** Gruppe für Squash & Salto der ganzen Insel. */
  bounce: Object3D
  fx: Fx
  particles: Particles
  reduced: boolean
  /** Wo es passiert (Insel-Koordinaten, Welteinheiten) – Trefferpunkt oder Mitte des Teils. */
  at: Vector3
  /** Getroffenes Teil (bei Überraschungen das Hauptteil des Gags). */
  part: string | null
  /** true = vom Entwicklermenü ausgelöst: Bedingungen (z. B. nur nachts) gelten nicht. */
  forced: boolean
  /** Dauer-Verhalten der Insel (Zustandsautomat), falls vorhanden. */
  behaviour: IslandBehaviour | null
  /** Anderen Gag derselben Insel auslösen (z. B. 3× Kuh → Mondsprung). */
  run: (gag: GagId) => void
  /** Aktueller Szenenzustand (Tag/Nacht, Regen …). */
  state: SceneState
}

export interface GagImpl {
  run: (ctx: GagContext) => void
}

/** Werte, die das Dauer-Verhalten jedes Frame bekommt. */
export interface BehaviourFrame {
  s: SceneState
  t: number
  dt: number
  reduced: boolean
  /** Windrichtung relativ zur (gedrehten) Insel, Radiant. */
  localWind: number
  /** Böenfaktor um 1 herum (siehe `domain/wind.ts`), im Sturm mit kräftigen Spitzen. */
  gust: number
  /** Kamera (z. B. damit Schlaf-Z zur Kamera schauen). */
  camera: Camera
  /** Vom Entwicklermenü festgesetzter Zustand (`undefined`/`'auto'` = automatisch). */
  forceState: string | undefined
  /** Gag dieser Insel von selbst starten (ohne Nutzereingabe), z. B. das nächtliche UFO. */
  run: (gag: GagId) => void
}

/**
 * Dauer-Verhalten einer Insel (z. B. die Kuh grast, läuft, schläft). Wird einmal pro geladenem Modell erzeugt
 * und von Island.tsx jedes Frame aufgerufen.
 */
export interface IslandBehaviour {
  tick: (f: BehaviourFrame) => void
  /** Jeder Tap auf die Insel (nach dem Gag) – z. B. für seltene Zufallsereignisse. */
  onTap?: (gag: GagId | null, ctx: GagContext) => void
  /** Die ganze Insel dreht sich gerade einmal ganz um (`durationS` lang) – z. B. damit die Kuh herunterfällt. */
  onIslandFlip?: (ctx: GagContext, durationS: number) => void
  dispose?: () => void
}

export interface BehaviourParts {
  get: (name: string) => Object3D | null
  particles: Particles
}

export type BehaviourFactory = (p: BehaviourParts) => IslandBehaviour
