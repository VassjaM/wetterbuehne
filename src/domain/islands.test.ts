import { describe, expect, it } from 'vitest'
import { DEFAULT_ISLAND, ISLANDS, toIslandId } from './islands'

describe('Inseln', () => {
  it('IDs sind eindeutig und die Standardinsel existiert', () => {
    const ids = ISLANDS.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(DEFAULT_ISLAND)
  })

  it('jede Insel hat einen deutschen Namen und eine kurze Beschreibung', () => {
    for (const i of ISLANDS) {
      expect(i.name.length).toBeGreaterThan(2)
      expect(i.note.length).toBeGreaterThan(5)
    }
  })

  it('toIslandId: bekannte IDs bleiben, alles andere wird zur Standardinsel', () => {
    expect(toIslandId('palme')).toBe('palme')
    expect(toIslandId('gibtsnicht')).toBe(DEFAULT_ISLAND)
    expect(toIslandId(null)).toBe(DEFAULT_ISLAND)
  })
})
