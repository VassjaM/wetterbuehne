import { useEffect, useId, useState } from 'react'
import {
  DEV_RAINBOW,
  devWeatherOptions,
  devSceneState,
  formatDevHour,
  MANUAL_KEYS,
  nextDevHour,
} from '../domain/devScene'
import { gagsOf, ISLANDS, statesOf, type GagId } from '../domain/islands'
import { useT } from '../i18n/useT'
import { useLocateMe } from '../location/useStartLocation'
import { DEFAULT_PLACE, writeUrl } from '../location/urlState'
import { live } from '../scene/live'
import { useApp } from '../state/store'

/**
 * Entwicklermodus (Schalter in den Einstellungen): Wetter, Uhrzeit und Insel-Animationen von Hand steuern.
 * Nutzt denselben `sceneOverride` wie das Leva-Testpult – die übrige App-Logik bleibt unberührt.
 */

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
  const locateMe = useLocateMe()
  const weatherId = useId()
  const { t } = useT()
  const d = t.dev

  const island = useApp((s) => s.island)
  const gags = gagsOf(island, t)
  const states = statesOf(island, t)
  const [forced, setForced] = useState(live.input.forceState ?? 'auto')
  const force = (id: string) => {
    live.input.forceState = id === 'auto' ? undefined : id
    setForced(id)
  }
  // Inselwechsel: festgesetzten Zustand der alten Insel vergessen (nicht beim Öffnen des Menüs)
  const [shownIsland, setShownIsland] = useState(island)
  if (shownIsland !== island) {
    setShownIsland(island)
    setForced('auto')
  }
  useEffect(() => {
    if (forced === 'auto') live.input.forceState = undefined
  }, [forced])

  const gag = (name?: GagId) => {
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
        {d.title}
      </h3>

      <Switch label={d.simulate} checked={dev.active} onChange={(active) => setDev({ active })} />

      <fieldset className="dev-group" disabled={!dev.active}>
        <legend className="sr-only">{d.simulated}</legend>
        <div className="setting">
          <label htmlFor={weatherId}>{d.weather}</label>
          <select
            id={weatherId}
            className="dev-select"
            value={dev.code}
            onChange={(e) => setDev({ code: Number(e.target.value) })}
          >
            {devWeatherOptions(t).map((o) => (
              <option key={o.code} value={o.code}>
                {o.code} – {o.label}
              </option>
            ))}
          </select>
        </div>

        {/* Regenbogen-Nachlauf prüfen: Regen ist vorbei, die Sonne kommt heraus (nur bei Wetterlage Regenbogen) */}
        {dev.code === DEV_RAINBOW && (
          <Slider
            label={d.rainAgo}
            value={dev.rainAgo}
            min={0}
            max={60}
            step={5}
            display={dev.rainAgo === 0 ? d.stillRaining : `${dev.rainAgo} min`}
            onChange={(rainAgo) => setDev({ rainAgo })}
          />
        )}

        <Slider
          label={d.time}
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
            {t.now}
          </button>
        </div>
        <Switch label={d.timelapse} checked={dev.timelapse} onChange={(timelapse) => setDev({ timelapse })} />

        <Slider
          label={d.windDirection}
          value={dev.windDirection}
          min={0}
          max={360}
          step={5}
          display={`${dev.windDirection}°`}
          onChange={(windDirection) => setDev({ windDirection })}
        />

        <Switch label={d.manual} checked={dev.manual} onChange={(manual) => setDev({ manual })} />
        {dev.manual &&
          MANUAL_KEYS.map((k) => (
            <Slider
              key={k}
              label={d.values[k]}
              value={dev[k]}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(dev[k] * 100)} %`}
              onChange={(v) => setDev({ [k]: v })}
            />
          ))}
      </fieldset>

      <p className="label dev-sub">{d.island}</p>
      <div className="dev-chips">
        {ISLANDS.map((i) => (
          <button
            key={i.id}
            type="button"
            aria-pressed={i.id === island}
            onClick={() => useApp.getState().setIsland(i.id)}
          >
            {t.islands[i.id].name}
          </button>
        ))}
      </div>

      {/* Welche Animationen es gibt, steht im Insel-Register (src/domain/islands.ts) */}
      <p className="label dev-sub">
        {d.tap} · {t.islands[island].name}
      </p>
      <div className="dev-chips">
        <button type="button" onClick={() => gag()}>
          {d.random}
        </button>
        {gags.map((g) => (
          <button key={g.id} type="button" onClick={() => gag(g.id)}>
            {g.label}
          </button>
        ))}
      </div>

      {states.length > 0 && (
        <>
          <p className="label dev-sub">{d.state}</p>
          <div className="dev-chips">
            {states.map((st) => (
              <button key={st.id} type="button" aria-pressed={forced === st.id} onClick={() => force(st.id)}>
                {st.label}
              </button>
            ))}
          </div>
        </>
      )}

      <p className="label dev-sub">{d.app}</p>
      <div className="dev-chips">
        <button type="button" onClick={thenOpen(() => useApp.getState().setDetailOpen(true))}>
          {d.openDetails}
        </button>
        <button type="button" onClick={thenOpen(() => useApp.getState().setSearchOpen(true))}>
          {d.openSearch}
        </button>
        <button type="button" onClick={() => void locateMe()}>
          {d.locate}
        </button>
        <button
          type="button"
          onClick={() => {
            useApp.getState().setPlace(DEFAULT_PLACE)
            writeUrl({ ...useApp.getState(), place: DEFAULT_PLACE }, 'replace')
          }}
        >
          {d.defaultPlace}
        </button>
        <button type="button" onClick={() => useApp.getState().showToast(d.testToastText)}>
          {d.testToast}
        </button>
      </div>
    </section>
  )
}
