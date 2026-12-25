import * as T from 'three'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {vec, rgb, tau, seed} from './sculpt.js'
import {soft} from './ground.js'
import {shore} from './lake-ground.js'

const {sin, cos, max, min, abs, pow, PI} = Math
const radial = (a, r, dy) => vec(r * cos(a), dy, r * sin(a))
const offset = (p, a, r, dy) => p.clone().add(radial(a, r, dy))

// The old tree arches over the path, then doubles back above the viewer.
// Each knot has its own world position and cambium radius.
const framework = {
  trunk: [
    [-18.62,0.58,25.49,0.65],
    [-18.68,1.03,25.42,0.68],
    [-18.58,1.52,25.74,0.58],
    [-18.35,2.04,26.14,0.525],
    [-18.34,2.57,26.46,0.455],
    [-18.24,3.02,26.69,0.41],
    [-18.05,3.42,26.91,0.43],
    [-17.72,3.89,27.27,0.395],
    [-17.49,4.14,27.51,0.45],
    [-17.26,4.44,27.8,0.425],
    [-16.94,4.94,27.82,0.36],
    [-16.65,5.29,27.85,0.337],
    [-16.59,5.66,27.97,0.326],
    [-16.21,5.99,28.14,0.287],
    [-15.72,6.33,28.28,0.237],
    [-15.54,6.83,28.3,0.191],
    [-14.6,7.87,28.04,0.105]
  ],
  front: [
    [-17.78,4.09,27.29,0.34],
    [-17.26,4.31,27.72,0.315],
    [-16.64,4.42,28.21,0.301],
    [-16.2,4.6,28.74,0.269],
    [-15.68,4.67,29.28,0.191],
    [-15.36,4.53,29.72,0.125],
    [-14.92,4.42,30.09,0.094],
    [-14.69,4.47,30.21,0.053],
    [-14.44,4.73,30.41,0.033],
    [-14.06,4.8,30.67,0.012]
  ],
  bough: [
    [-16.85,5.06,27.84,0.252],
    [-16.15,5.19,28.39,0.221],
    [-15.61,5.27,28.54,0.199],
    [-15.04,5.13,28.74,0.169],
    [-14.56,5.14,29.03,0.13],
    [-14.18,4.96,29.38,0.126],
    [-13.96,4.73,29.59,0.088],
    [-13.83,4.87,29.79,0.066],
    [-13.52,5.12,29.81,0.045],
    [-13.48,5.4,29.94,0.026],
    [-13.32,5.72,30.26,0.013]
  ],
  high: [
    [-16.39,5.92,27.93,0.235],
    [-15.7,6.29,27.95,0.199],
    [-15.17,6.08,27.83,0.173],
    [-14.35,6,27.91,0.164],
    [-13.93,5.83,28.24,0.159],
    [-13.5,5.53,28.54,0.13],
    [-13.11,5.33,29.01,0.115],
    [-12.82,5.07,29.37,0.071],
    [-12.54,5.19,29.68,0.059],
    [-12.2,5.13,29.84,0.036],
    [-11.76,4.98,30.11,0.021],
    [-11.5,4.82,30.28,0.013],
    [-11.23,4.66,30.45,0.005],
    [-11.09,4.64,30.56,0.001]
  ],
  top: [
    [-13.15,5.34,29,0.122],
    [-13.06,5.49,29.38,0.099],
    [-13.02,5.71,29.49,0.076],
    [-12.74,5.79,29.79,0.059],
    [-12.38,5.45,30.14,0.047],
    [-12.11,5.17,30.52,0.039],
    [-11.76,5.13,30.88,0.026],
    [-11.47,5.09,31.08,0.022],
    [-11.09,5.15,31.22,0.015],
    [-10.72,5.14,31.46,0.006],
    [-10.52,5.15,31.53,0.002]
  ],
  left: [
    [-17.31,4.36,27.66,0.295],
    [-17.63,4.85,27.68,0.267],
    [-17.87,5.23,27.89,0.215],
    [-18.31,5.4,27.84,0.171],
    [-18.76,5.72,27.92,0.16],
    [-18.98,6.4,28.22,0.119]
  ],
  spray: [
    [-16.08,4.61,28.75,0.064],
    [-15.65,4.71,30.04,0.049],
    [-15.15,4.41,31.23,0.028],
    [-14.83,4.26,32.06,0.022],
    [-14.63,4.18,32.72,0.014],
    [-14.5,4.13,33.07,0.006]
  ],
  near: [
    [-15.4,4.56,30.59,0.026],
    [-15.34,4.45,31.18,0.023],
    [-15.3,4.39,31.78,0.016],
    [-15.36,4.33,32.23,0.01],
    [-15.42,4.32,32.65,0.006]
  ]
}

