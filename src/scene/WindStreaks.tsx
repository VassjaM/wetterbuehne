import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BoxGeometry, InstancedMesh, MeshBasicMaterial, Object3D, Vector3 } from 'three'
import { gust, storm, windDir } from '../domain/wind'
import { live } from './live'

const MAX = 36
const RANGE = 6 // so weit vor und hinter der Insel ziehen die Linien (Welteinheiten)
const SIDE = 4.5 // seitliche Streuung
const X_AXIS = new Vector3(1, 0, 0)

interface Streak {
  along: number // Position entlang des Windes (−RANGE … +RANGE)
  side: number // seitlicher Versatz
  y: number
  len: number
  speed: number
  ph: number
}

function reset(st: Streak, anywhere: boolean) {
  st.along = anywhere ? (Math.random() * 2 - 1) * RANGE : -RANGE - Math.random() * 2
  st.side = (Math.random() * 2 - 1) * SIDE
  st.y = -0.8 + Math.random() * 4
  st.len = 0.5 + Math.random() * 0.9
  st.speed = 0.8 + Math.random() * 0.5
  st.ph = Math.random() * Math.PI * 2
}

/**
 * Windlinien: dünne, helle Striche, die mit dem Wind über die Szene ziehen – damit Stärke und Richtung auf einen
 * Blick zu sehen sind. Erst ab mäßigem Wind, bei Sturm viele und schnell. Bei reduzierter Bewegung keine.
 */
export function WindStreaks() {
  const ref = useRef<InstancedMesh>(null)
  const res = useMemo(() => {
    const list = Array.from({ length: MAX }, () => {
      const st: Streak = { along: 0, side: 0, y: 0, len: 1, speed: 1, ph: 0 }
      reset(st, true)
      return st
    })
    return {
      list,
      geo: new BoxGeometry(1, 0.025, 0.025),
      mat: new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }),
      dummy: new Object3D(),
      dir: new Vector3(),
    }
  }, [])

  useFrame((state, dtRaw) => {
    const s = live.state
    const mesh = ref.current
    if (!s || !mesh) return
    const dt = Math.min(dtRaw, 0.05)
    const t = state.clock.elapsedTime
    // Ab etwa 30 % Wind erste Linien, bei vollem Wind alle
    const amount = live.reduced ? 0 : Math.min(1, Math.max(0, (s.wind - 0.25) / 0.6))
    const n = Math.floor(MAX * amount * live.particleFactor)
    mesh.count = n
    if (!n) return
    const w = windDir(s.windAngle)
    const g = gust(t, s.wind)
    const speed = (2.5 + s.wind * 4 + storm(s.wind) * 5) * g
    const d = res.dummy
    d.quaternion.setFromUnitVectors(X_AXIS, res.dir.set(w.x, 0, w.z))
    // Quer zum Wind (für den seitlichen Versatz)
    const px = -w.z
    const pz = w.x
    for (let i = 0; i < n; i++) {
      const st = res.list[i]!
      st.along += speed * st.speed * dt
      if (st.along > RANGE + 2) reset(st, false)
      // Ein- und Ausblenden über die Länge, damit Linien nicht plötzlich auftauchen
      const edge = Math.min(1, (RANGE + 2 - Math.abs(st.along)) / 2)
      const y = st.y + Math.sin(t * 2.2 + st.ph + st.along * 0.6) * 0.12 // leicht wellig
      d.position.set(w.x * st.along + px * st.side, y, w.z * st.along + pz * st.side)
      d.scale.set(st.len * (0.6 + g * 0.5) * Math.max(0, edge), 1, 1)
      d.updateMatrix()
      mesh.setMatrixAt(i, d.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    res.mat.opacity = (0.25 + amount * 0.35) * (s.daylight > 0.3 ? 1 : 0.55)
  })

  return <instancedMesh ref={ref} args={[res.geo, res.mat, MAX]} frustumCulled={false} />
}
