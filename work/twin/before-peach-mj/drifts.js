import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {seed} from './sculpt.js'
import {clamp} from './ground.js'

// Keep one winter per browser profile. Local HTML and private windows can
// disable storage, so keep the same field in memory across portal visits.
function winterSeed() {
  const key = 'yanliu.taihu.snow.v1'
  const fresh = crypto.getRandomValues(new Uint32Array(1))[0]
  try {
    const saved = localStorage.getItem(key)
    if (saved !== null && String(Number(saved) >>> 0) === saved) return Number(saved)
    localStorage.setItem(key, String(fresh))
  } catch {
    // Storage may be disabled for this origin.
  }
  return fresh
}

const random = seed(winterSeed())
export const edgeOffset = [random(), random()]
const weather = new SimplexNoise({random})

// The source stays compressed in the map cache. Work only on the freshly
// unpacked copy, before uploading positions to the shadow and colour passes.
export function settleSnow(geometry, origin, scale, pass = 0, passes = 1) {
  const {position, normal, uv} = geometry.attributes
  // Work through disjoint slices during the existing texture uploads.
  // Vertex normals must describe the original surface until the last slice.
  const start = Math.floor(position.count * pass / passes)
  const end = Math.floor(position.count * (pass + 1) / passes)
  for (let i = start; i < end; i++) {
    const depth = uv.getX(i)
    const flex = uv.getY(i)
    if (depth <= 0 || flex <= 0) continue
    const x = origin[0] + position.getX(i) * scale
    const y = origin[1] + position.getY(i) * scale
    const z = origin[2] + position.getZ(i) * scale
    const gust = weather.noise3d(x * .84, y * 1.23, z * .84)
    const scour = weather.noise3d(x * 3.1, y * 3.1, z * 3.1)
    const ripple = weather.noise3d(x * 8.7, y * 8.7, z * 8.7)
    // Leave fine chips to the material. Limiting the retreat to a few mm
    // below the support exposes thin patches without folding the lip back.
    const wind = clamp(.78 * gust + .57 * scour + .16 * ripple, -1, 1)
    const change = clamp(flex * wind, -depth - .003, depth * 1.12)
    const offset = change / scale
    position.setXYZ(i, position.getX(i) + offset * normal.getX(i),
      position.getY(i) + offset * normal.getY(i), position.getZ(i) + offset * normal.getZ(i))
    uv.setX(i, depth + change)
  }
  if (pass + 1 < passes) return
  // Three accumulates face normals in the destination attribute. Use a
  // floating point buffer here since each face spans only a few centimetres.
  geometry.deleteAttribute('normal')
  geometry.computeVertexNormals()
}