const weather = new SimplexNoise({random:seed(738129)})

// Bridge the grooves under deep snow, mainly along the limb. Keep the torn
// margins anchored to the wood while the upper surface relaxes.
function smoothCrests(grid, columns) {
  for (let pass = 0; pass < 3; pass++) {
    const updates = []
    for (let i = 1; i < grid.length - 1; i++) {
      const row = grid[i]
      for (let j = 0; j < columns; j++) {
        const p = row[j]
        if (p.h < .004) continue
        const side = row[(j + columns - 1) % columns].q.clone().add(row[(j + 1) % columns].q)
        const delta = grid[i-1][j].q.clone().add(grid[i+1][j].q)
        delta.multiplyScalar(.36).addScaledVector(side,.14).sub(p.q)
        delta.multiplyScalar(soft(p.h / .066) * .85)
        updates.push({p,delta})
      }
    }
    for (const {p,delta} of updates) {
      p.q.add(delta)
      p.h += p.n.dot(delta)
    }
  }
}

// Subdivide the actual bark triangles. The signed height crosses their
// surface at wind-scoured gaps, including on the fluted sides of the trunk.
function snowCover(drift, rings, sides, depth) {
  const close = sides >= 18
  const along = close ? 4 : sides >= 13 ? 2 : 1
  const around = close ? 2 : 1
  const rows = (rings.length - 1) * along
  const columns = sides * around
  const white = rgb(0xfff9fc)
  const point = v => {
    if (v.id == null) {
      const {q,c,h,flex} = v
      v.id = drift.point(q.x,q.y,q.z,c,Math.round(h * 1000) * .001,Math.round(flex * 1000) * .001)
    }
    return v.id
  }
  const triangle = (a,b,c) => {
    if (max(a.h,b.h,c.h) <= 0) return
    const normal = b.q.clone().sub(a.q).cross(c.q.clone().sub(a.q))
    if (normal.dot(a.n) + normal.dot(b.n) + normal.dot(c.n) < 0) {
      drift.indices.push(point(a),point(c),point(b))
    } else {
      drift.indices.push(point(a),point(b),point(c))
    }
  }
  const grid = []
  for (let i = 0; i <= rows; i++) {
    const k = min(rings.length - 2, Math.floor(i / along))
    const u = i / along - k
    const row = []
    const ends = min(1,i / along,(rows - i) / along)
    for (let j = 0; j < columns; j++) {
      const l = Math.floor(j / around)
      const v = j / around - l
      const a = rings[k][l], b = rings[k+1][l+1]
      const c = u > v ? rings[k+1][l] : rings[k][l+1]
      const wa = 1 - max(u,v), wb = min(u,v), wc = abs(u - v)
      const q = a.q.clone().multiplyScalar(wa).addScaledVector(b.q,wb).addScaledVector(c.q,wc)
      const n = a.n.clone().multiplyScalar(wa).addScaledVector(b.n,wb).addScaledVector(c.n,wc).normalize()
      const radius = a.r * wa + b.r * wb + c.r * wc
      const relief = a.relief * wa + b.relief * wb + c.relief * wc
      const hold = a.hold * wa + b.hold * wb + c.hold * wc
      const tint = a.tint * wa + b.tint * wb + c.tint * wc
      const height = min(radius * 1.17, depth)
      const base = q.clone().addScaledVector(n,-relief * .8)
      const noise = scale => weather.noise3d(base.x * scale,base.y * scale,base.z * scale)
      const bank = noise(.79), fold = noise(2.8), flake = noise(8.5)
      const wind = n.y + .33 * n.z - .12 * n.x
      const narrow = soft(1 - radius * 5)
      const scour = soft((noise(1.74) - .25 + .14 * narrow) * 1.92)
      const shelter = .23 * bank + .15 * fold + .097 * flake + .095 * hold
      const exposed = wind - .255 + shelter - scour * (.67 + .59 * narrow)
      const coverage = soft(exposed * 1.55)
      const crest = height * (.77 + .18 * bank + .09 * fold + .04 * flake) - relief * .9
      // Gusts leave much shallower tongues along the lower lip and flecks
      // on the windward side of the stem, especially near the ground.
      const collar = .65 * n.z - .10 * n.x + .42 * n.y - .615 + .365 * noise(2.39)
        + .195 * flake + .17 * noise(13.2) + .14 * soft(2.65 - base.y)
      const rim = (.12 + .22 * soft(wind + .14)) * soft(collar * 3.65)
      const buried = height * (.21 * soft(-max(exposed,collar) * 5) + .12 * (1 - ends))
      const h = ends * (coverage * crest + (1 - coverage) * rim * height) - buried
      const flex = min(.05,height * (.082 + .155 * (1 - coverage)))
      q.addScaledVector(n,h)
      q.y -= max(0,h) * .63 * soft(1 - wind) * (.77 + .5 * fold + .22 * flake)
      const shade = .63 + .27 * coverage + .11 * n.y + .042 * tint
      row.push({q,n,h,flex,c:white.clone().multiplyScalar(shade)})
    }
    grid.push(row)
  }
  if (close) smoothCrests(grid,columns)
  for (let i = 1; i < grid.length; i++) {
    const previous = grid[i-1], row = grid[i]
    for (let j = 0; j < columns; j++) {
      const next = (j + 1) % columns
      triangle(previous[j],previous[next],row[next])
      triangle(previous[j],row[next],row[j])
    }
  }
}

