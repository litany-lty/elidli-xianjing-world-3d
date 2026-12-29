import {rgb, tau} from './sculpt.js'

const {sin,cos,abs,max,min,PI} = Math
const angle = PI/8
const half = Math.tan(angle)
const sea = rgb(0x3e6a66), glaze = rgb(0x638781), slate = rgb(0x304148), dark = rgb(0x17282c)
const umber = rgb(0x47221b), red = rgb(0x9b3927), cedar = rgb(0x663021)
const gold = rgb(0xc2924d), bronze = rgb(0x886130)
const white = rgb(0xfffaf6), frost = rgb(0xb0c6dd), ice = rgb(0x8199a9)

// Wind from the lake leaves a broken rim on the projecting stone course.
// Continue the same waves around every corner and keep the stair treads open.
export function plinthSnow(frame) {
  const {snow} = frame.art
  const count = 36
  for (let side=0;side<8;side++) {
    const face = frame.at(0,0,0,side*PI/4)
    for (let i=0;i<=count;i++) {
      const u = i/count
      const a = (side+u)*PI/4
      const x = half*(u*2-1)
      const passage = side ? 1 : min(1,max(0,abs(x)*15.8-2.8))
      const wash = .74+.39*sin(7*a)+.32*sin(19*a)+.083*sin(79*a)
      const depth = max(0,wash)*passage
      const width = .083+.423*depth
      const h = .077*depth-.013
      const row = [[6.682-width,-.023,frost],[6.69-.67*width,h*.61,white],
        [6.671-.234*width,h,white],[6.683+.041*depth,h*.539,frost],
        [6.674+.045*depth,-.028-.021*depth,ice]]
      const start = snow.positions.length/3
      for (const [r,y,color] of row) {
        const p = snow.point(...face.point(x*r,y,r),color)
        if (i && p>start) snow.quad(p-6,p-5,p,p-1)
      }
    }
  }
}

// The drip mouths are seated over the crests of the cover tiles. A rolled
// lip and recessed lotus catch different light around the end of each tube.
function antefix(frame,point,size,tier) {
  const {roof} = frame.art
  const [x,y,z] = point
  const count = tier === 0 ? 12 : 6
  const middle = roof.point(...frame.point(x,y,z+.071*size),glaze)
  let profile = [[.103,-.016,sea]]
  if (tier === 0) profile = [[.058,.032,sea],[.083,.068,glaze],[.106,.052,sea],[.109,-.052,dark]]
  if (tier === 1) profile = [[.094,.049,sea],[.103,-.036,dark]]
  for (const [r,s,tint] of profile) {
    const start = roof.positions.length/3
    for (let i = 0; i < count; i++) {
      const a = tau*i/count
      const cut = r < .06 && i%2 ? .033 : 0
      const d = (r-cut)*size
      roof.point(...frame.point(x+d*cos(a),y+d*sin(a),z+s*size),cut ? dark : tint)
      const p = start+i, q = start+(i+1)%count
      if (start === middle+1) roof.indices.push(middle,p,q)
      else roof.quad(p-count,p,q,q-count)
    }
  }
}

// Sweep the painted hip on the exact seam between two octants. Turn its
// tip upward in the same radial plane as the bell and its moving tongue.
function sweptHip(frame,slope,size,rows) {
  const {roof} = frame.art
  const joint = frame.at(0,0,0,angle)
  const path = rows.map(v => {
    const [,h,z] = slope(1,v)
    return [z/cos(angle),h,1]
  })
  const [z,y] = path.at(-1)
  path.push([z+.109*size,y+.122*size,.82],[z+.153*size,y+.265*size,.52],
    [z+.133*size,y+.404*size,.23],[z+.059*size,y+.487*size,.036])
  const mould = [[-.164,-.038,dark],[-.153,.126,slate],[-.117,.15,glaze],
    [-.09,.233,sea],[0,.273,glaze],[.09,.233,sea],[.117,.15,glaze],
    [.153,.126,slate],[.164,-.038,dark],[0,-.099,dark]]
  for (const [j,[depth,h,taper]] of path.entries()) {
    const pitch = max(0,(j-rows.length+1)*.39)
    const start = roof.positions.length/3
    for (const [i,[x,r,color]] of mould.entries()) {
      const a = start+i, b = start+(i+1)%mould.length
      const scale = size*taper
      const tint = taper < .6 ? (i>=2 && i<=6 ? gold : bronze) : color
      roof.point(...joint.point(x*scale,h+r*scale*cos(pitch),depth-r*scale*sin(pitch)),tint)
      if (j) roof.quad(a-mould.length,a,b,b-mould.length)
    }
  }
}

