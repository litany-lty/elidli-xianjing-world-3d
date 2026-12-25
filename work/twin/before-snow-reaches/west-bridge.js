import {rgb, seed} from './sculpt.js'
import {bridgeHeight, crown, peaks, steps, tread, halfSpan as halfLength} from './extension-ground.js'

export {bridgeHeight}

const {PI, abs, cos, sin, max, min} = Math
const signs = [-1, 1]
// Local +Z runs along the causeway, +X across it. Keep world coordinates in
// the shared stone batch, including the underside visible in the reflection.
class Stonework {
  constructor(batch,x,z,index) {
    this.batch = batch
    this.x = x
    this.z = z
    this.index = index
    this.fine = index === 5
    this.radius = peaks[index] - .72
    this.spread = [1.83, 1.67, 1.41, 1.54, 1.92, 1.29][index]
    this.random = seed(34781 + index*209)
    this.grey = rgb(0x999999)
    this.edge = rgb(0xc0bdb9)
    this.shade = rgb(0x676e69)
    this.foot = rgb(0x687064)
    this.blocks = [0x83867f,0x8f8c89,0x787b79,0x96918e,0x808582].map(rgb)
  }
  stone() {
    return this.blocks[Math.floor(this.random()*this.blocks.length)]
  }
  face(points,color,light=1) {
    const batch = this.batch
    const base = batch.positions.length/3
    for (let i = 0; i < points.length; i++) {
      const [x,y,t] = points[i]
      const intensity = Array.isArray(light) ? light[i] : light
      const c = color.clone().multiplyScalar(intensity)
      batch.point(this.x+x,y,this.z+t,c,t+.27*x,y+.62*x)
      if (i > 1) batch.indices.push(base,base+i-1,base+i)
    }
  }
  strip(a,b,color,wrap=false,light=1) {
    for (let j = 0; j < a.length - (wrap ? 0 : 1); j++) {
      const k = (j+1)%a.length
      const shades = Array.isArray(light) ? [light[j],light[k],light[k],light[j]] : light
      this.face([a[j],a[k],b[k],b[j]],color,shades)
    }
  }
}

function web(stone,angles) {
  const {radius:r, fine, index, shade} = stone
  const spring = r*stone.spread
  const cuts = angles.map(a => [spring*sin(a), r*cos(a)])
  const spans = fine ? 13 : 7
  for (let i = 1; i <= spans; i++) {
    const t = spring + (halfLength-spring)*i/spans
    cuts.unshift([-t,0])
    cuts.push([t,0])
  }
  for (let i = 1; i < cuts.length; i++) {
    const [a,y] = cuts[i-1], [b,h] = cuts[i]
    const topA = crown(a,index)-.132, topB = crown(b,index)-.132
    const side = 2.139
    for (const sign of signs) {
      const x = sign*side
      const panel = [[x,y,a],[x,topA,a],[x,topB,b],[x,h,b]]
      stone.face(sign > 0 ? panel : panel.reverse(),shade,.62)
    }
    stone.face([[-side,y,a],[side,y,a],[side,h,b],[-side,h,b]],shade,.48)
  }
  for (const sign of signs) {
    const bottom = t => [[2.227,-.71,t],[2.227,.059,t],[2.178,.157,t],
      [-2.178,.157,t],[-2.227,.059,t],[-2.227,-.71,t]]
    const lo = bottom(sign*spring), hi = bottom(sign*6.37)
    stone.strip(sign > 0 ? lo : hi,sign > 0 ? hi : lo,stone.foot,false,[.28,.61,.97,.97,.61,.28])
    stone.face(sign > 0 ? lo.reverse() : lo,stone.foot,.79)
  }
}

// Each half of an arch is monotone. Trim the courses to the extrados
// instead of covering the opening with rectangular stonework.
function trim(poly,clearance) {
  const clipped = []
  for (let j = 0; j < poly.length; j++) {
    const a = poly[j], b = poly[(j+1)%poly.length]
    const keep = clearance(...a) >= 0
    if (keep) clipped.push(a)
    if (keep === (clearance(...b) >= 0)) continue
    const at = f => [a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]
    let lo = 0, hi = 1
    for (let k = 0; k < 12; k++) {
      const mid = (lo+hi)*.5
      if ((clearance(...at(mid)) >= 0) === keep) lo = mid
      else hi = mid
    }
    clipped.push(at((lo+hi)*.5))
  }
  return clipped
}

