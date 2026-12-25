import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {vec, rgb, tau, seed} from './sculpt.js'
import {soft} from './ground.js'
import {shore, bank, bankX, pathX, insideWidth, pondDistance} from './lake-ground.js'

const {cos, sin, min, max, abs, pow} = Math

// The older west-bank flags extend farther under the trees. Their inner
// ends have worn away at the low points where the meltwater collects.
const oldLane = z => soft((z - 4) / 9) * soft((36 - z) / 5)
const pools = [
  [17.83,18.43,.57,-.69], [20.24,20.82,.41,.37], [22.22,22.81,.61,.81],
  [24.32,25.17,.73,-.91], [26.24,26.98,.7,.86], [27.96,28.78,.9,-.38], [30.21,30.9,.55,.71]
]

function groundSnow({snow, rng}) {
  // Only triangulate land and the submerged ledge immediately round it.
  const dx = .245, dz = .258
  let previous = []
  for (let k = 0; k <= 245; k++) {
    const row = []
    for (let j = 0; j <= 246; j++) {
      const x = -26 + j * dx, z = -15.5 + k * dz
      const d = pondDistance(x, z)
      if (d > 1.13) continue
      // Pull back only the lip above the revetment. The old ground plane
      // ran all the way over the stones and hid their bare upper faces.
      const notch = .045 * sin(z * 4.6 + x) + .032 * sin(x * 10 - z * 9.2)
      const inset = soft((d + .31 + notch) / .36) * soft(abs(z) - 1.9)
      const y = shore(x, z) - .29 * inset
      const edge = abs(x) - pathX(z, Math.sign(x))
      const ditch = min(abs(edge), abs(z - bank(x)), abs(z) + max(0, 11.9 - abs(x)))
      const west = x < 0 ? oldLane(z) : 0
      const verge = 1 - soft((edge - 1.32 + .116 * sin(z * 4.7) + .068 * cos(9.8 * z)) / .46)
      const eroded = west * verge * soft((edge + .98) / .39)
      const tread = max(eroded, 1 - (ditch / .86) ** 2, 0)
      const c = rgb(0x615957).lerp(rgb(0xf8f6fc), min(1, max(0, (y - .46) * 2.4)))
      const depth = .021 * cos(x * 7.7 - z * 6.9) + .023 * rng()
      c.multiplyScalar((.933 + .062 * rng() + depth) * (1 - (.64+.25*west) * tread))
      const bed = min(y, .802 + .017 * sin(.93 * z))
      const id = snow.point(x, y + (bed - y) * eroded - .038 * tread + depth * (1 - tread), z, c, x * .68, z * .68)
      row[j] = id
      if (previous[j - 1] != null && previous[j] != null && row[j - 1] != null) {
        snow.quad(previous[j - 1], row[j - 1], id, previous[j])
      }
    }
    previous = row
  }
}

