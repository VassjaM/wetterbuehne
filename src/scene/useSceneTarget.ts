import { useEffect, useMemo, useState } from 'react'
import type { Forecast, Place } from '../data/types'
import { getSceneState, type SceneInput, type SceneState } from '../domain/sceneState'
import { useApp } from '../state/store'

/** Aktuelle Uhrzeit, jede Minute neu – damit Sonne/Licht dem echten Sonnenstand folgen. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

export function toSceneInput(forecast: Forecast | undefined, place: Place): SceneInput {
  const c = forecast?.current
  return {
    weatherCode: c?.weatherCode ?? 1,
    cloudCover: c?.cloudCover ?? 20,
    precipitation: c?.precipitation ?? 0,
    snowfall: c?.snowfall ?? 0,
    windSpeed: c?.windSpeed ?? 8,
    windGusts: c?.windGusts ?? 12,
    windDirection: c?.windDirection ?? 240,
    lat: place.lat,
    lon: place.lon,
  }
}

/** Zielzustand der Szene (ohne Übergang). Ein Override aus Testpult/Entwicklermodus hat Vorrang. */
export function useSceneTarget(forecast: Forecast | undefined, place: Place): SceneState {
  const now = useNow()
  const override = useApp((s) => s.sceneOverride)
  const input = toSceneInput(forecast, place)
  const key = JSON.stringify(input)
  return useMemo(() => {
    const s = getSceneState(input, now)
    return override ? { ...s, ...override } : s
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, now, override])
}
