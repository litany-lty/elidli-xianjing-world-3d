import {rgb, seed, tau} from './sculpt.js'

const {abs, cos, floor, hypot, max, min, sin} = Math
const tint = (colour, value) => colour.clone().multiplyScalar(value)
const root = rgb(0x352d20)
const straw = rgb(0xd4a050)
const shale = rgb(0x817568)
const moss = rgb(0x555337)
const green = rgb(0x899446)
const umber = rgb(0x864520)
const ember = rgb(0xe05b24)
const amber = rgb(0xe8ad41)

// The middle of a blade rises almost vertically. Its free end curls
// outward and can fall below the knee on the long, dry outer leaves.
function tussock(batch, land, rng, x, z, size, flush, breeze) {
  const phase = tau * rng()
  const count = 6 + floor(4 * rng())
  const paint = green.clone().lerp(straw,flush)
  const downwind = .18 * size * sin(breeze)
  for (let i = 0; i < count; i++) {
    const a = phase + i * 2.4 + .72 * rng()
    const dx = cos(a), dz = sin(a)
    const outer = rng()
    const reach = (.23 + .94 * outer) * size
    const length = (.71 + .52 * rng()) * size
    const spread = (.08 + .58 * outer) * size
    const u = x + dx * spread, v = z + dz * spread
    const y = land(u,v)
    const w = .009 + .009 * rng() + .014 * size
    const bow = .19 + .19 * rng()
    const mx = u + dx * reach * bow + downwind * .32
    const mz = v + dz * reach * bow
    const my = y + length * (.49 + .23 * outer)
    const tx = u + dx * reach + downwind, tz = v + dz * reach
    const ty = max(land(tx,tz) + .028, y + length * (1.1 - .68 * outer ** 2))
    if (ty-y > 1.28 * length) continue
    const colour = tint(paint,.68 + .53 * rng())
    const mid = tint(colour,.49 + .22 * outer)
    const k = batch.point(u-w*dz,land(u-w*dz,v+w*dx)-.025,v+w*dx,root,2,0)
    batch.point(u+w*dz,land(u+w*dz,v-w*dx)-.025,v-w*dx,root,3,0)
    batch.point(mx+.66*w*dz,my,mz-.66*w*dx,mid,3,.47)
    batch.point(mx-.66*w*dz,my,mz+.66*w*dx,tint(mid,.76),2,.47)
    batch.point(tx,ty,tz,colour,2.5,.72 + .23 * rng())
    batch.quad(k,k+1,k+2,k+3)
    batch.indices.push(k+3,k+2,k+4)
  }
}

// Fold broad leaves along the midrib. Each rosette sits beside a stone,
// with its lower, darker leaves opening close to the soil.
function rosette(batch, land, rng, x, z, size) {
  const phase = tau * rng()
  const y = land(x,z)
  const base = rgb(0x334022).lerp(moss,rng())
  const light = rgb(0x889746).lerp(rgb(0xb2aa54),rng())
  for (let i = 0; i < 7; i++) {
    const a = phase + i * 2.4 + .55 * rng()
    const length = size * (.58 + .077 * i + .27 * rng())
    const dx = length * cos(a), dz = length * sin(a)
    const width = .115 + .096 * rng()
    const lift = size * (1.02 - i * .115)
    const mx = x + .53 * dx, mz = z + .53 * dz
    const my = y + .74 * lift + .21 * length
    const ty = max(land(x+dx,z+dz) + .031,y + lift)
    const k = batch.point(x,y-.02,z,root)
    batch.point(mx-width*dz,my,mz+width*dx,tint(base,1.21),2,.26)
    batch.point(mx,my+.084*length,mz,tint(light,.61),2.5,.42)
    batch.point(mx+width*dz,my-.033*length,mz-width*dx,tint(base,1.65),3,.34)
    batch.point(x+dx,ty,z+dz,tint(light,.76+.32*rng()),2.5,.62)
    batch.indices.push(k,k+1,k+2, k,k+2,k+3, k+1,k+4,k+2, k+2,k+4,k+3)
  }
}

// Embed the chipped lower ring in the actual slope. These small stones
// share the verge batch and never become a new walking surface.
function pebble(batch, land, rng, x, z, size) {
  const phase = tau * rng()
  const stone = shale.clone().lerp(moss,.67 * rng())
  const height = size * (.33 + .36 * rng())
  const cap = batch.point(x,land(x,z)+height,z,tint(stone,1.19))
  for (let i = 0; i < 5; i++) {
    const a = phase + tau * i / 5
    const dx = size * (.8 + .32 * rng()) * cos(a)
    const dz = size * (.58 + .37 * rng()) * sin(a)
    const top = land(x+.62*dx,z+.62*dz) + height * (.54 + .42 * rng())
    const j = batch.point(x+.62*dx,top,z+.62*dz,tint(stone,.68+.4*rng()))
    batch.point(x+dx,land(x+dx,z+dz)-.024,z+dz,tint(stone,.23))
    const next = cap + 1 + (i+1)%5 * 2
    batch.indices.push(cap,next,j)
    batch.quad(j,next,next+1,j+1)
  }
}