// Ribbons of exposed sapwood follow the surface of the branch. Vary both
// their width and length, with a shadow under the split and a ragged lip.
function fissures(art, rings, sides) {
  const {trunk,rng} = art
  const split = rgb(0x241719), chip = rgb(0x996e52), grey = rgb(0x716747)
  for (let k = 0; k < rings.length * sides / 19; k++) {
    const row = Math.floor((rings.length - 1) * rng())
    const column = Math.floor(sides * rng())
    const steps = min(rings.length - 1 - row, 3 + Math.floor(8 * rng()))
    const pale = chip.clone().lerp(grey, rng()).multiplyScalar(.78 + .74 * rng())
    let previous
    for (let j = 0; j <= steps; j++) {
      const {q,n,across,r} = rings[row+j][column]
      const width = min(.019,r*.076) * (.48 + .63 * rng()) * (sin(j / steps * PI) + .17)
      const centre = q.clone().addScaledVector(n,width * .69)
      const start = trunk.positions.length / 3
      for (const [u,v,c] of [[-1,-.69,split],[-.28,.08,split],[.14,.78,pale],[1,-.69,pale]]) {
        const pt = centre.clone().addScaledVector(across,width * u).addScaledVector(n,width * v)
        // Negative V keeps frost off the narrow, upward-facing cut faces.
        trunk.point(pt.x,pt.y,pt.z,c,u * .1 + .5,-1)
      }
      if (j) {
        for (let m = 0; m < 3; m++) {
          trunk.quad(previous + m,previous + m + 1,start + m + 1,start + m)
        }
      }
      previous = start
    }
  }
}

