import { Vector2, type Material } from 'three'

/**
 * PlayStation-1-Look für Three-Materialien (per onBeforeCompile, ohne Post-Processing):
 * - Vertex-Snapping: Eckpunkte rasten auf das grobe Bildschirmraster ein → das typische „Wabern" beim Drehen.
 * - 15-Bit-Farbe mit geordnetem 4×4-Dithering (wie die PS1-GPU).
 * Die niedrige Auflösung selbst kommt vom Canvas (`PS1_DPR` in Stage.tsx + `image-rendering: pixelated`).
 */
export const ps1Uniforms = { uSnap: { value: new Vector2(160, 120) } }

const VERTEX_SNAP = /* glsl */ `#include <project_vertex>
  {
    vec4 ps1 = gl_Position;
    ps1.xy = floor(ps1.xy / ps1.w * uSnap + 0.5) / uSnap * ps1.w;
    gl_Position = ps1;
  }`

const DITHER = /* glsl */ `#include <dithering_fragment>
  {
    const float BAYER[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
    ivec2 p = ivec2(mod(gl_FragCoord.xy, 4.0));
    float b = BAYER[p.x + p.y * 4] / 16.0;
    gl_FragColor.rgb = floor(gl_FragColor.rgb * 31.0 + b) / 31.0;
  }`

// WeakSet statt userData: Material.clone() kopiert userData, aber nicht onBeforeCompile.
const patched = new WeakSet<Material>()

export function ps1<M extends Material>(material: M): M {
  if (patched.has(material)) return material
  patched.add(material)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnap = ps1Uniforms.uSnap
    shader.vertexShader = `uniform vec2 uSnap;\n${shader.vertexShader.replace('#include <project_vertex>', VERTEX_SNAP)}`
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', DITHER)
  }
  material.customProgramCacheKey = () => 'ps1'
  material.needsUpdate = true
  return material
}
