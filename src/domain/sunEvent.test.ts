import { describe, expect, it } from 'vitest'
import { nextSunEvent } from './sunEvent'

const d = (iso: string) => new Date(iso)
const today = { sunrise: d('2026-12-04T07:20:00Z'), sunset: d('2026-12-04T15:30:00Z') }
const tomorrow = { sunrise: d('2026-12-05T07:21:00Z') }

describe('nextSunEvent', () => {
  it('vor Sonnenaufgang: Aufgang heute', () => {
    expect(nextSunEvent(d('2026-12-04T05:00:00Z'), today, tomorrow)).toEqual({
      kind: 'Aufgang',
      time: today.sunrise,
    })
  })
  it('tagsüber: Untergang heute', () => {
    expect(nextSunEvent(d('2026-12-04T12:00:00Z'), today, tomorrow)).toEqual({
      kind: 'Untergang',
      time: today.sunset,
    })
  })
  it('nach Sonnenuntergang: Aufgang morgen', () => {
    expect(nextSunEvent(d('2026-12-04T20:00:00Z'), today, tomorrow)).toEqual({
      kind: 'Aufgang',
      time: tomorrow.sunrise,
    })
  })
  it('ohne Daten: null', () => {
    expect(nextSunEvent(d('2026-12-04T20:00:00Z'), today, undefined)).toBeNull()
    expect(nextSunEvent(d('2026-12-04T12:00:00Z'), undefined, undefined)).toBeNull()
  })
})