function drawWood(art, knots, sides, subdivisions, snowDepth) {
  const {trunk, drift, rng} = art
  const curve = new T.CatmullRomCurve3(knots.map(p => vec(...p)))
  const count = subdivisions * (knots.length - 1)
  const phase = rng() * tau
  let axis = vec(0, 0, 1)
  let last, previous, length = 0
  const bark = rgb(0x75523a).lerp(rgb(0x493033), rng() * .54)
  const flutes = sides >= 30 ? 9 : 4
  const rings = []
  const large = sides >= 20
  const circumference = Math.ceil(knots[0][3] * 6.3 / .52) * .63
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const p = curve.getPoint(t)
    const direction = curve.getTangent(t)
    if (i) length += p.distanceTo(last)
    last = p
    const k = min(knots.length - 2, Math.floor(i / subdivisions))
    const f = i / subdivisions - k
    const r = knots[k][3] * (1 - f) + knots[k + 1][3] * f
    const ripple = sin(length * 13 + phase) * .027 + sin(length * 29) * .019
    const twist = .32 * sin(length * 1.61 + phase) + .093 * cos(length * 4.24) + .19 * length
    if (abs(axis.dot(direction)) > .9999) axis = vec(1, 0, 0)
    const cross = direction.clone().cross(axis).normalize()
    axis = cross.clone().cross(direction).normalize()
    const start = trunk.positions.length / 3
    const rind = []
    for (let j = 0; j <= sides; j++) {
      const a = tau * (j % sides) / sides
      const n = axis.clone().multiplyScalar(cos(a)).addScaledVector(cross, sin(a))
      const flute = cos(flutes * (a + twist) + .43 * sin(8 * length + a * 3))
      const cleft = pow(.5 - .5 * flute, 4)
      const lobe = .089 * sin(a * 3 + twist * 2) + .053 * cos(5 * a + phase + twist)
      const bump = large ? .034 * sin(21 * a - 5 * length) + (rng() - .5) * .047 : 0
      // Both vertices of the UV seam must meet under the same snow edge.
      const radius = large && j === sides ? r + rind[0].relief
        : r * (1 + lobe + .048 * flute - .085 * cleft + bump + ripple)
      const moss = max(0, sin(5 * a - length * 2) + .32 * cos(length * 8) - .61)
      const c = bark.clone().lerp(rgb(0x707040), moss * .78)
      c.multiplyScalar((.68 + .13 * n.y + .39 * rng()) * (1 - .61 * cleft + .16 * flute))
      const id = trunk.point(p.x + n.x * radius, p.y + n.y * radius, p.z + n.z * radius,
        c, j / sides * circumference, length * .59)
      if (snowDepth || large) {
        const q = p.clone().addScaledVector(n,radius)
        rind.push({q,n,across:direction.clone().cross(n),r,relief:radius-r})
      }
      if (i && j) trunk.quad(previous + j - 1, previous + j, id, id - 1)
    }
    previous = start
    if (snowDepth || large) rings.push(rind)
    if (!snowDepth) continue
    // Reuse the existing number of random samples per ring. This keeps all
    // subsequent trees in place when snow detail changes.
    const samples = Math.ceil(sides * .56)
    const specks = Array.from({length:samples + 1}, () => ({hold:rng() - .5,tint:rng()}))
    for (let j = 0; j <= sides; j++) {
      const x = (j % sides) * samples / sides
      const lo = Math.floor(x), hi = Math.ceil(x)
      const f = x - lo
      rind[j].hold = specks[lo].hold * (1 - f) + specks[hi].hold * f
      rind[j].tint = specks[lo].tint * (1 - f) + specks[hi].tint * f
    }
  }
  if (large) fissures(art, rings, sides)
  if (snowDepth) snowCover(drift, rings, sides, snowDepth)
  return curve
}

