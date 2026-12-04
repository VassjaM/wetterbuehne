import { describe, expect, it } from 'vitest'
import { keyboardInset } from './viewport'

describe('keyboardInset', () => {
  it('ohne Tastatur: 0', () => {
    expect(keyboardInset(844, 844, 0)).toBe(0)
  })

  it('iPhone: Tastatur verdeckt unten 336 px', () => {
    expect(keyboardInset(844, 508, 0)).toBe(336)
  })

  it('berücksichtigt nach unten verschobenen sichtbaren Bereich', () => {
    expect(keyboardInset(844, 508, 120)).toBe(216)
  })

  it('ignoriert Browserleisten (kleine Differenzen)', () => {
    expect(keyboardInset(844, 790, 0)).toBe(0)
  })

  it('Browser verkleinert das Layout selbst (Android alt / Firefox): 0', () => {
    expect(keyboardInset(500, 500, 0)).toBe(0)
  })
})
