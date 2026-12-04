import { useFrame } from '@react-three/fiber'

declare global {
  interface Window {
    __frames?: number
  }
}

/** Nur ?shot: zählt gerenderte Frames, damit tools/shot.mjs warten kann, bis die Szene steht. */
export function Debug() {
  useFrame(() => {
    window.__frames = (window.__frames ?? 0) + 1
  })
  return null
}
