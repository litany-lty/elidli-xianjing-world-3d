import {rgb, rock, tau, vec} from './sculpt.js'
import {leifengTower, lookout} from './west-architecture.js'
import {gates, islandBed, islandEdge, pathAt, paths, terraceY, tower} from './island-ground.js'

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

function ledges({stones, rng}) {
  const slate = rgb(0x6d6867), basalt = rgb(0x49474d)
  // Locate rocks on the actual waterline, leaving the two landings clear.
  for (let i = 0; i < 109; i++) {
    const angle = tau*(i+.47*rng())/109
    const dx = sin(angle), dz = cos(angle)
    let lo = 17, hi = 46
    for (let j = 0; j < 9; j++) {
      const radius = (lo+hi)*.5
      if (islandEdge(dx*radius, dz*radius-124.3) > 0) lo = radius
      else hi = radius
    }
    const radius = lo+.96*rng()-.62
    const x = dx*radius, z = dz*radius-124.3
    if (z > -105 && abs(abs(x)-18) < 3.66) continue
    const size = .43+.84*rng()
    const tone = slate.clone().lerp(basalt, rng())
    rock(stones,rng,x,.14,z,size,.22+.52*size*rng(),size*.85,tone,true,5)
  }
  for (const [x,z,size] of [[-11,-108,2.65],[-4,-107,2.29],[28,-117,2.64],
    [12,-108,1.96],[4,-105,1.7],[-21,-123,3.49],[-14,-113,2.73],
    [-24,-117,1.76],[20,-137,1.35],[-13,-137,1.92],[7,-105,.93]]) {
    for (let i = 0; i < 4; i++) {
      const scale = size*(.34+.63*rng())
      const px = x + size*(rng()*2-1), pz = z + size*(rng()*2-1)
      const path = pathAt(px,pz)
      if (path.distance < path.width+1.6*scale) continue
      const y = islandBed(px,pz,islandEdge(px,pz),path)
      rock(stones,rng,px,y-.26*scale,pz,scale,scale*(.83+.71*rng()),scale*.8,basalt,i%3!==0,8)
    }
  }
}

function pines({grove, rng}) {
  const evergreen = rgb(0x8faca5), spruce = rgb(0xc1ccbc)
  // Leave a broad, unobstructed sight line from the front rail across the
  // lake. Smaller stands on either flank frame the return to the dikes.
  const copses = [
    [-24,-130,7,7.1,43], [-12,-136,9,6.7,52], [3,-140,9,5.8,50],
    [22,-132,10,7.4,71], [28,-118,6,5.6,26], [-26,-116,6,4.8,26],
    [-8,-126,6,5.1,28], [-6,-111,5,3.7,18], [15,-109,3,2.8,9]
  ]
  for (const [px,pz,radius,size,count] of copses) {
    for (let i = 0; i < count; i++) {
      const r = radius*Math.sqrt(rng()), angle = tau*rng()
      const x = px + r*cos(angle), z = pz + r*sin(angle)
      const edge = islandEdge(x,z)
      if (edge < 1.1 || (z > -124 && abs(x-cx) < 7.1)) continue
      const path = pathAt(x,z)
      const h = size*(.53+.54*rng())*(1-.32*r/radius)
      if (hypot(x-cx,z-cz) < 10.46+.44*h || path.distance < path.width+1.17+.52*h) continue
      const y = islandBed(x,z,edge,path)
      const tint = evergreen.clone().lerp(spruce, rng()).multiplyScalar(.81+.44*rng())
      const crown = vec(x,y+.399*h,z)
      for (let j = 0; j < 3; j++) {
        grove.card(crown,1.08*h,1.23*h,j*Math.PI/3+angle,.19*rng()-.095,.16*rng()-.08,tint)
      }
    }
  }
}

export function towerIsland(art) {
  snowfield(art)
  paving(art)
  ledges(art)
  pines(art)
  lookout(art,cx,terraceY,cz,gates)
  leifengTower(art,cx,terraceY,cz,.518,0)
  terraceSnow(art)
}
