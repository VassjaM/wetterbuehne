/**
 * Detailansicht (öffnet sich über die Temperatur): 12 Stunden, 7 Tage, Wind, Regen der nächsten Stunden und
 * alle Tageswerte. Handy: Blatt von unten (zum Schließen nach unten ziehen). Desktop: Seitenpanel von rechts.
 */
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react'
import { useCallback, useRef } from 'react'
import type { Forecast } from '../data/types'
import {
  compass,
  formatClock,
  formatMm,
  formatNumber,
  nextHours,
  roundTemp,
  uvWord,
  windWord,
} from '../domain/format'
import { describeWeather } from '../domain/wmo'
import type { Messages } from '../i18n'
import { useT } from '../i18n/useT'
import { usePlaceLabel } from './placeLabel'
import { useApp } from '../state/store'
import { ArrowIcon, CloseIcon } from './icons'
import { useDialog } from './useDialog'
import { DESKTOP_QUERY, useMediaQuery } from './useMediaQuery'
import { DayList, HourList, nowcastFor } from './WeatherList'

/**
 * Weiche Sheet-Bewegung (Kurve wie iOS-Sheets): schnell los, lang auslaufend, ohne Nachfedern.
 * Hintergrund und Sheet teilen sich die Kurve, damit beides wie eine Bewegung wirkt. Schließen etwas kürzer.
 */
const SHEET_EASE = [0.32, 0.72, 0, 1] as const
const SHEET_IN = { duration: 0.55, ease: SHEET_EASE }
const SHEET_OUT = { duration: 0.38, ease: SHEET_EASE }

export function DetailSheet({ forecast }: { forecast: Forecast | undefined }) {
  const open = useApp((s) => s.detailOpen)
  const setOpen = useApp((s) => s.setDetailOpen)
  const close = useCallback(() => setOpen(false), [setOpen])

  return (
    <AnimatePresence>
      {open && forecast && (
        <motion.div
          key="detail-backdrop"
          className="backdrop"
          style={{ zIndex: 29 }}
          onClick={close}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: SHEET_IN }}
          exit={{ opacity: 0, transition: SHEET_OUT }}
        />
      )}
      {open && forecast && <SheetBody key="detail" forecast={forecast} onClose={close} />}
    </AnimatePresence>
  )
}

