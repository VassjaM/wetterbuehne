/**
 * Globaler Zustand der App (zustand): Ort, Einheit, Sprache, offene Menüs, gewählte Insel, Suchverlauf, Hinweise.
 * Alles nur im Speicher – nichts wird im Browser gespeichert.
 */
import { create } from 'zustand'
import type { Place, TemperatureUnit } from '../data/types'
import { DEV_DEFAULTS, type DevControls } from '../domain/devScene'
import { toIslandId, type IslandId } from '../domain/islands'
import type { SceneState } from '../domain/sceneState'
import type { Lang } from '../i18n'
import {
  browserLang,
  DEFAULT_PLACE,
  readLangFromUrl,
  readPlaceFromUrl,
  readUnitFromUrl,
} from '../location/urlState'

export type LocationStatus =
  | 'idle' // noch nichts geprüft
  | 'prompt' // Button „Meinen Standort verwenden" anzeigen
  | 'locating'
  | 'located'
  | 'denied'
  | 'error'
  | 'unsupported'

export interface Toast {
  id: number
  text: string
}

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const initialSearch = typeof window !== 'undefined' ? window.location.search : ''

/** `?sprache=` > Browsersprache > Deutsch. Screenshots (`?shot`, Headless-Chrome ist englisch) starten deutsch. */
const initialLang: Lang =
  readLangFromUrl(initialSearch) ?? (new URLSearchParams(initialSearch).has('shot') ? 'de' : browserLang())

interface AppState {
  place: Place
  unit: TemperatureUnit
  /** Sprache der Oberfläche – nur im Speicher und in der URL (`?sprache=`). */
  lang: Lang
  reducedMotion: boolean
  locationStatus: LocationStatus
  /** Zuletzt gesuchte Orte – nur im Speicher dieser Sitzung. */
  recent: Place[]
  detailOpen: boolean
  searchOpen: boolean
  settingsOpen: boolean
  /** Gewählte Insel – nur im Speicher (Vorschau-/Testzwecke: ?insel=<id> beim Laden). */
  island: IslandId
  islandPickerOpen: boolean
  toast: Toast | null
  /** Testpult (Leva, nur dev) oder Entwicklermodus in den Einstellungen überschreiben den Szenenzustand. */
  sceneOverride: Partial<SceneState> | null
  /** Entwicklermodus in den Einstellungen – nur im Speicher, nie gespeichert. */
  devMode: boolean
  dev: DevControls

  setPlace: (p: Place) => void
  setUnit: (u: TemperatureUnit) => void
  setLang: (l: Lang) => void
  setReducedMotion: (v: boolean) => void
  setLocationStatus: (s: LocationStatus) => void
  addRecent: (p: Place) => void
  setDetailOpen: (v: boolean) => void
  setSearchOpen: (v: boolean) => void
  setSettingsOpen: (v: boolean) => void
  setIsland: (id: IslandId) => void
  setIslandPickerOpen: (v: boolean) => void
  showToast: (text: string) => void
  hideToast: () => void
  setSceneOverride: (o: Partial<SceneState> | null) => void
  setDevMode: (v: boolean) => void
  setDev: (patch: Partial<DevControls>) => void
}

const samePlace = (a: Place, b: Place) => Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01

export const useApp = create<AppState>((set) => ({
  place: readPlaceFromUrl(initialSearch) ?? DEFAULT_PLACE,
  unit: readUnitFromUrl(initialSearch),
  lang: initialLang,
  reducedMotion: !!prefersReducedMotion,
  locationStatus: 'idle',
  recent: [],
  detailOpen: false,
  searchOpen: false,
  settingsOpen: false,
  island: toIslandId(new URLSearchParams(initialSearch).get('insel')),
  islandPickerOpen: false,
  toast: null,
  sceneOverride: null,

  setPlace: (place) => set({ place }),
  setUnit: (unit) => set({ unit }),
  setLang: (lang) => set({ lang }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setLocationStatus: (locationStatus) => set({ locationStatus }),
  addRecent: (p) => set((s) => ({ recent: [p, ...s.recent.filter((r) => !samePlace(r, p))].slice(0, 5) })),
  setDetailOpen: (detailOpen) => set({ detailOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setIsland: (island) => set({ island }),
  setIslandPickerOpen: (islandPickerOpen) => set({ islandPickerOpen }),
  showToast: (text) => set({ toast: { id: Date.now(), text } }),
  hideToast: () => set({ toast: null }),
  setSceneOverride: (sceneOverride) => set({ sceneOverride }),
  devMode: false,
  dev: DEV_DEFAULTS,
  // Beim Einschalten mit der aktuellen Uhrzeit starten; beim Ausschalten zurück zum echten Wetter.
  setDevMode: (devMode) =>
    set(
      devMode
        ? { devMode, dev: { ...DEV_DEFAULTS, hour: Math.round(new Date().getHours() * 4) / 4 } }
        : { devMode, sceneOverride: null },
    ),
  setDev: (patch) => set((s) => ({ dev: { ...s.dev, ...patch } })),
}))
