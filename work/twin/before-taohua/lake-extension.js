import {rgb, seed, tau, rock} from './sculpt.js'
import {causewayBridge, bridgeHeight} from './west-bridge.js'
import {
  sixBridges, shoreZ, islandZ, halfSpan, steps, tread, crown, placeSpan, laneX, laneWidth, dike, pavingWidth, pavingHeight, pier
} from './extension-ground.js'

const {abs, ceil, cos, floor, min, max, sin} = Math
const sides = [-1, 1]
const powder = rgb(0xf8f6fd)
const earth = rgb(0x665f5e)
const slate = rgb(0x847e7c)
const flags = [0xaaa5af, 0xa099a4, 0xb4adb5, 0x958f9b, 0xa5a0ac].map(rgb)

// Trees and the ground share the profile down to the exposed rock shelf.
export function bankSnow(x, z) {
  const side = Math.sign(x)
  const crest = dike(x, z)
  // On the water side the snow has melted back around exposed stones.
  // Vary the length of the slope without cutting into the walking surface.
  const offset = x - laneX(z, side)
  const width = laneWidth(z, side, Math.sign(offset))
  const inland = width - abs(offset)
  const run = min(width - pavingWidth(z) - .06, .91 + .37*sin(x*.83+z) + .19*cos(z*2.17))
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
    const left = laneWidth(z, side, -1), right = laneWidth(z, side, 1)
    causeStone.box(laneX(z, side) + (right-left)/2, .205, z, left + right + .26, 1.086, .32, slate)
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

// The high part of a drift bridges several risers. Only the thin slushy
// edge follows the individual treads, dipping into the stone at each thaw.
function bridgeSnow({snow,drift}, x, z, index) {
  const [,,, length, slope] = sixBridges[index]
  const rng = seed(48922 + index*613)
  for (const side of sides) {
    const rail = x + side * 2.024
    for (let j = 0; j <= 52; j++) {
      const offset = 8.72 * (j / 26 - 1)
      const y = 1.01 + crown(offset, index)
      const depth = .079 + .024 * rng() + .024 * sin(2.6 * offset) + .011*side
      for (const u of [-1, -.78, 0, .78, 1]) {
        const height = y + depth * (1 - u ** 4) - .02 * u ** 4
        const p = snow.point(rail + .119 * u, height, z + offset, powder)
        if (u > -1 && j) snow.quad(p - 6, p - 1, p, p - 5)
      }
    }
    // Project the west wind onto the cross-section of each skewed span.
    const lee = side * (.152 + slope * .063)
    const phase = index * 3.73 + side * 1.55
    const ice = rgb(0xa0a3b0)
    let previous = false
    for (let k = -steps; k < steps; k++) {
      for (const v of [.025, .34, .68, .975]) {
        const t = (k + v) * tread
        const s = t * length / halfSpan
        const ridge = .29 + lee + .24*sin(1.03*s+phase) + .11*cos(2.58*s-.57*phase)
          + .052*sin(5.44*s+phase) + .044*(rng()-.5)
        const strength = min(1,max(0,ridge*5.3)) * min(1,(halfSpan - abs(t))*3.2)
        const width = max(.09,ridge+.058)
        const rockY = bridgeHeight(t,index)
        const crest = crown(t,index) + .137 + ridge*.084
        for (const u of [0, .38, .84, 1]) {
          const dx = 1.832 - width*u
          const height = rockY + (crest-rockY)*(1-u*u)*strength - .02*u - .039*(1-strength)
          const colour = powder.clone().lerp(ice,.72*u**6+.15*(1-strength))
          const p = drift.point(x + side*dx, height, z + t, colour, height - rockY, .019)
          if (previous && u > 0) {
            if (side > 0) drift.quad(p - 5, p - 4, p, p - 1)
            else drift.quad(p - 5, p - 1, p, p - 4)
          }
        }
        previous = true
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

// Fractured slabs rise from below the water. Each shelf shares one dip
// direction, with a broken rim and thin, wind-scoured patches on top.
function ledge({causeStone:stone, drift, rng}, x, z, w, h, d, lean, cap) {
  const cut = rng()*.56
  const start = stone.positions.length/3
  const corners = 8
  const tone = rgb(0x54535a).lerp(slate,rng()*.76)
  const rim = []
  for (let j = 0; j < corners; j++) {
    const a = tau*j/corners + cut
    const r = .76+.43*rng()
    const u = cos(a)*r, v = sin(a)*r
    const top = h*(.91+.082*u-.084*v+.09*rng())
    const lee = .39+.52*u+.31*v+.31*sin(3.15*a+x+.4*z)
    rim.push([u,v,top,min(1,max(0,lee))])
  }
  for (const [layer,radius,light] of [[0,1.08,.38],[.47,1,.69],[.91,.88,.87],[1,.73,1.12]]) {
    for (const [j,[u,v,top,lee]] of rim.entries()) {
      const r = radius*(.91+.17*rng())
      const y = layer ? top*layer : -.68
      const shade = tone.clone().multiplyScalar(light*(.71+.45*rng()))
      if (cap && layer > .9) shade.lerp(powder,lee*(layer-.88)*4.3)
      const p = stone.point(x+w*(r*u+lean*layer),y,z+d*r*v,shade)
      const q = p+(j===corners-1 ? 1-corners : 1)
      if (layer) stone.quad(p-corners,p,q,q-corners)
    }
  }
  const tip = stone.point(x+w*lean,h,z,tone)
  const thickness = .092+.043*sin(x*.47+z*.93)
  const dust = cap ? drift.point(x+w*lean,h+thickness,z,powder,thickness,.018) : 0
  for (let j = 0; j < corners; j++) {
    const p = start+corners*3+j
    const next = (j+1)%corners
    stone.indices.push(tip,start+corners*3+next,p)
    if (cap) {
      const r = .44+.42*rim[j][3]+.21*rng()
      const at = axis => stone.positions[3*tip+axis]*(1-r) + stone.positions[3*p+axis]*r
      drift.point(at(0),at(1)-.009,at(2),powder,-.009,.023)
      drift.indices.push(dust,dust+1+next,dust+1+j)
    }
  }
}

function outcrops(art) {
  const shelves = [
    // bank, station, offset, breadth, height, length, tilt
    [-1,-20.7,-8.54,2.36,2.39,3.52,-.22],
    [-1,-26.4,6.05,1.41,1.32,2.31,.17],
    [-1,-29.23,-5.8,1.91,2.04,3.83,-.31],
    [-1,-53.44,7.13,1.95,1.63,2.09,-.21],
    [-1,-56.8,-8.95,3.15,4.87,3.65,.33],
    [-1,-60.38,-8.38,2.77,4.08,3.57,.42],
    [-1,-63.27,-5.67,2.17,2.57,3.64,.19],
    [-1,-61.35,4.51,1.56,1.82,2.82,-.19],
    [-1,-77.64,6.96,2.53,2.06,4.15,.09],
    [-1,-81.75,-4.68,1.73,1.65,2.47,-.13],
    [1,-20.57,5.24,1.65,2.43,2.86,.18],
    [1,-18.34,7.48,2.67,3.82,4.24,.33],
    [1,-46.2,-4.63,1.66,1.18,2.93,-.16],
    [1,-71.4,4.62,1.03,1.52,2.56,.29]
  ]
  const {rng} = art
  for (const [side,z,offset,w,h,d,lean] of shelves) {
    const x = laneX(z,side)+offset
    ledge(art,x,z,w,h,d,lean,true)
    for (let j=0;j<6;j++) {
      const a = j*.67-1.6
      const px = x+Math.sign(offset)*w*(.7+.52*rng())*cos(a)
      const pz = z+d*sin(a)
      const scale = .32+.48*rng()
      ledge(art,px,pz,w*scale,h*(.42+.58*rng())*scale,d*scale,lean,j%3!==0)
    }
  }
}

function verge(art, side, from, to) {
  const {rng} = art
  for (const edge of sides) {
    for (let z = min(-13.4, from - .38); z > to + .24; z -= .54 + .8 * rng()) {
      const center = laneX(z, side)
      const width = laneWidth(z, side, edge)
      const x = center + edge * (width - .13 + .22*sin(2.23*z+side))
      if (side < 0 && edge > 0 && abs(z - pier.z) < 1.55) continue
      // Small exposed shelves alternate with uninterrupted snow banks.
      const shelf = .51 + .24*sin(z*.53+side) + .15*cos(1.07*z+edge) + .1*sin(2.87*z+edge)
      if (shelf > .22) {
        const w = min(width - pavingWidth(z), .43 + shelf*(.29+.58*rng()))
        const h = .15 + w*(.4+.53*rng())
        ledge(art,x,z,w,h,w*(.91+.61*rng()),-.23*edge,rng()>.26)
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
  const {causeStone, snowWalk} = run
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
      const walkStart = snowWalk.positions.length
      const snowStart = run.snow.positions.length
      const driftStart = run.drift.positions.length
      causewayBridge({bridge: causeStone, snowWalk}, x, z, index)
      bridgeSnow(run, x, z, index)
      placeSpan(causeStone, stoneStart, index)
      placeSpan(snowWalk, walkStart, index)
      placeSpan(run.snow, snowStart, index)
      placeSpan(run.drift, driftStart, index)
      start = z - length
    }
    section(islandZ)
  }
  outcrops(run)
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
