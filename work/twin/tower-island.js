import {rgb, rock, seed, tau, vec} from './sculpt.js'
import {leifengTower, lookout} from './west-architecture.js'
import {peach} from './west-trees.js'
import {gates, islandBed, islandEdge, pathAt, paths, terraceY, tower, towerScale} from './island-ground.js'

const {abs, cos, floor, hypot, max, min, sin} = Math
const [cx, cz] = tower
const granite = [0x9e9ca4, 0x948d92, 0xada8ae, 0xada6a0, 0x99959a].map(rgb)
const mortar = rgb(0x53515a)

function snowfield({snow, rng}) {
  const chalk = rgb(0xf8f6fe), shade = rgb(0xb2bfd2), sod = rgb(0x655d58)
  let previous = []
  for (let j = 0; j <= 91; j++) {
    const row = []
    const z = -150.8 + j*.58
    for (let i = 0; i <= 124; i++) {
      const x = (i-62)*.58
      const edge = islandEdge(x,z)
      if (edge < -1.31) continue
      const path = pathAt(x,z)
      const y = islandBed(x,z,edge,path)
      const wash = min(1, max(0, (edge-.28)*.77))
      const tint = sod.clone().lerp(chalk, wash)
      const fold = .26 + .13*sin(.76*x+.29*z) + .12*cos(.39*x-.58*z)
      tint.lerp(shade, wash*fold).multiplyScalar(.91+.12*rng())
      if (path.distance < path.width-.18) tint.multiplyScalar(.45)
      const index = snow.point(x,y,z,tint,x*.54,z*.54)
      row[i] = index
      if (row[i-1] != null && previous[i] != null && previous[i-1] != null) {
        snow.quad(previous[i-1], row[i-1], index, previous[i])
      }
    }
    previous = row
  }
}

// Bevel the courses separately, keeping the snow mask continuous across
// the width of the path. The joints stagger on successive rows.
function paving({snowWalk, stones, rng}) {
  for (const path of paths) {
    // The bedding follows the same camber beneath the narrow, dark joints.
    for (const [i,s] of path.entries()) {
      for (const u of [-.97, 0, .97]) {
        const id = stones.point(s.x+u*s.width*s.nx, s.y-.025, s.z+u*s.width*s.nz, mortar,0,-1)
        if (i && u > -.97) stones.quad(id-4,id-3,id,id-1)
      }
    }
    for (let i = 1; i < path.length; i++) {
      const a = path[i-1], b = path[i]
      const count = a.width > 1.84 ? 4 : i%2 ? 2 : 3
      let left = -1
      for (let j = 1; j <= count; j++) {
        const right = j === count ? 1 : -1 + 2*j/count + (rng()-.5)*.22
        const top = granite[floor(rng()*granite.length)]
        const bevel = top.clone().multiplyScalar(.72)
        const joint = top.clone().multiplyScalar(.23)
        const start = snowWalk.positions.length/3
        for (const [u,v] of [[left,0], [right,0], [right,1], [left,1]]) {
          const s = v ? b : a, t = v ? a : b
          const sign = u === left ? 1 : -1
          const x = s.x + u*s.width*s.nx, z = s.z + u*s.width*s.nz
          const dx = t.x + u*t.width*t.nx - x, dz = t.z + u*t.width*t.nz - z
          const chip = .013 + .013*rng()
          snowWalk.point(x+chip*sign*s.nx+.034*dx,
            s.y+.034*(t.y-s.y)+.004*rng(), z+chip*sign*s.nz+.034*dz, top,u,v)
          snowWalk.point(x+.004*sign*s.nx+.009*dx,
            s.y-.021, z+.004*sign*s.nz+.009*dz, bevel,u,v)
          snowWalk.point(x,s.y-.178,z,joint,u,v)
        }
        snowWalk.quad(start,start+3,start+6,start+9)
        for (let k = 0; k < 4; k++) {
          const p = start+3*k, q = start+3*((k+1)%4)
          snowWalk.quad(p,p+1,q+1,q)
          snowWalk.quad(p+1,p+2,q+2,q+1)
        }
        left = right
      }
    }
  }
}

