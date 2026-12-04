import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BoxGeometry, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D } from 'three'
import { live } from './live'

const MAX_RAIN = 700
const MAX_SNOW = 450
const RADIUS = 4.2
const TOP = 5.5
const BOTTOM = -3.5
/** Grob die Inselfläche (Radius), auf der Tropfen „aufkommen". */
const ISLAND_R = 1.75

interface P {
  x: number
  y: number
  z: number
  v: number
  ph: number
}

function spawn(p: P, anywhere: boolean) {
  const a = Math.random() * Math.PI * 2
  const r = Math.sqrt(Math.random()) * RADIUS
  p.x = Math.cos(a) * r
  p.z = Math.sin(a) * r
  p.y = anywhere ? BOTTOM + Math.random() * (TOP - BOTTOM) : TOP + Math.random() * 1.5
  p.v = 0.8 + Math.random() * 0.4
  p.ph = Math.random() * Math.PI * 2
}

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
    }
  }, [])

  useFrame((state, dtRaw) => {
    const s = live.state
    if (!s) return
    const dt = Math.min(dtRaw, 0.05)
    const t = state.clock.elapsedTime
    const slow = live.reduced ? 0.4 : 1
    const windX = Math.cos(s.windAngle) * s.wind
    const windZ = -Math.sin(s.windAngle) * s.wind
    const d = res.dummy

    // ---- Regen
    const rain = rainRef.current
    if (rain) {
      const n = Math.floor(MAX_RAIN * Math.min(1, s.rain) * live.particleFactor)
      rain.count = n
      const speed = 9 * slow
      for (let i = 0; i < n; i++) {
        const p = res.rain[i]!
        p.y -= speed * p.v * dt
        p.x += windX * 3 * dt * slow
        p.z += windZ * 3 * dt * slow
        const onIsland = p.y < 0.05 && p.x * p.x + p.z * p.z < ISLAND_R * ISLAND_R
        if (p.y < BOTTOM || onIsland || Math.abs(p.x) > RADIUS + 1 || Math.abs(p.z) > RADIUS + 1)
          spawn(p, false)
        d.position.set(p.x, p.y, p.z)
        // Tropfen kippen mit dem Wind
        d.rotation.set(windZ * 0.35, 0, -windX * 0.35)
        d.scale.set(1, 0.7 + p.v * 0.6, 1)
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
        p.y -= 0.9 * p.v * dt * slow
        p.x += (windX * 1.6 + Math.sin(t * 1.3 + p.ph) * 0.25) * dt * slow
        p.z += (windZ * 1.6 + Math.cos(t * 1.1 + p.ph) * 0.25) * dt * slow
        const onIsland = p.y < 0.05 && p.x * p.x + p.z * p.z < ISLAND_R * ISLAND_R
        if (p.y < BOTTOM || onIsland || Math.abs(p.x) > RADIUS + 1 || Math.abs(p.z) > RADIUS + 1)
          spawn(p, false)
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
