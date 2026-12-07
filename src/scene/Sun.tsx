import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BoxGeometry, Color, type InstancedMesh, MeshBasicMaterial, Object3D, type Group } from 'three'
import { live } from './live'

const VOXEL = 0.16
const RADIUS = 0.95

/** Kugel aus Voxeln (nur die Hülle) – rote Sonne am Tag, kleiner heller Mond in der Nacht. */
function voxelShell() {
  const pts: [number, number, number][] = []
  const n = Math.ceil(RADIUS / VOXEL)
  for (let x = -n; x <= n; x++)
    for (let y = -n; y <= n; y++)
      for (let z = -n; z <= n; z++) {
        const d = Math.hypot(x, y, z) * VOXEL
        if (d <= RADIUS && d > RADIUS - VOXEL * 1.8) pts.push([x * VOXEL, y * VOXEL, z * VOXEL])
      }
  return pts
}

const SUN = new Color('#ff3b2f')
const MOON = new Color('#efeee9')
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Die Sonne steht hinter der Insel (vom Betrachter aus) und steigt mit dem echten Sonnenstand.
 * Wolken dürfen sie teilweise verdecken – bei geschlossener Decke oder Nebel verschwindet sie.
 */
export function Sun() {
  const group = useRef<Group>(null)
  const mesh = useRef<InstancedMesh>(null)
  const { pts, geo, mat } = useMemo(
    () => ({
      pts: voxelShell(),
      geo: new BoxGeometry(VOXEL, VOXEL, VOXEL),
      mat: new MeshBasicMaterial({ color: SUN, fog: false, transparent: true }),
    }),
    [],
  )

  const ready = useRef(false)
  const dummy = useMemo(() => new Object3D(), [])

  useFrame((state) => {
    const s = live.state
    const g = group.current
    const m = mesh.current
    if (!s || !g || !m) return
    if (!ready.current) {
      pts.forEach((p, i) => {
        dummy.position.set(...p)
        dummy.updateMatrix()
        m.setMatrixAt(i, dummy.matrix)
      })
      m.instanceMatrix.needsUpdate = true
      ready.current = true
    }

    const day = s.daylight
    // Sonne = direkte Sonnenstrahlung (echte Daten, sonst geschätzt – domain/sceneState.ts). So steht sie genau dann
    // am Himmel, wenn auch ein Regenbogen entstehen kann.
    const sunVis = s.sunshine * (1 - s.fog * 0.8)
    const moonVis =
      (1 - day) * (1 - smooth(0.6, 0.95, s.clouds)) * (1 - s.fog * 0.8) * (1 - Math.max(s.rain, s.snow))
    const isSun = day >= 0.5
    const vis = isSun ? sunVis : moonVis

    // Hinter der Insel (Kamera steht bei +X/+Z), deutlich links – so bleibt das Orts-Etikett oben frei
    const height = isSun ? 0.6 + s.sunElevation * 0.9 : 1.1
    // links = (−1, 0, 1)/√2, hinten = (−1, 0, −1)/√2 → 2.2 nach links, 1.2 nach hinten
    g.position.set(-2.4, height, 0.7)
    const bob = live.reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.5) * 0.04
    g.position.y += bob
    // Feste Größe: schwacher Sonnenschein macht die Sonne nur blasser (Deckkraft), nicht kleiner.
    g.scale.setScalar(isSun ? 0.85 : 0.5)
    g.rotation.y = state.clock.elapsedTime * (live.reduced ? 0 : 0.05)
    mat.color.copy(isSun ? SUN : MOON)
    mat.opacity = vis
    g.visible = vis > 0.02
  })

  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[geo, mat, pts.length]} frustumCulled={false} />
    </group>
  )
}