function SheetBody({ forecast, onClose }: { forecast: Forecast; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const unit = useApp((s) => s.unit)
  const place = useApp((s) => s.place)
  const reduced = useApp((s) => s.reducedMotion)
  const desktop = useMediaQuery(DESKTOP_QUERY)
  const drag = useDragControls()
  const { t, locale } = useT()
  const placeName = usePlaceLabel(place).name
  useDialog(ref, true, onClose)

  const c = forecast.current
  const today = forecast.daily[0]
  const tz = forecast.timezone
  const nextHour = nextHours(forecast.hourly, new Date(), 1)[0]
  const now = Date.now()
  const quarter = forecast.minutely15.filter((m) => m.time.getTime() > now - 15 * 60 * 1000).slice(0, 16)
  const maxQ = Math.max(0.5, ...quarter.map((q) => q.precipitation))
  const anyRain = quarter.some((q) => q.precipitation > 0)
  const uv = today?.uvIndexMax ?? 0
  const nowcast = nowcastFor(forecast, t, locale)
  const clock = (d: Date) => formatClock(d, tz, locale)
  const mm = (v: number) => formatMm(v, locale)

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 600) onClose()
  }

  const rows: [string, string][] = [
    [t.feelsLike, `${roundTemp(c.apparentTemperature, unit)} °${unit.toUpperCase()}`],
    [
      t.highLow,
      today ? `${roundTemp(today.temperatureMax, unit)}° / ${roundTemp(today.temperatureMin, unit)}°` : '–',
    ],
    [t.precipitation, `${mm(today?.precipitationSum ?? 0)} · ${today?.precipitationProbabilityMax ?? 0} %`],
    [t.rainNextHour, `${nextHour?.precipitationProbability ?? 0} %`],
    [t.wind, `${Math.round(c.windSpeed)} km/h ${compass(c.windDirection, t)}`],
    [t.gusts, `${Math.round(c.windGusts)} km/h`],
    [t.cloudCover, `${Math.round(c.cloudCover)} %`],
    [t.humidity, `${Math.round(c.humidity)} %`],
    [t.uvIndex, `${formatNumber(uv, 1, locale)} · ${uvWord(uv, t)}`],
    [t.precipNow, mm(c.precipitation)],
    [t.sunrise, today ? clock(today.sunrise) : '–'],
    [t.sunset, today ? clock(today.sunset) : '–'],
  ]

  return (
    <motion.div
      ref={ref}
      className="sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
      // Handy: Blatt fährt von unten hoch. Desktop: schwebendes Seitenpanel fährt von rechts herein (kein Ziehen).
      initial={reduced ? { opacity: 0 } : desktop ? { x: '110%' } : { y: '100%' }}
      animate={
        reduced
          ? { opacity: 1, transition: { duration: 0.15 } }
          : desktop
            ? { x: 0, transition: SHEET_IN }
            : { y: 0, transition: SHEET_IN }
      }
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.15 } }
          : desktop
            ? { x: '110%', transition: SHEET_OUT }
            : { y: '100%', transition: SHEET_OUT }
      }
      // Gezogen wird nur am Kopf (Griff + Titel). Hinge der Zieh-Listener am ganzen Sheet, setzte motion
      // touch-action: pan-x – dann ließe sich der Inhalt per Finger nicht mehr scrollen.
      drag={reduced || desktop ? false : 'y'}
      dragListener={false}
      dragControls={drag}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.7 }}
      onDragEnd={onDragEnd}
    >
      <div
        className="sheet__drag"
        onPointerDown={(e) => {
          if (!reduced && !desktop && !(e.target as HTMLElement).closest('button')) drag.start(e)
        }}
      >
        <div className="sheet__grip" aria-hidden="true" />
        <div className="sheet__head">
          <div>
            <p className="label">{placeName}</p>
            <h2 id="detail-title" className="sheet__title">
              {describeWeather(c.weatherCode, c.isDay, t)}
            </h2>
            <p className="sheet__sub">{t.asOf(clock(c.time))}</p>
          </div>
          <button type="button" className="round-button" onClick={onClose} aria-label={t.closeDetails}>
            <CloseIcon size={14} />
          </button>
        </div>
      </div>

      <HourList forecast={forecast} count={12} label={t.next12h} heading="h3" />
      <DayList forecast={forecast} heading="h3" />

      <div className="card wind-card">
        <div>
          <h3 className="label">{t.wind}</h3>
          <p className="wind-card__value">
            {Math.round(c.windSpeed)}
            <small> km/h</small>
          </p>
          <p className="wind-card__note">
            {windWord(c.windSpeed, t)} · {t.gusts} {Math.round(c.windGusts)} km/h
          </p>
        </div>
        <div className="compass" aria-label={t.windFrom(compass(c.windDirection, t))} role="img">
          <span className="compass__n" aria-hidden="true">
            {t.compass[0]}
          </span>
          {/* Pfeil zeigt, wohin der Wind weht (Gegenrichtung zur Herkunft) */}
          <span
            className="compass__arrow"
            aria-hidden="true"
            style={{ transform: `rotate(${c.windDirection + 180}deg)` }}
          >
            <ArrowIcon size={26} />
          </span>
        </div>
      </div>

      {quarter.length > 0 && (
        <div className="card">
          <h3 className="label">{t.rainNext4h}</h3>
          {nowcast && <p className="card__text card__text--strong">{nowcast.text}</p>}
          {anyRain ? (
            <>
              <div className="rainbars" role="img" aria-label={rainSummary(quarter, clock, mm, t)}>
                {quarter.map((q) => (
                  <span
                    key={q.time.getTime()}
                    data-dry={q.precipitation < 0.05}
                    style={{ height: `${Math.max(6, (q.precipitation / maxQ) * 100)}%` }}
                  />
                ))}
              </div>
              <div className="rainbars-axis" aria-hidden="true">
                <span>{clock(quarter[0]!.time)}</span>
                <span>{clock(quarter[quarter.length - 1]!.time)}</span>
              </div>
            </>
          ) : (
            <p className="card__text">{t.noRainInSight}</p>
          )}
        </div>
      )}

      <h3 className="label sheet__section">{t.todayDetail}</h3>
      <dl className="leaders">
        {rows.map(([k, v]) => (
          <div className="leader" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <p className="attribution">
        {t.weatherData}:{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo.com
        </a>{' '}
        (CC BY 4.0)
      </p>
    </motion.div>
  )
}

function rainSummary(
  q: { time: Date; precipitation: number }[],
  clock: (d: Date) => string,
  mm: (v: number) => string,
  t: Messages,
) {
  const first = q.find((x) => x.precipitation > 0)
  const total = q.reduce((a, b) => a + b.precipitation, 0)
  return first ? t.rainSummary(clock(first.time), mm(total)) : t.noRainExpected
}
