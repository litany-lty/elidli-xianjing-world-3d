import {rgb, tau} from './sculpt.js'

const {sin, cos} = Math
const ash = rgb(0xa49e90), pale = rgb(0xc9c1ad), shade = rgb(0x66625b)
const jade = rgb(0x629280), gold = rgb(0xd6a75e)

// Keep a closed ring of shared vertices. Alternating the diagonals balances
// the two sides of each vertex when Three computes area-weighted normals.
// Each row gives radius, height, colour and optional depth of a petal groove.
export function roundProfile(frame,batch,count,rows,closeBase=false) {
  let previous
  for (const [r,y,color,groove] of rows) {
    const dark = groove && color.clone().multiplyScalar(.61)
    const ring = batch.positions.length/3
    for (let i = 0; i < count; i++) {
      const angle = tau*i/count
      const cut = groove && i%3 === 0
      const radius = cut ? r-groove : r
      batch.point(...frame.point(sin(angle)*radius,y,cos(angle)*radius),cut ? dark : color)
    }
    if (previous === undefined && closeBase) {
      for (let i = 2; i < count; i++) batch.indices.push(ring,ring+i,ring+i-1)
    }
    if (previous !== undefined) {
      for (let i = 0; i < count; i++) {
        const next = (i+1)%count
        if (i%2) batch.quad(previous+next,ring+next,ring+i,previous+i)
        else batch.quad(previous+i,previous+next,ring+next,ring+i)
      }
    }
    previous = ring
  }
}

// The stone drum and its lip stay inside the old plinth. The narrow outer
// props have plain feet, the larger drums have eight lobes carved in relief.
export function galleryColumn(frame,height,r,color,{stone,shaft,brass,base=1.32*r,seat=.224}) {
  const carved = base > .18
  const drum = [[base*.975,0,shade], [base,.194*seat,ash], [base*.879,.31*seat,pale]]
  if (carved) {
    drum.push([base,.594*seat,pale,.108*base], [base*.916,.803*seat,ash,.025*base])
  }
  drum.push([base*.918,.894*seat,pale], [.969*r,seat,ash])
  roundProfile(frame,stone,carved ? 24 : 12,drum)

  frame.rod(shaft,[[0,seat-.016,0],[0,height*.42,0],[0,height,0]],
    [r,r*1.034,r*.91],color,carved ? 20 : 16)
  const bronze = brass.clone().multiplyScalar(.415)
  roundProfile(frame,shaft,carved ? 16 : 12,[
    [r*.98,seat-.008,bronze], [r*1.085,seat+.015,brass],
    [r*1.075,seat+.05,brass], [r*.993,seat+.061,bronze]
  ])
  if (carved) {
    const neck = height-.226
    roundProfile(frame,shaft,16,[
      [r*.91,neck-.03,bronze], [r*.994,neck-.022,brass],
      [r*.994,neck+.015,brass], [r*.92,neck+.026,bronze]
    ])
  }
}

// A painted rosette with trailing leaves. Keep the short turns in proportion
// to the beam depth, stretching only the straight section between them.
export function lintelPaint(frame,batch,width,h) {
  const half = width*.5
  const point = (x,y) => frame.point(x,y,0)
  const flower = batch.point(...point(0,0),gold)
  for (let i = 0; i < 16; i++) {
    const angle = tau*i/16, r = h*(i%2 ? .172 : .375)
    batch.point(...point(r*cos(angle),r*sin(angle)),i%2 ? jade : gold)
    batch.indices.push(flower,flower+1+i,flower+1+(i+1)%16)
  }
  for (const sign of [-1,1]) {
    const x = sign*(half-.06*h)
    batch.face([point(x-.046*h,-.42*h),point(x+.046*h,-.42*h),
      point(x+.046*h,.42*h),point(x-.046*h,.42*h)],gold)
    for (const side of [-1,1]) {
      let previous
      for (const [u,v] of [[.474*h,.064],[.722*h,.235],[1.12*h,.235],
        [1.41*h,.089],[half-.671*h,.089],[half-.425*h,.253],[half-.228*h,.253]]) {
        const id = batch.point(...point(sign*u,(side*v-.04)*h),jade)
        batch.point(...point(sign*u,(side*v+.04)*h),gold)
        if (previous !== undefined) {
          if (sign > 0) batch.quad(previous,id,id+1,previous+1)
          else batch.quad(previous+1,id+1,id,previous)
        }
        previous = id
      }
    }
  }
}
