import { useSyncExternalStore } from 'react'

/** Desktop-Layout – muss zur Media-Query des Desktop-Blocks in global.css passen. */
export const DESKTOP_QUERY = '(min-width: 900px) and (min-aspect-ratio: 1/1)'

/** Ob eine Media-Query gerade zutrifft (aktualisiert sich bei Größenänderung). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
