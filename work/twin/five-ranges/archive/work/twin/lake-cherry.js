import * as T from 'three'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {Surface, vec, rgb, tau, seed} from './sculpt.js'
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
    [-15.68,4.68,29.28,0.185],
    [-15.36,4.59,29.72,0.119],
    [-14.92,4.48,30.09,0.077],
    [-14.69,4.51,30.21,0.047],
    [-14.42,4.46,30.34,0.026],
    [-14.1,4.32,30.42,0.013],
    [-13.77,4.34,30.48,0.003]
  ],
  bough: [
    [-16.85,5.06,27.84,0.252],
    [-16.15,5.19,28.39,0.221],
    [-15.61,5.27,28.54,0.199],
    [-15.04,5.13,28.74,0.169],
    [-14.56,5.14,29.03,0.13],
    [-14.18,4.96,29.38,0.126],
    [-13.96,4.76,29.59,0.078],
    [-13.74,4.82,29.69,0.046],
    [-13.49,5.02,29.73,0.026],
    [-13.26,5.08,29.85,0.014],
    [-13.08,5.05,29.98,0.003]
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
    [-15.15,4.33,31.23,0.028],
    [-14.83,4.18,32.06,0.022],
    [-14.63,4.12,32.72,0.014],
    [-14.5,4.09,33.07,0.006]
  ],
  near: [
    [-15.423,4.55,30.59,0.026],
    [-15.34,4.37,31.18,0.023],
    [-15.3,4.3,31.78,0.016],
    [-15.36,4.26,32.23,0.01],
    [-15.42,4.27,32.65,0.006]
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
function snowCover(drift, rings, sides, depth, sheltered) {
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
      const wind = n.y + (.33 * n.z - .12 * n.x) * (sheltered ? .36 : 1)
      const narrow = soft(1 - radius * 5)
      const scour = soft((noise(1.74) - .25 + .14 * narrow) * 1.92)
      const shelter = .24 * bank + .16 * fold + .081 * flake + .08 * hold
      const exposed = wind - (sheltered ? .39 : .292) + shelter - scour * (.59 + .66 * narrow)
      const coverage = soft(exposed * 1.75)
      const crest = height * (.77 + .22 * bank + .123 * fold + .046 * flake) - relief * .86
      // Gusts leave much shallower tongues along the lower lip and flecks
      // on the windward side of the stem, especially near the ground.
      const collar = .65 * n.z - .10 * n.x + .42 * n.y - .615 + .365 * noise(2.39)
        + .195 * flake + .17 * noise(13.2) + .14 * soft(2.65 - base.y) - (sheltered ? .27 : 0)
      const rim = (.064 + .168 * soft(wind + .14)) * soft(collar * 3.34)
      const buried = height * (.21 * soft(-max(exposed,collar) * 5) + .12 * (1 - ends))
      const h = ends * (coverage * crest + (1 - coverage) * rim * height) - buried
      const flex = min(.05,height * (.107 + .15 * (1 - coverage)))
      q.addScaledVector(n,h)
      q.y -= max(0,h) * .63 * soft(1 - wind) * (.77 + .5 * fold + .22 * flake)
      const shade = .68 + .246 * coverage + .095 * n.y + .032 * tint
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
  const split = rgb(0x211d17), chip = rgb(0x71543d), grey = rgb(0x655f43)
  for (let k = 0; k < rings.length * sides / 19; k++) {
    const row = Math.floor((rings.length - 1) * rng())
    const column = Math.floor(sides * rng())
    const steps = min(rings.length - 1 - row, 3 + Math.floor(8 * rng()))
    const pale = chip.clone().lerp(grey, rng()).multiplyScalar(.78 + .74 * rng())
    let previous
    for (let j = 0; j <= steps; j++) {
      const {q,n,across,r} = rings[row+j][column]
      const wear = sin(1.9*j+3.4*k)
      const width = min(.028,r*.093) * (.32 + .96 * rng()) * (sin(j / steps * PI) + .11) * (.78 + .48*wear)
      const cut = sin(k * 91.3 + j * 2.6)
      const centre = q.clone().addScaledVector(n,width * .43).addScaledVector(across,width*cut)
      const start = trunk.positions.length / 3
      for (const [u,v,c] of [[-1,-.69,split],[-.28,.08,split],[.14,.78,pale],[1,-.69,pale]]) {
        const pt = centre.clone().addScaledVector(across,width * u).addScaledVector(n,width * v)
        // Negative V keeps frost off the narrow, upward-facing cut faces.
        trunk.point(pt.x,pt.y,pt.z,c.clone().multiplyScalar(.85+.47*cut),u * .1 + .5,-1)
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

function drawWood(art, knots, sides, subdivisions, snowDepth, sheltered = false) {
  const {trunk, drift, rng} = art
  const curve = new T.CatmullRomCurve3(knots.map(p => vec(...p)))
  const count = subdivisions * (knots.length - 1)
  const phase = rng() * tau
  let axis = vec(0, 0, 1)
  let last, previous, length = 0
  const bark = rgb(0x715139).lerp(rgb(0x46372d), rng() * .57)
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
      const bump = large ? .038 * sin(21 * a - 5 * length) + (rng() - .5) * .069 : 0
      // Both vertices of the UV seam must meet under the same snow edge.
      const radius = large && j === sides ? r + rind[0].relief
        : r * (1 + lobe + .038 * flute - .059 * cleft + bump + ripple)
      const moss = max(0, sin(5 * a - length * 2) + .32 * cos(length * 8) - .61)
      const c = bark.clone().lerp(rgb(0x646038), moss * .86)
      c.multiplyScalar((.642 + .15 * n.y + .39 * rng()) * (1 - .48 * cleft + .122 * flute))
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
  if (snowDepth) snowCover(drift, rings, sides, snowDepth, sheltered)
  return curve
}

// The five petals share a flower axis, but each blade has its own curl.
// Cross sections follow the veins out to two round lobes and a central nick.
const sections = [[.012,.025],[.19,.195],[.39,.338],[.59,.403],
  [.739,.394],[.864,.335],[.953,.236],[1,.156]]
const outline = [[.01,0],[.42,-.36],[.78,-.42],[.99,-.18],[.933,0],
  [.983,.205],[.78,.397],[.46,.372]]

export function flower(art, at, r, direction, detail) {
  const {sakura, rng} = art
  const right = vec(0,1,0).cross(direction).normalize()
  const top = direction.clone().cross(right)
  const phase = rng() * tau
  // Smaller flowers keep their blush and the upright fold of the bud.
  const young = detail ? soft((.09 - r) / .041) : soft((.054 - r) / .026)
  const edge = art.vermilion
    ? rgb(0xcb2533).lerp(rgb(0xff7580), rng()*.69)
    : rgb(0xfffcf4).lerp(rgb(0xef99a9), .45 * rng() + .39 * young)
  const heart = art.vermilion
    ? rgb(0x731727).lerp(rgb(0xc53332), rng()*.5)
    : rgb(0x743945).lerp(rgb(0xdd8983), rng() * .71)
  const cupping = (detail ? .18 : .27) + .29 * rng() + .42 * young
  for (let j = 0; j < 5; j++) {
    const a = phase + tau * j / 5 + .21 * rng()
    const radius = r * (.84 + .28 * rng())
    const fold = cupping + .32 * (rng() - .5)
    const blade = right.clone().multiplyScalar(cos(a)).addScaledVector(top,sin(a))
    const across = direction.clone().cross(blade)
    const petal = (u,v) => {
      const x = radius * u * (1 - .26 * fold * u)
      const y = radius * (.96 * v + .046 * u * sin(j + 4 * u))
      const curl = soft((u - .55) / .45) * sin(phase + j * 2.31)
      const roll = v * (.19 + .26 * sin(phase + j + 3 * u))
      const z = radius * (fold * u ** 1.28 + .73 * v * v + roll + .046 * u * sin(u * 6 + j) + .091 * curl)
      const q = at.clone().addScaledVector(blade,x).addScaledVector(across,y).addScaledVector(direction,z)
      const tint = soft(.06 + 1.17 * u + .39 * abs(v))
      const c = heart.clone().lerp(edge,tint).multiplyScalar(.94 + .09 * sin(a * 3) + .064 * curl)
      return sakura.point(q.x,q.y,q.z,c,u,.5 + v)
    }
    if (detail) {
      // A pointed sepal joins the underside of the petal to its stalk.
      const sepal = (x,y,z,tint) => {
        const q = at.clone().addScaledVector(blade,x*r).addScaledVector(across,y*r).addScaledVector(direction,z*r)
        return sakura.point(q.x,q.y,q.z,rgb(tint),-.24,.5)
      }
      const root = sepal(0,0,-.09,0x563122)
      sepal(.123,.128,-.049,0x883c3b)
      sepal(.34,.093,.01,0xae5c50)
      sepal(.161,-.071,-.045,0x774737)
      sakura.quad(root,root+1,root+2,root+3)
      for (const [u,width] of sections) {
        for (let i = -2; i <= 2; i++) {
          const nick = u === 1 ? [.096,0,.029][abs(i)] : 0
          const p = petal(u - nick,i * width * .5)
          if (u > .012 && i > -2) sakura.quad(p-6,p-1,p,p-5)
        }
      }
    } else {
      const base = petal(.36,0)
      for (const [u,v] of outline) petal(u,v)
      for (let k = 0; k < outline.length; k++) {
        sakura.indices.push(base,base + k + 1,base + (k + 1) % outline.length + 1)
      }
    }
  }
  if (!detail) {
    const yellow = rgb(0xd5a253)
    const hub = at.clone().addScaledVector(direction,.19*r)
    const base = sakura.point(hub.x,hub.y,hub.z,yellow)
    for (let k = 0; k < 5; k++) {
      const a = tau * k / 5
      const p = at.clone().addScaledVector(direction,.057*r)
        .addScaledVector(right,r*.23*cos(a)).addScaledVector(top,r*.23*sin(a))
      sakura.point(p.x,p.y,p.z,heart)
      sakura.indices.push(base,base+k+1,base+(k+1)%5+1)
    }
    return
  }
  // Curved filaments rise from the dark throat. The anther is folded over
  // the tip so a flower seen edge-on still catches a dot of amber.
  const base = rgb(0x724035), silk = rgb(0xd5ae7a), ivory = rgb(0xf4dec0)
  const center = at.clone().addScaledVector(direction,.023*r)
  const put = (p,c) => sakura.point(p.x,p.y,p.z,c)
  for (let k = 0; k < 21; k++) {
    const a = k * 2.4 + phase
    const out = right.clone().multiplyScalar(cos(a)).addScaledVector(top,sin(a))
    const side = direction.clone().cross(out)
    const extent = r * (.07 + .32 * Math.sqrt(k / 21) + .047 * rng())
    const height = r * (.31 + .16 * rng() - .085 * k / 21)
    const tip = center.clone().addScaledVector(direction,height).addScaledVector(out,extent)
    const mid = center.clone().lerp(tip,.54).addScaledVector(out,-extent*.12)
    const root = center.clone().addScaledVector(out,extent*.23)
    for (const [p,c,width] of [[root,base,.021],[mid,silk,.014],[tip,ivory,.009]]) {
      const i = put(p.clone().addScaledVector(side,-r*width),c)
      put(p.clone().addScaledVector(side,r*width),c)
      if (p !== root) sakura.quad(i-2,i,i+1,i-1)
    }
    const pollen = rgb(k%4 ? 0xc18733 : 0x984922)
    const peak = put(tip.clone().addScaledVector(direction,.033*r),rgb(0xf7c565))
    put(tip.clone().addScaledVector(side,-.047*r),pollen)
    put(tip.clone().addScaledVector(out,.033*r),pollen)
    put(tip.clone().addScaledVector(side,.047*r),pollen)
    put(tip.clone().addScaledVector(out,-.033*r),pollen)
    sakura.indices.push(peak,peak+1,peak+2, peak,peak+2,peak+3,
      peak,peak+3,peak+4, peak,peak+4,peak+1)
  }
}

// A crimson calyx clasps an overlapping spiral of tightly folded petals.
function bud({sakura,rng}, at, direction, r, detail = true) {
  const side = vec(0,1,0).cross(direction).normalize()
  const up = direction.clone().cross(side)
  const rose = rgb(0x82363f), lip = rgb(0xfaa9b3), sepal = rgb(0x674435)
  const profile = detail ? [[0,.065],[.18,.19],[.43,.27],[.68,.249],[.9,.146],[.984,.061]]
    : [[0,.125],[.39,.297],[.78,.236]]
  const n = detail ? 12 : 5
  const brightness = detail ? 1 : .71 + .54*rng()
  for (let k = 0; k < profile.length; k++) {
    const [t,width] = profile[k]
    for (let j = 0; j < n; j++) {
      const seam = detail && j%3 === 0
      const a = tau*j/n + .85*t
      const radius = width*r*(seam ? .88 : 1)
      const p = at.clone().addScaledVector(direction,.815*r*t)
        .addScaledVector(side,cos(a)*radius).addScaledVector(up,sin(a)*radius)
      const c = rose.clone().lerp(lip,t*(seam ? .43 : 1)).multiplyScalar(brightness)
      if (t < .2 || (k === 2 && seam)) c.lerp(sepal,k ? .77 : 1)
      const index = sakura.point(p.x,p.y,p.z,c,-t,j/n)
      if (k) {
        const next = j === n-1 ? index-n+1 : index+1
        sakura.quad(index-n,next-n,next,index)
      }
    }
  }
  const tip = at.clone().addScaledVector(direction,.815*r)
  const center = sakura.point(tip.x,tip.y,tip.z,lip,-1,.5)
  for (let j = 0; j < n; j++) sakura.indices.push(center-n+j,center-n+(j+1)%n,center)
}

function foreground(art, close, low) {
  // Place the blossom stalks in small umbels. Leg lengths are in metres,
  // measured from the branch, with the individual flowers facing out.
  const open = (p,x,y,z,r,dx,dy) => {
    const tip = p.clone().add(vec(x,y,z))
    const neck = p.clone().lerp(tip,.62).add(vec(0,.012,-.005))
    art.trunk.tube([p,neck,tip],[.004,.003,.007],rgb(0x84423b),5)
    flower(art,tip,r*.91,vec(dx*1.21,dy*1.34-.17,1).normalize(),true)
  }
  const closed = (p,x,y,z,r) => {
    const tilt = vec(x,y,z)
    const tip = p.clone().add(tilt)
    const mid = p.clone().lerp(tip,.56).add(vec(0,.018,-.006))
    const axis = tip.clone().sub(mid).normalize()
    art.trunk.tube([p,mid,tip],[.004,.003,.006],rgb(0x804235),5)
    bud(art,tip,axis,r)
  }
  const left = close.getPoint(.94)
  open(left,-.042,.028,.069,.069,-.57,.38)
  open(left,.066,-.076,.121,.101,.49,-.48)
  closed(left,-.082,-.025,.096,.078)
  const elbow = close.getPoint(.74)
  closed(elbow,.008,.057,.037,.051)
  closed(elbow,.08,.061,.013,.073)

  const middle = close.getPoint(.39)
  open(middle,-.129,-.095,.092,.064,-.88,-.47)
  open(middle,.014,-.094,.156,.11,.32,-.01)
  open(middle,.096,.018,.167,.068,1.17,.37)
  closed(middle,.086,-.171,.083,.078)
  closed(middle,-.123,.001,.068,.078)
  const lower = low.getPoint(.47)
  open(lower,-.055,-.088,.103,.093,.19,-.82)
  open(lower,.121,-.086,.142,.077,.74,-.43)
  closed(lower,.013,-.107,.069,.064)
  closed(lower,.064,-.136,.052,.088)
  closed(lower,.127,.05,.084,.062)

  const right = low.getPoint(.88)
  open(right,-.052,-.012,.138,.055,-.78,-.45)
  open(right,.043,-.053,.071,.082,.78,-.3)
  open(right,.091,.036,.116,.062,.81,.71)
  closed(right,-.056,.046,.073,.075)
  closed(right,.049,-.108,.057,.083)
  closed(right,-.038,-.114,.093,.062)
  closed(right,.121,-.023,.112,.05)
}

function spray(art, p, radius, count, close) {
  const {trunk, rng} = art
  const phase = rng() * tau
  for (let k = 0; k < count; k++) {
    const a = phase + k * 2.396
    const r = radius * (.68 + rng() * .58)
    // Slender pedicels radiate from a common node. The longer ones bow
    // under the open flower, leaving the calyx visible from above.
    const fall = .27 + .75 * rng()
    const dir = vec(.82*cos(a), -.77*fall+.43*sin(a), .7*sin(a)+.63*rng()).normalize()
    const length = radius * (.78 + .64 * rng())
    const tip = p.clone().add(vec(cos(a)*length, .64*length*sin(a)-1.29*fall*radius, (.55*sin(a)+rng())*radius))
    const neck = p.clone().lerp(tip,.68).add(vec(0,r*.34,0))
    trunk.tube([p,neck,tip], [r*.094,r*.071,r*.112], rgb(0x704736), 3)
    if (rng() < (close ? .39 : .37)) {
      bud(art,tip,dir,r,close)
    } else {
      flower(art, tip, r, dir, close)
    }
  }
}

// Split the crown along the two banks. A single local spray is repeated
// with a different orientation, scale and tint at each flowering node.
function placeSpray(art, p, width, height, yaw, tilt, roll, tint) {
  const row = Math.floor(p.z/11)
  const key = p.z < -8 ? 'far' : (p.x < 0 ? 'west' : 'east') + row
  if (!art.sprays.has(key)) art.sprays.set(key, [])
  const rotation = new T.Quaternion().setFromEuler(new T.Euler(-tilt,yaw,roll,'YXZ'))
  const shape = vec(width,height,width*(.81+.16*sin(3*roll)))
  const matrix = new T.Matrix4().compose(p,rotation,shape)
  art.sprays.get(key).push({matrix,tint,position:p})
}

// Bake skylight into the instance colours once, across draw boundaries.
// Sample above each tip towards the opening in the clouds. Inner sprays
// pick up cooler bounce while exposed buds catch warm light.
function shadeSprays(groups) {
  const tips = Array.from(groups).flat()
  const sunward = vec(.16,.73,-.24)
  const sample = vec(0,0,0)
  for (const tip of tips) {
    sample.copy(tip.position).add(sunward)
    let shelter = 0
    for (const other of tips) {
      if (other===tip) continue
      const falloff = 1-sample.distanceToSquared(other.position)/2.25
      if (falloff>0) shelter += falloff*falloff
    }
    const sky = 1/(1+.2*shelter)
    tip.tint.r *= .65+.67*sky
    tip.tint.g *= .67+.67*sky
    tip.tint.b *= .77+.48*sky
  }
}

function floweringTip(art, p, size, n, close = false) {
  const {rng} = art
  for (let k = 0; k < n; k++) {
    const yaw = k * 1.58 + (rng() + rng() - 1) * (close ? .87 : 1.85)
    const w = size * (.77 + .44 * rng())
    const h = w * (.68 + .34 * rng())
    const c = art.peach
      ? rgb(0xf5ded6).lerp(rgb(0xe9afb8),rng() * .71)
      : rgb(0xfff9ec).lerp(rgb(0xffb8bd),rng() * .48)
    c.multiplyScalar(.79 + .45 * rng() + .16 * soft(p.y - 4.2))
    if (art.peach) c.multiplyScalar(1.05)
    if (art.rose) c.multiply(art.rose)
    const roll = rng() * tau
    const tilt = (rng() + rng() - 1) * (close ? .94 : 1.4)
    const spread = close ? .71 : .96
    placeSpray(art,p,w*spread,h*spread,yaw,tilt,roll,c)
  }
}

// Each whorl sits on its own bent cup. Its centre is attached directly
// to the wood, and its irregular lip faces away from the fork.
function whorl(batch, p, normal, radius, tile, roll, light) {
  const turn = new T.Quaternion().setFromUnitVectors(vec(0,0,1),normal)
  const u = tile%2 ? .75 : .25
  const v = tile<2 ? .75 : .25
  const petals = tile===3
  const centre = batch.point(...p.toArray(),rgb(0xffe7ec).multiplyScalar(light*.78),u,v)
  const sides = petals ? 8 : 4
  for (let j=0;j<sides;j++) {
    const a = tau*j/sides+PI*.25
    const edge = 1/max(abs(cos(a)),abs(sin(a)))
    const x = cos(a)*edge, y = sin(a)*edge
    const d = a+roll
    const height = (petals ? .58 : -.53)+.29*sin(3*d+roll)
    const q = vec(cos(d)*edge,sin(d)*.93*edge,height).multiplyScalar(radius).applyQuaternion(turn).add(p)
    const colour = rgb(0xfff9fa).multiplyScalar(light*(1.04+.14*cos(d*2.6)))
    batch.point(...q.toArray(),colour,u+.245*x,v+.245*y)
    batch.indices.push(centre,centre+j+1,centre+(j+1)%sides+1)
  }
  return centre+1
}

function branchlet(group, placements, rng) {
  const batch = new Surface('blossom')
  const flowers = []
  const outline = []
  const stalks = []
  for (let i=0;i<4;i++) {
    const a = i*2.4+.42*rng()
    const rise = .84-.55*i
    const direction = vec(cos(a),rise,sin(a)).normalize()
    const across = vec(-sin(a),0,cos(a))
    const tip = direction.clone().multiplyScalar(.31+.113*rng())
    const stem = rgb(0x5a392d)
    const end = batch.point(...tip.toArray(),stem,.005,.995)
    const up = direction.clone().cross(across)
    for (let j=0;j<3;j++) {
      const phi = tau*j/3
      const q = across.clone().multiplyScalar(.006*cos(phi)).addScaledVector(up,.006*sin(phi))
      batch.point(...q.toArray(),stem,.005,.995)
      const next = end+(j+1)%3+1
      batch.indices.push(end,end+j+1,next)
      stalks.push(end,end+j+1,next)
    }
    for (let j=0;j<3;j++) {
      const facing = direction.clone().multiplyScalar(.3+j*.37)
        .addScaledVector(across,j===0?-.99:j===1?.85:rng()-.5)
        .addScaledVector(up,1.4*rng()-.7).normalize()
      const base = tip.clone().multiplyScalar([.27,.66,1][j])
      const r = [.168,.209,.157][j]*(.88+.23*rng())
      const rim = whorl(batch,base,facing,r,[1,0,2][j],rng()*tau,.81+.126*j+.12*rng())
      // The distant silhouette needs only the four corners of each cup.
      outline.push(rim,rim+1,rim+2,rim,rim+2,rim+3)
      if (j>0) flowers.push({base,normal:facing.clone().addScaledVector(up,.75).normalize()})
    }
  }
  const core = batch.indices.length
  // Tuck single curved flowers between the umbels. Their support remains
  // visible at distance, so a change in detail never opens a gap.
  for (const {base,normal} of flowers) {
    whorl(batch,base,normal,.046+.022*rng(),3,rng()*tau,1.21)
  }
  const full = batch.indices.length
  batch.indices.push(...outline,...stalks)
  // Keep the shape, tint and orientation of every flowering tip across
  // the lake. At this size use three crossing sprays for the twelve cups.
  const distant = batch.indices.length
  const axes = [vec(1,0,0),vec(0,1,0),vec(0,0,1)]
  for (let i=0;i<3;i++) {
    const centre = axes[i].clone().multiplyScalar(.055)
    const start = batch.indices.length
    const rim = whorl(batch,centre,axes[i],.364,i,2.4*i,1.04)
    batch.indices.length = start
    batch.indices.push(rim,rim+1,rim+2,rim,rim+2,rim+3)
  }
  const mesh = batch.mesh(group,placements.length)
  mesh.userData.distant = distant
  mesh.userData.outline = outline.length
  mesh.userData.full = full
  mesh.userData.core = core
  placements.forEach(({matrix,tint},i)=>{
    mesh.setMatrixAt(i,matrix)
    mesh.setColorAt(i,tint)
  })
}

function twig(art, points, radius, tip) {
  const curve = new T.CatmullRomCurve3(points)
  const line = curve.getPoints((points.length - 1) * 3)
  const radii = line.map((_,i) => tip + (radius - tip) * (1 - i / (line.length - 1)) ** 1.36)
  art.trunk.tube(line,radii,rgb(0x59362f),5)
}

// Stagger the lateral shoots along the stem. A few bend back through the
// canopy while the newest growth hangs down below last winter's wood.
function crown(art, start, reach, size) {
  const {rng} = art
  const mid = start.clone().lerp(reach,.51).add(vec(.091,.12,-.06))
  const stem = new T.CatmullRomCurve3([start,mid,reach])
  twig(art,[start,mid,reach],.026,.004)
  floweringTip(art,reach,size,1,true)
  for (let i = 0; i < 4; i++) {
    const t = .3 + .16 * i
    const fork = stem.getPoint(t)
    const side = (i%2 ? 1 : -1) * (.23 + .45 * rng())
    const tip = stem.getPoint(t + .2).add(vec(side,.88*rng()-.43,rng()-.5))
    const bend = fork.clone().lerp(tip,.57).add(vec(.032,.064,.011))
    twig(art,[fork,bend,tip],.011,.001)
    floweringTip(art,tip,size*(.75+.33*rng()),1,true)
  }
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
  // Pin the original flower composition independently of the snow tessellation.
  art.rng = seed(1760437472)
  const close = drawWood(art, framework.near, 9, 4, 0)
  const low = drawWood(art, framework.spray, 10, 4, 0)
  foreground(art,close,low)
  // Deeper blossoms droop below the lit bough. Keep the tip and the
  // opening above the pagoda clear when seen from the first bend.
  art.rng = seed(84029)
  for (const [name, index, dx, dy, dz, r] of [
    ['bough', 5, .09,-.23, .29,.059], ['bough', 6,.39,-.16, .05,.051],
    ['front', 5,-.14,-.28, .04,.059], ['front', 8,.18,-.15, .11,.053],
    ['bough', 8, .37,-.13,-.08,.052], ['bough', 9,.47, .06,-.26,.05]
  ]) {
    const p = vec(...framework[name][index])
    const elbow = p.clone().add(vec(dx*.47, dy*.37+.027, dz*.62))
    const tip = p.clone().add(vec(dx,dy,dz))
    twig(art,[p,elbow,tip],.012,.003)
    spray(art,elbow,r*.86,3,false)
    spray(art,tip,r,5,false)
  }
  art.rng = seed(7038758)
  const {rng} = art
  // The two tips form a single open fan over the path, short of the tower.
  const sprigs = [
    ['front',3,.18,-.16,-.35], ['front',6,-.44,-.23,-.54],
    ['front',7,.31,-.29,-.21], ['front',9,.31,-.21,-.12],
    ['bough',3,.18,.27,.18], ['bough',4,.39,.29,.24],
    ['bough',7,.43,-.18,-.14], ['bough',8,.19,.32,.18]
  ]
  for (const [name, index, dx, dy, dz] of sprigs) {
    const base = vec(...framework[name][index])
    const line = [base]
    for (let j = 1; j <= 6; j++) {
      const u = j / 6
      const p = base.clone().add(vec(dx * u + .031 * rng(), dy * u + .052 * sin(u * 5.7) + .029 * rng(), dz * u))
      line.push(p)
      if (j === 2 || j === 4) {
        const tip = p.clone().add(vec(.19*dx + .39*(rng()-.5), .16*dy + .34*(rng()-.5), .21*dz + .26*(rng()-.5)))
        const mid = p.clone().lerp(tip,.43).add(vec(0,.026,.012))
        twig(art,[p,mid,tip],.0084,.0021)
        spray(art, tip, .035 + rng() * .016, 2 + Math.floor(3 * rng()), false)
        if (rng() < .56) spray(art, mid, .026 + rng() * .012, 2, false)
      }
      if (j === 3 || j === 6) spray(art, p, .038 + rng() * .015, 3, false)
    }
    twig(art,line,.017,.003)
  }
  for (const name of ['bough','front']) {
    const line = framework[name]
    const tip = vec(...line.at(-1))
    const joint = tip.clone().lerp(vec(...line.at(-2)),.63)
    spray(art,joint,.035,3,false)
    spray(art,tip,.048,4,true)
  }
  // Taper the two leaders beyond the snow-covered boughs. Their crowns
  // are exposed when the viewer walks below the tree and looks upwards.
  const leaders = [
    [framework.trunk.at(-1),[-14.15,8.14,27.95,.091],[-13.57,8.34,27.65,.068],
      [-13.07,8.73,27.51,.051],[-12.32,8.81,27.72,.025],[-11.87,9.07,27.65,.005]],
    [framework.left.at(-1),[-19.28,6.74,28.4,.104],[-19.81,6.91,28.46,.082],
      [-20.29,7.23,28.21,.056],[-20.87,7.43,28.13,.031],[-21.31,7.58,28.28,.004]]
  ]
  for (const leader of leaders) {
    drawWood(art,leader,13,3,.097)
    for (let i = 0; i < leader.length; i++) {
      const start = vec(...leader[i])
      const tip = start.clone().add(vec(1.68*rng()-.83,.19+rng(),i%2 ? -.84 : .91))
      crown(art,start,tip,.91+rng()*.28)
    }
  }
  for (const name of ['trunk','left']) {
    const line = framework[name]
    for (let i = 1; i < line.length; i++) {
      const start = vec(...line[i])
      if (start.y < 6.5 || rng() < .41) continue
      const tip = start.clone().add(vec(rng()*1.37-.8,rng()*1.35-.36,-.74-rng()*1.27))
      crown(art,start,tip,.67+rng()*.29)
    }
  }
  // Back sprays soften the silhouette without covering the close umbels.
  for (const [key,from,x,y,z] of [
    ['left',2,-18.9,5.21,25.07], ['trunk',9,-17.65,4.48,24.71]
  ]) {
    const start = vec(...framework[key][from])
    const tip = vec(x,y,z)
    const fork = start.clone().lerp(tip,.56).add(vec(.11,.18,-.03))
    twig(art,[start,fork,tip],.047,.009)
    crown(art,fork,tip,1.12)
  }
}

// A few low, twisting limbs emerge from the lit side of the canopy.
// Keep their own seed so they cannot move the trees or their snow.
function outerBranch(art, stem, scale, angle) {
  const {trunk}=art
  const rng=seed(Math.floor((stem.z+26)*31039))
  const reach=scale*(1.48+.68*rng())
  const arc=offset(stem,angle-.31,.34*reach,.53*scale)
  const fork=offset(stem,angle,.62*reach,.59*scale)
  const bend=offset(fork,angle+.29,.16*reach,.24*scale)
  const end=offset(stem,angle+.17,reach,(.69+.48*rng())*scale)
  const wood=rgb(0x50352e)
  trunk.tube([stem,arc,fork,bend,end],[.104,.083,.054,.031,.009].map(r=>r*scale),wood,7)
  for(const [i,p] of [arc,fork,bend,end].entries()){
    const a=angle+(i%2?.85:-.92)+.53*rng()
    const joint=offset(p,a-.32,scale*.48,scale*(.18+.34*rng()))
    const tip=offset(joint,a,scale*(.37+.28*rng()),scale*(rng()-.59)*.58)
    trunk.tube([p,joint,tip],[.026,.017,.005],wood,5)
    for(let j=0;j<3;j++){
      const bud=offset(tip,a+j*2.1,.27*scale,(rng()-.54)*.45*scale)
      trunk.tube([tip,bud],[.009,.003],wood,4)
      placeSpray(art,bud,(.61+rng()*.34)*scale,.57*scale,a+j*.81,.32*rng(),rng()*tau,rgb(0xffebf2))
    }
  }
}

function orchardTree(art, x, z, scale, turn, quality, spread = 0) {
  const {rng, trunk, trunks} = art
  const y = shore(x, z)
  if (y < .68) return
  trunks.push([x, z, .34 * scale])
  // Keep new buds independent of the wood so their density never changes
  // the direction of the next fork or the snow on a neighbouring trunk.
  const buds = {sprays:art.sprays,rng:seed(Math.floor((z+26)*48157))}
  const p = vec(x, y - .12, z)
  const limb = (u, dy, a = turn) => offset(p, a, scale * u, scale * dy)
  const bend = sin(x * .87 - z * .94)
  const twist = cos(x * .51 + z * 1.33)
  const points = [p, limb(.128 * bend,.34), limb(.27 * bend,.72), limb(.42 * bend,1.08),
    limb(.46 * bend + .12,1.38,turn+.36*twist), limb(.37 * bend + .32,1.73),
    limb(.38 * bend + .69,2.01,turn+.24*twist), limb(.96+.37*bend,2.38),
    limb(1.08+.29*bend,2.83+.29*twist,turn+.15*twist)]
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
      for (const side of [-1,1]) {
        const tip = offset(root,turn + .64 * side,.51 + .79 * rng(),.89 * rng() - .38)
        const mid = root.clone().lerp(tip,.63).add(vec(0,.13,-.02))
        twig(art,[root,mid,tip],.026,.003)
        floweringTip(art,tip,1.02 + rng() * .39,1)
        floweringTip(buds,mid,.89,1)
      }
    }
  }
  const base = points.map((q, j) => [...q.toArray(), scale * [.36,.285,.244,.215,.229,.181,.144,.092,.056][j]])
  drawWood(art, base, quality ? 14 : 9, quality ? 2 : 1, .082, true)
  if (quality && x < 0 && z > 8) outerBranch(art,points[5],scale,turn+.7*twist)
  // Short laterals keep the blossom in distinct clouds on each main fork.
  for (const [i,node] of [4,5,7,8].entries()) {
    const a = turn + i * 2.38 + rng() * .4
    const start = points[node]
    const length = scale * (1.02 + rng() * .93 + .17 * twist)
    const rise = scale * (.74 + rng() * 1.03 - .23 * twist)
    const elbow = offset(start, a - .29 * bend, length * .34, rise * (.54 + .17 * cos(a)))
    const end = offset(start, a, length, rise)
    const branch = [start, elbow, offset(start, a - .2 * twist, length * .64, rise * .71), end]
    drawWood(art, branch.map((q, j) => [...q.toArray(), scale * [.126,.09,.071,.031][j]]),
      quality ? 9 : 6, quality ? 2 : 1, quality ? .052 : 0, true)
    if (quality && x < 0 && i % 2 === 0) {
      // Low fine limbs cross the main forks, with room for sky beneath
      // the high canopy. The smaller side shoots end in the flower mass.
      const side = a - 1.43
      const spur = offset(elbow,side,.82 * scale,(.56 + .17*sin(a))*scale)
      const joint = elbow.clone().lerp(spur,.46).add(vec(.093,.064,-.12))
      const knee = offset(spur,side+.34,.32*scale,.13*scale)
      trunk.tube([elbow,joint,spur,knee],[.052,.036,.023,.008].map(r => scale*r),rgb(0x4c3030),5)
      for (const sign of [-1,1]) {
        const root = sign > 0 ? joint : spur
        const tip = offset(knee,side+.87*sign,.57*scale,(.42+.19*sign)*scale)
        const mid = root.clone().lerp(tip,.58).add(vec(.06*sign,.13,-.09))
        trunk.tube([root,mid,tip],[.019*scale,.014*scale,.003],rgb(0x623638),4)
        const tint = rgb(0xffe4ec).multiplyScalar(.91+.1*sin(i+side))
        placeSpray(art,tip,.65*scale,.54*scale,.63*sin(a*2),.62*sign,side,tint)
      }
    }
    for (let j = 0; j < 4; j++) {
      const b = a + (j - 1.5) * .89 + rng() * .34
      const fork = j % 3 === 0 ? branch[2] : end
      const tip = offset(fork, b, (.44 + rng() * .66) * scale, scale * (.14 + rng() * .67))
      const mid = fork.clone().lerp(tip, .47).add(vec(.09, -.15, .072))
      trunk.tube([fork, mid, tip], [.047 * scale,.027 * scale,.007], rgb(0x4b3231), 5)
      if (rng() < .43) floweringTip(art, mid, scale * 1.03, 1)
      if (quality && x < 0) floweringTip(buds,tip,scale * 1.29,1)
      for (let k = 0; k < 3; k++) {
        const twig = offset(tip, b + k * 2.12, (.23 + .34 * rng()) * scale, (.63 * rng() - .24) * scale)
        trunk.tube([tip, twig], [.018 * scale,.003], rgb(0x543635), 4)
        floweringTip(art, twig, scale * (.86 + rng() * .43), 1)
      }
    }
  }
}

// Seed small three-dimensional clusters at the peach corollas. The same
// flower atlas, shading and view-dependent geometry serve both shores.
export function blossomTips(group,pink,added=[],rose){
  const art={sprays:new Map(),rng:seed(987641),peach:true,rose}
  const p=vec(0,0,0)
  const bands=new Map()
  function addTip(point,size){
    const band=rose?Math.floor(point.x/18)*10+Math.floor(-point.z/21):Math.floor(-point.z/34)*2+Number(point.x>0)
    if(!bands.has(band))bands.set(band,new Map())
    art.sprays=bands.get(band)
    floweringTip(art,point,size*1.55,1)
  }
  for(let i=0;i<pink.uv.length;i+=2){
    if(pink.uv[i]!==.028 || art.rng()>(rose?.69:.55))continue
    p.fromArray(pink.positions,i*1.5)
    addTip(p.clone(),(rose?.81:.59)+.47*art.rng())
  }
  for(const {point,size} of added)addTip(point,size)
  for(const sprays of bands.values()){
    shadeSprays(sprays.values())
    for(const placements of sprays.values())branchlet(group,placements,art.rng)
  }
}

export function cherryBanks(art,group) {
  art.sprays = new Map()
  ancientTree(art)
  art.rng = seed(7831321)
  // Leave gaps between the bends in the west footpath. On the opposite
  // bank the garden tree leans away from the round doorway and its eaves.
  const line = [
    [-21.08,20.54,.84,2.76], [-21.94,10.36,.92,.13,true],
    [-20.92,6.37,.78,-.53], [-18.23,-1.63,.71,-.26], [-13.75,-7.28,.55,.2],
    [21.28,.93,.87,.26], [19.7,-10,.71,2.04]
  ]
  for (const [x,z,scale,turn,spread] of line) orchardTree(art,x,z,scale,turn,true,spread)
  const rng = seed(285631)
  for (let z = 7.75; z <= 37; z += 5.4) {
    const x = art.bankX(z,1) + 3.22 + rng()
    orchardTree(art,x,z,.81+.32*rng(),rng()*tau,false)
  }
  for (let x = -11; x < 26; x += 5.3) {
    orchardTree(art, x, art.bank(x) + 1.98, .86 + .31 * rng(), rng() * tau, false)
  }
  shadeSprays(art.sprays.values())
  const variation = seed(7129)
  for (const placements of art.sprays.values()) branchlet(group,placements,variation)
}
