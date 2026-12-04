/**
 * Detailansicht (öffnet sich über die Temperatur): 12 Stunden, 7 Tage, Wind, Regen der nächsten Stunden und
 * alle Tageswerte. Handy: Blatt von unten (zum Schließen nach unten ziehen). Desktop: Seitenpanel von rechts.
 */
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react'
import { useCallback, useRef } from 'react'
import type { Forecast } from '../data/types'
import { compass, formatClock, formatMm, nextHours, roundTemp, uvWord, windWord } from '../domain/format'
import { describeWeather } from '../domain/wmo'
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
  const nowcast = nowcastFor(forecast)

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 600) onClose()
  }

  const rows: [string, string][] = [
    ['Gefühlt', `${roundTemp(c.apparentTemperature, unit)} °${unit.toUpperCase()}`],
    [
      'Höchst / Tiefst',
      today ? `${roundTemp(today.temperatureMax, unit)}° / ${roundTemp(today.temperatureMin, unit)}°` : '–',
    ],
    [
      'Niederschlag',
      `${formatMm(today?.precipitationSum ?? 0)} · ${today?.precipitationProbabilityMax ?? 0} %`,
    ],
    ['Regen nächste Std.', `${nextHour?.precipitationProbability ?? 0} %`],
    ['Wind', `${Math.round(c.windSpeed)} km/h ${compass(c.windDirection)}`],
    ['Böen', `${Math.round(c.windGusts)} km/h`],
    ['Bewölkung', `${Math.round(c.cloudCover)} %`],
    ['Luftfeuchte', `${Math.round(c.humidity)} %`],
    ['UV-Index', `${uv.toLocaleString('de-DE', { maximumFractionDigits: 1 })} · ${uvWord(uv)}`],
    ['Niederschlag jetzt', formatMm(c.precipitation)],
    ['Sonnenaufgang', today ? formatClock(today.sunrise, tz) : '–'],
    ['Sonnenuntergang', today ? formatClock(today.sunset, tz) : '–'],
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
            <p className="label">{place.name}</p>
            <h2 id="detail-title" className="sheet__title">
              {describeWeather(c.weatherCode, c.isDay)}
            </h2>
            <p className="sheet__sub">Stand {formatClock(c.time, tz)} Uhr</p>
          </div>
          <button type="button" className="round-button" onClick={onClose} aria-label="Details schließen">
            <CloseIcon size={14} />
          </button>
        </div>
      </div>

      <HourList forecast={forecast} count={12} label="Nächste 12 Stunden" heading="h3" />
      <DayList forecast={forecast} heading="h3" />

      <div className="card wind-card">
        <div>
          <h3 className="label">Wind</h3>
          <p className="wind-card__value">
            {Math.round(c.windSpeed)}
            <small> km/h</small>
          </p>
          <p className="wind-card__note">
            {windWord(c.windSpeed)} · Böen {Math.round(c.windGusts)} km/h
          </p>
        </div>
        <div className="compass" aria-label={`Wind aus ${compass(c.windDirection)}`} role="img">
          <span className="compass__n" aria-hidden="true">
            N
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
          <h3 className="label">Regen · nächste 4 Stunden</h3>
          {nowcast && <p className="card__text card__text--strong">{nowcast.text}</p>}
          {anyRain ? (
            <>
              <div className="rainbars" role="img" aria-label={rainSummary(quarter, tz)}>
                {quarter.map((q) => (
                  <span
                    key={q.time.getTime()}
                    data-dry={q.precipitation < 0.05}
                    style={{ height: `${Math.max(6, (q.precipitation / maxQ) * 100)}%` }}
                  />
                ))}
              </div>
              <div className="rainbars-axis" aria-hidden="true">
                <span>{formatClock(quarter[0]!.time, tz)}</span>
                <span>{formatClock(quarter[quarter.length - 1]!.time, tz)}</span>
              </div>
            </>
          ) : (
            <p className="card__text">Kein Regen in Sicht – in 15-Minuten-Schritten geprüft.</p>
          )}
        </div>
      )}

      <h3 className="label sheet__section">Heute im Detail</h3>
      <dl className="leaders">
        {rows.map(([k, v]) => (
          <div className="leader" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <p className="attribution">
        Wetterdaten:{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo.com
        </a>{' '}
        (CC BY 4.0)
      </p>
    </motion.div>
  )
}

function rainSummary(q: { time: Date; precipitation: number }[], tz: string) {
  const first = q.find((x) => x.precipitation > 0)
  const total = q.reduce((a, b) => a + b.precipitation, 0)
  return first
    ? `Regen ab etwa ${formatClock(first.time, tz)} Uhr, zusammen ${formatMm(total)}`
    : 'Kein Regen erwartet'
}
