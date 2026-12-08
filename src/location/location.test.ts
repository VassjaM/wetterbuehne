import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildSearch, DEFAULT_PLACE, readLangFromUrl, readPlaceFromUrl, readUnitFromUrl } from './urlState'
import { queryGeoPermission } from './geolocation'

describe('urlState', () => {
  it('liest einen Ort aus der URL', () => {
    expect(readPlaceFromUrl('?place=Berlin&lat=52.52&lon=13.41')).toMatchObject({
      name: 'Berlin',
      lat: 52.52,
      lon: 13.41,
      source: 'url',
    })
  })
  it('ignoriert ungültige Koordinaten', () => {
    expect(readPlaceFromUrl('?place=Berlin')).toBeNull()
    expect(readPlaceFromUrl('?lat=abc&lon=1')).toBeNull()
    expect(readPlaceFromUrl('?lat=95&lon=1')).toBeNull()
  })
  it('nutzt Koordinaten als Namen, wenn keiner da ist', () => {
    expect(readPlaceFromUrl('?lat=1&lon=2')?.name).toBe('1.00, 2.00')
  })
  it('liest die Einheit', () => {
    expect(readUnitFromUrl('?unit=f')).toBe('f')
    expect(readUnitFromUrl('')).toBe('c')
  })
  it('schreibt gesuchte Orte, aber keinen eigenen Standort in die URL', () => {
    const berlin = { name: 'Berlin', lat: 52.52, lon: 13.405, source: 'search' as const }
    expect(buildSearch(berlin, 'c')).toBe('?place=Berlin&lat=52.5200&lon=13.4050')
    expect(buildSearch({ ...berlin, source: 'geolocation' }, 'c')).toBe('')
    expect(buildSearch(DEFAULT_PLACE, 'f')).toBe('?unit=f')
  })
  it('liest alte Links mit deutschen Parameternamen weiter', () => {
    expect(readPlaceFromUrl('?ort=Berlin&lat=52.52&lon=13.41')?.name).toBe('Berlin')
    expect(readUnitFromUrl('?einheit=f')).toBe('f')
    expect(readLangFromUrl('?sprache=ru')).toBe('ru')
    // Englisch hat Vorrang
    expect(readLangFromUrl('?lang=en&sprache=ru')).toBe('en')
  })
  it('liest die Sprache', () => {
    expect(readLangFromUrl('?lang=ru')).toBe('ru')
    expect(readLangFromUrl('?lang=xx')).toBeNull()
    expect(readLangFromUrl('')).toBeNull()
  })
  it('schreibt die Sprache nur, wenn sie von der Startsprache abweicht', () => {
    expect(buildSearch(DEFAULT_PLACE, 'c', 'en', 'de')).toBe('?lang=en')
    expect(buildSearch(DEFAULT_PLACE, 'c', 'en', 'en')).toBe('')
    expect(buildSearch(DEFAULT_PLACE, 'f', 'de', 'ru')).toBe('?unit=f&lang=de')
  })
  it('liest und schreibt die Orts-ID (für Namen in jeder Sprache)', () => {
    const p = { name: 'Köln', lat: 50.94, lon: 6.95, id: 2886242, source: 'search' as const }
    expect(buildSearch(p, 'c')).toContain('id=2886242')
    expect(readPlaceFromUrl(buildSearch(p, 'c'))?.id).toBe(2886242)
    expect(readPlaceFromUrl('?lat=1&lon=2&id=abc')?.id).toBeUndefined()
  })
  it('URL-Roundtrip', () => {
    const p = {
      name: 'São Paulo',
      region: 'SP, Brasilien',
      lat: -23.55,
      lon: -46.63,
      source: 'search' as const,
    }
    expect(readPlaceFromUrl(buildSearch(p, 'c'))).toMatchObject({
      name: 'São Paulo',
      region: 'SP, Brasilien',
    })
  })
})

describe('queryGeoPermission', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('meldet den Zustand der Permissions-API', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {},
      permissions: { query: vi.fn().mockResolvedValue({ state: 'granted' }) },
    })
    expect(await queryGeoPermission()).toBe('granted')
  })
  it('fällt ohne Permissions-API auf „prompt" zurück', async () => {
    vi.stubGlobal('navigator', { geolocation: {} })
    expect(await queryGeoPermission()).toBe('prompt')
  })
  it('fällt bei Fehlern auf „prompt" zurück', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {},
      permissions: { query: vi.fn().mockRejectedValue(new Error()) },
    })
    expect(await queryGeoPermission()).toBe('prompt')
  })
  it('erkennt fehlende Geolocation', async () => {
    vi.stubGlobal('navigator', {})
    expect(await queryGeoPermission()).toBe('unsupported')
  })
})
