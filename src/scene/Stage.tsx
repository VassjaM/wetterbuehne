import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Fog, type OrthographicCamera } from 'three'
import type { IslandId } from '../domain/islands'
import { lerpSceneState, type SceneState } from '../domain/sceneState'
import { useApp } from '../state/store'
import { Clouds } from './Clouds'
import { Island } from './Island'
import { Lights } from './Lights'
import { live, PREVIEW, SHOT } from './live'
import { Precipitation } from './Precipitation'
import { WindStreaks } from './WindStreaks'
import { Rainbow } from './Rainbow'
import { ps1Uniforms } from './ps1'
import { Stars } from './Stars'
import { Sun } from './Sun'
import { Debug } from './Debug'
import { FlightRig } from './Flight'
import { DESKTOP_QUERY } from '../ui/useMediaQuery'

/** Sichtbare Breite der Insel (isometrisch, inkl. Wolken) in Welteinheiten. */
const ISLAND_W = 5.4
/**
 * Waagerechte Reichweite ab Inselmitte (Welteinheiten, Bildschirm-x): links bis zur Sonnenkante
 * (Sonne bei x −2,4 / z 0,7, Radius 0,95 → (−2,4−0,7)/√2 − 0,95 ≈ −3,1), rechts die halbe Inselbreite.
 */
const REACH_LEFT = 3.2
const REACH_RIGHT = ISLAND_W / 2
/**
 * Senkrechte Reichweite ab Blickpunkt: oben bis zu den Wolken, unten bis zur Felsspitze.
 * Dichte Regenwolken türmen sich höher (≈ 4,2) als lockere Schönwetterwolken (≈ 3,0) – deshalb hängt die
 * Reichweite nach oben an `clouds`. Der Wert wird jedes Frame weich geblendet, die Kamera zoomt also sanft mit.
 */
const REACH_UP_CLEAR = 3.0
const REACH_UP_CLOUDY = 4.2
const REACH_DOWN = 2.5
/** So weit (px) darf die Szene oben über #island-zone hinaus in die Kopfzeile ragen. */
const TOP_BLEED = 8
/**
 * Zoom-Obergrenze: die Insel bleibt ein „Objekt" statt den Bereich zu fluten. Auf dem Desktop (gleiche Media-Query
 * wie in global.css) darf sie größer werden – dort ist die ganze linke Spalte für sie da.
 */
const MAX_ZOOM = 95
const MAX_ZOOM_DESKTOP = 135
/** Mindestabstand der Szene zum Bildschirmrand (px). */
const EDGE = 10

/** Einpass-Werte der Kamera; Desktop nutzt die Konstanten oben, das Handy eigene (siehe FIT_MOBILE). */
type Fit = {
  reachLeft: number
  reachUpCloudy: number
  /** Mindestabstand zum Bildschirmrand (px) */
  edge: number
  /** So weit (px) darf die Szene seitlich über #island-zone hinaus */
  sideBleed: number
  topBleed: number
  /** So weit (px) darf die Szene unten über #island-zone hinaus (Richtung Temperatur) */
  bottomBleed: number
}
const FIT_DESKTOP: Fit = {
  reachLeft: REACH_LEFT,
  reachUpCloudy: REACH_UP_CLOUDY,
  edge: EDGE,
  sideBleed: EDGE,
  topBleed: TOP_BLEED,
  bottomBleed: 0,
}
/**
 * Handy: Die Insel-Zone ist niedrig – dort begrenzt die Höhe den Zoom, und im PS1-Look gehen Details schnell
 * verloren. Deshalb darf die Szene die volle Breite nutzen, weiter in die Kopfzeile ragen, dichte Wolken etwas
 * höher als berechnet über den Rand schieben und unten bis knapp an die Temperatur reichen → Insel ≈ 20 % größer.
 */
const FIT_MOBILE: Fit = {
  reachLeft: REACH_LEFT,
  reachUpCloudy: 3.9,
  edge: 4,
  sideBleed: Infinity,
  topBleed: 24,
  bottomBleed: 28,
}

/**
 * PS1-Look: die Szene rendert mit grober Auflösung (Anteil der CSS-Pixel) und wird pixelig hochskaliert
 * (`image-rendering: pixelated` in global.css). Kleine Bildschirme etwas feiner, sonst wird die Insel zu Brei.
 */
const PS1_DPR =
  typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 700 ? 0.62 : 0.5

/** Etwas länger als die Schließ-Animation der Detailansicht (0,38 s). */
const OVERLAY_CLOSE_MS = 450