export function towerEave(frame,tier,height,inner,outer,rise,size) {
  const {roof,timber,snow} = frame.art
  const fine = tier === 0
  const bays = tier<2 ? 16 : 12
  const count = bays*(fine ? 4 : 2)
  const depth = .239*size
  const phase = frame.yaw*3.78+tier*5.61
  const rows = fine || tier === 4 ? [0,.18,.36,.54,.695,.815,.91,1] : [0,.255,.51,.715,.87,1]

  function slope(u,v,offset=0) {
    const t = 2*u-1
    const curl = (.182*t*t+.818*abs(t)**4.12)*v**2.83
    const radius = inner+(outer-inner)*v+.28*size*curl
    const lift = .968*curl-.061*sin(PI*v)*v
    return [half*t*radius,height+rise*(1-v)**1.9+size*lift+offset,radius]
  }
  // A common chart keeps each groove, the rolled snow edge and its exposed
  // drip in register all the way through the upturned corners.
  for (let i = 0; i <= count; i++) {
    const u = i/count
    const crest = (.5-.5*cos(tau*u*bays))**1.6
    const wash = sin(19*u+phase)+.42*sin(34*u-phase)+.14*cos(49*u+phase)
    const melt = max(0,sin(12*u-2*phase)+.298*cos(23*u+phase))
    const edge = min(.976,.959+.012*wash-.071*melt-.006*crest)
    const tile = slate.clone().lerp(glaze,.71*crest).multiplyScalar(.83+.12*wash)
    const x0 = roof.positions.length/3, s0 = snow.positions.length/3
    function strip(batch,start,point,color) {
      const p = batch.point(...frame.point(...point),color)
      if (i && p > start) {
        const stride = rows.length+3
        batch.quad(p-stride-1,p-stride,p,p-1)
      }
    }
    for (const v of rows) {
      const flute = size*v*(.084*crest-.009)
      strip(roof,x0,slope(u,v,flute),tile)
      const t = v*edge
      const breeze = sin(11*u+4*t-phase)+.64*sin(16*u+8*t+phase)
      // Measure the lower bound from the highest point of each glazed
      // course. A shallow bank can uncover the end but never slice into
      // a crest farther up the roof as the surface bends.
      const relief = .164+.031*wash+.023*breeze-.067*melt*t+.047*crest*t
      const cap = max(.059+.079*crest*t,relief)*(v===1 ? .92 : 1)
      const tint = frost.clone().lerp(white,min(1,.34+2.85*cap+.15*crest))
      strip(snow,s0,slope(u,t,size*cap),tint)
    }
    strip(snow,s0,slope(u,edge+.012,size*(.057+.07*crest)),white)
    strip(snow,s0,slope(u,edge+.018,size*(.023+.076*crest)),frost)
    strip(snow,s0,slope(u,edge+.014,-.025*size),ice)
    for (const [drop,color] of [[.137,dark],[.179,sea],[.239,slate]]) {
      const p = slope(u,1,-drop*size)
      p[2] += (.179-drop)*size*.27
      strip(roof,x0,p,color)
    }
  }

  // Warm edge at the fascia, deep occlusion over the wall. The batten
  // passes behind the open ends of all the rafters, including at the hips.
  // Follow every break in the steep summit pitch. A chord between
  // widely spaced stations can otherwise emerge above the tiles.
  const soffit = tier===4 ? [...rows].reverse() : tier<2 ? [1,.8,.52,0] : [1,.57,0]
  const underside = tier<2 ? bays*2 : bays
  for (const [j,v] of soffit.entries()) {
    for (let i = 0; i <= underside; i++) {
      const point = slope(i/underside,v,-depth)
      const light = v*(.57+.33*cos(tau*bays*i/underside))
      const k = timber.point(...frame.point(...point),umber.clone().lerp(cedar,light))
      if (i && j) timber.quad(k-underside-2,k-1,k,k-underside-1)
    }
  }
  for (let i = 0; i < bays; i++) {
    const u = (i+.5)/bays
    antefix(frame,slope(u,1,-.052*size),size,tier)
    if (tier < 2) {
      const rafter = [.53,.8,.992].map(v => slope(u,v,-depth))
      frame.rod(timber,rafter,.078*size,i%3 ? cedar : red,4)
    }
  }
  const rib = (v,drop) => Array.from({length:bays+1},(_,i) => slope(i/bays,v,-depth-drop*size))
  frame.rod(timber,rib(.993,.005),.047*size,sea,4)
  if (tier < 2) frame.rod(timber,rib(.53,.071),.103*size,red,5)
  sweptHip(frame,slope,size,rows)
}
