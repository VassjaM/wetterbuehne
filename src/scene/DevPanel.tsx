import { button, folder, Leva, useControls } from 'leva'
import { useEffect } from 'react'
import { getSceneState } from '../domain/sceneState'
import { describeWeather, WMO } from '../domain/wmo'
import { useApp } from '../state/store'
import { live } from './live'

/**
 * Testpult (nur `npm run dev`): jedes Wetter manuell durchspielen, ohne auf echtes Wetter zu warten.
 * Mit ?leva in der URL sofort aufgeklappt.
 */
const PRESETS: Record<string, number> = Object.fromEntries(
  Object.keys(WMO).map((c) => [`${c} – ${describeWeather(Number(c))}`, Number(c)]),
)

// Vorbelegung per URL, z. B. ?leva&wetter=63&uhr=22 – praktisch für Screenshots.
const Q = new URLSearchParams(location.search)
const qWetter = Q.has('wetter') ? Number(Q.get('wetter')) : null
const qUhr = Q.has('uhr') ? Number(Q.get('uhr')) : null

export default function DevPanel() {
  const place = useApp((s) => s.place)
  const setOverride = useApp((s) => s.setSceneOverride)

  const v = useControls({
    Testpult: folder({
      aktiv: qWetter !== null || qUhr !== null,
      wetter: { options: PRESETS, value: qWetter !== null && WMO[qWetter] ? qWetter : 0 },
      uhrzeit: { value: qUhr ?? 13, min: 0, max: 24, step: 0.25 },
      manuell: false,
      regen: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      schnee: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      wolken: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      wind: { value: 0.2, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      nebel: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      gewitter: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      windrichtung: { value: 240, min: 0, max: 360, step: 5 },
    }),
    'Insel-Überraschung': button(() => void live.input.surprise++),
  })

  useEffect(() => {
    if (!v.aktiv) {
      setOverride(null)
      return
    }
    const d = new Date()
    d.setHours(Math.floor(v.uhrzeit), Math.round((v.uhrzeit % 1) * 60), 0, 0)
    const base = WMO[v.wetter]!.scene
    const s = getSceneState(
      {
        weatherCode: v.wetter,
        cloudCover: base.clouds * 100,
        precipitation: base.rain * 4,
        snowfall: base.snow * 2,
        windSpeed: v.manuell ? v.wind * 50 : 10,
        windGusts: 0,
        windDirection: v.windrichtung,
        lat: place.lat,
        lon: place.lon,
      },
      d,
    )
    setOverride(
      v.manuell
        ? {
            ...s,
            rain: v.regen,
            snow: v.schnee,
            clouds: v.wolken,
            wind: v.wind,
            fog: v.nebel,
            thunder: v.gewitter,
          }
        : s,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Leva liefert pro Render ein neues Objekt; nur echte Wertänderungen zählen
  }, [JSON.stringify(v), place.lat, place.lon, setOverride])

  // Ohne ?leva bleibt das Pult unsichtbar (Steuerung per URL funktioniert trotzdem).
  return <Leva hidden={!Q.has('leva')} titleBar={{ title: 'Testpult' }} />
}