function terraceSnow({snow, stones, rng}) {
  const powder = rgb(0xf4f4fe)
  const center = stones.point(cx, terraceY-.031, cz, mortar,0,-1)
  for (let i = 0; i <= 48; i++) {
    const a = tau*i/48
    const edge = stones.point(cx+9.30*sin(a), terraceY-.031, cz+9.30*cos(a), mortar,0,-1)
    if (i) stones.indices.push(center,edge-1,edge)
  }
  // A thin drift runs up against each face of the plinth and the inside
  // of the parapet. Taper both ends into the flagstones at the gate posts.
  function drift(angle, radius, half, direction) {
    const dx = sin(angle), dz = cos(angle)
    const depth = .081 + .05*rng()
    for (let i = 0; i <= 10; i++) {
      const u = (i/5-1)*half
      const taper = min(1, i*.6, (10-i)*.6)
      const h = depth*taper*(.64+.36*rng())
      const width = .29+.09*cos(u*5+angle)+.114*rng()
      for (let j = 0; j <= 3; j++) {
        const t = j/3
        const r = radius + direction*width*t
        const y = terraceY + h*(1-t)**1.42 - .012
        const id = snow.point(cx+r*dx+u*dz,y,cz+r*dz-u*dx,powder)
        if (!i || !j) continue
        if (direction > 0) snow.quad(id-5,id-4,id,id-1)
        else snow.quad(id-5,id-1,id,id-4)
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    if (!gates.includes(i)) drift(.274+tau*i/24,8.95,1.18,-1)
  }
  for (let i = 1; i < 8; i++) drift(tau*i/8,3.89,1.62,1)
}

// Broken vertical joints continue from the west crag down into the lake.
// Reuse each flute from foot to shoulder. The last rings turn in sharply
// to form a sloping shelf where the stone shader can catch traces of snow.
function outcrop({stones,rng}, x,z,foot,top,w,d,lean) {
  const slate = rgb(0x595c62).lerp(rgb(0x817968),rng())
  const sides = w > 2 ? 14 : 9
  const phase = rng()*tau
  const flutes = Array.from({length:sides},(_,i) => ({
    angle:phase+tau*(i+.38*rng())/sides,
    radius:.78+.31*rng(),
    value:.58+.48*rng(),
    chip:rng()-.5
  }))
  const height = top-foot
  const tilt = min(height*.09,w*.23)
  const crag = top > 6 && x < 0
  const rake = crag ? (top > 12 ? -.71 : .48*sin(phase)) : 0
  let previous
  for (const [t,scale] of [[0,1.17],[.39,1],[.69,.91],[.89,.78],[.97,.62],[1,.33]]) {
    const start = stones.positions.length/3
    for (const {angle,radius,value,chip} of flutes) {
      const fracture = crag ? .17*sin(5*angle+phase)+.09*sin(t*16+phase)-.27*t*t : 0
      const r = scale*radius*(.91+.16*rng()+fracture)
      const u = r*sin(angle), v = r*cos(angle)
      const px = x+w*u+lean*t, pz = z+d*v+.19*w*u
      const y = foot+height*t + tilt*(u+.33*v+chip*(t<.95 ? 1.41 : .54)) + t*rake*w*u
      const brightness = (.53+.56*t)*value*(.81+.39*rng())
      const tint = slate.clone().multiplyScalar(brightness)
      if (t>.95) tint.lerp(rgb(0xd2d7e2),.08+.42*rng())
      if (crag && t>.88) {
        const drift = min(1,max(0,(t-.9)*7+.32*sin(3*angle+phase)+.32*chip))
        tint.lerp(rgb(0xe6e9f8),drift)
      }
      stones.point(px,y,pz,tint)
    }
    if (previous != null) {
      for (let i = 0; i < sides; i++) {
        const j = (i+1)%sides
        stones.quad(previous+i,previous+j,start+j,start+i)
      }
    }
    previous = start
  }
  const cap = stones.point(x+lean,top+tilt*.19,z,rgb(0xc5cbd4))
  for (let i = 0; i < sides; i++) stones.indices.push(cap,previous+i,previous+(i+1)%sides)
}

function ledges(art) {
  const {stones,rng} = art
  const slate = rgb(0x817d78), basalt = rgb(0x565760)
  const shelves = [
    // The highest shoulder is well to the left of the illuminated eaves.
    [-13.1,-127.5,4,13.9,3.86,4.1,-1.28], [-16.3,-124.1,3.1,11.2,2.8,3.1,.49],
    [-10.2,-127.1,3.4,11.6,2.66,3.65,-1.53], [-12.8,-122.6,3.2,9.54,2.71,2.17,-.94],
    [-17.2,-123.2,2.3,8.67,2.5,3.6,-.41], [-9.8,-124.2,3.62,8.68,1.76,1.88,-.37],
    [-19.2,-119.3,1.76,6.82,3.1,2.9,1.13], [-15,-119.2,2.21,6.9,2.28,1.83,.59],
    [-10.1,-121,2.7,6.14,1.11,1.52,.24], [-20.2,-114.9,1,4.22,2.35,2.59,.32],
    // A low shelf to the east, then split strata below the terrace.
    [25.5,-126.9,1.8,6.4,3.5,2.29,-.5], [27.6,-122.7,1.82,5.33,1.85,1.89,-.46],
    [28.8,-114.9,-.7,3.61,2.13,2.22,-.47], [26.9,-112.3,-.72,2.8,1.61,1.57,-.33],
    [13.2,-112.64,-.59,3.83,2.39,1.56,.28], [10.5,-112,-.86,4.12,2.04,1.46,.31],
    [7.64,-111.9,-.67,4.39,2.34,1.52,.26], [5.63,-110.91,-.63,3.63,1.64,1.67,.28],
    [3.34,-111.47,-.53,3.78,2.48,2.16,.23], [.42,-109.6,-.67,2.79,2.03,2.11,.29],
    [9.34,-110.55,-.73,2.1,1.6,1.22,.18], [11.35,-110.12,-.78,1.6,1.71,1.41,.36],
    [6.87,-109.68,-.59,1.48,1.93,1.12,.16], [2.04,-108.3,-.72,1.41,1.89,1.82,.34],
    [-2.92,-107.47,-.69,1.76,2.74,1.49,.36], [-7.37,-108.59,-.75,2.72,2.69,1.94,.38],
    [-9.88,-107.83,-.73,2.17,1.76,1.72,.53], [-11.23,-106,-.71,1.26,2.17,1.58,.19],
    [-25.4,-109.66,-.82,2.62,3.68,2.94,-.43], [-28.36,-111,-.69,2.08,2.36,2.4,-.22]
  ]
  for (const bank of shelves) outcrop(art,...bank)
  // A fractured eastern shoulder and wind-pruned pines step down towards
  // the saddle. Seed them separately from the waterline and lower canopy.
  const spur = {...art,rng:seed(903208)}
  outcrop(spur,-8.12,-127.1,2.43,7.43,2.46,2.57,-.39)
  outcrop(spur,-16.42,-128.3,3.94,12.73,1.71,2.2,-.47)
  outcrop(spur,-12.21,-125.2,3.92,10.82,1.48,2.13,.45)
  pine(spur,-8.51,7.37,-127.1,2.66,.41)
  pine(spur,-10.17,8.64,-124.2,1.52,.68)
  pine(spur,-17.61,8.61,-123.2,2.05,.19)
  pine(spur,-13.74,9.48,-122.6,1.32,1.28)

  // Trace the waterline from outside so the boulders follow the coves.
  for (let i = 0; i < 128; i++) {
    const angle = tau*(i+.47*rng())/128
    const dx = sin(angle), dz = cos(angle)
    let lo = 0, hi = 42
    for (let j = 0; j < 9; j++) {
      const radius = (lo+hi)*.5
      if (islandEdge(dx*radius, dz*radius-124.3) > 0) lo = radius
      else hi = radius
    }
    const radius = lo+1.34*rng()-.79
    const x = dx*radius, z = dz*radius-124.3
    if (z > -105 && abs(abs(x)-18) < 3.66) continue
    const size = .32+1.24*rng()**2
    const tone = slate.clone().lerp(basalt, rng())
    rock(stones,rng,x,.04,z,size,.13+.54*size*rng(),size*.85,tone,rng()<.39,8)
  }
  // Tuck small talus fans into the inside of the bends.
  for (const [side,course,sign,size] of [[0,10,-1,1.14],[0,20,1,1.32],[0,28,-1,1.62],
    [0,38,1,.82],[1,12,1,1.18],[1,19,-1,.93],[1,29,1,1.07],[1,38,-1,1.25]]) {
    for (let i = -3; i <= 3; i++) {
      const p = paths[side][course+i]
      const w = size*(1-.2*abs(i))*(.61+.49*rng())
      const u = sign*(p.width+.17+w*1.34+.69*rng())
      const x = p.x+u*p.nx, z = p.z+u*p.nz
      const y = islandBed(x,z)
      rock(stones,rng,x,y-.27*w,z,w,w*(.49+.38*rng()),w*.87,basalt,rng()>.54,8)
    }
  }
}

function pine({grove,rng},x,y,z,h,angle) {
  const tint = rgb(0xabc0c2).lerp(rgb(0xc9cfcd),rng()).multiplyScalar(.81+.44*rng())
  const crown = vec(x,y+.399*h,z)
  for (let j = 0; j < 3; j++) {
    grove.card(crown,1.08*h,1.23*h,j*Math.PI/3+angle,.19*rng()-.095,.16*rng()-.08,tint)
  }
}

function pines(art) {
  const {rng} = art
  // Leave a broad, unobstructed sight line from the front rail across the
  // lake. Smaller stands on either flank frame the return to the dikes.
  const copses = [
    [-22,-125,6,6.1,16], [-11,-136,8,5.22,11], [-24,-115,4.5,4.5,13],
    [-9,-130,5,4.6,8], [-5.3,-113,5.7,4.9,17], [.4,-113.2,3.64,3.85,10],
    [19,-132,7.7,6.45,19], [28.4,-120,5,4.73,13], [15.89,-112,4.43,3.63,13]
  ]
  for (const [px,pz,radius,size,count] of copses) {
    for (let i = 0; i < count; i++) {
      const r = radius*Math.sqrt(rng()), angle = tau*rng()
      const x = px + r*cos(angle), z = pz + r*sin(angle)
      const edge = islandEdge(x,z)
      if (edge < 1.65) continue
      const path = pathAt(x,z)
      const h = size*(.53+.54*rng())*(1-.32*r/radius)
      // Leave room behind the traveller at the turn onto the north pier.
      if (z< -129 && z> -139 && abs(x-18+.61*(z+136))<1.15+.52*h) continue
      if (abs(x-cx) < 4.7+.52*h) continue
      if (hypot(x-cx,z-cz) < 9.72+.48*h || path.distance < path.width+1.1+.52*h) continue
      pine(art,x,islandBed(x,z,edge,path),z,h,angle)
    }
  }
}

function orchard(art) {
  // The pink cups feed the same instanced blossom clusters as the dikes.
  for (const [x,z,size,turn,detail] of [
    [-12.6,-108.2,1.21,.5,1], [-6.8,-111,1.43,2.69,1],
    [-2.3,-116.6,1.14,.03,0], [-1,-110.2,.92,1.23,0],
    [16.3,-114.2,1.33,.97,1], [21.9,-107.3,1.07,2.38,1]
  ]) {
    peach(art,x,islandBed(x,z)-.14,z,size,turn,detail)
  }
}

export function towerIsland(art) {
  snowfield(art)
  paving(art)
  ledges(art)
  pines(art)
  orchard(art)
  lookout(art,cx,terraceY,cz,gates)
  leifengTower(art,cx,terraceY,cz,towerScale,0)
  terraceSnow(art)
}
