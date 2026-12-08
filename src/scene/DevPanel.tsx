import { button, folder, Leva, useControls } from 'leva'
import { useEffect, useMemo } from 'react'
import { DEV_RAINBOW, DEV_WEATHER_CODES, devSceneState, devWeatherOptions } from '../domain/devScene'
import { gagsOf, statesOf, type GagId } from '../domain/islands'
import { useT } from '../i18n/useT'
import { useApp } from '../state/store'
import { live } from './live'

/**
 * Testpult (nur `npm run dev`): jedes Wetter manuell durchspielen, ohne auf echtes Wetter zu warten.
 * Mit ?leva in der URL sofort aufgeklappt. Rechnet wie der Entwicklermodus (`devSceneState`).
 * Beschriftungen folgen der gewählten Sprache; die Schlüssel (aktiv, wetter …) sind feste IDs.
 * Beim Sprachwechsel baut Leva das Pult neu auf (Werte springen dabei auf den Start zurück).
 */

// Vorbelegung per URL, z. B. ?leva&wetter=63&uhr=22 oder ?wetter=regenbogen – praktisch für Screenshots.
const Q = new URLSearchParams(location.search)
const qWetterRaw = Q.get('wetter')
const qWetter =
  qWetterRaw === null ? null : qWetterRaw.toLowerCase() === 'regenbogen' ? DEV_RAINBOW : Number(qWetterRaw)
const qUhr = Q.has('uhr') ? Number(Q.get('uhr')) : null
// z. B. ?wetter=regenbogen&uhr=13&regenvorbei=30 → Regen ist seit 30 min vorbei (Regenbogen-Nachlauf)
const qRegenVorbei = Q.has('regenvorbei') ? Number(Q.get('regenvorbei')) : 0
const KNOWN = new Set(DEV_WEATHER_CODES)
// z. B. ?insel=kuh&zustand=schlafen → Dauer-Zustand der Insel festsetzen (Werte: statesOf in domain/islands.ts)
const qZustand = Q.get('zustand')
if (qZustand) live.input.forceState = qZustand

const surprise = (name?: GagId) => {
  live.input.surpriseName = name
  live.input.surprise++
}

export default function DevPanel() {
  const place = useApp((s) => s.place)
  const setOverride = useApp((s) => s.setSceneOverride)
  const island = useApp((s) => s.island)
  const { t, lang } = useT()
  const d = t.dev

  const presets = useMemo(
    () =>
      Object.fromEntries(
        devWeatherOptions(t).map((o) => [
          o.code === DEV_RAINBOW ? o.label : `${o.code} – ${o.label}`,
          o.code,
        ]),
      ),
    [t],
  )

  const [values] = useControls(() => {
    // Ordnername = Pfadanfang für die render-Bedingungen
    const manual = (get: (path: string) => unknown) => Boolean(get(`${d.testPanel}.manuell`))
    const slider = (label: string, value: number) => ({ label, value, min: 0, max: 1, render: manual })
    return {
      [d.testPanel]: folder({
        aktiv: { label: d.active, value: qWetter !== null || qUhr !== null },
        wetter: {
          label: d.weather,
          options: presets,
          value: qWetter !== null && KNOWN.has(qWetter) ? qWetter : 0,
        },
        uhrzeit: { label: d.time, value: qUhr ?? 13, min: 0, max: 24, step: 0.25 },
        manuell: { label: d.manual, value: false },
        regen: slider(d.values.rain, 0),
        schnee: slider(d.values.snow, 0),
        wolken: slider(d.values.clouds, 0),
        wind: slider(d.values.wind, 0.2),
        nebel: slider(d.values.fog, 0),
        gewitter: slider(d.values.thunder, 0),
        sonne: slider(d.values.sunshine, 1),
        regenbogen: slider(d.values.rainbow, 0),
        regenVorbei: {
          label: `${d.rainAgo} (min)`,
          value: qRegenVorbei,
          min: 0,
          max: 60,
          step: 5,
          render: (get) => get(`${d.testPanel}.wetter`) === DEV_RAINBOW,
        },
        windrichtung: { label: d.windDirection, value: 240, min: 0, max: 360, step: 5 },
      }),
    }
  }, [lang])
  // Ordner und Labels sind dynamisch – die Werte heißen trotzdem fest so:
  const v = values as unknown as {
    aktiv: boolean
    wetter: number
    uhrzeit: number
    manuell: boolean
    regen: number
    schnee: number
    wolken: number
    wind: number
    nebel: number
    gewitter: number
    sonne: number
    regenbogen: number
    regenVorbei: number
    windrichtung: number
  }

  // Insel-Animationen: je nach Insel andere Knöpfe (Register in domain/islands.ts)
  useControls(
    d.island,
    () => {
      const states = statesOf(island, t)
      return {
        [d.random]: button(() => surprise()),
        ...Object.fromEntries(gagsOf(island, t).map((g) => [g.label, button(() => surprise(g.id))])),
        ...(states.length
          ? {
              zustand: {
                label: d.state,
                options: Object.fromEntries(states.map((s) => [s.label, s.id])),
                value: live.input.forceState ?? states[0]!.id,
                onChange: (id: string) => void (live.input.forceState = id === 'auto' ? undefined : id),
              },
            }
          : {}),
      }
    },
    [island, lang],
  )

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
  return <Leva hidden={!Q.has('leva')} titleBar={{ title: d.testPanel }} />
}