// Notched petals cup around an ochre centre. Red near the calyx grades to
// porcelain pink at the margins, and each stamen has a separate pollen tip.
const petalEdge = [[.044,0],[.173,-.148],[.306,-.273],[.52,-.386],
  [.702,-.395],[.858,-.328],[.982,-.221],[1,-.134],[.983,-.06],
  [.924,0],[.97,.06],[.997,.132],[.946,.256],[.838,.347],[.674,.381],
  [.525,.367],[.362,.316],[.196,.162]]
function flower(art, at, r, direction, detail) {
  const {sakura, rng} = art
  const right = vec(0, 1, 0).cross(direction).normalize()
  const top = direction.clone().cross(right).normalize()
  const phase = rng() * tau
  const edge = rgb(0xfff5f7).lerp(rgb(0xfbb4cb), .82 * rng())
  const heart = rgb(0xc53260).lerp(rgb(0xff8396), rng() * .68)
  const rings = detail ? petalEdge : [[.04,0],[.52,-.35],[.97,-.19],[.93,.2],[.55,.37]]
  for (let j = 0; j < 5; j++) {
    const a = phase + tau * j / 5 + .12 * rng()
    const radius = r * (.9 + .2 * rng())
    const fold = .12 + rng() * .37
    const petal = (u, v, centre) => {
      const x = radius * (u * cos(a) - v * sin(a))
      const y = radius * (u * sin(a) + v * cos(a))
      const z = radius * (fold * u * u + v * v * .73 + v * .211 + .027 * sin(u * 5 + j))
      const q = at.clone().addScaledVector(right, x).addScaledVector(top, y).addScaledVector(direction, z)
      const c = heart.clone().lerp(edge, centre ? .65 : min(1, 1.16 * u + .77 * abs(v)))
      return sakura.point(q.x, q.y, q.z, c, u, .5 + v)
    }
    const base = petal(.43, 0, true)
    for (const [u, v] of rings) petal(u, v, false)
    for (let k = 0; k < rings.length; k++) {
      sakura.indices.push(base, base + k + 1, base + (k + 1) % rings.length + 1)
    }
  }
  if (!detail) return
  for (let k = 0; k < 21; k++) {
    const a = k * 2.398 + phase
    const spread = r * (k / 59 + .043 * rng())
    const tip = at.clone().addScaledVector(direction, r * (.19 + .17 * rng()))
      .addScaledVector(right, cos(a) * spread).addScaledVector(top, sin(a) * spread)
    const width = r * .0145
    const point = (p, dx, dy, tint) => {
      const q = p.clone().addScaledVector(right, dx * width).addScaledVector(top, dy * width)
      return sakura.point(q.x, q.y, q.z, tint)
    }
    const base = rgb(0xb72c54), thread = rgb(0xffdfb3)
    const pollen = rgb(k % 4 ? 0xffbb3a : 0xd56722)
    const a0 = point(at, -sin(a), cos(a), base)
    point(at, sin(a), -cos(a), base)
    point(tip, .78 * sin(a), -.78 * cos(a), thread)
    point(tip, -.78 * sin(a), .78 * cos(a), thread)
    sakura.quad(a0, a0 + 1, a0 + 2, a0 + 3)
    const b = point(tip, -2.51, -.3, pollen)
    point(tip, -.35, -3.2, pollen)
    point(tip, 2.51, .3, pollen)
    point(tip, .35, 3.2, pollen)
    sakura.quad(b, b + 1, b + 2, b + 3)
  }
}

