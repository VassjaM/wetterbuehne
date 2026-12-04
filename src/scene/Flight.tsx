import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Group, OrthographicCamera } from 'three'
import type { SceneState } from '../domain/sceneState'
import { IDLE, startFlight, stepFlight, type Flight } from '../domain/flight'
import { live } from './live'

/** Bildschirm-Anteil einer senkrechten Welt-Bewegung bei der Iso-Kamera (10 / 8,5 / 10 → Höhenwinkel ≈ 31°). */
const SCREEN_Y_PER_WORLD_Y = 0.857

/**
 * Ortswechsel: alles in dieser Gruppe (Insel, Wolken, Sonne, Niederschlag) fliegt nach oben aus dem Bild,
 * oben wechselt das Wetter hart auf den neuen Ort, dann fällt die neue Insel herein. Ablauf: `domain/flight.ts`.
 *
 * `flightKey` = Ort + gewählte Insel (jeder Wechsel löst den Flug aus), `arrived` = Wetterdaten des Orts sind da.
 * `onSnap` läuft, wenn die alte Insel oben unsichtbar ist – dort wird das Inselmodell getauscht.
 * Kein Flug beim App-Start (erster Ort) und bei reduzierter Bewegung – dann läuft `onSnap` sofort.
 */
export function FlightRig({
  flightKey,
  arrived,
  target,
  onSnap,
  children,
}: {
  flightKey: string
  arrived: boolean
  target: SceneState
  onSnap: () => void
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  const camera = useThree((s) => s.camera) as OrthographicCamera
  const size = useThree((s) => s.size)
  const flight = useRef<Flight>(IDLE)
  /** Ortswechsel wartet auf den nächsten Frame – Startzeit = Frame-Zeit (die Szene kann gerade pausiert sein). */
  const pending = useRef(false)
  const seen = useRef(false)
  const lastKey = useRef(flightKey)
  const latest = useRef({ arrived, target, onSnap })
  latest.current = { arrived, target, onSnap }

  useEffect(() => {
    if (arrived) seen.current = true
  }, [arrived])

  useEffect(() => {
    if (flightKey === lastKey.current) return
    lastKey.current = flightKey
    if (seen.current && !live.reduced) pending.current = true
    else latest.current.onSnap()
  }, [flightKey])

  useFrame(() => {
    const g = group.current
    if (!g) return
    const now = performance.now() / 1000
    if (pending.current) {
      pending.current = false
      flight.current = startFlight(flight.current, now)
    }
    const r = stepFlight(flight.current, now, latest.current.arrived)
    flight.current = r.flight
    // Solange die alte Insel noch sichtbar hinausfliegt, behält sie ihr altes Wetter.
    live.flying = r.flight.phase === 'out' || r.flight.phase === 'wait'
    if (r.snap) {
      live.state = latest.current.target
      latest.current.onSnap()
    }

    // Weit genug, dass auch die Felsspitze sicher über dem oberen Rand verschwindet.
    const dist = (size.height / camera.zoom + 3) / SCREEN_Y_PER_WORLD_Y
    const y = r.offset * dist
    if (g.position.y !== y) g.position.y = y
  })

  return <group ref={group}>{children}</group>
}
