import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BoxGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { mix } from '../domain/color'
import paletteJson from '../domain/palette.json'
import { live } from './live'
import { ps1 } from './ps1'

const palette = paletteJson.colors

const CLUSTERS = 7

/** Deterministischer Zufall, damit Wolken bei jedem Laden gleich aussehen. */
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

/** Voxel-Wolken: Gruppen aus Würfeln, die um die Insel ziehen. Menge & Farbe folgen dem Szenenzustand. */
export function Clouds() {
  const ref = useRef<InstancedMesh>(null)
  const { boxes, geo, mat } = useMemo(() => {
    const r = rng(42)
    const boxes: { cluster: number; ox: number; oy: number; oz: number; s: number }[] = []
    for (let c = 0; c < CLUSTERS; c++) {
      const n = 5 + Math.floor(r() * 4)
      for (let i = 0; i < n; i++) {
        boxes.push({
          cluster: c,
          ox: (r() - 0.5) * 1.2,
          oy: (r() - 0.3) * 0.35,
          oz: (r() - 0.5) * 0.8,
          s: 0.28 + r() * 0.3,
        })
      }
    }
    const geo = new BoxGeometry(1, 0.6, 1)
    const mat = ps1(new MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }))
    return { boxes, geo, mat }
  }, [])

  const clusterMeta = useMemo(() => {
    const r = rng(7)
    return Array.from({ length: CLUSTERS }, (_, i) => ({
      angle: (i / CLUSTERS) * Math.PI * 2 + r() * 0.5,
      radius: 1.9 + r() * 1.1,
      height: 3.2 + r() * 0.6, // über der Baumkrone
      speed: 0.6 + r() * 0.6,
    }))
  }, [])

  const dummy = useMemo(() => new Object3D(), [])
  const color = useMemo(() => new Color(), [])

  useFrame((state) => {
    const s = live.state
    const mesh = ref.current
    if (!s || !mesh) return
    const t = live.reduced ? 0 : state.clock.elapsedTime
    // Wie viele Wolken sichtbar sind – jede blendet einzeln per Skalierung ein.
    const amount = s.clouds * CLUSTERS * 0.95 + s.fog * 2

    boxes.forEach((b, i) => {
      const m = clusterMeta[b.cluster]!
      const vis = Math.min(1, Math.max(0, amount - b.cluster))
      const a = m.angle + t * 0.02 * m.speed * (1 + s.wind * 3)
      const cx = Math.cos(a) * m.radius
      const cz = Math.sin(a) * m.radius
      dummy.position.set(cx + b.ox, m.height + b.oy - (1 - vis) * 0.6, cz + b.oz)
      dummy.rotation.set(0, -a, 0)
      dummy.scale.setScalar(b.s * vis)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true

    // Farbe: helle Wolken als Grundton; Regen macht sie grau, Gewitter dunkelgrau – aber nie schwarz.
    // Nebel/Schnee hellen wieder auf. Nachts dunkelt das Licht ohnehin ab, daher kein eigener Nacht-Ton.
    let c = mix(palette.wolke_hell, palette.stein, Math.max(s.rain, s.clouds * 0.25))
    c = mix(c, palette.stein_dunkel, s.thunder * 0.8)
    c = mix(c, palette.wolke_hell, Math.min(1, s.fog * 0.85 + s.snow * 0.6))
    // Scheint die Sonne (z. B. Schauer mit Lücken – Regenbogenwetter), leuchten die Wolken sonnenbeschienen hell.
    c = mix(c, palette.wolke_hell, s.sunshine * 0.45 * (1 - s.thunder))
    mat.color.set(color.set(c))
  })

  return <instancedMesh ref={ref} args={[geo, mat, boxes.length]} castShadow frustumCulled={false} />
}
