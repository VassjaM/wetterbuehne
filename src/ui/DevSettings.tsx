import { useEffect, useId } from 'react'
import {
  DEV_RAINBOW,
  DEV_WEATHER_OPTIONS,
  devSceneState,
  formatDevHour,
  MANUAL_KEYS,
  nextDevHour,
  type ManualKey,
} from '../domain/devScene'
import { useLocateMe } from '../location/useStartLocation'
import { DEFAULT_PLACE, writeUrl } from '../location/urlState'
import { live } from '../scene/live'
import type { GagName } from '../scene/islandFx'
import { useApp } from '../state/store'

/**
 * Entwicklermodus (Schalter in den Einstellungen): Wetter, Uhrzeit und Insel-Animationen von Hand steuern.
 * Nutzt denselben `sceneOverride` wie das Leva-Testpult – die übrige App-Logik bleibt unberührt.
 */

const MANUAL_LABEL: Record<ManualKey, string> = {
  rain: 'Regen',
  snow: 'Schnee',
  clouds: 'Wolken',
  wind: 'Wind',
  fog: 'Nebel',
  thunder: 'Gewitter',
  sunshine: 'Sonnenschein',
  rainbow: 'Regenbogen',
}

const GAGS: { name: GagName; label: string }[] = [
  { name: 'Baum_1', label: 'Baum 1' },
  { name: 'Baum_2', label: 'Baum 2' },
  { name: 'Baum_3', label: 'Baum 3' },
  { name: 'Haus', label: 'Haus' },
  { name: 'Fahne', label: 'Fahne' },
  { name: 'Pfuetze', label: 'Pfütze' },
  { name: 'Steine', label: 'Steine' },
  { name: 'Kristall', label: 'Kristall' },
  { name: 'Ranken', label: 'Ranken' },
  { name: 'Felsbrocken', label: 'Felsbrocken' },
  { name: 'Insel_Basis', label: 'Insel' },
]

/** Immer gemountet (auch bei geschlossenem Menü): rechnet den Szenen-Override und treibt den Zeitraffer. */
export function DevDriver() {
  const devMode = useApp((s) => s.devMode)
  const dev = useApp((s) => s.dev)
  const lat = useApp((s) => s.place.lat)
  const lon = useApp((s) => s.place.lon)
  const reduced = useApp((s) => s.reducedMotion)

  useEffect(() => {
    if (!devMode) return
    const { setSceneOverride } = useApp.getState()
    setSceneOverride(dev.active ? devSceneState(dev, { lat, lon }, new Date()) : null)
  }, [devMode, dev, lat, lon])

  useEffect(() => {
    if (!devMode || !dev.active || !dev.timelapse) return
    const t = setInterval(
      () => {
        const s = useApp.getState()
        s.setDev({ hour: nextDevHour(s.dev.hour) })
      },
      reduced ? 600 : 200,
    )
    return () => clearInterval(t)
  }, [devMode, dev.active, dev.timelapse, reduced])

  return null
}

function Switch({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  const id = useId()
  return (
    <div className="setting">
      <span id={id}>{label}</span>
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => onChange(!checked)}
      />
    </div>
  )
}

function Slider(props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (v: number) => void
}) {
  const id = useId()
  return (
    <div className="dev-slider">
      <label htmlFor={id}>
        <span>{props.label}</span>
        <output htmlFor={id}>{props.display}</output>
      </label>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </div>
  )
}

