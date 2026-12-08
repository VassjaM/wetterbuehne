/**
 * Die wählbaren Inseln und ihr Register: welche versteckten Animationen („Gags") und Dauer-Zustände es auf welcher
 * Insel gibt und welches Modellteil welchen Gag auslöst. Reine Daten – die Umsetzung steht in `src/scene/islands/`.
 *
 * `id` = Dateiname des Modells (`public/models/<id>.glb`, erzeugt von tools/build-placeholders.mjs) und der
 * 2D-Vorschau (`public/islands/<id>.png`, erzeugt von tools/island-previews.mjs).
 *
 * Neue Insel: Modell in `MODELS` (Generator), Eintrag in `ISLANDS`, Texte in `src/i18n/*.ts`, neue Gags in `GAGS` + Umsetzung in
 * `src/scene/islands/index.ts` (TypeScript meldet fehlende Umsetzungen).
 */

import { de, type Messages } from '../i18n/de'

export interface GagSpec {
  /** Modellteile, deren Antippen den Gag auslöst (Unterteile zählen über ihre Eltern mit). */
  readonly parts: readonly string[]
  /**
   * Als zufällige Überraschung (Enter auf der Insel, „Zufall" im Entwicklermenü) wählbar.
   * `'nachts'` = nur bei Dunkelheit zufällig – über die Entwicklerknöpfe immer.
   */
  readonly surprise?: true | 'nachts'
  /** Kleines Teil: ein Tap auf die Wiese daneben zählt mit (großzügige Trefferfläche für Finger). */
  readonly small?: true
}

const COW_BODY = [
  'Kuh',
  'Kuh_Rumpf',
  'Kuh_Kopf',
  'Kuh_Maul',
  'Kuh_Ohr_L',
  'Kuh_Ohr_R',
  'Kuh_Hoerner',
  'Kuh_Augen',
  'Kuh_Glocke',
  'Kuh_Bein_VL',
  'Kuh_Bein_VR',
  'Kuh_Bein_HL',
  'Kuh_Bein_HR',
]

/** Alle Gags aller Inseln. Der Schlüssel ist die Gag-ID (meist der Name des Hauptteils). */
export const GAGS = {
  // --- gemeinsam (Wiesen- und Palmeninsel)
  Baum_1: { parts: ['Baum_1', 'Vogel'], surprise: true },
  Baum_2: { parts: ['Baum_2'], small: true },
  Baum_3: { parts: ['Baum_3'], small: true },
  Haus: { parts: ['Haus', 'Tuer', 'Fenster', 'Schornstein'], surprise: true },
  Fahne: { parts: ['Fahne', 'Fahne_Tuch'], surprise: true, small: true },
  Pfuetze: { parts: ['Pfuetze'], surprise: true, small: true },
  Steine: { parts: ['Steine', 'Frosch'], surprise: true, small: true },
  Kristall: { parts: ['Kristall'], surprise: true, small: true },
  Ranken: { parts: ['Ranken'], surprise: true },
  Felsbrocken: { parts: ['Felsbrocken'], surprise: true, small: true },
  Insel_Basis: { parts: ['Insel_Basis', 'Schneedecke'] },
  // --- Kuhinsel
  Kuh_Muh: { parts: COW_BODY, surprise: true },
  Kuh_Propeller: {
    parts: ['Kuh_Schwanz', 'Kuh_Quaste', 'Kuh_Euter'],
    surprise: true,
  },
  Kuh_Mondsprung: { parts: [], surprise: true },
  Gras: {
    parts: ['Gras', 'Gras_1', 'Gras_2', 'Gras_3', 'Gras_4', 'Gras_5', 'Gras_6'],
    small: true,
  },
  Schirm: { parts: ['Schirm', 'Schirm_Stock', 'Schirm_Dach'], surprise: true, small: true },
  Busch: { parts: ['Busch_1', 'Busch_2', 'Busch_3', 'Busch_4'], small: true },
  // Kein Überraschungs-Gag: kommt nur nachts – 3× auf den Felsbrocken oder ab und zu von selbst (scene/islands/cow.ts)
  UFO: { parts: ['UFO', 'UFO_Strahl'] },
} as const satisfies Record<string, GagSpec>

export type GagId = keyof typeof GAGS

