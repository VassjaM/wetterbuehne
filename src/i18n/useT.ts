/** React-Hook: Texte und Intl-Locale der gewählten Sprache. */
import { useApp } from '../state/store'
import { localeFor, messagesFor } from './index'

export function useT() {
  const lang = useApp((s) => s.lang)
  return { t: messagesFor(lang), locale: localeFor(lang), lang }
}