// Konstant halten: ein neues Objekt pro Render würde R3F die Kamera-Props (Zoom!) neu setzen lassen.
const CAMERA = { position: [10, 8.5, 10] as [number, number, number], zoom: 60, near: 0.1, far: 100 }
const GL = {
  antialias: false, // PS1: harte Kanten
  alpha: true,
  powerPreference: 'high-performance' as const,
  // Nur für automatische Screenshots (?shot) nötig
  preserveDrawingBuffer: SHOT,
}

/**
 * Die 3D-Bühne (React Three Fiber): Canvas im PS1-Look mit Kamera, Licht, Sternen, Sonne/Mond, Insel, Wolken
 * und Niederschlag. Pausiert im Hintergrund-Tab und bei offener Detailansicht/Suche.
 */
export default function Stage({
  target,
  placeKey,
  arrived,
  island,
}: {
  target: SceneState
  /** Aktueller Ort (Wechsel löst den Insel-Flug aus) */
  placeKey: string
  /** Wetterdaten des aktuellen Orts sind da */
  arrived: boolean
  /** Gewählte Insel (Wechsel löst ebenfalls den Flug aus; getauscht wird, wenn sie oben unsichtbar ist) */
  island: IslandId
}) {
  const [ready, setReady] = useState(false)
  const [shownIsland, setShownIsland] = useState(island)
  const islandRef = useRef(island)
  islandRef.current = island
  // ?shot: Headless-Browser melden sich als „versteckt" – dort trotzdem rendern.
  const [visible, setVisible] = useState(() => SHOT || !document.hidden)

  // Im Hintergrund-Tab nichts rendern (Akku!).
  useEffect(() => {
    const onVis = () => setVisible(SHOT || !document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // Detailansicht oder Suche offen: Insel liegt abgedunkelt dahinter. Anhalten gibt der Overlay-Animation die
  // volle GPU (und spart Akku). Nach der Detailansicht erst NACH ihrer Schließ-Animation wieder loslaufen (großes
  // Sheet). Nach der Suche sofort – dort startet der Insel-Flug zum neuen Ort, während die Suche zuklappt.
  const detailOpen = useApp((s) => s.detailOpen)
  const searchOpen = useApp((s) => s.searchOpen)
  const [held, setHeld] = useState(detailOpen)
  if (detailOpen && !held) setHeld(true) // abgeleiteter Zustand, synchron im Render
  useEffect(() => {
    if (detailOpen || !held) return
    const t = setTimeout(() => setHeld(false), OVERLAY_CLOSE_MS)
    return () => clearTimeout(t)
  }, [detailOpen, held])
  const running = visible && (SHOT || !(held || searchOpen))

  return (
    <div className="stage" data-ready={ready} aria-hidden="true">
      <Canvas
        orthographic
        shadows
        dpr={PS1_DPR}
        frameloop={running ? 'always' : 'never'}
        gl={GL}
        camera={CAMERA}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          // Ein Frame Puffer, dann weich einblenden.
          requestAnimationFrame(() => setReady(true))
        }}
      >
        <PerformanceMonitor
          onDecline={() => {
            live.particleFactor = 0.45
          }}
          onIncline={() => {
            live.particleFactor = 1
          }}
        />
        <SceneDriver target={target} />
        <CameraRig />
        <Ps1Driver />
        <Lights />
        {!PREVIEW && <Stars />}
        <FlightRig
          flightKey={`${placeKey}|${island}`}
          arrived={arrived}
          target={target}
          onSnap={() => setShownIsland(islandRef.current)}
        >
          {!PREVIEW && <Rainbow />}
          {!PREVIEW && <Sun />}
          <Suspense fallback={null}>
            <Island model={shownIsland} />
          </Suspense>
          {!PREVIEW && <Clouds />}
          {!PREVIEW && <Precipitation />}
          {!PREVIEW && <WindStreaks />}
        </FlightRig>
        {import.meta.env.DEV && <DevPerf />}
        {SHOT && <Debug />}
      </Canvas>
    </div>
  )
}

/** Blendet `live.state` jedes Frame weich zum Ziel (exponentielles Dämpfen → framerate-unabhängig). */
function SceneDriver({ target }: { target: SceneState }) {
  const scene = useThree((s) => s.scene)
  const reduced = useApp((s) => s.reducedMotion)
  const fog = useRef(new Fog('#ffffff', 10, 40))

  useLayoutEffect(() => {
    if (!live.state) live.state = target
    scene.fog = fog.current
  }, [scene, target])

  useEffect(() => {
    live.reduced = reduced
  }, [reduced])

  useFrame((_, dt) => {
    const cur = live.state ?? target
    if (live.flying) return // Ortswechsel: altes Wetter bleibt, bis die Insel oben aus dem Bild ist (FlightRig)
    const k = SHOT ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * (reduced ? 6 : 1.4))
    const s = lerpSceneState(cur, target, k)
    live.state = s
    // Nebel: bei fog=0 weit weg (unsichtbar), bei fog=1 dicht an der Insel.
    fog.current.color.set(s.fogColor)
    fog.current.near = 16 - s.fog * 6
    fog.current.far = 40 - s.fog * 22
  })
  return null
}