function spray(art, p, radius, count, close) {
  const {trunk, sakura, rng} = art
  const phase = rng() * tau
  for (let k = 0; k < count; k++) {
    const a = phase + k * 2.396
    const r = radius * (.74 + rng() * .42)
    const dir = vec(cos(a) * rng(), sin(a) * rng(), .38 + .56 * rng()).normalize()
    const length = radius * (.76 + .63 * rng())
    const tip = p.clone().add(vec(cos(a) * length, sin(a) * length, (.36 + rng()) * radius))
    trunk.tube([p, tip], [r * .064, r * .042], rgb(0x774339), 4)
    if (rng() < (close ? .34 : .26)) {
      const end = tip.clone().addScaledVector(dir, .67 * r)
      const section = t => tip.clone().lerp(end,t)
      sakura.tube([tip,section(.3),section(.6),section(.9),end],
        [.074,.206,.242,.125,.006].map(s => r*s), rgb(rng() > .39 ? 0xb72654 : 0xec7197), 7)
      if (close) {
        trunk.tube([tip,section(.17),section(.27)],[.087*r,.179*r,.196*r],rgb(0x782437),6)
      }
    } else {
      flower(art, tip, r, dir, close)
    }
  }
}

function cardCluster(art, p, size, n) {
  const {blossom, rng} = art
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + rng()
    const s = size * (.76 + .49 * rng())
    const pt = offset(p, a, .33 * s * rng(), s * (rng() - .5) * .44)
    const c = rgb(0xfff9fc).lerp(rgb(0xea9eb4), rng() * .47).multiplyScalar(.89 + rng() * .32)
    blossom.card(pt, s, s * (.68 + .3 * rng()), a, (rng() - .5) * 2.6, rng() * tau, c)
  }
}

function twig(art, points, radius, tip) {
  const curve = new T.CatmullRomCurve3(points)
  const line = curve.getPoints((points.length - 1) * 3)
  const radii = line.map((_,i) => tip + (radius - tip) * (1 - i / (line.length - 1)) ** 1.36)
  art.trunk.tube(line,radii,rgb(0x59362f),5)
}

