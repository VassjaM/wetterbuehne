/**
 * Wetteranzeige der Startseite: große Temperatur (öffnet die Details), Beschreibung, nächste Stunden und
 * (nur Desktop) kompakte Kacheln. Stunden- und Tagesreihe werden auch in der Detailansicht genutzt.
 */
import NumberFlow from '@number-flow/react'
import { useEffect, useId } from 'react'
import type { Forecast } from '../data/types'
import {
  compass,
  formatClock,
  formatHour,
  formatNumber,
  nextHours,
  roundTemp,
  uvWord,
  windWord,
} from '../domain/format'
import type { Messages } from '../i18n'
import { nextSunEvent } from '../domain/sunEvent'
import { dayLabel, rainNowcast } from '../domain/nowcast'
import type { SceneState } from '../domain/sceneState'
import { temperatureWeight } from '../domain/typography'
import { describeWeather } from '../domain/wmo'
import { useT } from '../i18n/useT'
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
  const { t } = useT()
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
      aria-label={t.tempAria(temp, unit)}
    >
      <span className="now__temp" aria-hidden="true">
        <NumberFlow value={temp} animated={!reduced} willChange />
        <span className="now__deg">°</span>
      </span>
    </button>
  )
}

export function WeatherList({ forecast, isLoading, error, onRetry }: Props) {
  const { t, locale } = useT()
  const unit = useApp((s) => s.unit)

  if (!forecast) {
    return (
      <section className="weather" aria-busy={isLoading}>
        <p className="now__desc">{error ? t.noData : t.loading}</p>
        {error && (
          <p className="status-line">
            {t.loadFailed}{' '}
            <button type="button" className="chip-button" onClick={onRetry}>
              {t.retry}
            </button>
          </p>
        )}
      </section>
    )
  }

  const c = forecast.current
  const today = forecast.daily[0]
  const nowcast = nowcastFor(forecast, t, locale)

  // Kompakt: nur das Nötigste. Alles Weitere (12 Stunden, 7 Tage, Wind, Regen …) zeigt die Detailansicht.
  return (
    <section className="weather" aria-label={t.currentWeather} aria-busy={isLoading}>
      <p className="now__desc">{describeWeather(c.weatherCode, c.isDay, t)}</p>
      <p className="now__sub">
        {t.feelsLike} {roundTemp(c.apparentTemperature, unit)}°
        {today && (
          <>
            {' '}
            · {t.hi} {roundTemp(today.temperatureMax, unit)}° · {t.lo} {roundTemp(today.temperatureMin, unit)}
            °
          </>
        )}
      </p>
      {nowcast && (
        <p className="now__hint" data-rain={nowcast.bars.some((b) => b >= 0.05)}>
          {nowcast.text}
        </p>
      )}

      <HourList forecast={forecast} count={6} compact label={t.nextHours} />
      <QuickStats forecast={forecast} />

      <p className="status-line">{isLoading ? t.updating : t.tapHint}</p>
    </section>
  )
}

/**
 * Kompakte Kacheln (Wind, Luftfeuchte, UV, Sonne) – NUR Desktop (dort ist Platz); auf dem Handy per CSS ausgeblendet,
 * dort stehen diese Werte in der Detailansicht.
 */
function QuickStats({ forecast }: { forecast: Forecast }) {
  const { t, locale } = useT()
  const c = forecast.current
  const today = forecast.daily[0]
  const uv = today?.uvIndexMax ?? 0
  const sun = nextSunEvent(new Date(), today, forecast.daily[1])
  const tiles: { key: string; label: string; value: string; unit?: string; note: string }[] = [
    {
      key: 'wind',
      label: t.wind,
      value: String(Math.round(c.windSpeed)),
      unit: `km/h ${compass(c.windDirection, t)}`,
      note: windWord(c.windSpeed, t),
    },
    { key: 'hum', label: t.humidity, value: String(Math.round(c.humidity)), unit: '%', note: t.relative },
    { key: 'uv', label: t.uvIndex, value: formatNumber(uv, 0, locale), note: uvWord(uv, t) },
  ]
  if (sun)
    tiles.push({
      key: 'sun',
      label: t.sun,
      value: formatClock(sun.time, forecast.timezone, locale),
      note: sun.kind === 'rise' ? t.sunRise : t.sunSet,
    })
  return (
    <dl className="quick-stats">
      {tiles.map((tile) => (
        <div className="quick-stat" key={tile.key}>
          <dt className="label">{tile.label}</dt>
          <dd>
            <span className="quick-stat__value">
              {tile.value}
              {tile.unit && <small> {tile.unit}</small>}
            </span>
            <span className="quick-stat__note">{tile.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Regen-/Schnee-Vorschau der nächsten 2 Stunden (15-Minuten-Schritte), Texte in der Sprache `t`. */
export function nowcastFor(forecast: Forecast, t: Messages, locale: string) {
  const c = forecast.current
  const snowy = (c.weatherCode >= 71 && c.weatherCode <= 77) || c.weatherCode === 85 || c.weatherCode === 86
  return rainNowcast(forecast.minutely15, new Date(), forecast.timezone, snowy ? 'snow' : 'rain', t, locale)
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
  const { t, locale } = useT()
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
            <span className="hours__time">{i === 0 ? t.now : formatHour(h.time, tz, locale)}</span>
            <WeatherGlyph code={h.weatherCode} isDay={h.isDay} />
            <span className="sr-only">{describeWeather(h.weatherCode, h.isDay, t)},</span>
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
  const { t, locale } = useT()
  const tz = forecast.timezone
  const id = useId()
  return (
    <div className="block">
      <Heading className="label" id={id}>
        {t.days7}
      </Heading>
      <ol className="days" aria-labelledby={id}>
        {forecast.daily.map((d, i) => {
          const label = dayLabel(d.date, i, tz, t, locale)
          return (
            <li key={d.date.getTime()} data-today={i === 0}>
              <span className="days__label">{label}</span>
              {/* Zeigt die Pille den Wochentag statt „Heute" (Wort zu lang), hören Screenreader trotzdem „Heute" */}
              {i === 0 && label !== t.today && <span className="sr-only">{t.today},</span>}
              <WeatherGlyph code={d.weatherCode} isDay />
              <span className="sr-only">
                {describeWeather(d.weatherCode, true, t)}, {t.highSr}
              </span>
              <span className="days__max">{roundTemp(d.temperatureMax, unit)}°</span>
              <span className="sr-only">{t.lowSr}</span>
              <span className="days__min">{roundTemp(d.temperatureMin, unit)}°</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