/**
 * Orthografische Kamera: Zoom und Bildversatz so, dass die Insel genau im HTML-Bereich #island-zone sitzt.
 * So stimmen Klickfläche (HTML-Button) und 3D-Insel überein – egal ob Hochformat oder Desktop.
 */
function CameraRig() {
  const camera = useThree((s) => s.camera) as OrthographicCamera
  const size = useThree((s) => s.size)
  const rect = useRef<DOMRect | null>(null)
  const maxZoom = useRef(MAX_ZOOM)
  const fit = useRef<Fit>(FIT_DESKTOP)

  useLayoutEffect(() => {
    const zone = document.getElementById('island-zone')
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const measure = () => {
      const r = zone?.getBoundingClientRect()
      rect.current = r && r.width > 0 ? r : null
      maxZoom.current = desktop.matches ? MAX_ZOOM_DESKTOP : MAX_ZOOM
      fit.current = desktop.matches ? FIT_DESKTOP : FIT_MOBILE
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (zone) ro.observe(zone)
    window.addEventListener('resize', measure)
    // Die Seite scrollt (.app) – die Insel wandert mit ihrem Bereich mit.
    document.addEventListener('scroll', measure, { capture: true, passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
      document.removeEventListener('scroll', measure, { capture: true })
    }
  }, [size])

  // Jedes Frame prüfen (billig) – so gewinnt unsere Kamera immer gegen R3F-interne Resets.
  useFrame(() => {
    const r = rect.current
    if (!r) return
    const W = size.width
    const H = size.height
    // Waagerecht: Die Sonne ragt links weiter heraus als die Insel rechts. Insel darf dafür bis knapp an den
    // Bildschirmrand (über den Innenabstand der Zone hinaus) und rückt so weit nach rechts, dass die Sonne passt.
    const f = fit.current
    const left = Math.max(f.edge, r.left - f.sideBleed)
    const right = Math.min(W - f.edge, r.right + f.sideBleed)
    const span = right - left
    // Obergrenze: auf großen Bildschirmen bleibt die Insel ein „Objekt" statt den Bereich zu fluten.
    // Senkrecht ebenso asymmetrisch: Wolken ragen weit nach oben, der Fels weniger weit nach unten.
    // Oben darf die Szene ein Stück in die Kopfzeile ragen (seitlich neben dem Ortsnamen ist dort Luft).
    const clouds = live.state?.clouds ?? 0
    const REACH_UP = REACH_UP_CLEAR + (f.reachUpCloudy - REACH_UP_CLEAR) * clouds
    const top = r.top - f.topBleed
    const tall = r.bottom + f.bottomBleed - top
    const zoom = Math.max(
      18,
      Math.min(span / (f.reachLeft + REACH_RIGHT), tall / (REACH_UP + REACH_DOWN), maxZoom.current),
    )
    const cx = left + f.reachLeft * zoom + (span - (f.reachLeft + REACH_RIGHT) * zoom) / 2
    const cy = top + REACH_UP * zoom + (tall - (REACH_UP + REACH_DOWN) * zoom) / 2
    const ox = W / 2 - cx
    const oy = H / 2 - cy
    const v = camera.view
    if (
      camera.zoom === zoom &&
      v?.enabled &&
      v.offsetX === ox &&
      v.offsetY === oy &&
      v.fullWidth === W &&
      v.fullHeight === H
    )
      return
    camera.zoom = zoom
    camera.setViewOffset(W, H, ox, oy, W, H)
    camera.lookAt(0, 0.55, 0) // Mitte zwischen Felsspitze unten und Baumkrone oben
    camera.updateProjectionMatrix()
  })

  return null
}

/** Vertex-Snapping-Raster = gerenderte Pixel (so „wabern" die Ecken beim Drehen wie auf der PS1). */
function Ps1Driver() {
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  useLayoutEffect(() => {
    ps1Uniforms.uSnap.value.set((size.width * dpr) / 2, (size.height * dpr) / 2)
  }, [size, dpr])
  return null
}

function DevPerf() {
  // r3f-perf nur auf Wunsch (?perf) – stört sonst das Bild.
  const [Perf, setPerf] = useState<null | React.ComponentType<{ position?: string }>>(null)
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('perf')) return
    void import('r3f-perf').then((m) => setPerf(() => m.Perf as React.ComponentType<{ position?: string }>))
  }, [])
  return Perf ? <Perf position="bottom-left" /> : null
}
