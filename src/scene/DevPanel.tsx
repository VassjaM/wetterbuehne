import { button, folder, Leva, useControls } from 'leva'
import { useEffect } from 'react'
import { DEV_RAINBOW, DEV_WEATHER_OPTIONS, devSceneState } from '../domain/devScene'
import { useApp } from '../state/store'
import { live } from './live'

/**
 * Testpult (nur `npm run dev`): jedes Wetter manuell durchspielen, ohne auf echtes Wetter zu warten.
 * Mit ?leva in der URL sofort aufgeklappt. Rechnet wie der Entwicklermodus (`devSceneState`).
 */
const PRESETS: Record<string, number> = Object.fromEntries(
  DEV_WEATHER_OPTIONS.map((o) => [o.code === DEV_RAINBOW ? o.label : `${o.code} – ${o.label}`, o.code]),
)

// Vorbelegung per URL, z. B. ?leva&wetter=63&uhr=22 oder ?wetter=regenbogen – praktisch für Screenshots.
const Q = new URLSearchParams(location.search)
const qWetterRaw = Q.get('wetter')
const qWetter =
  qWetterRaw === null ? null : qWetterRaw.toLowerCase() === 'regenbogen' ? DEV_RAINBOW : Number(qWetterRaw)
const qUhr = Q.has('uhr') ? Number(Q.get('uhr')) : null
// z. B. ?wetter=regenbogen&uhr=13&regenvorbei=30 → Regen ist seit 30 min vorbei (Regenbogen-Nachlauf)
const qRegenVorbei = Q.has('regenvorbei') ? Number(Q.get('regenvorbei')) : 0
const KNOWN = new Set(DEV_WEATHER_OPTIONS.map((o) => o.code))

export default function DevPanel() {
  const place = useApp((s) => s.place)
  const setOverride = useApp((s) => s.setSceneOverride)

  const v = useControls({
    Testpult: folder({
      aktiv: qWetter !== null || qUhr !== null,
      wetter: { options: PRESETS, value: qWetter !== null && KNOWN.has(qWetter) ? qWetter : 0 },
      uhrzeit: { value: qUhr ?? 13, min: 0, max: 24, step: 0.25 },
      manuell: false,
      regen: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      schnee: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      wolken: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      wind: { value: 0.2, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      nebel: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      gewitter: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      sonne: { value: 1, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      regenbogen: { value: 0, min: 0, max: 1, render: (get) => get('Testpult.manuell') },
      regenVorbei: {
        label: 'Regen vorbei (min)',
        value: qRegenVorbei,
        min: 0,
        max: 60,
        step: 5,
        render: (get) => get('Testpult.wetter') === DEV_RAINBOW,
      },
      windrichtung: { value: 240, min: 0, max: 360, step: 5 },
    }),
    'Insel-Überraschung': button(() => void live.input.surprise++),
  })

  useEffect(() => {
    if (!v.aktiv) {
      setOverride(null)
      return
    }
    setOverride(
      devSceneState(
        {
          active: true,
          code: v.wetter,
          hour: v.uhrzeit,
          windDirection: v.windrichtung,
          manual: v.manuell,
          rain: v.regen,
          snow: v.schnee,
          clouds: v.wolken,
          wind: v.wind,
          fog: v.nebel,
          thunder: v.gewitter,
          sunshine: v.sonne,
          rainbow: v.regenbogen,
          rainAgo: v.regenVorbei,
          timelapse: false,
        },
        place,
        new Date(),
      ),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Leva liefert pro Render ein neues Objekt; nur echte Wertänderungen zählen
  }, [JSON.stringify(v), place.lat, place.lon, setOverride])

  // Ohne ?leva bleibt das Pult unsichtbar (Steuerung per URL funktioniert trotzdem).
  return <Leva hidden={!Q.has('leva')} titleBar={{ title: 'Testpult' }} />
}
