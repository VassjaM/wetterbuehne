/**
 * Wetteranzeige der Startseite: große Temperatur (öffnet die Details), Beschreibung, nächste Stunden und
 * (nur Desktop) kompakte Kacheln. Stunden- und Tagesreihe werden auch in der Detailansicht genutzt.
 */
import NumberFlow from '@number-flow/react'
import { useEffect, useId } from 'react'
import type { Forecast } from '../data/types'
import { compass, formatClock, formatHour, nextHours, roundTemp, uvWord, windWord } from '../domain/format'
import { nextSunEvent } from '../domain/sunEvent'
import { dayLabel, rainNowcast } from '../domain/nowcast'
import type { SceneState } from '../domain/sceneState'
import { temperatureWeight } from '../domain/typography'
import { describeWeather } from '../domain/wmo'
import { useApp } from '../state/store'
import { WeatherGlyph } from './WeatherGlyph'

interface Props {
  forecast: Forecast | undefined
  scene: SceneState
  isLoading: boolean
  error: Error | null
  onRetry: () => void
}

/** Die große Temperatur – schmale Display-Schrift mit Extrusion (CSS), Zahlen rollen weich. */
export function BigTemperature({
  forecast,
  scene,
  onOpen,
}: {
  forecast: Forecast | undefined
  scene: SceneState
  onOpen: () => void
}) {
  const unit = useApp((s) => s.unit)
  const reduced = useApp((s) => s.reducedMotion)
  const weight = forecast ? temperatureWeight(forecast.current.temperature, scene) : 560
  useEffect(() => {
    document.documentElement.style.setProperty('--temp-weight', String(weight))
  }, [weight])

  if (!forecast) {
    return (
      <div className="now">
        <span className="now__temp" aria-hidden="true">
          --
        </span>
      </div>
    )
  }
  const c = forecast.current
  const temp = roundTemp(c.temperature, unit)
  return (
    <button
      type="button"
      className="now now--button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={`${temp} Grad ${unit === 'f' ? 'Fahrenheit' : 'Celsius'} – alle Details öffnen`}
    >
      <span className="now__temp" aria-hidden="true">
        <NumberFlow value={temp} animated={!reduced} willChange />
        <span className="now__deg">°</span>
      </span>
    </button>
  )
}

export function WeatherList({ forecast, isLoading, error, onRetry }: Props) {
  const unit = useApp((s) => s.unit)

  if (!forecast) {
    return (
      <section className="weather" aria-busy={isLoading}>
        <p className="now__desc">{error ? 'Keine Daten' : 'Lade Wetter …'}</p>
        {error && (
          <p className="status-line">
            {error.message}{' '}
            <button type="button" className="chip-button" onClick={onRetry}>
              Nochmal
            </button>
          </p>
        )}
      </section>
    )
  }

  const c = forecast.current
  const today = forecast.daily[0]
  const nowcast = nowcastFor(forecast)

  // Kompakt: nur das Nötigste. Alles Weitere (12 Stunden, 7 Tage, Wind, Regen …) zeigt die Detailansicht.
  return (
    <section className="weather" aria-label="Aktuelles Wetter" aria-busy={isLoading}>
      <p className="now__desc">{describeWeather(c.weatherCode, c.isDay)}</p>
      <p className="now__sub">
        Gefühlt {roundTemp(c.apparentTemperature, unit)}°
        {today && (
          <>
            {' '}
            · H {roundTemp(today.temperatureMax, unit)}° · T {roundTemp(today.temperatureMin, unit)}°
          </>
        )}
      </p>
      {nowcast && (
        <p className="now__hint" data-rain={nowcast.bars.some((b) => b >= 0.05)}>
          {nowcast.text}
        </p>
      )}

      <HourList forecast={forecast} count={6} compact label="Nächste Stunden" />
      <QuickStats forecast={forecast} />

      <p className="status-line">
        {isLoading ? 'Aktualisiere …' : 'Tippe auf die Temperatur für alle Details.'}
      </p>
    </section>
  )
}

/**
 * Kompakte Kacheln (Wind, Luftfeuchte, UV, Sonne) – NUR Desktop (dort ist Platz); auf dem Handy per CSS ausgeblendet,
 * dort stehen diese Werte in der Detailansicht.
 */