// Broad damp streaks cross bed joints. The low courses darken toward the
// springing and the shadow of the coping runs continuously across blocks.
function weathering(stone,block,face,light) {
  function shade([x,y,t]) {
    const stain = .53*sin(4.6*t+.69*y)+.28*cos(t*11.3-y)+.19*cos(t*16.1+3.81*x)
    const wet = min(1,.387+.708*max(0,y-.328*stain))
    const overhang = min(1,.483+1.37*(crown(t,stone.index)-y))
    return light*wet*overhang*(.957-.133*stain)
  }
  if (!stone.fine || face.length !== 4) {
    stone.face(face,block,face.map(shade))
    return
  }
  const [a,b,c,d] = face
  const blend = (p,q,f) => p.map((value,i) => value+(q[i]-value)*f)
  for (let j = 0; j < 3; j++) {
    const part = [blend(a,d,j/3),blend(b,c,j/3),blend(b,c,(j+1)/3),blend(a,d,(j+1)/3)]
    stone.face(part,block,part.map(shade))
  }
}

function courses(stone) {
  const {fine, radius, index, random} = stone
  const pitch = fine ? .333 : .423
  for (let row = 0; row*pitch < peaks[index]-.21; row++) {
    const y = .131 + row*pitch
    for (const sign of signs) {
      let from = 0
      while (from < halfLength) {
        const w = (fine ? .75 : .956) + random()*.376
        let to = from + (from === 0 && row%2 ? w*.5 : w)
        if (to > halfLength-.31) to = halfLength
        const lo = from+.009, hi = to-.009
        from = to
        const top = y+pitch-.018
        let poly = [[lo,y],[lo,top],[hi,top],[hi,y]]
        poly = trim(poly,(t,h) => (t/stone.spread)**2 + h*h - (radius+.354)**2)
        poly = trim(poly,(t,h) => crown(t,index)-.166-h)
        // A cut can graze an existing corner within a single quantisation cell.
        poly = poly.filter(([t,h],i) => {
          const next = poly[(i+1)%poly.length]
          return Math.hypot(t-next[0],h-next[1]) > .006
        })
        if (poly.length < 3) continue
        const mid = poly.reduce((s,p) => s+p[0],0)/poly.length
        const center = poly.reduce((s,p) => s+p[1],0)/poly.length
        const light = .91+.109*random()
        for (const side of signs) {
          const block = stone.stone()
          const depth = 2.17 + .018*random()
          function layer(x,bevel) {
            const p = poly.map(([t,h]) => [side*x,h+(center-h)*bevel*2.1,sign*(t+(mid-t)*bevel)])
            return side === sign ? p : p.reverse()
          }
          const face = layer(depth,fine ? .033 : .019)
          stone.strip(layer(2.137,0),face,block,true,min(.74,.37+.32*y)*light)
          weathering(stone,block,face,light)
        }
      }
    }
  }
}

// A shallow eight-lobed rosette is cut into the crown voussoirs and the
// middle balustrade panels, where a low sun can catch its bevel.
function rosette(stone,side,x,y,t,size) {
  const ring = (r,depth,fluting) => Array.from({length:32},(_,i) => {
    const a = i*PI/16
    const width = size*(r+fluting*cos(8*a))
    return [side*(x+size*depth),y+width*cos(a),t+side*width*sin(a)]
  })
  const outer = ring(1,0,0), rim = ring(.91,.08,0)
  const petal = ring(.653,.028,.137), bud = ring(.241,.173,0)
  stone.strip(outer,rim,stone.edge,true)
  stone.strip(rim,petal,stone.grey,true,.79)
  stone.strip(petal,bud,stone.edge,true,.94)
  const center = [bud[0][0]+side*.003,y,t]
  for (let j = 0; j < bud.length; j++) {
    stone.face([bud[j],bud[(j+1)%bud.length],center],stone.grey,.81)
  }
}

function vault(stone) {
  const {radius:r, fine, grey, edge} = stone
  const count = fine ? 27 : 17
  const angles = Array.from({length:count+1},(_,i) => PI*(i/count-.5))
  web(stone,angles)
  courses(stone)
  for (let i = 0; i < count; i++) {
    const a = angles[i]+.0031, b = angles[i+1]-.0031
    const key = i === (count-1)/2
    const pt = (x,angle,dr) => [x,(r+dr)*cos(angle),stone.spread*(r+dr)*sin(angle)]
    const joints = fine ? (i%2 ? [-2.169,-1.31,-.416,.516,1.43,2.169] : [-2.169,-.967,.067,1.151,2.169])
      : [-2.169,-.143+.41*(i%2),2.169]
    for (let j = 1; j < joints.length; j++) {
      const l = joints[j-1]+.009, h = joints[j]-.009
      const light = x => .372+.403*(x/2.17)**2
      const panel = [pt(l,a,-.034),pt(h,a,-.034),pt(h,b,-.034),pt(l,b,-.034)]
      stone.face(panel,stone.stone(),[light(l),light(h),light(h),light(l)])
    }
    for (const side of signs) {
      const depth = key ? 2.269 : 2.238 + .007*stone.random()
      const profile = fine ? [[2.127,-.034],[depth,-.034],[depth+.024,.002],[depth,.047],
        [depth,.299],[depth+.017,.333],[depth+.017,.371],[2.139,.395]]
        : [[2.127,-.034],[depth,-.034],[depth,.305],[depth+.016,.353],[2.139,.395]]
      const course = angle => profile.map(([x,dr]) => pt(side*x,angle,dr))
      const light = fine ? [.71,.83,1.04,.89,.96,1.07,1,.62] : [.71,.93,1,.99,.64]
      stone.strip(course(side > 0 ? a : b),course(side > 0 ? b : a),key ? edge : grey,false,light)
      if (fine && key) rosette(stone,side,depth-.001,r+.171,0,.129)
    }
  }
}

