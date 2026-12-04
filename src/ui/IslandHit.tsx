import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { live } from '../scene/live'

const YAW_PER_PX = 0.011
const PITCH_PER_PX = 0.005
const TAP_SLOP = 6 // px – darunter ist es ein Antippen, kein Ziehen
const MAX_VEL = 8 // rad/s – kein wildes Wegschleudern

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** Auf (−π, π] bringen, damit die Rückfederung immer den kurzen Weg nimmt. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

interface Drag {
  x: number
  y: number
  t: number
  yaw: number
  pitch: number
  moved: boolean
  lx: number
  ly: number
  lt: number
}

/**
 * Unsichtbare Fläche über der 3D-Insel (der Canvas selbst bekommt keine Zeiger-Events).
 * Ziehen dreht/kippt die Insel, Antippen löst am getroffenen Teil eine versteckte Animation aus.
 * Tastatur: Pfeiltasten drehen, Enter/Leertaste = Überraschung.
 */
export function IslandHit({ placeName }: { placeName: string }) {
  const drag = useRef<Drag | null>(null)
  const inp = live.input

  const release = () => {
    inp.dragging = false
    inp.releasedAt = performance.now()
    inp.yaw = wrap(inp.yaw)
    drag.current = null
  }

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const now = performance.now()
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      t: now,
      yaw: inp.yaw,
      pitch: inp.pitch,
      moved: false,
      lx: e.clientX,
      ly: e.clientY,
      lt: now,
    }
  }

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) > TAP_SLOP) {
      d.moved = true
      inp.dragging = true
    }
    if (!d.moved) return
    const now = performance.now()
    inp.yaw = d.yaw + dx * YAW_PER_PX
    inp.pitch = clamp(d.pitch + dy * PITCH_PER_PX, -0.5, 0.6)
    const dt = (now - d.lt) / 1000
    if (dt > 0) {
      // geglättete Geschwindigkeit für den Schwung nach dem Loslassen
      inp.velYaw = clamp(inp.velYaw * 0.5 + (((e.clientX - d.lx) * YAW_PER_PX) / dt) * 0.5, -MAX_VEL, MAX_VEL)
      inp.velPitch = clamp(
        inp.velPitch * 0.5 + (((e.clientY - d.ly) * PITCH_PER_PX) / dt) * 0.5,
        -MAX_VEL,
        MAX_VEL,
      )
    }
    d.lx = e.clientX
    d.ly = e.clientY
    d.lt = now
  }

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    if (!d.moved) inp.tap = { x: e.clientX, y: e.clientY, n: inp.tap.n + 1 }
    // Zu lange stillgehalten → kein Schwung mehr
    if (performance.now() - d.lt > 80) inp.velYaw = inp.velPitch = 0
    release()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const nudge = (yaw: number, pitch: number) => {
      inp.yaw += yaw
      inp.pitch = clamp(inp.pitch + pitch, -0.5, 0.6)
      inp.velYaw = inp.velPitch = 0
      inp.releasedAt = performance.now()
    }
    switch (e.key) {
      case 'ArrowLeft':
        nudge(-0.6, 0)
        break
      case 'ArrowRight':
        nudge(0.6, 0)
        break
      case 'ArrowUp':
        nudge(0, -0.25)
        break
      case 'ArrowDown':
        nudge(0, 0.25)
        break
      case 'Enter':
      case ' ':
        inp.surprise++
        break
      default:
        return
    }
    e.preventDefault()
  }

  return (
    <button
      type="button"
      className="island-hit"
      aria-label={`Wetterinsel für ${placeName}. Ziehen oder Pfeiltasten zum Drehen, antippen oder Enter für Überraschungen.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={release}
      onLostPointerCapture={() => drag.current && release()}
      onKeyDown={onKeyDown}
    />
  )
}