function QuickStats({ forecast }: { forecast: Forecast }) {
  const c = forecast.current
  const today = forecast.daily[0]
  const uv = today?.uvIndexMax ?? 0
  const sun = nextSunEvent(new Date(), today, forecast.daily[1])
  const tiles: { label: string; value: string; unit?: string; note: string }[] = [
    {
      label: 'Wind',
      value: String(Math.round(c.windSpeed)),
      unit: `km/h ${compass(c.windDirection)}`,
      note: windWord(c.windSpeed),
    },
    { label: 'Luftfeuchte', value: String(Math.round(c.humidity)), unit: '%', note: 'relativ' },
    { label: 'UV-Index', value: uv.toLocaleString('de-DE', { maximumFractionDigits: 0 }), note: uvWord(uv) },
  ]
  if (sun)
    tiles.push({
      label: 'Sonne',
      value: formatClock(sun.time, forecast.timezone),
      note: sun.kind,
    })
  return (
    <dl className="quick-stats">
      {tiles.map((t) => (
        <div className="quick-stat" key={t.label}>
          <dt className="label">{t.label}</dt>
          <dd>
            <span className="quick-stat__value">
              {t.value}
              {t.unit && <small> {t.unit}</small>}
            </span>
            <span className="quick-stat__note">{t.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Regen-/Schnee-Vorschau der nächsten 2 Stunden (15-Minuten-Schritte). */
export function nowcastFor(forecast: Forecast) {
  const c = forecast.current
  const snowy = (c.weatherCode >= 71 && c.weatherCode <= 77) || c.weatherCode === 85 || c.weatherCode === 86
  return rainNowcast(forecast.minutely15, new Date(), forecast.timezone, snowy ? 'Schnee' : 'Regen')
}

/** Stundenreihe – kompakt auf der Startseite, ausführlich in der Detailansicht. */
export function HourList({
  forecast,
  count,
  label,
  compact = false,
  heading: Heading = 'h2',
}: {
  forecast: Forecast
  count: number
  label: string
  compact?: boolean
  /** Überschriften-Ebene (in der Detailansicht h3, weil der Titel dort h2 ist) */
  heading?: 'h2' | 'h3'
}) {
  const unit = useApp((s) => s.unit)
  const tz = forecast.timezone
  const hours = nextHours(forecast.hourly, new Date(), count)
  const id = useId()
  return (
    <div className={compact ? 'block block--compact' : 'block'}>
      <Heading className="label" id={id}>
        {label}
      </Heading>
      <ol className={compact ? 'hours hours--compact' : 'hours'} aria-labelledby={id}>
        {hours.map((h, i) => (
          <li key={h.time.getTime()} data-now={i === 0}>
            <span className="hours__time">
              {i === 0 ? 'Jetzt' : formatHour(h.time, tz).replace(' Uhr', '')}
            </span>
            <WeatherGlyph code={h.weatherCode} isDay={h.isDay} />
            <span className="sr-only">{describeWeather(h.weatherCode, h.isDay)},</span>
            <span className="hours__temp">{roundTemp(h.temperature, unit)}°</span>
            {!compact && (
              <span className="hours__rain">
                {h.precipitationProbability >= 10 ? `${h.precipitationProbability}%` : ''}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** 7-Tage-Reihe (Detailansicht). */
export function DayList({
  forecast,
  heading: Heading = 'h2',
}: {
  forecast: Forecast
  heading?: 'h2' | 'h3'
}) {
  const unit = useApp((s) => s.unit)
  const tz = forecast.timezone
  const id = useId()
  return (
    <div className="block">
      <Heading className="label" id={id}>
        7 Tage
      </Heading>
      <ol className="days" aria-labelledby={id}>
        {forecast.daily.map((d, i) => (
          <li key={d.date.getTime()} data-today={i === 0}>
            <span className="days__label">{dayLabel(d.date, i, tz)}</span>
            <WeatherGlyph code={d.weatherCode} isDay />
            <span className="sr-only">{describeWeather(d.weatherCode)}, Höchstwert</span>
            <span className="days__max">{roundTemp(d.temperatureMax, unit)}°</span>
            <span className="sr-only">Tiefstwert</span>
            <span className="days__min">{roundTemp(d.temperatureMin, unit)}°</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
