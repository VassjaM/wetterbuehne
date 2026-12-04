/**
 * Die wählbaren Inseln. `id` = Dateiname des Modells (`public/models/<id>.glb`, erzeugt von
 * tools/build-placeholders.mjs) und der 2D-Vorschau (`public/islands/<id>.png`, erzeugt von tools/island-previews.mjs).
 */
export const ISLANDS = [
  { id: 'insel', name: 'Wieseninsel', note: 'Großer Baum, kleines Haus, Fahne' },
  { id: 'palme', name: 'Palmeninsel', note: 'Sandstrand, rosa Haus, zwei Palmen' },
] as const

export type IslandId = (typeof ISLANDS)[number]['id']

export const DEFAULT_ISLAND: IslandId = 'insel'

/** Unbekannte Werte (z. B. aus der URL) fallen auf die Standardinsel zurück. */
export function toIslandId(value: string | null | undefined): IslandId {
  return ISLANDS.some((i) => i.id === value) ? (value as IslandId) : DEFAULT_ISLAND
}
