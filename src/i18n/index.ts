/**
 * Sprach-Register. Neue Sprache hinzufügen:
 *   1. `src/i18n/xx.ts` anlegen (Kopie von `en.ts`, `export const xx: Messages = {…}`) – TypeScript meldet
 *      fehlende Schlüssel.
 *   2. Hier eine Zeile in `LANGUAGES` eintragen (Name in der eigenen Sprache, Intl-Locale mit 24-h-Uhr).
 * Rein und ohne React – auch aus `domain/` nutzbar. Nichts wird gespeichert; die Wahl steht nur in Store und URL.
 */
import { de, type Messages } from './de'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import { it } from './it'
import { nl } from './nl'
import { pl } from './pl'
import { pt } from './pt'
import { ru } from './ru'

export type { Messages, PrecipKind } from './de'

interface LanguageDef {
  readonly id: string
  /** Name in der eigenen Sprache (für die Auswahl) */
  readonly name: string
  /** Intl-Locale für Uhrzeiten, Wochentage und Zahlen */
  readonly locale: string
  readonly messages: Messages
}

export const LANGUAGES = [
  { id: 'de', name: 'Deutsch', locale: 'de-DE', messages: de },
  { id: 'en', name: 'English', locale: 'en-GB', messages: en },
  { id: 'fr', name: 'Français', locale: 'fr-FR', messages: fr },
  { id: 'es', name: 'Español', locale: 'es-ES', messages: es },
  { id: 'it', name: 'Italiano', locale: 'it-IT', messages: it },
  { id: 'pt', name: 'Português', locale: 'pt-PT', messages: pt },
  { id: 'nl', name: 'Nederlands', locale: 'nl-NL', messages: nl },
  { id: 'pl', name: 'Polski', locale: 'pl-PL', messages: pl },
  { id: 'ru', name: 'Русский', locale: 'ru-RU', messages: ru },
] as const satisfies readonly LanguageDef[]

export type Lang = (typeof LANGUAGES)[number]['id']

export const DEFAULT_LANG: Lang = 'de'

function def(lang: Lang): LanguageDef {
  return LANGUAGES.find((l) => l.id === lang) ?? LANGUAGES[0]
}

export const messagesFor = (lang: Lang): Messages => def(lang).messages
export const localeFor = (lang: Lang): string => def(lang).locale

/** Gültige Sprach-ID oder null (z. B. aus `?sprache=`). Groß-/Kleinschreibung und Region egal: „EN-us" → en. */
export function toLang(raw: string | null | undefined): Lang | null {
  const base = raw?.trim().toLowerCase().split(/[-_]/)[0]
  return LANGUAGES.find((l) => l.id === base)?.id ?? null
}

/** Erste unterstützte Browsersprache (Reihenfolge des Nutzers), sonst Deutsch. */
export function detectLang(preferred: readonly string[] | undefined): Lang {
  for (const p of preferred ?? []) {
    const l = toLang(p)
    if (l) return l
  }
  return DEFAULT_LANG
}
