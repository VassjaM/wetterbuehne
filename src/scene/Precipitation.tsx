import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BoxGeometry, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { gust, storm, windDir } from '../domain/wind'
import { live } from './live'

const MAX_RAIN = 700
const MAX_SNOW = 450
const RADIUS = 4.2
const TOP = 5.5
const BOTTOM = -3.5
/** Grob die Inselfläche (Radius), auf der Tropfen „aufkommen". */
const ISLAND_R = 1.75
const RAIN_FALL = 9 // Fallgeschwindigkeit Regen (Welteinheiten/s)
const SNOW_FALL = 0.9
const UP = new Vector3(0, 1, 0)
const MAX_SHIFT = 4.5

interface P {
  x: number
  y: number
  z: number
  v: number
  ph: number
}

/**
 * Neues Teilchen über der Insel. `driftX/Z` = waagerechter Versatz je Höheneinheit (Wind ÷ Fallgeschwindigkeit):
 * Bei Wind startet es entsprechend weiter auf der Seite, aus der der Wind kommt – so kommt es trotzdem über der
 * Insel an, statt daneben.
 */
function spawn(p: P, anywhere: boolean, driftX = 0, driftZ = 0) {
  const a = Math.random() * Math.PI * 2
  const r = Math.sqrt(Math.random()) * RADIUS
  p.y = anywhere ? BOTTOM + Math.random() * (TOP - BOTTOM) : TOP + Math.random() * 1.5
  // Versatz gegen den Wind, höchstens MAX_SHIFT (Schnee im Sturm fliegt fast waagerecht)
  let ox = -driftX * Math.max(0, p.y)
  let oz = -driftZ * Math.max(0, p.y)
  const len = Math.hypot(ox, oz)
  if (len > MAX_SHIFT) {
    ox *= MAX_SHIFT / len
    oz *= MAX_SHIFT / len
  }
  p.x = Math.cos(a) * r + ox
  p.z = Math.sin(a) * r + oz
  p.v = 0.8 + Math.random() * 0.4
  p.ph = Math.random() * Math.PI * 2
}

/** Weit genug weg, um neu zu starten (Spielraum für den Versatz durch den Wind). */
const outside = (p: P) => Math.abs(p.x) > RADIUS + 5 || Math.abs(p.z) > RADIUS + 5

/** Regen und Schnee als instanzierte Voxel-Partikel. Anzahl folgt Intensität und Leistungsstufe. */
export function Precipitation() {
  const rainRef = useRef<InstancedMesh>(null)
  const snowRef = useRef<InstancedMesh>(null)

  const res = useMemo(() => {
    const rain = Array.from({ length: MAX_RAIN }, () => {
      const p = { x: 0, y: 0, z: 0, v: 1, ph: 0 }
      spawn(p, true)
      return p
    })
    const snow = Array.from({ length: MAX_SNOW }, () => {
      const p = { x: 0, y: 0, z: 0, v: 1, ph: 0 }
      spawn(p, true)
      return p
    })
    return {
      rain,
      snow,
      rainGeo: new BoxGeometry(0.035, 0.32, 0.035),
      rainMat: new MeshBasicMaterial({ color: '#2f8bff', transparent: true, opacity: 0.8 }),
      snowGeo: new BoxGeometry(0.075, 0.075, 0.075),
      snowMat: new MeshStandardMaterial({
        color: '#ffffff',
        roughness: 1,
        emissive: '#ffffff',
        emissiveIntensity: 0.25,
      }),
      dummy: new Object3D(),
      dir: new Vector3(),
    }
  }, [])

  useFrame((state, dtRaw) => {
    const s = live.state
    if (!s) return
    const dt = Math.min(dtRaw, 0.05)
    const t = state.clock.elapsedTime
    const slow = live.reduced ? 0.4 : 1
    // Waagerechte Windgeschwindigkeit: leichter Wind schiebt sanft, Sturm treibt Regen und Schnee schräg über die Insel
    const st = storm(s.wind)
    const w = windDir(s.windAngle)
    const strength = s.wind * (live.reduced ? 1 : gust(t, s.wind))
    const rainWind = strength * 3 + st * 5
    const snowWind = strength * 1.6 + st * 3
    const d = res.dummy

    // ---- Regen
    const rain = rainRef.current
    if (rain) {
      const n = Math.floor(MAX_RAIN * Math.min(1, s.rain) * live.particleFactor)
      rain.count = n
      const speed = RAIN_FALL * slow
      const vx = w.x * rainWind * slow
      const vz = w.z * rainWind * slow
      // Tropfen zeigen in Flugrichtung (schräg im Wind), für alle gleich
      d.quaternion.setFromUnitVectors(UP, res.dir.set(-vx, speed, -vz).normalize())
      const driftX = vx / speed
      const driftZ = vz / speed
      for (let i = 0; i < n; i++) {
        const p = res.rain[i]!
        p.y -= speed * p.v * dt
        p.x += vx * dt
        p.z += vz * dt
        const onIsland = p.y < 0.05 && p.x * p.x + p.z * p.z < ISLAND_R * ISLAND_R
        if (p.y < BOTTOM || onIsland || outside(p)) spawn(p, false, driftX, driftZ)
        d.position.set(p.x, p.y, p.z)
        // Im Sturm längere Striche – sieht schneller aus
        d.scale.set(1, (0.7 + p.v * 0.6) * (1 + st * 0.5), 1)
        d.updateMatrix()
        rain.setMatrixAt(i, d.matrix)
      }
      rain.instanceMatrix.needsUpdate = true
      res.rainMat.color.set(s.daylight > 0.5 ? '#2f8bff' : '#6aa9ff')
    }

    // ---- Schnee
    const snow = snowRef.current
    if (snow) {
      const n = Math.floor(MAX_SNOW * Math.min(1, s.snow) * live.particleFactor)
      snow.count = n
      for (let i = 0; i < n; i++) {
        const p = res.snow[i]!
        const swirl = 0.25 + st * 0.6 // Sturm: Flocken wirbeln wild
        p.y -= SNOW_FALL * p.v * dt * slow
        p.x += (w.x * snowWind + Math.sin(t * (1.3 + st * 2) + p.ph) * swirl) * dt * slow
        p.z += (w.z * snowWind + Math.cos(t * (1.1 + st * 2) + p.ph) * swirl) * dt * slow
        const onIsland = p.y < 0.05 && p.x * p.x + p.z * p.z < ISLAND_R * ISLAND_R
        // Im Sturm fliegen Flocken fast waagerecht: dann in jeder Höhe auf der Windseite neu starten
        if (p.y < BOTTOM || onIsland || outside(p))
          spawn(p, st > 0.3, (w.x * snowWind) / SNOW_FALL, (w.z * snowWind) / SNOW_FALL)
        d.position.set(p.x, p.y, p.z)
        d.rotation.set(p.ph + t * 0.5, p.ph, 0)
        d.scale.setScalar(0.7 + p.v * 0.5)
        d.updateMatrix()
        snow.setMatrixAt(i, d.matrix)
      }
      snow.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <>
      <instancedMesh ref={rainRef} args={[res.rainGeo, res.rainMat, MAX_RAIN]} frustumCulled={false} />
      <instancedMesh ref={snowRef} args={[res.snowGeo, res.snowMat, MAX_SNOW]} frustumCulled={false} />
    </>
  )
}
