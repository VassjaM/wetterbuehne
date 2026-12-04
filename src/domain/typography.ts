import type { SceneState } from './sceneState'

/**
 * Gewicht der variablen Temperatur-Schrift (Oswald, 200–700) – reagiert subtil aufs Wetter:
 * Hitze, Wind und Gewitter machen sie kräftiger, Nebel und Kälte leichter.
 */
export function temperatureWeight(celsius: number, s: Pick<SceneState, 'wind' | 'fog' | 'thunder'>): number {
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
  let w = 560
  w += clamp01((celsius - 18) / 17) * 100
  w -= clamp01((5 - celsius) / 20) * 80
  w += s.wind * 50 + s.thunder * 50
  w -= s.fog * 150
  return Math.round(Math.min(700, Math.max(400, w)))
}