function ancientTree(art) {
  const {trunks} = art
  trunks.push([-18.65, 25.5, .8])
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4
    const line = []
    for (let k = 0; k < 5; k++) {
      const u = k / 4
      const q = offset(vec(-18.61, 0, 25.5), a + .24 * sin(4 * u + i), .23 + u * 1.43, 0)
      line.push([q.x, shore(q.x, q.z) + .83 * (1 - u) ** 3 - .09, q.z, .24 * (1 - u) + .025])
    }
    drawWood(art, line, 13, 3, .132)
  }
  drawWood(art, framework.trunk, 54, 7, .228)
  drawWood(art, framework.left, 29, 6, .211)
  drawWood(art, framework.front, 36, 6, .205)
  drawWood(art, framework.bough, 32, 5, .175)
  drawWood(art, framework.high, 28, 5, .149)
  drawWood(art, framework.top, 18, 4, .075)
  // Pin the original flower composition independently of the snow tessellation.
  art.rng = seed(1760437472)
  const {rng} = art
  const close = drawWood(art, framework.near, 9, 4, 0)
  const low = drawWood(art, framework.spray, 10, 4, 0)
  for (const [branch, t, r, n] of [[close,.42,.084,5], [close,.74,.071,4], [close,1,.078,4],
    [low,.43,.082,5], [low,.55,.081,4], [low,.72,.066,4], [low,.93,.075,5], [low,1,.063,4]]) {
    spray(art, branch.getPoint(t), r, n, true)
  }
  // A broken lower fringe and a few drooping tips leave windows to the sky.
  const sprigs = [
    ['front',5,.93,-.24,-.54], ['front',7,1.18,-.28,-.76], ['front',7,.73,-.57,-.27],
    ['bough',4,.84,-.39,-.73], ['bough',6,.78,-.42,.12], ['bough',8,.48,-.84,.56],
    ['high',3,-.56,-.34,.53], ['high',5,-.55,-.58,1], ['high',6,.21,-.92,.91],
    ['high',7,.99,-.38,.87], ['high',8,.77,-.69,.16], ['high',9,.47,-.43,.81],
    ['high',10,.56,-.08,.36], ['top',4,.34,-.34,.44], ['top',5,.96,-.23,.39],
    ['top',6,.54,-.33,.64], ['top',7,.54,-.55,.33], ['top',8,.73,-.08,.47],
    ['top',5,.34,.65,.88], ['top',3,-.41,-.58,.82], ['left',2,.53,-.67,.41]
  ]
  for (const [name, index, dx, dy, dz] of sprigs) {
    const base = vec(...framework[name][index])
    const line = [base]
    for (let j = 1; j <= 6; j++) {
      const u = j / 6
      const p = base.clone().add(vec(dx * u + .031 * rng(), dy * u + .052 * sin(u * 5.7) + .029 * rng(), dz * u))
      line.push(p)
      if (j % 2) {
        const tip = p.clone().add(vec(.35 * rng() - .1, .47 * (rng() - .55), .28 * rng()))
        const mid = p.clone().lerp(tip,.43).add(vec(0,.037,.012))
        twig(art,[p,mid,tip],.0077,.0013)
        spray(art, tip, .033 + rng() * .017, 4, false)
        if (rng() < .61) spray(art, mid, .020 + rng() * .013, 3, false)
      }
      if (rng() < .5 || j === 6) spray(art, p, .038 + rng() * .018, 3, false)
    }
    twig(art,line,.017,.002)
  }
  for (const name of ['high','top','bough','front']) {
    const tip = vec(...framework[name].at(-1))
    spray(art,tip,.046,5,true)
  }
  for (const name of ['trunk','left','bough','high','top','front']) {
    const line = framework[name]
    for (let i = 1; i < line.length; i++) {
      const start = vec(...line[i])
      if (start.y < 4.78 || rng() < .47) continue
      const v = start.clone().add(vec(rng() * 1.57 - .76, rng() * 1.37 - .39, -.5 - rng() * 1.85))
      const mid = start.clone().lerp(v, .57).add(vec(.12,.13,-.02))
      twig(art,[start,mid,v],.028,.003)
      for (let j = 0; j < 5; j++) {
        const p = v.clone().add(vec(rng() - .5, rng() - .37, rng() - .5))
        twig(art,[mid,mid.clone().lerp(p,.57).add(vec(.095,.046,.011)),p],.009,.001)
        cardCluster(art, p, .57 + rng() * .31, 1)
      }
    }
  }
}