function paving(art) {
  const {snowWalk, rng} = art
  const shades = [0x9b9289,0x938a82,0x8a8583,0xaaa197,0xa49f97,0x878485]
  // Follow a shared broken joint across adjoining courses. The individual
  // chips below then open small dark gaps without intersecting their neighbour.
  function joint(z,u) {
    return oldLane(z) * (.119 * u * sin(z * 3.74) + .067 * sin(u * 5 + z * 8.45)
      + .037 * cos(11 * u - z * 6.58) + .026 * sin(25 * u + z * 3.6))
  }
  // Negative V identifies the shallow, level water between the stones. It
  // shares the path batch so this adds neither a render pass nor a draw call.
  function meltwater(from,to) {
    const level = .883 + .017 * sin(.93 * (from + to) * .5)
    for (let i=0;i<=4;i++) {
      const z = from - .24 + (to - from + .48) * i / 4
      for (const u of [-1.83,.32]) {
        const id = snowWalk.point(-pathX(z,-1)+u,level,z,rgb(0x433c32),u,-1)
        if (i && u>0) snowWalk.quad(id-3,id-1,id,id-2)
      }
    }
  }
  function chippedEdges(columns) {
    const rim = []
    for (const direction of [1,-1]) {
      for(let j=0;j<=columns;j++) {
        const u = direction*(1.91*j/columns-.955)
        rim.push([u,direction>0?0:1])
      }
      for(let j=1;j<=7;j++) rim.push([direction,.5+direction*(j/8-.5)])
    }
    return rim
  }
  // Each slab is fitted to the next cross-section of the winding path.
  // Random chips in the arrises catch light from the low winter sun.
  function flags(from, to, curve, width, west = false) {
    for (let a = from; a < to - .04;) {
      const pool = west && pools.find(([start]) => start >= a)
      const broken = pool && pool[0] === a
      let b = min(to, a + .455 + .43 * rng())
      if (broken) {
        b = pool[1]
        meltwater(a,b)
      } else if (pool && b > pool[0] - .37) b = pool[0]
      const age = west ? oldLane((a+b)*.5) : 0
      const half = width * (.88 + .12 * rng())
      const split = age>.75 && !broken && sin(a*11.6)>.43
      const points = age>.63 ? chippedEdges(split||broken?12:21) : [[-.91,0],[-.56,0],[-.24,0],[.12,0],[.46,0],[.76,0],[.93,0],[1,.16],
        [1,.65],[.99,.87],[.924,1],[.66,1],[.21,1],[-.2,1],[-.53,1],[-.94,1],[-1,.87],[-1,.42],[-1,.14]]
      if(split) {
        slab(-1)
        slab(1)
      } else slab(0)
      a = b

      function slab(side) {
        const c = rgb(shades[Math.floor(shades.length * rng())])
        const tilt = (rng()-.5) * (.028 + age*.023)
        const seedHeight = .029 + rng() * (.015 + age*.009)
        const shape = points.map(([u,v]) => [
          u + (.047 + age * .026) * (rng() - .5),
          v + (.026 + age * .052) * (rng() - .5)
        ])
        function vertex(u, v, dy, shade) {
          let s = u
          if (broken) {
            const cut = pool[2] * (.83 + .24*sin(v*Math.PI) + pool[3]*(v-.5) + .115*sin(15*v-a))
            s += .5 * (1 - u) * cut
          } else if (side) {
            const fault = .31*cos(6.3*a)+.36*(v-.5)*sin(a*10)+.055*sin(9*v+a)+.033*cos(24*v-a)
            s = .5 * (u + side) + .5 * (1 - side*u) * (fault + side*.016)
          }
          const shift = (v - .5) * age * .053 * cos(a * 8)
          const lateral = half*s - age*.397*(1-s) + shift
          const seam = west ? joint(a,s)*(1-v) + joint(b,s)*v : 0
          const [x,z] = curve(a + .015 + (b - a - .03) * v + seam, lateral)
          const height = .887 + .017 * sin(.93 * z) + tilt * u
          const y = abs(z) < 1.36 ? .927 : height + seedHeight
          const striation = .0035 * sin(7.7 * x - z * 12) + .0028 * cos(x * 19 + 15.1 * z)
          const top = y + dy + striation + age*(.009*sin(x*13 + z*5.4)+.004*cos(x*27-z*18))
          const rim = 1 - age*.23*soft((abs(u)-.87)/.13)
          return snowWalk.point(x, top, z, c.clone().multiplyScalar(shade*rim), s, v)
        }
        const centre = vertex(0,.5,.007,1.038)
        const n = shape.length
        let last
        const profile = [[.73,.004,1.04],[.942,.001,.97],[.989,-.018,.66],[1,-.052,.32],[1,-.123,.21]]
        for (const [shrink,dy,shade] of profile) {
          const start = snowWalk.positions.length / 3
          for (const [u,v] of shape) {
            const cleft = rng() < .11 + age*.075 ? .011 + age * .014 : 0
            const bevel = shrink - cleft
            vertex(u * bevel,.5 + bevel * (v - .5),dy + .009 * (rng() - .5) - cleft,shade * (.9 + .19 * rng()))
          }
          for (let j = 0; j < n; j++) {
            const k = (j + 1) % n
            if (last == null) snowWalk.indices.push(centre, start + k, start + j)
            else snowWalk.quad(last + j, last + k, start + k, start + j)
          }
          last = start
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    flags(-10.75, bank(side * bankX(41, side)), (z,u) => [side * pathX(z, side) + u, z], .858, side < 0)
    const dx = pathX(0, side)
    flags(side < 0 ? -dx + .65 : 12, side < 0 ? -12 : dx - .65, (x,u) => [x,-u], 1.28)
  }
  flags(-bankX(41) + .7, bankX(41, 1) - .61, (x,u) => [x, bank(x) - u], .87)
}

const melt = new SimplexNoise({random:seed(227019)})
// The same rings describe the stone and the snow immediately above it.
// Each profile goes from the submerged foot up over the shoulder to the crown.
const closeProfile = [
  [.76,-1], [1,-.19], [.98,.26], [.97,.43], [.946,.56], [.92,.65],
  [.89,.73], [.844,.807], [.769,.882], [.657,.931], [.506,.964], [.312,.985], [.146,.996]
]
const farProfile = [[.76,-1], [1,-.19], [.98,.26], [.95,.53], [.89,.73], [.766,.85], [.49,.94]]

function boulder({drift, stones, rng}, x, y, z, w, h, d, near) {
  const close = near && z > 15 && z < 37
  const count = close ? (h > .48 ? 34 : 24) : near ? 15 : 9
  const profile = close ? closeProfile : farProfile
  const phase = rng() * tau
  const slate = rgb(0x433f39).lerp(rgb(0x918a7e), rng() * .68)
  const moss = rgb(0x57592f)
  const powder = rgb(0xf9f7fd)
  const tilt = (rng() - .5) * .36
  const pitch = (rng() - .5) * .29
  const ridge = .042 + .067 * rng()
  const corners = .64 + .35 * rng()
  const lakeward = x < 0 ? 1 : -1
  const exposure = phase + .65 * sin(z)
  const halfBuried = y < .16
  // The stones above the waterline catch snow on their broad shoulders.
  // Leave the windward faces and the half-submerged stones more exposed.
  const blanket = .718 + .44 * rng() - (halfBuried ? .26 : .012)
  const width = min(.143, .047 + .15 * h)
  const scale = .77 + .4 * rng()
  const sides = []
  for (let j = 0; j < count; j++) {
    const a = phase + j * tau / count
    const shape = n => Math.sign(n) * pow(abs(n), corners)
    const radius = .94 + .09 * cos(3 * a + phase) + .076 * sin(5 * a + phase) + .065 * rng()
    sides.push([shape(cos(a)) * radius, shape(sin(a)) * radius, a])
  }

  // The snow line crawls down sheltered cracks, thins over ridges and
  // disappears entirely where the lake wind rakes across the exposed side.
  function vertex(side, radius, level) {
    const [sx, sz, a] = side
    const edge = radius * (1 + .052 * sin(a * 4 + level * 3))
    const u = sx * edge, v = sz * edge
    const px = x + w * (u + tilt * level)
    const pz = z + d * (v + pitch * level)
    const rough = melt.noise3d(px * 3.8, level * 1.72, pz * 3.8)
    const wear = ridge * sin(a * 3 + level) * edge + .044 * rough
    const py = y + h * (level + tilt * u + pitch * v + wear)
    const lichen = max(0, .39 + rough * .53 - level * .38)
    const stoneColor = slate.clone().lerp(moss, lichen).multiplyScalar((.78 + .29 * level) * (1 + rough * .35))
    const stone = stones.point(px, py, pz, stoneColor)
    if (level < .25) return {stone}

    const shoulder = soft((1 - level) / .26)
    const open = .28 * lakeward * u + .33 * (u * cos(exposure) + v * sin(exposure))
    const hollow = melt.noise3d(px * 1.67, py * 2.1, pz * 1.67)
    const crumb = melt.noise3d(px * 9.4, py * 9.4, pz * 9.4)
    const bite = soft((hollow - .095) * 2.04)
    const driftHeight = blanket - (1 - level) * 2.36 - open - .55 * bite
      + .12 * hollow - .15 * rough + .054 * crumb + .096 * sin(6 * a + phase) * edge
    const depth = level < .3 ? -.035 : width * max(-.36, driftHeight * scale)
    const flex = width * (.32 + .17 * shoulder)
    const overhang = depth * shoulder * .94
    const sag = max(0, depth) * shoulder * (.51 + .22 * crumb)
    const tint = powder.clone().multiplyScalar(.69 + .32 * soft(depth / .086) + .035 * crumb)
    // Thick powder bridges the nicks in the rock rather than copying them.
    const soften = soft(depth / .076) * (wear * h * .82 + .13 * depth)
    const snow = drift.point(px + sx * overhang, py + depth * (1 - .61 * shoulder) - sag - soften,
      pz + sz * overhang, tint, Math.round(depth * 1000) / 1000, Math.round(flex * 1000) / 1000)
    return {stone, snow, depth}
  }

  let previous
  for (const [radius,level] of profile) {
    const row = sides.map(side => vertex(side,radius,level))
    if (previous) {
      for (let j = 0; j < count; j++) {
        const k = (j + 1) % count
        stones.quad(previous[j].stone, row[j].stone, row[k].stone, previous[k].stone)
        // A patch buried at all four corners stays under the stone
        // for every player. Omit its colour and shadow draws.
        if (previous[j].snow != null &&
            max(previous[j].depth,previous[k].depth,row[j].depth,row[k].depth) > 0) {
          drift.quad(previous[j].snow, row[j].snow, row[k].snow, previous[k].snow)
        }
      }
    }
    previous = row
  }
  const centre = vertex(sides[0], 0, 1)
  for (let j = 0; j < count; j++) {
    const next = previous[(j + 1) % count]
    stones.indices.push(previous[j].stone, centre.stone, next.stone)
    if (max(previous[j].depth,centre.depth,next.depth) > 0) {
      drift.indices.push(previous[j].snow, centre.snow, next.snow)
    }
  }
}

function shrubs(art, x, z, size, branches) {
  const {trunk, snow, litter, rng} = art
  const centre = vec(x, shore(x,z) - .057, z)
  for (let k = 0; k < branches; k++) {
    const a = k * 2.399
    const radius = (.19 + rng() * .48) * size
    const point = (r, y) => centre.clone().add(vec(radius * r * cos(a), y * size, radius * r * sin(a)))
    const mid = point(.37, .34)
    const tip = point(1, .42 + rng() * .79)
    trunk.tube([centre, mid, tip], [.013,.009,.003], rgb(0x67462c), 4)
    for (let j = 0; j < 6; j++) {
      const p = mid.clone().lerp(tip, j / 6)
      const u = a + j * 2.21
      const end = p.clone().add(vec(.12 * sin(u),.064,.12 * cos(u)).multiplyScalar(size))
      const c = rgb(rng() < .45 ? 0xb69552 : 0x606139)
      const right = vec(.037 * cos(u), .012, -.037 * sin(u)).multiplyScalar(size)
      const q = end.clone().lerp(p, .48)
      litter.face([p, q.clone().add(right), end, q.clone().sub(right)].map(v => v.toArray()),c)
      if (rng() < .22) {
        const r = size * (.026 + rng() * .04)
        snow.tube([q, q.clone().add(vec(0,.041,0)), q.clone().add(vec(0,.059,0))],
          [r * .67,r,.002],rgb(0xf7f3fa),5)
      }
    }
  }
}

function revetment(art) {
  const {rng} = art
  for (const side of [-1,1]) {
    const extent = side === 1 ? 13.67 : 16.32
    for (let dx = 11.96; dx < extent; dx += .66 + .19 * rng()) {
      const z = side < 0 ? 2.14 + .18 * rng() : 3.8 + .93 * (dx - 11.96)
      const w = .46 + .17 * rng(), h = .62 + .17 * rng()
      boulder(art,dx * side,.243,z,w,h,.44 + .2 * rng(),true)
      boulder(art,(dx+.29)*side,.094,z + .39,.31,.26 + .19 * rng(),.39,true)
      if (side > 0) {
        boulder(art,dx + .38,.79,z - .37,.55,.58 + .31 * rng(),.53,true)
        shrubs(art,dx + .4,z - .85,.73,9)
      }
    }
  }
  for (const side of [-1,1]) {
    for (let z = -12; z < 37;) {
      const next = .58 + rng() * .62
      const x = side * (bankX(z, side) - insideWidth(z, side) - .09)
      if (abs(z) > 2.05 && abs(pondDistance(x, z)) < .52) {
        boulder(art,x,.24,z,.36 + .26 * rng(),.55 + .18 * rng(),next * .65,side < 0)
        if (rng() < .66) {
          boulder(art,x - side * (.41 + .26 * rng()),.02,z + .14,.23 + rng() * .34,
            .22 + rng() * .31,.38,side < 0)
        }
      }
      z += next
    }
    for (let z = -11; z <= 36; z += 1.02) {
      const x = side * (bankX(z, side) + 4.52)
      boulder(art,x,shore(x,z) - .12,z,.75,rng() * .54 + .3,.84,false)
    }
  }
  // A few outliers break up the line of the coping stones.
  for (const [x,z,w] of [[-13.53,24.88,.55],[-14.97,20.31,.46],[-16.26,16.9,.51],[-14.22,26.94,.37]]) {
    boulder(art,x,.057,z,w,w * .68,w * .72,true)
  }
  for (const [x,z] of [[-18.34,26.63],[-18.55,25],[-18.09,24.48],[-17.77,27.32],
    [-20,20.2],[-21.62,16.86],[-20.3,7.33],[-19.44,4.21],[12.77,1.92],[13.61,2.5],
    [14.82,3.36],[15.37,3.67],[14.12,.95],[13.3,-1.75],[12.59,-5.89]]) {
    if (shore(x,z) < .52) continue
    const s = .49 + rng() * .56
    shrubs(art,x,z,s,13)
    for (let j = 0; j < 4; j++) {
      const a = 2.4 * j
      const px = x + .61 * cos(a), pz = z + .49 * sin(a)
      boulder(art,px,shore(px,pz) - .1,pz,.19 + .21 * rng(),.17 + .32 * rng(),.32,true)
    }
  }
  for (let i = 0; i < 79; i++) {
    const z = rng() * 35 - 6
    const x = -bankX(z) - 1.04 - rng() * 3.18
    const y = shore(x,z)
    if (abs(z) < 1.56 || y < .54) continue
    for (let j = 0; j < 23; j++) {
      const a = j * 2.4
      const h = .06 + .21 * rng()
      const p = vec(x + .079 * cos(a), y - .034, z + .079 * sin(a))
      const q = p.clone().add(vec(.21 * cos(a),h,.21 * sin(a)))
      const c = rgb(rng() < .5 ? 0xb69864 : 0x795e40)
      const id = art.litter.point(...p.toArray(),c)
      art.litter.point(p.x + .009,p.y,p.z + .006,c)
      art.litter.point(...q.toArray(),c)
      art.litter.indices.push(id,id + 1,id + 2)
    }
  }
}

function windfall({litter, rng}) {
  const petal = (x,y,z,r,floating) => {
    const a = rng() * tau
    const c = rgb(0xb97676).lerp(rgb(0xffddd6), rng())
    const cup = r * (floating ? .061 + .105 * rng() : .14 + .43 * rng())
    const centre = litter.point(x,y,z,c.clone().multiplyScalar(.65),x,z)
    const n = r > .045 ? 10 : 7
    for (let j = 0; j < n; j++) {
      const t = tau * j / n
      const u = r * (j ? cos(t) : .86), v = r * sin(t) * (.562 + .238 * cos(t))
      const py = y + cup * (sin(t) ** 2 + .34 * cos(t))
      const colour = c.clone().multiplyScalar(.94 + .19*sin(t) + .161*cos(t))
      litter.point(x + cos(a) * u - sin(a) * v,py,z + cos(a) * v + sin(a) * u,colour,x,z)
      litter.indices.push(centre,centre + (j + 1) % n + 1,centre + j + 1)
    }
  }
  for (let i = 0; i < 536; i++) {
    const floating = i < 410
    const z = 31 - pow(rng(), 1.74) * 29
    const offset = floating ? 1.75 + rng() ** 2 * 3.83 : -1.82 + .19 * sin(z * 1.15) + (rng() - .5) * .54
    const x = -bankX(z) + offset
    if (floating && pondDistance(x,z) < .48) continue
    const y = floating ? .004 : max(shore(x,z) + .031,.945 + .016 * sin(z * .93))
    const r = floating ? .023 + .043 * rng() : .011 + .021 * rng()
    petal(x,y,z,r,floating)
  }
  for (const [x,z] of [[-13.47,22.67],[-13.45,25.26],[-11.41,21.93],[-11.66,25.73],
    [-13.25,19.74],[-10.35,16.54],[-12.5,14.08],[-11.7,23.71],[-13.14,21.75]]) {
    for (let j = 0; j < 4; j++) {
      petal(x + .43 * (rng() - .5),.005,z + .67 * (rng() - .5),.051 + .056 * rng(),true)
    }
  }
  // Wind gathers blossom into broken, narrowing fans just off the rocks.
  for(let i=0;i<35;i++){
    const t=rng()
    const baseZ=14.9+12.6*t
    const baseX=-bankX(baseZ)+2.61+1.27*Math.sin(10*t)+3.36*rng()
    const count=5+Math.floor(rng()*19)
    for(let j=0;j<count;j++){
      const v=baseZ+(rng()-.5)*1.37
      const u=baseX+.43*(v-baseZ)+.58*(rng()+rng()-1)
      if(pondDistance(u,v)>.2)petal(u,.006,v,.025+.046*rng(),true)
    }
  }
}

export function lakeBank(art) {
  groundSnow(art)
  paving(art)
  art.rng = seed(731941)
  revetment(art)
  const border = seed(320272)
  art.rng = border
  for (let z = -6; z < 28; z += .81 + 1.23 * border()) {
    const x = -bankX(z) - 3.46 - border()
    if (shore(x,z) > .65) shrubs(art,x,z,.48 + border() * .68,7)
  }
  art.rng = seed(7704141)
  windfall(art)
}