// Five lobes of maple and the split fan of ginkgo mirror the trees
// overhead. Sample the terrain under each point of the curled margin.
const maple = [[-.83,.17],[-.46,.25],[-.63,.82],[-.17,.52],[0,1.1],
  [.16,.51],[.65,.81],[.45,.25],[.84,.19]]
const ginkgo = [[-.76,.61],[-.47,1.02],[0,.78],[.46,1.01],[.78,.58]]
function litter(batch, surface, rng, x, z, size) {
  const a = tau * rng()
  const dx = cos(a) * size, dz = sin(a) * size
  const red = rng() < .48
  const colour = umber.clone().lerp(red ? ember : amber,.31 + .69 * rng())
  const outline = red ? maple : ginkgo
  const layer = .009 + .004 * rng()
  const k = batch.point(x,surface(x,z)+layer,z,tint(colour,.37))
  for (const [i,[u,v]] of outline.entries()) {
    const px = x + dx*v - dz*u, pz = z + dz*v + dx*u
    const curl = size * (.16 * abs(u) + .047 * v + .044 * sin(a+i))
    const j = batch.point(px,surface(px,pz)+layer+curl,pz,tint(colour,.83+.28*u+.14*v))
    if (i) batch.indices.push(k,j-1,j)
  }
}

// Treads are flat between consecutive stations, even on a steep climb.
// Leave the worn centre and the footprint of each parapet open.
function stepLeaves(batch, line, site, rng) {
  const grove = site === 'song'
  const rate = grove ? .89 : site === 'zhu' ? .32 : .064
  for (let i = 0; i < line.length-1; i++) {
    const p = line[i], q = line[i+1]
    if (rng() > rate || p.w < 1.16) continue
    const along = hypot(p.x-q.x,p.z-q.z)
    if (along < .24 || p.dx*q.dx + p.dz*q.dz < .998) continue
    const surface = () => (p.y+q.y) * .5
    const side = rng() < .5 ? -1 : 1
    const count = 1 + floor(4 * rng())
    for (let j = 0; j < count; j++) {
      const size = min(along * .25,.064 + .074 * rng())
      const inset = (grove ? .19 : .43) + .57 * rng() ** 2
      const reach = side * max(.51 * p.w,p.w - inset)
      const t = .42 + .16 * rng()
      const x = p.x + (q.x-p.x)*t - (p.dz + (q.dz-p.dz)*t)*reach
      const z = p.z + (q.z-p.z)*t + (p.dx + (q.dx-p.dx)*t)*reach
      litter(batch,surface,rng,x,z,size)
    }
  }
}

export function verges(art, site, line, land, court) {
  if (site === 'heng') return
  const rng = seed(39072 + site.charCodeAt(0))
  const batch = art.dryGrass
  const grove = site === 'song'
  const lush = grove || site === 'zhu'
  const count = grove ? 1300 : lush ? 856 : 740
  for (let i = 0; i < count; i++) {
    // Concentrate detail on the orchard paths and the forested upper
    // approaches, with wider gaps between clumps in the rocky passes.
    const t = grove || rng() < .62 ? rng() : 1 - rng() ** 4
    const p = line[min(line.length-1,floor(t*line.length))]
    const side = rng() < .5 ? -1 : 1
    const distance = side * (p.w + .74 + 6.15 * rng() ** 1.75)
    const along = (rng() - .5) * .73
    const x = p.x - p.dz*distance + p.dx*along
    const z = p.z + p.dx*distance + p.dz*along
    if (court && abs(x) < court[0]+.5 && abs(z) < court[1]+.58) continue
    if (grove && abs(z) < 2.65) continue
    if (art.trunks.some(([u,v,r]) => (x-u)**2 + (z-v)**2 < (r+.29)**2)) continue
    const h = land(x,z)
    const slope = hypot(land(x+.4,z)-h,land(x,z+.4)-h)
    if (slope > .43 || abs(h-p.y) > 7) continue
    const patch = .49*sin(.56*x+.38*z) + .32*cos(.89*z-.43*x) + .18*sin(2.63*x+z)
    if (patch < -.48 && rng() < .62) continue
    const size = (.139 + .195 * rng()) * (1 + .27 * patch)
    const flush = min(1,max(0,(lush ? .34 : .62) + .42*patch + .37*(rng()-.5)))
    tussock(batch,land,rng,x,z,size,flush,.47*x+.35*z)
    if (rng() < .17) {
      const w = .057 + .104 * rng()
      pebble(batch,land,rng,x+w,z,w)
      if (rng() < .56) pebble(batch,land,rng,x+1.63*w,z-w,w*.49)
      if (lush && rng() < .67) rosette(batch,land,rng,x-w,z+w,.18+.16*rng())
    }
    if (lush && rng() < .23) {
      const n = 1 + floor(4 * rng())
      for (let j = 0; j < n; j++) {
        litter(batch,land,rng,x+.58*(rng()-.5),z+.57*(rng()-.5),.062+.09*rng())
      }
    }
  }
  stepLeaves(batch,line,site,rng)
}
