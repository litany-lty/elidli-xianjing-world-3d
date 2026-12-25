import {rgb, seed, tau, rock} from './sculpt.js'
import {causewayBridge, bridgeHeight} from './west-bridge.js'
import {
  sixBridges, shoreZ, islandZ, halfSpan, steps, placeSpan, laneX, laneWidth, dike, pavingWidth, pavingHeight, pier
} from './extension-ground.js'

const {abs, ceil, cos, floor, min, max, sin} = Math
const sides = [-1, 1]
const powder = rgb(0xf8f6fd)
const earth = rgb(0x665f5e)
const slate = rgb(0x847e7c)
const flags = [0xaaa5af, 0xa099a4, 0xb4adb5, 0x958f9b, 0xa5a0ac].map(rgb)

// Flatten the high hummocks on wide spits beyond the paving. Trees and
// the ground share this profile all the way down to the original waterline.
export function bankSnow(x, z) {
  const side = Math.sign(x)
  const y = dike(x, z)
  const shoulder = pavingHeight(z, side) + .14
  const rise = max(0, y - shoulder)
  const crest = min(y, shoulder) + .47 * rise / (.47 + rise)
  // On the water side the snow has melted back around exposed stones.
  // Vary the length of the slope without cutting into the walking surface.
  const offset = x - laneX(z, side)
  const width = laneWidth(z, side, Math.sign(offset))
  const inland = width - abs(offset)
  const run = min(width - pavingWidth(z) - .06, 1.39 + .44*sin(x*.83+z) + .22*cos(z*2.17))
  const t = min(1, max(0, (run - inland) / (run + .43)))
  const melt = .82 + .13*sin(2.31*x+.79*z) + .17*cos(3.67*z-.87*x) + .065*sin(7.8*z+x)
  return crest - max(0, crest+.09) * t*t*(3-2*t) * melt
}

// The stone ends are buried in the bridge and in the island's snow bank.
// Carry the footing below the water, including at the inside of each bend.
function embankment({snow, causeStone, rng}, side, from, to) {
  const rows = ceil((from - to) / .204)
  for (let i = 0; i <= rows; i++) {
    const z = from + (to - from) * i / rows
    const center = laneX(z, side)
    const path = pavingWidth(z)
    const overlap = .22 * max(0, 1 - (shoreZ - z) / .87) ** 2
    function offsets(edge) {
      const width = laneWidth(z, side, edge)
      const reach = width - path
      return [path - .09, path + .055, path + .24*reach, path + .47*reach,
        path + .69*reach, width - min(.16*reach, .54), width - min(.08*reach, .24),
        width, width + .15, width + .32, width + .58]
        .map(n => edge * n)
    }
    const cross = [...offsets(-1).reverse(), 0, ...offsets(1)]
    for (let j = 0; j < cross.length; j++) {
      const u = cross[j]
      const x = center + u
      const bed = abs(u) < path
      const y = bed ? pavingHeight(z, side) - .048 : bankSnow(x, z) + (rng() - .5) * .023 - overlap
      const damp = .29 + .094*cos(3.21*x-1.87*z) + .052*sin(7.4*z-.43*x)
      const cover = bed ? .075 : min(1, max(0, (y - damp) * 3.65))
      const c = earth.clone().lerp(powder, cover).multiplyScalar(.92 + rng() * .08)
      const p = snow.point(x, y, z, c)
      if (i && j) snow.quad(p - cross.length - 1, p - cross.length, p, p - 1)
      // Wrap the uneven snow lip down behind the straight stone footing.
      if (i === 0 || i === rows) {
        const top = causeStone.point(x, y, z, slate)
        causeStone.point(x, -.69, z, earth)
        if (j && i === 0) causeStone.quad(top - 2, top - 1, top + 1, top)
        if (j && i === rows) causeStone.quad(top - 2, top, top + 1, top - 1)
      }
    }
  }
  for (const z of [from, to]) {
    if (z === shoreZ) continue
    const width = laneWidth(z, side)
    causeStone.box(laneX(z, side), .205, z, 2 * width + .26, 1.086, .32, slate)
  }
}

