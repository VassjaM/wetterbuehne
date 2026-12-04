import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Color, type AmbientLight, type DirectionalLight, type HemisphereLight } from 'three'
import { live } from './live'

const MOON_TINT = new Color('#8fa3ff')

/**
 * Licht nach echtem Sonnenstand (suncalc). Konvention der Szene: +Z = Süden, −X = Westen.
 * Nachts übernimmt ein kühles „Mondlicht" von schräg oben. Gewitter erzeugt kurze Blitze.
 */
export function Lights() {
  const sun = useRef<DirectionalLight>(null)
  const amb = useRef<AmbientLight>(null)
  const hemi = useRef<HemisphereLight>(null)
  const flash = useRef({ t: 0, next: 3 })

  useFrame((state, dt) => {
    const s = live.state
    if (!s || !sun.current || !amb.current || !hemi.current) return

    const alt = s.sunAltitude
    const az = s.sunAzimuth
    let x = -Math.sin(az) * Math.cos(alt)
    let y = Math.sin(alt)
    let z = Math.cos(az) * Math.cos(alt)
    if (alt < 0.12) {
      // Unter dem Horizont: Licht von schräg oben gegenüber (Mond), nie von unten.
      x = -x * 0.6
      z = -z * 0.6
      y = 0.8
    }
    sun.current.position.set(x * 12, Math.max(y, 0.25) * 12, z * 12)
    sun.current.color.set(s.lightColor)
    sun.current.intensity = s.lightIntensity

    // Blitze bei Gewitter
    const f = flash.current
    f.next -= dt
    if (s.thunder > 0.3 && f.next <= 0 && !live.reduced) {
      f.t = 1
      f.next = 2.5 + Math.random() * (9 - s.thunder * 5)
    }
    f.t = Math.max(0, f.t - dt * 5)
    const flicker = f.t > 0 ? f.t * (0.6 + 0.4 * Math.sin(state.clock.elapsedTime * 60)) : 0

    amb.current.color.set(s.ambientColor)
    amb.current.intensity = 0.55 + 0.3 * s.daylight + flicker * 3
    hemi.current.color.set(s.skyTop).lerp(MOON_TINT, 0.3 * (1 - s.daylight))
    hemi.current.groundColor.set('#5e3f2c')
    hemi.current.intensity = 0.6 + 0.35 * s.daylight
  })

  return (
    <>
      <ambientLight ref={amb} intensity={0.5} />
      <hemisphereLight ref={hemi} intensity={0.5} />
      <directionalLight
        ref={sun}
        castShadow
        position={[6, 10, 6]}
        intensity={2}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-near={1}
        shadow-camera-far={30}
      />
    </>
  )
}