function staircase(stone, walk = stone.batch) {
  const {index,fine} = stone
  const half = 1.823
  for (let i = 0; i < steps; i++) {
    const from = i*tread, to = (i+1)*tread
    const y = bridgeHeight(from,index), low = bridgeHeight(to,index)
    const shift = i%2 ? .163 : -.095
    const joins = fine ? [-half,-.61+shift,.536+shift,half] : [-half,shift,half]
    for (const sign of signs) {
      for (let j = 1; j < joins.length; j++) {
        const x = joins[j-1], end = joins[j]
        const block = stone.stone()
        const a = sign*from, b = sign*to
        const cuts = fine ? [x,x+.019,x+.34*(end-x),x+.68*(end-x),end-.018,end] : [x,x+.026,end-.026,end]
        const rows = fine ? 3 : 1
        function wear(px,t) {
          const edge = (abs(px)/half)**4
          const joint = px === x || px === end ? .543 : 1
          const rain = .071*sin(8.95*t+2.17*px)+.042*cos(6.39*px-3.56*t)
          const polish = .895+.142*Math.exp(-px*px*1.47)-.226*edge
          return (polish+rain)*joint*(1.044-.208*(abs(t-b)/tread)**3)
        }
        // Give each tread the same meltwater film as the paving at its
        // foot. A worn centre and longer streaks of frost cross the joints.
        const slate = block.clone().multiply(rgb(0xf0f2ff)).multiplyScalar(1.39)
        const stride = cuts.length
        for (let row = 0; row <= rows; row++) {
          const v = row/rows
          const t = a+(b-a)*v
          const frost = .89 + .082*sin(1.32*t+index)
          for (const [k,px] of cuts.entries()) {
            const color = slate.clone().multiplyScalar(wear(px,t))
            const p = walk.point(stone.x+px,y,stone.z+t,color,px/half*frost,v)
            if (!row || !k) continue
            if (sign > 0) walk.quad(p-stride-1,p-1,p,p-stride)
            else walk.quad(p-stride-1,p-stride,p,p-1)
          }
        }
        const lip = fine ? min(.022,(y-low)*.46) : 0
        const line = (h,inset) => [[x,h,b-sign*inset],[end,h,b-sign*inset]]
        const front = (p,q,shade) => stone.strip(sign > 0 ? p : q,sign > 0 ? q : p,block,false,shade)
        const foot = i === steps-1 ? low-.144 : low
        front(line(foot,0),line(y-lip,lip*.566),.63)
        if (fine) front(line(y-lip,lip*.566),line(y,0),1.06)
      }
    }
  }
}

function post(stone,x,t) {
  const {fine,grey,edge,index} = stone
  const y = crown(t,index)
  const square = (h,r) => {
    const shape = fine ? [[-.78,1],[.78,1],[1,.78],[1,-.78],[.78,-1],[-.78,-1],[-1,-.78],[-1,.78]]
      : [[-1,1],[1,1],[1,-1],[-1,-1]]
    return shape.map(([u,v]) => [x+r*u,y+h,t+r*v])
  }
  const body = fine ? [[.071,.192],[.207,.192],[.262,.151],[.297,.151],
    [.324,.126],[1.016,.126],[1.044,.163],[1.104,.163],[1.133,.124]]
    : [[.071,.189],[.224,.189],[.298,.13],[1.01,.13],[1.121,.161]]
  const rows = body.map(([h,r]) => square(h,r))
  for (let i = 1; i < rows.length; i++) {
    stone.strip(rows[i-1],rows[i],grey,true,i === 1 ? .716 : .937)
  }
  stone.face(rows.at(-1),edge,.86)
  const petals = fine ? 12 : 6
  const bud = fine ? [[1.121,.087],[1.161,.146],[1.219,.152],[1.278,.107],[1.327,.04]]
    : [[1.109,.114],[1.205,.155],[1.309,.051]]
  const rings = bud.map(([h,r]) => Array.from({length:petals},(_,i) => {
    const a = i*2*PI/petals
    const flute = fine && i%2 ? .813 : 1
    return [x+r*flute*sin(a),y+h,t+r*flute*cos(a)]
  }))
  for (let i = 1; i < rings.length; i++) {
    stone.strip(rings[i-1],rings[i],edge,true,i === 1 ? .689 : .973)
  }
  const top = rings.at(-1)
  for (let i = 0; i < petals; i++) {
    stone.face([top[i],top[(i+1)%petals],[x,top[i][1],t]],edge)
  }
}