export function DevSettings({ onClose }: { onClose: () => void }) {
  const dev = useApp((s) => s.dev)
  const setDev = useApp((s) => s.setDev)
  const unit = useApp((s) => s.unit)
  const locateMe = useLocateMe()
  const weatherId = useId()

  const gag = (name?: GagName) => {
    // Auf schmalen Bildschirmen liegt das Menü über der Insel – erst schließen, damit man die Animation sieht.
    if (window.matchMedia('(max-width: 899px)').matches) onClose()
    live.input.surpriseName = name
    live.input.surprise++
  }
  // Andere Dialoge erst nach dem Schließen der Einstellungen öffnen (eine Fokus-Falle zur Zeit).
  const thenOpen = (fn: () => void) => () => {
    onClose()
    setTimeout(fn, 0)
  }
  const now = () => {
    const d = new Date()
    setDev({ hour: Math.round((d.getHours() + d.getMinutes() / 60) * 4) / 4, timelapse: false })
  }

  return (
    <section className="dev" aria-labelledby="dev-title">
      <h3 id="dev-title" className="label">
        Entwickler
      </h3>

      <Switch label="Wetter simulieren" checked={dev.active} onChange={(active) => setDev({ active })} />

      <fieldset className="dev-group" disabled={!dev.active}>
        <legend className="sr-only">Simuliertes Wetter</legend>
        <div className="setting">
          <label htmlFor={weatherId}>Wetterlage</label>
          <select
            id={weatherId}
            className="dev-select"
            value={dev.code}
            onChange={(e) => setDev({ code: Number(e.target.value) })}
          >
            {DEV_WEATHER_OPTIONS.map((o) => (
              <option key={o.code} value={o.code}>
                {o.code} – {o.label}
              </option>
            ))}
          </select>
        </div>

        {/* Regenbogen-Nachlauf prüfen: Regen ist vorbei, die Sonne kommt heraus (nur bei Wetterlage Regenbogen) */}
        {dev.code === DEV_RAINBOW && (
          <Slider
            label="Regen vorbei vor"
            value={dev.rainAgo}
            min={0}
            max={60}
            step={5}
            display={dev.rainAgo === 0 ? 'regnet noch' : `${dev.rainAgo} min`}
            onChange={(rainAgo) => setDev({ rainAgo })}
          />
        )}

        <Slider
          label="Uhrzeit"
          value={dev.hour}
          min={0}
          max={24}
          step={0.25}
          display={formatDevHour(dev.hour)}
          onChange={(hour) => setDev({ hour, timelapse: false })}
        />
        <div className="dev-chips">
          {[0, 6, 9, 13, 18, 21].map((h) => (
            <button key={h} type="button" onClick={() => setDev({ hour: h, timelapse: false })}>
              {formatDevHour(h)}
            </button>
          ))}
          <button type="button" onClick={now}>
            Jetzt
          </button>
        </div>
        <Switch label="Zeitraffer" checked={dev.timelapse} onChange={(timelapse) => setDev({ timelapse })} />

        <Slider
          label="Windrichtung"
          value={dev.windDirection}
          min={0}
          max={360}
          step={5}
          display={`${dev.windDirection}°`}
          onChange={(windDirection) => setDev({ windDirection })}
        />

        <Switch label="Werte von Hand" checked={dev.manual} onChange={(manual) => setDev({ manual })} />
        {dev.manual &&
          MANUAL_KEYS.map((k) => (
            <Slider
              key={k}
              label={MANUAL_LABEL[k]}
              value={dev[k]}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(dev[k] * 100)} %`}
              onChange={(v) => setDev({ [k]: v })}
            />
          ))}
      </fieldset>

      <p className="label dev-sub">Insel-Animationen</p>
      <div className="dev-chips">
        <button type="button" onClick={() => gag()}>
          Zufall
        </button>
        {GAGS.map((g) => (
          <button key={g.name} type="button" onClick={() => gag(g.name)}>
            {g.label}
          </button>
        ))}
      </div>

      <p className="label dev-sub">App</p>
      <div className="dev-chips">
        <button type="button" onClick={thenOpen(() => useApp.getState().setDetailOpen(true))}>
          Details öffnen
        </button>
        <button type="button" onClick={thenOpen(() => useApp.getState().setSearchOpen(true))}>
          Suche öffnen
        </button>
        <button type="button" onClick={() => void locateMe()}>
          Standort orten
        </button>
        <button
          type="button"
          onClick={() => {
            useApp.getState().setPlace(DEFAULT_PLACE)
            writeUrl(DEFAULT_PLACE, unit, 'replace')
          }}
        >
          Standardort
        </button>
        <button
          type="button"
          onClick={() => useApp.getState().showToast('Test-Hinweis aus dem Entwicklermodus')}
        >
          Hinweis testen
        </button>
      </div>
    </section>
  )
}