// Lay the flags in staggered courses. Their UVs follow the entire width of
// the lane so that wind-blown snow gathers on the verge of the path.
function flag({snowWalk, rng}, side, from, to, left, right) {
  const tone = flags[floor(rng() * flags.length)]
  const y = (rng() - .5) * .015
  const cut = .018 + .023 * rng()
  const corners = [
    [left + cut, 0], [right - cut, 0], [right, .07], [right, .936],
    [right - cut, 1], [left + cut, 1], [left, .94], [left, .055]
  ]
  const middle = .5 * (left + right)
  function point(u, v, dy, light) {
    const z = from + (to - from) * v
    const x = laneX(z, side) + u * pavingWidth(z)
    return snowWalk.point(x, pavingHeight(z, side) + y + dy, z, tone.clone().multiplyScalar(light), u, v)
  }
  const start = point(middle, .5, .007, 1.034)
  for (const [u, v] of corners) {
    const bevel = .009 + .013 * rng()
    const inset = Math.sign(middle - u) * bevel
    point(u + inset, v + (.5 - v) * bevel * 3.5, -.005 * rng(), .84 + .15 * rng())
    point(u, v, -.084, .27)
  }
  for (let j = 0; j < corners.length; j++) {
    const a = start + 1 + 2 * j
    const b = start + 1 + 2 * ((j + 1) % corners.length)
    snowWalk.indices.push(start, a, b)
    snowWalk.quad(a, a + 1, b + 1, b)
  }
}

function paving(art, side, from, to) {
  const {rng} = art
  for (let z = from; z > to;) {
    let end = z - .456 - .237 * rng()
    if (end < to + .33) end = to
    const shift = .27 * (rng() - .5)
    let seams = [-1, 1]
    if (pavingWidth(z) >= 1.11) {
      seams = rng() < .41 ? [-1, shift, 1] : [-1, -.34 + shift, .34 + shift, 1]
    }
    for (let j = 1; j < seams.length; j++) {
      flag(art, side, z - .009, end + .009, seams[j - 1] + .004, seams[j] - .004)
    }
    z = end
  }
}

// The rail is continuous while the footway drops a riser at each division.
// Interpolate its level between the same samples used for foot placement.
function bridgeSnow({snow, rng}, x, z, index) {
  const pitch = halfSpan / steps
  const level = t => bridgeHeight(t, index)
  for (const side of sides) {
    const rail = x + side * 2.024
    for (let j = 0; j <= 52; j++) {
      const offset = 8.72 * (j / 26 - 1)
      const step = abs(offset) / pitch
      const a = floor(step)
      const h = level(a * pitch)
      const y = 1.01 + h + (level((a + 1) * pitch) - h) * (step - a)
      const depth = .047 + .036 * rng() + .013 * sin(3.4 * offset)
      for (const u of [-1, -.78, 0, .78, 1]) {
        const height = y + depth * (1 - u ** 4) - .02 * u ** 4
        const p = snow.point(rail + .119 * u, height, z + offset, powder)
        if (u > -1 && j) snow.quad(p - 6, p - 1, p, p - 5)
      }
    }
    for (let k = -steps; k < steps; k++) {
      const y = level((k + .5) * pitch)
      const reach = .24 + .175 * rng() + .076 * sin(k * .8 + side)
      for (const v of [-1, -.79, 0, .79, 1]) {
        const t = (k + .5) * pitch + v * (pitch / 2 - .009)
        const depth = abs(v) === 1 ? -.013 : (v === 0 ? .076 : .037) * (.8 + .4 * rng())
        const width = reach * (1 - .18 * v * v)
        for (const u of [0, .29, .77, 1]) {
          const dx = 1.827 - width * u
          const height = y + depth * (1 - u * u) - .012 * u
          const p = snow.point(x + side * dx, height, z + t, powder)
          if (u > 0 && v > -1) {
            if (side > 0) snow.quad(p - 5, p - 4, p, p - 1)
            else snow.quad(p - 5, p - 1, p, p - 4)
          }
        }
      }
    }
  }
}

function reeds({litter, rng}, x, y, z) {
  const height = .145 + .24 * rng()
  const stem = rgb(0x645341).lerp(rgb(0x596337), rng())
  const tip = stem.clone().lerp(rgb(0xc5ab71), .65)
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + .7 * rng()
    const dx = cos(a), dz = sin(a)
    const h = height * (.52 + .61 * rng())
    const reach = (.38 + .67 * rng()) * h
    const base = litter.point(x - .014 * dz, y, z + .014 * dx, stem)
    litter.point(x + .014 * dz, y, z - .014 * dx, stem)
    const mx = x + dx * reach * .35, mz = z + dz * reach * .35
    litter.point(mx + .009 * dz, y + h * .7, mz - .009 * dx, stem)
    litter.point(mx - .009 * dz, y + h * .7, mz + .009 * dx, stem)
    litter.point(x + dx * reach, y + h, z + dz * reach, tip)
    litter.quad(base, base + 1, base + 2, base + 3)
    litter.indices.push(base + 3, base + 2, base + 4)
  }
}