function relief(stone,a,b,x,facing) {
  const border = (inset,dx) => {
    const lo = a+.168+inset, hi = b-.168-inset
    const mid = (lo+hi)*.5, cut = .05
    const bottom = .279+inset, top = .563-inset
    const contour = [[lo,bottom+cut],[lo,top-cut],[lo+cut,top],[mid,top],[hi-cut,top],
      [hi,top-cut],[hi,bottom+cut],[hi-cut,bottom],[mid,bottom],[lo+cut,bottom]]
    const p = contour.map(([t,h]) => [x+dx*facing,crown(t,stone.index)+h,t])
    return facing > 0 ? p : p.reverse()
  }
  const trim = border(.024,.021)
  stone.strip(border(0,-.002),trim,stone.grey,true,.66)
  stone.strip(trim,border(.046,-.002),stone.edge,true,.98)
}

function balustrade(stone,side) {
  const {fine,index,grey,edge} = stone
  const x = 2.024*side
  const posts = index%2 ? [-8.801,-5.917,-3.01,0,3.01,5.917,8.801]
    : [-8.801,-6.309,-3.792,-1.273,1.273,3.792,6.309,8.801]
  for (const t of posts) post(stone,x,t)
  const lower = fine ? [[2.247,-.251],[2.296,-.196],[2.296,-.105],[2.248,-.061],[2.248,.108],
    [2.205,.162],[2.138,.162],[2.138,.213],[2.097,.247],[2.097,.598],[2.137,.624],[2.137,.682],
    [2.111,.703],[1.936,.703],[1.905,.683],[1.905,.624],[1.951,.598],[1.951,.247],[1.91,.213],
    [1.908,.162],[1.784,.162],[1.784,-.251]]
    : [[2.294,-.238],[2.294,.098],[2.12,.166],[2.108,.65],
      [1.936,.65],[1.936,.156],[1.782,.156],[1.782,-.238]]
  const upper = fine ? [[2.121,.868],[2.143,.89],[2.143,.976],[2.11,1.013],
    [1.938,1.013],[1.905,.976],[1.905,.89],[1.927,.868]]
    : [[2.134,.851],[2.134,1.009],[1.914,1.009],[1.914,.851]]
  function beam(a,b,section,material,pieces) {
    const cut = t => section.map(([dx,h]) => [side*dx,crown(t,index)+h,t])
    function close(row,sign) {
      for (let i = 1; i < row.length; i++) {
        const p = row[i-1], q = row[i]
        if (p[1] === q[1]) continue
        const end = [p,q,[x,q[1],q[2]],[x,p[1],p[2]]]
        stone.face(side === sign ? end : end.reverse(),material)
      }
    }
    let start = cut(a)
    if (a === -halfLength) close(start,-1)
    for (let i = 1; i <= pieces; i++) {
      const end = cut(a+(b-a)*i/pieces)
      stone.strip(side > 0 ? start : end,side > 0 ? end : start,material,true)
      start = end
    }
    if (b === halfLength) close(start,1)
  }
  for (let j = 1; j < posts.length; j++) {
    const a = posts[j-1], b = posts[j], mid = (a+b)*.5
    const pieces = abs(mid) < 3 ? 4 : 1
    beam(j === 1 ? -halfLength : a,j === posts.length-1 ? halfLength : b,lower,grey,pieces)
    beam(a,b,upper,edge,pieces)
    if (fine) {
      relief(stone,a,b,2.097*side,side)
      relief(stone,a,b,1.951*side,-side)
      if (abs(mid)<1) {
        rosette(stone,side,2.096,crown(mid,index)+.422,mid,.09)
        rosette(stone,-side,-1.952,crown(mid,index)+.422,mid,.09)
      }
    }
    const bracket = fine ? [[.672,.099],[.727,.08],[.765,.052],[.817,.081],[.881,.153]]
      : [[.632,.087],[.749,.064],[.879,.127]]
    const course = (y,r) => [[x-.066,mid+r],[x+.066,mid+r],[x+.066,mid-r],[x-.066,mid-r]]
      .map(([px,t]) => [px,crown(t,index)+y,t])
    for (let i = 1; i < bracket.length; i++) {
      stone.strip(course(...bracket[i-1]),course(...bracket[i]),grey,true)
    }
  }
}

export function causewayBridge(art,x,z,index=0) {
  const stone = new Stonework(art.bridge,x,z,index)
  vault(stone)
  staircase(stone,art.snowWalk)
  for (const side of signs) balustrade(stone,side)
}
