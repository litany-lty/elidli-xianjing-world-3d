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

// The stone ends are buried in the bridge and in the island's snow bank.
// Carry the footing below the water, including at the inside of each bend.
function embankment({snow, causeStone, rng}, side, from, to) {
  const rows = ceil((from - to) / .295)
  for (let i = 0; i <= rows; i++) {
    const z = from + (to - from) * i / rows
    const center = laneX(z, side)
    const path = pavingWidth(z)
    const overlap = .22 * max(0, 1 - (shoreZ - z) / .87) ** 2
    function offsets(edge) {
      const width = laneWidth(z, side, edge)
      const reach = width - path
      return [path - .09, path + .055, path + .24*reach, path + .47*reach,
        path + .69*reach, path + .84*reach, width, width + .25, width + .58]
        .map(n => edge * n)
    }
    const cross = [...offsets(-1).reverse(), 0, ...offsets(1)]
    for (let j = 0; j < cross.length; j++) {
      const u = cross[j]
      const x = center + u
      const bed = abs(u) < path
      const y = bed ? pavingHeight(z, side) - .048 : dike(x, z) + (rng() - .5) * .038 - overlap
      const cover = bed ? .075 : min(1, max(0, (y - .43) * 2.52))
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
  const c = rgb(0xe05a7c).lerp(rgb(0xffcfd1), rng())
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
    for (let z = min(-13.4, from - .38); z > to + .24; z -= .52 + .4 * rng()) {
      const center = laneX(z, side)
      const width = laneWidth(z, side, edge)
      const x = center + edge * (width + .12)
      if (side < 0 && edge > 0 && abs(z - pier.z) < 1.55) continue
      const w = .25 + .42 * rng()**2
      const h = .15 + .58 * rng()
      outcrop(art, x, z, w, .3 + .52*rng(), h, -.29*edge)
      if (width < 2.64) continue
      const px = center + edge * (pavingWidth(z) + .27 + rng() * (width - pavingWidth(z) - .56))
      reeds(art, px, dike(px, z) - .07, z)
      for (let j = 0; j < 5; j++) {
        const pz = z + .54 * (rng() - .5)
        const floating = rng() < .28
        const off = floating ? width + .94 + 1.74 * rng() : (1 - rng() ** 2) * (pavingWidth(pz) - .13)
        const py = floating ? .005 : pavingHeight(pz, side) + .017
        petals(art, laneX(pz, side) + edge * off, py, pz)
      }
    }
  }
}

// Tilt broken beds back towards the shore. The long faces share a dip,
// but each joint has its own setback and sill. Separate the lip normals
// from the side normals to keep the fractures visible in diffuse light.
function outcrop({causeStone: stone, rng}, x, z, width, depth, height, lean) {
  const base = rgb(0x544e49).lerp(rgb(0x76767a),rng())
  const moss = rgb(0x646236)
  const dip = (rng()-.5)*.47
  const skew = (rng()-.5)*.57
  const perimeter = [
    [-1,-.52], [-.58,-1], [.54,-.94], [1,-.35],
    [.87,.49], [.27,.96], [-.61,.87], [-.92,.46]
  ]
  const points = perimeter.map(([u,v]) => {
    const dx = u + .24*(rng()-.5) + skew*v
    const dz = v + .21*(rng()-.5)
    const y = height*(.79 + .24*Math.sign(lean)*dx + dip*dz + .13*(rng()-.5))
    const foot = [x+width*dx, -.49, z+depth*dz]
    const radius = .52+.41*rng()
    const lip = [x+width*(dx*radius+lean), y, z+depth*dz*radius]
    const cut = .43+.26*rng()
    const ledge = [x+width*(dx*(.76+.29*rng())+lean*cut), y*cut, z+depth*dz*.88]
    return {foot,ledge,lip}
  })
  const crown = stone.point(x+width*lean,height*.87,z,base.clone().lerp(powder,.23))
  for (let i=0; i<points.length; i++) {
    const a = points[i], b = points[(i+1)%points.length]
    const face = base.clone().multiplyScalar(.57+.54*rng())
    const stain = face.clone().lerp(moss,.68*rng())
    const top = face.clone().lerp(powder, .03+.17*rng())
    const j = stone.point(...a.foot,stain)
    stone.point(...b.foot,stain)
    stone.point(...a.ledge,stain)
    stone.point(...b.ledge,face)
    stone.point(...a.lip,face)
    stone.point(...b.lip,face)
    stone.quad(j,j+2,j+3,j+1)
    stone.quad(j+2,j+4,j+5,j+3)
    stone.point(...a.lip,top)
    stone.point(...b.lip,top)
    stone.indices.push(crown,j+7,j+6)
  }
}

// Small evergreen sprays emerge from the snow between the shale fins.
function brush({litter, rng}, side, z, inset, size) {
  const x = laneX(z,side) - side*(laneWidth(z,side)-inset)
  const y = dike(x,z)-.11
  const twig = rgb(0x55452f)
  for (let i=0; i<11; i++) {
    const a = i*2.4
    const dx = cos(a)*size, dz = sin(a)*size
    const h = (.42+.54*rng())*size
    const bend = .31+.52*rng()
    const branch = litter.point(x-.021*dz,y,z+.021*dx,twig)
    litter.point(x+.021*dz,y,z-.021*dx,twig)
    litter.point(x+dx*bend,y+h,z+dz*bend,twig)
    litter.indices.push(branch,branch+1,branch+2)
    for (let j=0; j<5; j++) {
      const t = .34+.16*j
      const px = x+dx*bend*t, py = y+h*t, pz = z+dz*bend*t
      const angle = a+j*2.33
      const u = cos(angle)*size, v = sin(angle)*size
      const leaf = rgb(0x444930).lerp(rgb(0x989043),rng())
      const k = litter.point(px,py,pz,leaf)
      litter.point(px+.13*u+.064*v,py+.08*size,pz+.13*v-.064*u,leaf)
      litter.point(px+.31*u,py+.107*size,pz+.31*v,leaf)
      litter.point(px+.13*u-.064*v,py+.07*size,pz+.13*v+.064*u,leaf)
      litter.quad(k,k+1,k+2,k+3)
    }
  }
}

function headlands(art) {
  const ledges = [
    [-11.82,-15.23,1.48,2.02,1.83,-.39], [-10.74,-16.54,1.27,1.47,.78,-.22],
    [-12.67,-17.97,1.23,1.35,1.37,-.52], [-16.27,-24.6,1.32,1.09,1.12,-.32],
    [-16.35,-27,1.57,1.73,.83,-.46],
    [-7.62,-51.89,1.81,2.32,3.03,-.4], [-6.36,-53.94,2.03,2.68,4.51,-.66],
    [-4.83,-53.37,1.17,1.85,2.37,-.77], [-4.16,-54.49,.98,1.33,.84,-.67],
    [-8.09,-55.76,1.96,2.84,3.19,-.44],
    [-17.42,-52.71,2.17,1.53,3.58,-.56], [-19.98,-53.27,2.68,1.68,4.83,-.43],
    [-22.28,-55.36,2.02,2.02,2.57,.43], [-14.28,-76.84,1.91,2.83,3.63,-.68],
    [-13.97,-79.24,2.03,1.52,2.25,-.27], [-13.37,-100.4,1.14,1.22,1.23,-.58],
    [12.84,-16.68,1.16,1.41,1.31,.43], [13.31,-18.96,1.11,1.51,1.21,.57],
    [13.65,-20.63,1.18,1.62,2.14,.53], [14.72,-22.48,1.55,2.29,2.63,.65],
    [14.76,-24.73,.89,2.51,1.19,.56], [15.54,-25.06,1.05,1.73,1.84,.68],
    [16.53,-26.68,1.24,1.34,.94,.38], [17.2,-27.36,1.27,1.13,.56,.36],
    [22.64,-46.46,2.35,2.13,2.12,.56], [20.22,-47.83,2.04,2.39,2.54,.66],
    [19.75,-49.42,1.53,2.18,1.42,.41], [21.59,-51.5,1.19,2.34,1.77,.48],
    [23.45,-53.42,1.7,2.1,1.07,.5], [21.38,-73.63,2.35,2.07,1.45,.63],
    [19.7,-75.7,1.3,2.15,2.08,.32], [19.8,-77.01,1.08,1.71,.92,.44]
  ]
  for (const [x,z,w,d,h,lean] of ledges) {
    outcrop(art,x,z,w,d,h,lean)
    const lip = x-Math.sign(x)*w*(.66+.43*art.rng())
    outcrop(art,lip,z+d*(art.rng()-.5),w*.47,d*.58,h*(.17+.33*art.rng()),lean)
  }
  for (const group of [
    [-1,-16.8,2.1,.72], [-1,-23.4,1.31,.52], [-1,-27.1,1.6,.86],
    [-1,-51.96,2.6,.83], [-1,-53.52,3.43,1.12], [-1,-54,4.11,.75],
    [-1,-77.68,2.29,.81], [1,-17.7,1.17,.64], [1,-19.94,1.82,.67],
    [1,-22.56,1.54,.84], [1,-23.73,1.5,.66], [1,-26.16,1.82,.83],
    [1,-47.11,1.72,.96], [1,-49.74,1.67,.79], [1,-74.84,1.37,.67]
  ]) brush(art,...group)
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
  headlands(run)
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
