import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, type Group, type OrthographicCamera, PointsMaterial } from 'three'
import { live } from './live'

/**
 * Pixel-Sterne: quadratische Punkte (ohne Größenabschwächung) auf einer Ebene hinter der Insel,
 * die immer zur Kamera zeigt und genau den sichtbaren Ausschnitt füllt. Sichtbar nachts, verdeckt von Wolken.
 */
export function Stars({ count = 180 }: { count?: number }) {
  const group = useRef<Group>(null)
  const camera = useThree((s) => s.camera) as OrthographicCamera

  const { geo, mat } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    let seed = 99
    const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < count; i++) {
      // Einheitsquadrat −0.5…0.5, wird pro Frame auf die Bildgröße skaliert
      pos[i * 3] = r() - 0.5
      pos[i * 3 + 1] = r() - 0.5
      pos[i * 3 + 2] = 0
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pos, 3))
    const mat = new PointsMaterial({
      color: '#fff6d8',
      size: 2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    })
    return { geo, mat }
  }, [count])

  useFrame((state) => {
    const s = live.state
    const g = group.current
    if (!s || !g) return
    // Sichtbare Breite/Höhe in Welteinheiten (orthografisch) – großzügig, wegen Bildversatz
    const w = ((camera.right - camera.left) / camera.zoom) * 2.2
    const h = ((camera.top - camera.bottom) / camera.zoom) * 2.2
    g.quaternion.copy(camera.quaternion)
    g.position.copy(camera.position).normalize().multiplyScalar(-20)
    g.scale.set(w, h, 1)
    const twinkle = live.reduced ? 1 : 0.85 + 0.15 * Math.sin(state.clock.elapsedTime * 2.3)
    mat.opacity = (1 - s.daylight) * (1 - s.clouds * 0.85) * (1 - s.fog) * twinkle
    g.visible = mat.opacity > 0.01
  })

  return (
    <group ref={group}>
      <points geometry={geo} material={mat} renderOrder={-1} />
    </group>
  )
}
