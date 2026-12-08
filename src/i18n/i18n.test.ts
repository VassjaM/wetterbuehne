import { describe, expect, it } from 'vitest'
import { compass, uvWord, windWord } from '../domain/format'
import { dayLabel, rainNowcast, TODAY_MAX } from '../domain/nowcast'
import { describeWeather, WMO } from '../domain/wmo'
import { devWeatherOptions } from '../domain/devScene'
import { GAGS, gagsOf, ISLANDS, statesOf } from '../domain/islands'
import { de } from './de'
import { detectLang, LANGUAGES, localeFor, messagesFor, toLang } from './index'

describe('Sprach-Register', () => {
  it('hat eindeutige IDs und Deutsch als Standard', () => {
    const ids = LANGUAGES.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(LANGUAGES[0].id).toBe('de')
  })

  it('erkennt Sprachen aus URL und Browser', () => {
    expect(toLang('ru')).toBe('ru')
    expect(toLang('EN-us')).toBe('en')
    expect(toLang('pt_BR')).toBe('pt')
    expect(toLang('ja')).toBeNull()
    expect(toLang(null)).toBeNull()
    expect(detectLang(['ja-JP', 'ru-RU', 'en'])).toBe('ru')
    expect(detectLang(['ja'])).toBe('de')
    expect(detectLang(undefined)).toBe('de')
  })
})

describe.each(LANGUAGES.map((l) => [l.id, l] as const))('Sprache %s', (_id, l) => {
  const t = l.messages

  it('hat Texte für jeden WMO-Code (Tag und Nacht)', () => {
    for (const code of Object.keys(WMO).map(Number)) {
      expect(describeWeather(code, true, t), `Code ${code}`).not.toBe(t.wmoUnknown)
      expect(describeWeather(code, false, t).length).toBeGreaterThan(1)
    }
    expect(describeWeather(1234, true, t)).toBe(t.wmoUnknown)
  })

  it('hat vollständige Wortlisten', () => {
    expect(t.compass).toHaveLength(8)
    expect(t.windWords).toHaveLength(6)
    expect(t.uvWords).toHaveLength(5)
    for (const deg of [0, 45, 90, 180, 270, 359]) expect(compass(deg, t)).not.toBe('')
    for (const kmh of [0, 5, 20, 40, 60, 100]) expect(windWord(kmh, t)).not.toBe('')
    for (const uv of [0, 4, 7, 9, 12]) expect(uvWord(uv, t)).not.toBe('')
  })

  it('hat Inseltexte für jede Insel', () => {
    for (const i of ISLANDS) expect(t.islands[i.id].name.length).toBeGreaterThan(1)
  })

  it('hat Namen für alle Gags und Zustände (Entwicklerwerkzeuge)', () => {
    for (const i of ISLANDS) {
      for (const g of gagsOf(i.id, t)) expect(g.label, `${i.id}/${g.id}`).toBeTruthy()
      for (const s of statesOf(i.id, t)) expect(s.label, `${i.id}/${s.id}`).not.toBe(s.id)
    }
    expect(Object.keys(t.gags).sort()).toEqual(Object.keys(GAGS).sort())
    expect(devWeatherOptions(t).every((o) => o.label.length > 1)).toBe(true)
  })

  it('setzt Werte in die Satzbausteine ein', () => {
    const now = new Date('2026-12-04T13:50:00Z')
    const pts = [0.3, 0.3, 0].map((p, i) => ({
      time: new Date(now.getTime() + i * 15 * 60e3),
      precipitation: p,
    }))
    const r = rainNowcast(pts, now, 'Europe/Berlin', 'snow', t, l.locale)
    expect(r?.text).toContain('15:20')
    expect(t.noPlacesFound('Xyz')).toContain('Xyz')
    expect(t.asOf('07:42')).toContain('07:42')
    const first = dayLabel(now, 0, 'Europe/Berlin', t, l.locale)
    expect(first.length).toBeLessThanOrEqual(TODAY_MAX)
    if (t.today.length <= TODAY_MAX) expect(first).toBe(t.today)
    for (let i = 1; i < 7; i++)
      expect(
        dayLabel(new Date(now.getTime() + i * 864e5), i, 'Europe/Berlin', t, l.locale).length,
      ).toBeLessThanOrEqual(3)
    expect(dayLabel(now, 1, 'Europe/Berlin', t, l.locale).length).toBeGreaterThan(0)
  })
})

describe('Fallbacks', () => {
  it('liefert Deutsch und die passende Locale', () => {
    expect(messagesFor('de')).toBe(de)
    expect(localeFor('en')).toBe('en-GB')
    expect(describeWeather(0, false, messagesFor('en'))).toBe('Clear night')
    expect(windWord(0, messagesFor('ru'))).toBe('Штиль')
  })
})