function orchardTree(art, x, z, scale, turn, quality, spread = 0) {
  const {rng, trunk, trunks} = art
  const y = shore(x, z)
  if (y < .68) return
  trunks.push([x, z, .34 * scale])
  const p = vec(x, y - .12, z)
  const limb = (u, dy, a = turn) => offset(p, a, scale * u, scale * dy)
  const bend = .91 * sin(x * .87 - z * .94)
  const points = [p, limb(.144 * bend,.34), limb(.26 * bend,.72), limb(.31 * bend,1.08),
    limb(.33 * bend + .14,1.38,turn+.47), limb(.22 * bend + .39,1.73),
    limb(.36 * bend + .68,1.99), limb(1.06,2.38), limb(1.17,2.87)]
  if (spread) {
    const gesture = [[0,0],[-.13,.45],[-.31,.86],[-.45,1.26],[-.38,1.68],
      [-.1,2.13],[.52,2.33],[.96,2.74],[1.58,2.92]]
    for (let i = 1; i < gesture.length; i++) points[i] = limb(...gesture[i])
    const extension = points.slice(6)
    for (const [u,v] of [[2.12,3.16],[2.45,3.68],[3.31,3.87],[4.24,4.33],[5.16,4.46],[5.47,4.75]]) {
      extension.push(limb(u,v))
    }
    const radii = [.138,.105,.094,.086,.061,.052,.029,.017,.004]
    drawWood(art,extension.map((q,i) => [...q.toArray(),radii[i]]),11,3,.089)
    for (let i = 1; i < extension.length; i++) {
      const root = extension[i]
      for (let j = 0; j < 3; j++) {
        const tip = offset(root,turn + .83 * j - .44,.65 + rng(),1.19 * rng() - .48)
        const mid = root.clone().lerp(tip,.63).add(vec(0,.13,-.02))
        twig(art,[root,mid,tip],.026,.003)
        cardCluster(art,tip,.79 + rng() * .49,2)
      }
    }
  }
  const base = points.map((q, j) => [...q.toArray(), scale * [.35,.248,.221,.194,.203,.173,.127,.09,.058][j]])
  drawWood(art, base, quality ? 14 : 9, quality ? 2 : 1, .103)
  const count = quality ? 6 : 4
  for (let i = 0; i < count; i++) {
    const a = turn + i * 2.38 + rng() * .4
    const start = points[4 + i % 5]
    const length = scale * (1.19 + rng() * .98)
    const rise = scale * (.68 + rng() * 1.26)
    const elbow = offset(start, a - .25, length * .36, rise * .55)
    const end = offset(start, a, length, rise)
    const branch = [start, elbow, offset(start, a - .12, length * .62, rise * .63), end]
    drawWood(art, branch.map((q, j) => [...q.toArray(), scale * [.126,.09,.071,.031][j]]),
      quality ? 9 : 6, quality ? 2 : 1, quality ? .065 : 0)
    for (let j = 0; j < 4; j++) {
      const b = a + (j - 1.5) * .89 + rng() * .34
      const fork = j % 3 === 0 ? branch[2] : end
      const tip = offset(fork, b, (.48 + rng() * .96) * scale, scale * (.19 + rng() * .79))
      const mid = fork.clone().lerp(tip, .47).add(vec(.09, -.15, .072))
      trunk.tube([fork, mid, tip], [.047 * scale,.027 * scale,.007], rgb(0x4b3231), 5)
      if (rng() < .43) cardCluster(art, mid, scale * 1.03, 1)
      for (let k = 0; k < (quality ? 4 : 3); k++) {
        const twig = offset(tip, b + k * 1.65, (.33 + .5 * rng()) * scale, (.82 * rng() - .31) * scale)
        trunk.tube([tip, twig], [.018 * scale,.003], rgb(0x543635), 4)
        cardCluster(art, twig, scale * (.78 + rng() * .5), rng() < .23 ? 2 : 1)
      }
    }
  }
}

export function cherryBanks(art) {
  ancientTree(art)
  art.rng = seed(7831321)
  const line = [
    [-21.08,20.54,1.26,-.57], [-22.64,15.64,1.05,.33], [-21.94,10.36,1.21,.13,true],
    [-20.92,6.37,.92,-.53], [-19.63,2.02,.82,.16], [-18.23,-1.63,.74,-.26],
    [-16.08,-4.27,.68,.23], [-13.75,-7.28,.57,.2], [-13.18,-10.96,.53,.52],
    [17.48,3.42,1.01,2.97], [20.58,-1.14,.92,3.21], [14.16,-8.12,.79,3.05]
  ]
  for (const [x,z,scale,turn,spread] of line) orchardTree(art,x,z,scale,turn,true,spread)
  const {rng} = art
  for (const side of [-1, 1]) {
    for (let z = -10; z <= 37; z += 5.4) {
      if (side < 0 && (z > 18 || z < -2)) continue
      const outer = side * (art.bankX(z, side) + 3.22 + rng())
      const x = side > 0 && z > -7 && z < 0 ? 15.85 : outer
      const scale = z < 5 ? .66 + .19 * rng() : .81 + .32 * rng()
      orchardTree(art, x, z, scale, rng() * tau, false)
    }
  }
  for (let x = -11; x < 26; x += 5.3) {
    orchardTree(art, x, art.bank(x) + 1.98, .86 + .31 * rng(), rng() * tau, false)
  }
}