function petals({litter, rng}, x, y, z) {
  const a = rng() * tau
  const size = .022 + .032 * rng()
  const c = rgb(0xb98c8d).lerp(rgb(0xf6d7d2), rng())
  const center = litter.point(x, y, z, c, x, z)
  for (let j = 0; j < 6; j++) {
    const u = cos(j * tau / 6) * size
    const v = sin(j * tau / 6) * size * .66
    litter.point(x + u * cos(a) - v * sin(a), y + .36 * abs(v), z + u * sin(a) + v * cos(a), c, x, z)
    litter.indices.push(center, center + 1 + (j + 1) % 6, center + 1 + j)
  }
}

function verge(art, side, from, to) {
  const {rng} = art
  for (const edge of sides) {
    for (let z = min(-13.4, from - .38); z > to + .24; z -= .45 + .59 * rng()) {
      const center = laneX(z, side)
      const width = laneWidth(z, side, edge)
      const x = center + edge * (width - .13 + .22*sin(2.23*z+side))
      if (side < 0 && edge > 0 && abs(z - pier.z) < 1.55) continue
      // Small exposed shelves alternate with uninterrupted snow banks.
      const shelf = .51 + .24*sin(z*.53+side) + .15*cos(1.07*z+edge) + .1*sin(2.87*z+edge)
      if (shelf > .23) {
        const w = min(width - pavingWidth(z), .33 + shelf*(.19+.62*rng()))
        const h = .17 + w*(.33+.36*rng())
        const tone = earth.clone().lerp(slate, rng())
        rock(art.causeStone, rng, x, .034, z, w, h, w*(.9+.53*rng()), tone, rng()>.41, 10)
        if (rng() < .52) {
          const toe = x + edge*w*.83
          rock(art.causeStone, rng, toe, -.023, z-w*.31, w*.54, h*.48, w*.72, tone, false, 8)
        }
      }
      if (width < 2.64 || rng() > .38) continue
      const px = center + edge * (pavingWidth(z) + .27 + rng() * (width - pavingWidth(z) - .56))
      reeds(art, px, bankSnow(px, z) - .07, z)
      for (let j = 0; j < 2; j++) {
        const pz = z + .54 * (rng() - .5)
        const floating = rng() < .28
        const off = floating ? width + .94 + 1.74 * rng() : (1 - rng() ** 2) * (pavingWidth(pz) - .13)
        const py = floating ? .005 : pavingHeight(pz, side) + .017
        petals(art, laneX(pz, side) + edge * off, py, pz)
      }
    }
  }
}

export function lakeExtension(art) {
  const run = {...art, rng: seed(736321)}
  const {causeStone} = run
  const firstUV = causeStone.uv.length
  for (const side of sides) {
    const bridges = sixBridges.filter(([, x]) => x * side > 0).sort((a, b) => b[2] - a[2])
    let start = shoreZ
    function section(end) {
      embankment(run, side, start, end)
      paving(run, side, start, end)
      verge(run, side, start, end)
    }
    for (const bridge of bridges) {
      const [, x, z, length] = bridge
      const index = sixBridges.indexOf(bridge)
      section(z + length)
      const stoneStart = causeStone.positions.length
      const snowStart = run.snow.positions.length
      causewayBridge({bridge: causeStone}, x, z, index)
      bridgeSnow(run, x, z, index)
      placeSpan(causeStone, stoneStart, index)
      placeSpan(run.snow, snowStart, index)
      start = z - length
    }
    section(islandZ)
  }
  // Close the two small inlets above the last boulders of the old banks.
  for (const [x, z, w, h, d] of [
    [12.91, -12.26, .56, .56, .61], [12.58, -12.83, .59, .48, .56],
    [12.16, -13.03, .41, .32, .39], [-13.03, -11.83, .49, .54, .54],
    [-12.94, -12.48, .51, .65, .57], [-12.56, -12.7, .32, .4, .37]
  ]) rock(causeStone, run.rng, x, .16, z, w, h, d, slate, true, 8)
  // Lake stone uses world-space triplanar sampling. Omit local coordinates
  // from the compressed stream and keep the upward-facing frost mask active.
  causeStone.uv.fill(0, firstUV)
}
