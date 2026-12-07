import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BoxGeometry, Color, type Group, type InstancedMesh, MeshBasicMaterial, Object3D } from 'three'
import paletteJson from '../domain/palette.json'
import { live, SHOT } from './live'

const palette = paletteJson.colors

const VOXEL = 0.15
/** Außenradius des Bogens (Welteinheiten) – passt in die Reichweiten von CameraRig (Stage.tsx). */
const R_OUT = 2.6
/** Bänder von außen nach innen; Rot/Gelb/Grün/Blau aus der Palette, Orange und Violett dazwischen. */
const BANDS = [palette.rot, '#ff8a3d', palette.gold, palette.laub_hell, palette.wasser, '#8e6bd8'].map(
  (c) => new Color(c),
)
/** Etwas unter die Waagerechte, damit die Bogenfüße hinter der Insel verschwinden. */
const FOOT = 0.12

interface Voxel {
  x: number
  y: number
  band: number
  /** 0 = linker Fuß, 1 = rechter Fuß – Reihenfolge beim „Aufziehen" des Bogens */
  reveal: number
}

/** Pixel-Bogen: Voxel auf einem Raster, Band je nach Abstand zur Mitte (wie die Voxel-Sonne). */
function voxelArc(): Voxel[] {
  const out: Voxel[] = []
  const n = Math.ceil(R_OUT / VOXEL)
  const rIn = R_OUT - BANDS.length * VOXEL
  for (let ix = -n; ix <= n; ix++)
    for (let iy = -2; iy <= n; iy++) {
      const x = ix * VOXEL
      const y = iy * VOXEL
      const r = Math.hypot(x, y)
      if (r > R_OUT || r <= rIn) continue
      const a = Math.atan2(y, x) // 0 = rechts, π = links
      if (a < -FOOT || a > Math.PI + FOOT) continue
      const band = Math.min(BANDS.length - 1, Math.floor((R_OUT - r) / VOXEL))
      out.push({ x, y, band, reveal: 1 - (a + FOOT) / (Math.PI + 2 * FOOT) })
    }
  return out.sort((p, q) => p.reveal - q.reveal)
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Abendfarben: Bei tiefer Sonne hat das Licht einen langen Weg durch die Luft, Blau wird herausgestreut –
 * der Bogen wird rötlich, Grün/Blau/Violett verblassen (zur Himmelsfarbe hin). Anteil je Band, außen → innen.
 */
const WARM = new Color('#ff5a2a')
const WARM_MIX = [0.15, 0.4, 0.5, 0, 0, 0]
const FADE_MIX = [0, 0, 0, 0.6, 0.8, 0.9]
const DEG = 180 / Math.PI
/** Nebelbogen: winzige Nebeltröpfchen geben kaum Farbe – die Bänder werden fast weiß. */
const FOGBOW = new Color(palette.wolke_hell)

/** Dauer des Aufziehens beim Erscheinen (s). */
const GROW_S = 1.6
/** Deckkraft bei voller Stärke. */
const MAX_OPACITY = 0.9

/**
 * Regenbogen bei direkter Sonne + Regen in Sichtweite: Voxel-Bogen mittig hinter der Insel, zur Kamera gedreht.
 * Stärke kommt jedes Frame aus `live.state.rainbow` (domain/rainbow.ts → rainbowAmount) und wirkt **nur auf die
 * Deckkraft** – der Bogen ist im Ruhezustand immer ganz, nie halb.
 * Erscheinen: einmal Voxel für Voxel von links nach rechts aufziehen (PS1-Stil). Verschwinden: nur ausblenden.
 */
export function Rainbow() {
  const group = useRef<Group>(null)
  const mesh = useRef<InstancedMesh>(null)
  const { pts, geo, mat } = useMemo(
    () => ({
      pts: voxelArc(),
      geo: new BoxGeometry(VOXEL, VOXEL, VOXEL),
      mat: new MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false }),
    }),
    [],
  )
  const ready = useRef(false)
  /** Fortschritt des Aufziehens 0–1; zurück auf 0, sobald der Bogen ganz ausgeblendet ist. */
  const grow = useRef(0)
  const dummy = useMemo(() => new Object3D(), [])
  const tint = useMemo(() => ({ key: '', sky: new Color(), c: new Color() }), [])

  /** Instanzfarben je nach Abendrot/Nebel neu setzen – nur wenn sich die (gerundeten) Werte ändern, nicht jedes Frame. */
  const paint = (m: InstancedMesh, warm: number, haze: number, sky: string) => {
    const key = `${haze}|${warm > 0 ? `${warm}|${sky}` : '0'}`
    if (key === tint.key) return
    tint.key = key
    tint.sky.set(sky)
    pts.forEach((p, i) => {
      const c = tint.c.copy(BANDS[p.band]!)
      c.lerp(WARM, warm * WARM_MIX[p.band]!)
      c.lerp(tint.sky, warm * FADE_MIX[p.band]!)
      c.lerp(FOGBOW, haze)
      m.setColorAt(i, c)
    })
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }

  useFrame((state, dt) => {
    const s = live.state
    const g = group.current
    const m = mesh.current
    if (!s || !g || !m) return
    if (!ready.current) {
      pts.forEach((p, i) => {
        dummy.position.set(p.x, p.y, 0)
        dummy.updateMatrix()
        m.setMatrixAt(i, dummy.matrix)
      })
      m.instanceMatrix.needsUpdate = true
      ready.current = true
    }

    const v = s.rainbow
    g.visible = v > 0.02
    if (!g.visible) {
      grow.current = 0 // nächstes Erscheinen zieht wieder auf
      return
    }
    // Abendrot: unter 10° Sonnenhöhe zunehmend, bei 2° voll (in 5-%-Schritten gerundet)
    const warm = Math.round((1 - smooth(2, 10, s.sunAltitude * DEG)) * 20) / 20
    // Nebel: Farben blass/weißlich (Nebelbogen); die Deckkraft dämpft schon die Domain (fogFade)
    const haze = Math.round(s.fog * 0.6 * 20) / 20
    paint(m, warm, haze, s.skyBottom)
    // Aufziehen nur beim Erscheinen; danach (und beim Ausblenden) bleibt der Bogen ganz.
    if (grow.current < 1)
      grow.current = live.reduced || SHOT ? 1 : Math.min(1, grow.current + Math.min(dt, 0.1) / GROW_S)
    m.count = grow.current >= 1 ? pts.length : Math.ceil(pts.length * smooth(0, 1, grow.current))
    const shimmer = live.reduced ? 1 : 0.94 + 0.06 * Math.sin(state.clock.elapsedTime * 0.8)
    mat.opacity = MAX_OPACITY * v * shimmer
  })

  // Hinter der Insel: (−1, 0, −1) = hinten; zur Kamera (+X/+Z) gedreht, lokales +x = Bildschirm rechts.
  return (
    <group ref={group} position={[-1.7, 0.2, -1.7]} rotation={[0, Math.PI / 4, 0]} visible={false}>
      <instancedMesh ref={mesh} args={[geo, mat, pts.length]} frustumCulled={false} />
    </group>
  )
}