export interface StateInfo {
  readonly id: string
  readonly label: string
}

/**
 * Eine Insel. Namen, Kurzbeschreibung, Gag- und Zustandsnamen stehen je Sprache in `src/i18n/<sprache>.ts`
 * (`islands`, `gags`, `gagsByIsland`, `islandStates`).
 */
export interface IslandDef {
  readonly id: string
  /** Gags dieser Insel – Reihenfolge = Reihenfolge der Knöpfe im Entwicklermenü. */
  readonly gags: readonly GagId[]
  /** Dauer-Zustände (IDs des Zustandsautomaten), im Entwicklermenü festsetzbar. Erster Eintrag = automatisch. */
  readonly states?: readonly string[]
}

export const ISLANDS = [
  {
    id: 'insel',
    gags: [
      'Baum_1',
      'Baum_2',
      'Baum_3',
      'Haus',
      'Fahne',
      'Pfuetze',
      'Steine',
      'Kristall',
      'Ranken',
      'Felsbrocken',
      'Insel_Basis',
    ],
  },
  {
    id: 'palme',
    gags: ['Baum_1', 'Baum_2', 'Baum_3', 'Haus', 'Fahne', 'Pfuetze', 'Steine', 'Felsbrocken', 'Insel_Basis'],
  },
  {
    id: 'kuh',
    gags: [
      'Kuh_Muh',
      'Kuh_Propeller',
      'Kuh_Mondsprung',
      'Gras',
      'Schirm',
      'Busch',
      'UFO',
      'Ranken',
      'Felsbrocken',
      'Insel_Basis',
    ],
    states: ['auto', 'grasen', 'laufen', 'wiederkaeuen', 'liegen', 'schlafen', 'frieren'],
  },
] as const satisfies readonly IslandDef[]

export type IslandId = (typeof ISLANDS)[number]['id']

export const DEFAULT_ISLAND: IslandId = 'insel'

/** Unbekannte Werte (z. B. aus der URL) fallen auf die Standardinsel zurück. */
export function toIslandId(value: string | null | undefined): IslandId {
  return ISLANDS.some((i) => i.id === value) ? (value as IslandId) : DEFAULT_ISLAND
}

export function islandDef(id: IslandId): IslandDef {
  return ISLANDS.find((i) => i.id === id) ?? ISLANDS[0]
}

export interface GagEntry {
  id: GagId
  label: string
}

/** Gags einer Insel mit Beschriftung in der Sprache `m` (für die Entwicklerwerkzeuge). */
export function gagsOf(id: IslandId, m: Messages = de): GagEntry[] {
  const own = (m.gagsByIsland as Partial<Record<IslandId, Partial<Record<GagId, string>>>>)[id]
  return islandDef(id).gags.map((g) => ({ id: g, label: own?.[g] ?? m.gags[g] }))
}

export function hasGag(id: IslandId, gag: GagId): boolean {
  return islandDef(id).gags.includes(gag)
}

/** Getroffenes Modellteil → zuständiger Gag dieser Insel (oder null, dann fragt man das Elternteil). */
export function gagForPart(id: IslandId, part: string): GagId | null {
  for (const g of islandDef(id).gags) if ((GAGS[g].parts as readonly string[]).includes(part)) return g
  return null
}

/** Zufällig wählbare Überraschungen dieser Insel; nachts kommen die `'nachts'`-Gags dazu. */
export function surprisesOf(id: IslandId, dark = false): GagId[] {
  return islandDef(id).gags.filter((g) => {
    const s = (GAGS[g] as GagSpec).surprise
    return s === true || (s === 'nachts' && dark)
  })
}

/** Gags mit kleinen Teilen (Taps auf die Wiese daneben zählen mit). */
export function smallGagsOf(id: IslandId): GagId[] {
  return islandDef(id).gags.filter((g) => (GAGS[g] as GagSpec).small)
}

/** Dauer-Zustände der Insel mit Beschriftung in der Sprache `m` (leer = kein Zustandsautomat). */
export function statesOf(id: IslandId, m: Messages = de): readonly StateInfo[] {
  const labels = m.islandStates as Record<string, string | undefined>
  return (islandDef(id).states ?? []).map((s) => ({ id: s, label: labels[s] ?? s }))
}
