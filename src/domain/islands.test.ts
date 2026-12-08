import { de } from '../i18n/de'
import { en } from '../i18n/en'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ISLAND,
  GAGS,
  gagForPart,
  gagsOf,
  ISLANDS,
  smallGagsOf,
  statesOf,
  surprisesOf,
  toIslandId,
  type GagId,
} from './islands'

describe('Inseln', () => {
  it('IDs sind eindeutig und die Standardinsel existiert', () => {
    const ids = ISLANDS.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(DEFAULT_ISLAND)
  })

  it('jede Insel hat einen deutschen Namen und eine kurze Beschreibung (i18n/de.ts)', () => {
    for (const i of ISLANDS) {
      expect(de.islands[i.id].name.length).toBeGreaterThan(2)
      expect(de.islands[i.id].note.length).toBeGreaterThan(5)
    }
  })

  it('toIslandId: bekannte IDs bleiben, alles andere wird zur Standardinsel', () => {
    expect(toIslandId('palme')).toBe('palme')
    expect(toIslandId('kuh')).toBe('kuh')
    expect(toIslandId('gibtsnicht')).toBe(DEFAULT_ISLAND)
    expect(toIslandId(null)).toBe(DEFAULT_ISLAND)
  })
})

describe('Insel-Register (Gags)', () => {
  it('jede Insel hat die Wiese als Gag, ohne doppelte Einträge', () => {
    for (const i of ISLANDS) {
      expect(i.gags).toContain('Insel_Basis')
      expect(new Set(i.gags).size).toBe(i.gags.length)
    }
  })

  it('jedes Modellteil gehört pro Insel zu höchstens einem Gag', () => {
    for (const i of ISLANDS) {
      const seen = new Map<string, GagId>()
      for (const g of i.gags)
        for (const p of GAGS[g].parts) {
          expect(seen.get(p), `${i.id}: ${p} doppelt`).toBeUndefined()
          seen.set(p, g)
        }
    }
  })

  it('gagForPart findet den Gag des Teils nur auf Inseln, die ihn haben', () => {
    expect(gagForPart('insel', 'Vogel')).toBe('Baum_1')
    expect(gagForPart('insel', 'Kristall')).toBe('Kristall')
    expect(gagForPart('palme', 'Kristall')).toBeNull()
    expect(gagForPart('kuh', 'Kuh_Quaste')).toBe('Kuh_Propeller')
    expect(gagForPart('kuh', 'Gras_3')).toBe('Gras')
    expect(gagForPart('kuh', 'Schneedecke')).toBe('Insel_Basis')
    expect(gagForPart('insel', 'Kuh')).toBeNull()
  })

  it('Überraschungen stammen nur von der eigenen Insel; Nacht-Gags nur im Dunkeln', () => {
    for (const i of ISLANDS) {
      for (const g of surprisesOf(i.id, true)) expect(i.gags).toContain(g)
      expect(surprisesOf(i.id).length).toBeGreaterThan(0)
    }
    expect(surprisesOf('kuh')).not.toContain('UFO')
    expect(surprisesOf('kuh', true)).not.toContain('UFO') // UFO kommt nie durch eine Überraschung
    expect(surprisesOf('palme')).not.toContain('Kristall')
  })

  it('Beschriftungen: Inseln können sie überschreiben', () => {
    expect(gagsOf('palme').find((g) => g.id === 'Baum_1')?.label).toBe('Große Palme')
    expect(gagsOf('insel').find((g) => g.id === 'Baum_1')?.label).toBe('Großer Baum')
    expect(gagsOf('kuh').map((g) => g.id)).toEqual(ISLANDS.find((i) => i.id === 'kuh')!.gags)
    expect(gagsOf('palme', en).find((g) => g.id === 'Baum_1')?.label).toBe('Big palm')
  })

  it('kleine Teile und Zustände', () => {
    expect(smallGagsOf('insel')).toContain('Steine')
    expect(smallGagsOf('insel')).not.toContain('Haus')
    expect(smallGagsOf('kuh')).toContain('Schirm')
    expect(statesOf('insel')).toEqual([])
    expect(statesOf('kuh')[0]?.id).toBe('auto')
    expect(statesOf('kuh')[0]?.label).toBe('Automatisch')
    expect(statesOf('kuh', en).map((s) => s.label)).toContain('Sleeping')
  })
})
