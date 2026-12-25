import {Surface, rgb, vec, tau, seed, rock, plantFlex} from './sculpt.js'
import {songPavilion} from './west-architecture.js'
import {flower} from './lake-cherry.js'
import {peach} from './west-trees.js'
import {pavilion, boardStart, boardEnd, boardLevel, laneX, bankSnow} from './extension-ground.js'
import {shore} from './lake-ground.js'

const {sin, cos, ceil, PI} = Math
const ice = rgb(0xc5d7e5)
const powder = rgb(0xf7f9ff)
const cedar = rgb(0x56382c)
const basalt = rgb(0x525962)

function landing({timber,snow,drift},rng) {
  const {z} = pavilion
  const count = ceil((boardEnd-boardStart)/.298)
  const pitch = (boardEnd-boardStart)/count
  for (let j=0;j<count;j++) {
    const x = boardStart+pitch*(j+.5)
    const top = boardLevel(x)
    const tone = rgb(0x876552).multiplyScalar(.73+.43*rng())
    timber.box(x,top-.081,z,pitch-.009,.16,2.019+.083*rng(),tone)
  }
  for (const side of [-1,1]) {
    const width = boardEnd-boardStart
    const postZ = z+.917*side
    timber.box(boardStart+width*.5,boardLevel(boardEnd)-.253,postZ,width,.24,.159,cedar)
    for (let i=0;i<=6;i++) {
      const x = boardStart+.71+i*(width-1.136)/6
      const y = boardLevel(x)+.26
      timber.tube([vec(x,-.62,postZ),vec(x,y,postZ)],[.126,.102],cedar,10)
      timber.tube([vec(x,y-.084,postZ),vec(x,y-.047,postZ)],[.108,.108],rgb(0x997044),10)
      snow.tube([vec(x,y-.032,postZ),vec(x,y+.044,postZ),vec(x+.016,y+.074,postZ)],
        [.111,.105,.006],powder,10)
    }
    for (let i=0;i<=count*3;i++) {
      const x = boardStart+width*i/(3*count)
      const deposit = .38+.121*sin(3.62*x+side)+.088*cos(2.12*x)+.076*rng()
      for (const u of [-.17,0,.32,.68,.9,1]) {
        const depth = (.073+.029*sin(2.15*x+side)+.034*rng())*(1-u**3)-.01-(u<0?.13:0)
        const p = drift.point(x,boardLevel(x)+depth,z+side*(1.014-u*deposit),powder,depth,.014)
        if (i && u>-.17) {
          if (side>0) drift.quad(p-7,p-1,p,p-6)
          else drift.quad(p-7,p-6,p,p-1)
        }
      }
    }
  }
}

// Dark, flattened sprays break up the lower edge of each snow shelf.
// Make the needle tips and the crust share the same irregular outline.
function pineSpray({litter,snow,grove},apex,radius,angle,rng,compact) {
  const sides = compact ? 8 : 11
  const fir = rgb(0x223936), tip = rgb(0x50665a)
  const crown = []
  for (let i=0;i<sides;i++) {
    const a = i*tau/sides
    const reach = (.73+.47*rng())*radius
    const along = reach*cos(a), across = reach*.64*sin(a)
    const dx = along*cos(angle)-across*sin(angle)
    const dz = along*sin(angle)+across*cos(angle)
    const dy = radius*(.162*rng()-.13+.064*cos(3*a))
    const edge = apex.clone().add(vec(dx,dy,dz))
    crown.push(edge)
    const shade = fir.clone().lerp(tip,rng()*.62)
    for (let j=0;j<(compact ? 1 : 3);j++) {
      const spread = .16*radius
      const start = apex.clone().lerp(edge,.48+.32*rng())
      const end = edge.clone().add(vec((rng()-.5)*spread,.09*radius-.23*radius*rng(),(rng()-.5)*spread))
      const id = litter.point(start.x,start.y,start.z,shade)
      litter.point(end.x-.092*dz,end.y,end.z+.092*dx,tip)
      litter.point(end.x+.052*dz,end.y+.081*radius,end.z-.052*dx,shade)
      litter.indices.push(id,id+2,id+1)
    }
  }
  // The last few centimetres are lifted sprays of needles. Sample the
  // airy top of the pine atlas around the solid sculpted crown.
  for (const [i,edge] of crown.entries()) {
    const start = grove.uv.length
    const center = apex.clone().lerp(edge,.87)
    const width = radius*(.64+.61*rng())
    const tint = rgb(0x819493).multiplyScalar(.66+.46*rng())
    grove.card(center,width,.49*width,angle+i*.97,.72*rng()-.31,.53*(rng()-.5),tint)
    for (let j=start;j<grove.uv.length;j+=2) {
      grove.uv[j] += 2
    }
  }
  // Keep the sequence of neighbouring trunks and sprays independent of
  // how finely we tessellate the snow. Tuck the hem into the needles.
  const shoulders = crown.map(()=>[.129+.115*rng(),.83+.16*rng()])
  const detail = seed(Math.round(7919*apex.x+1439*apex.z+6067*apex.y))
  const underside = litter.point(apex.x,apex.y-.216*radius,apex.z,fir)
  const peak = snow.point(apex.x,apex.y+.27*radius,apex.z,powder)
  const edgePoints = []
  for (const [i,corner] of crown.entries()) {
    const next = (i+1)%sides
    for (const t of [0,.29,.61]) {
      const [depth,reach] = shoulders[i]
      const height = depth+t*(shoulders[next][0]-depth)
      const scale = reach+t*(shoulders[next][1]-reach)
      const edge = corner.clone().lerp(crown[next],t)
      const fold = t===0 ? 1 : .76+.24*detail()
      const rim = apex.clone().lerp(edge,scale*fold)
      const shoulder = apex.clone().lerp(edge,.57*fold)
      const turn = apex.clone().lerp(rim,.92+.06*detail())
      const drop = radius*(.012+.071*detail()**2)
      const lip = snow.point(shoulder.x,shoulder.y+radius*height,shoulder.z,powder)
      snow.point(turn.x,turn.y+.099*radius-.32*drop,turn.z,powder)
      snow.point(rim.x,rim.y+.032*radius-drop,rim.z,ice)
      const lower = apex.clone().lerp(edge,fold*(.93+.094*detail()))
      lower.y -= drop
      const tuft = litter.point(lower.x,lower.y,lower.z,tip)
      litter.point(rim.x,rim.y+.036*radius-drop,rim.z,fir)
      edgePoints.push({lip,tuft})

      // Unequal fans on the exposed tips catch a little of the sky. The
      // fan has depth even when viewed edge-on from the lakeshore.
      const root = lower.clone().lerp(apex,.14)
      const bearing = Math.atan2(lower.z-apex.z,lower.x-apex.x)
      const span = radius*(.15+.22*detail())
      const shade = tip.clone().lerp(rgb(0x809481),detail()*.61)
      for (let k=-2;k<=2;k++){
        const a = bearing+k*.37+.39*(detail()-.5)
        const len = span*(.57+.54*detail())
        const width = len*(.043+.078*detail())
        const start = litter.point(root.x-width*sin(a),root.y,root.z+width*cos(a),fir)
        litter.point(root.x+width*sin(a),root.y+width*.67,root.z-width*cos(a),tip)
        litter.point(root.x+len*cos(a),root.y+len*(detail()-.48),root.z+len*sin(a),shade)
        litter.indices.push(start,start+1,start+2)
      }
    }
  }
  for (const [i,{lip,tuft}] of edgePoints.entries()) {
    const next = edgePoints[(i+1)%edgePoints.length]
    snow.indices.push(peak,next.lip,lip)
    snow.quad(lip,next.lip,next.lip+1,lip+1)
    snow.quad(lip+1,next.lip+1,next.lip+2,lip+2)
    litter.indices.push(underside,tuft,next.tuft)
    litter.quad(tuft+1,next.tuft+1,next.tuft,tuft)
  }
}

export function leaningPine(art,x,y,z,size,angle,rng,compact=false) {
  const bend=plantFlex([art.trunk,art.snow,art.grove,art.litter],y,5.9*size,.242)
  const bark = rgb(0x503f33)
  const at = (u,h,v) => vec(x+size*(u*cos(angle)-v*sin(angle)),y+h*size,z+size*(v*cos(angle)+u*sin(angle)))
  const wood = [[0,-.39,0,.44],[.08,.24,-.03,.41],[-.16,.96,.1,.32],[-.54,1.72,.04,.287],
    [-.39,2.48,-.23,.241],[-.83,3.13,-.24,.229],[-1.71,3.61,-.13,.181],
    [-1.84,4.28,.06,.15],[-2.23,4.74,.13,.127],[-2.02,5.46,.22,.091],[-2.57,5.89,.17,.04]]
  const trunk = wood.map(p=>at(...p))
  const bends = [], radii = []
  for (const [i,p] of trunk.entries()) {
    if (i) {
      const before = trunk[Math.max(0,i-2)]
      const after = trunk[Math.min(trunk.length-1,i+1)]
      const halfway = p.clone().add(trunk[i-1]).multiplyScalar(.5625)
      halfway.addScaledVector(before,-.0625).addScaledVector(after,-.0625)
      bends.push(halfway)
      radii.push(size*(wood[i][3]+wood[i-1][3])*.5)
    }
    bends.push(p)
    radii.push(wood[i][3]*size)
  }
  art.trunk.tube(bends,radii,bark,12,true)
  for (const [index,reach,direction,rise] of [
    [3,2.06,1.23,.47],[4,2.44,.32,.51],[5,2.21,3.25,.54],[6,1.56,5.12,.37],
    [7,1.91,2.32,.44],[8,1.52,.04,.59],[9,1.36,3.7,.44],[10,.75,1.72,.23]
  ]) {
    const origin = trunk[index]
    const a = direction+angle
    const tip = origin.clone().add(vec(cos(a)*reach,rise,sin(a)*reach).multiplyScalar(size))
    const knee = origin.clone().lerp(tip,.4).add(vec(.089,-.164,-.136).multiplyScalar(size))
    const joint = origin.clone().lerp(tip,.73).add(vec(-.13,.034,.122).multiplyScalar(size))
    const thickness = size*(.13-.007*index)
    art.trunk.tube([origin,knee,joint,tip],[thickness,.83*thickness,.54*thickness,.031],bark,7,true)
    for (let j=0;j<(compact ? 4 : 5);j++) {
      const start = j===0?knee:j<3?joint:tip
      const r = (.37+.52*rng())*size
      const yaw = a+(j%2?-1:1)*(.13+1.46*rng())
      const spray = start.clone().add(vec(r*cos(yaw),(.17+.21*rng())*size,r*sin(yaw)))
      art.trunk.tube([start,spray],[.041*size,.016*size],bark,5)
      pineSpray(art,spray,(.48+.51*rng())*size,yaw,rng,compact)
    }
  }
  bend()
}

// Reuse the old cherry's curled petals on the short spurs of the plum.
// Each shoot's centre and normal come from the cup built along the twig.
function plum(art,x,y,z,size,yaw) {
  const cups = new Surface('pink')
  peach({...art,pink:cups},x,y-.094,z,size,yaw,1)
  art.trunks.push([x,z,.31*size])
  const rng = seed(Math.round(2e5*z))
  const buds = {sakura:art.sakura,vermilion:true,rng}
  for (let i=0;i<cups.uv.length;i+=2) {
    if (cups.uv[i]!==.028) continue
    const center = vec().fromArray(cups.positions,1.5*i)
    const a = vec().fromArray(cups.positions,1.5*i+3).sub(center)
    const b = vec().fromArray(cups.positions,1.5*i+6).sub(center)
    const axis = a.cross(b).normalize()
    const radius = size*(.051+.039*rng())
    flower(buds,center,radius,axis,false)
    if (rng()<.54) {
      const next = center.clone().addScaledVector(axis,.028)
      const direction = vec(rng()-.5,rng()-.31,rng()-.5).normalize()
      flower(buds,next,radius*.72,direction,false)
    }
  }
}

export function winterGarden(art) {
  const rng = seed(63019)
  const {x,z,base,scale} = pavilion
  songPavilion(art,x,base,z,scale,-PI*.5)
  landing(art,rng)
  // A low shelf separates the snow pavilion from the pine on its left.
  for (const [dx,dz,w,h,d] of [
    [2.94,-3.97,2.36,1.49,2.66],[.84,-3.62,1.17,.82,1.77],
    [3.37,-6.36,1.81,.91,2.49],[1.73,-6.87,1.47,.58,1.51],
    [3.06,-1.36,1.1,.53,1.44],[-.96,-2.56,1.03,.46,.72],
    [1.87,2.49,.97,.76,1.37],[.64,3.34,.78,.53,.94],
    [.13,2.45,1.11,.35,.92],[-1.03,2.47,.56,.31,.61]
  ]) rock(art.stones,rng,x+dx,0,z+dz,w,h,d,basalt,true,12)
  leaningPine(art,x+2.73,.96,z-4.07,1.18,1.46,rng)
  leaningPine(art,-14.1,11.27,-127.3,.893,.31,rng)
  const point = laneX(-71.48,1)+2.91
  plum(art,point,bankSnow(point,-71.48),-71.48,1.15,1.23)
  plum(art,21.04,shore(21.04,-1.22),-1.22,.93,1.13)
  plum(art,-18.96,shore(-18.96,38.72),38.72,.94,.307)
  reedBanks(art)
}

// Feathery seed heads tilt together with the wind at the water's edge.
function reeds({leaf},rng,x,z,size,count) {
  const umber = rgb(0x705031)
  const wheat = rgb(0xc59154)
  const frost = rgb(0xf8ebd8)
  for (let i=0;i<count;i++) {
    const a = i*2.4, spread = size*(.16+.76*rng())
    const px = x+cos(a)*spread, pz = z+sin(a)*spread*.77
    const height = size*(.81+.85*rng())
    const phase = 1.66*x+.617*z+.42*rng()
    const dx = height*(.15+.34*cos(a))
    const dz = height*(.08+.25*sin(a))
    const stem = t=>vec(px+dx*t*t,height*t,pz+dz*t*t)
    function tip(p,t,tone) {
      return leaf.point(p.x,p.y,p.z,tone,t*t*.38,phase)
    }
    // The lower shaft and a bent blade share their first node.
    const side = vec(-sin(a),0,cos(a))
    const base = stem(-.168)
    const stalk = umber.clone().lerp(wheat,rng()*.87)
    const index = tip(base,0,umber)
    tip(base.clone().addScaledVector(side,.028*size),0,umber)
    const elbow = stem(.59)
    tip(elbow,.59,stalk)
    tip(elbow.clone().addScaledVector(side,.015*size),.59,stalk)
    tip(stem(1),1,wheat)
    leaf.quad(index,index+1,index+3,index+2)
    leaf.indices.push(index+2,index+3,index+4)
    const bend = stem(.48).add(vec(.2*size*cos(a),-.061,.22*size*sin(a)))
    const end = bend.clone().add(vec(.23*size*cos(a),-.243*size,.23*size*sin(a)))
    tip(bend,.48,wheat)
    tip(bend.clone().addScaledVector(side,.051),.48,stalk)
    tip(end,.83,umber)
    leaf.quad(index,index+1,index+6,index+5)
    leaf.indices.push(index+5,index+6,index+7)
    if (rng()<.28) continue
    const head = stem(.95)
    const span = vec(.146+.14*rng(),.182+.14*rng(),-.09+.19*rng()).multiplyScalar(size)
    const snow = wheat.clone().lerp(frost,.39+.61*rng())
    for (let j=0;j<6;j++) {
      const root = head.clone().addScaledVector(span,.051*j)
      const wisp = head.clone().addScaledVector(span,.77+.4*rng())
      wisp.x += size*.079*cos(j*1.25)
      wisp.z += size*.084*sin(j*1.25)
      const mid = root.clone().lerp(wisp,.42)
      mid.y += size*.049*rng()
      const k = tip(root,1,stalk)
      tip(mid,1.05,snow)
      tip(mid.clone().addScaledVector(side,.023*size),1.05,frost)
      tip(wisp,1.12,snow)
      leaf.indices.push(k,k+1,k+2,k+1,k+3,k+2)
    }
  }
}

function reedBanks(art) {
  const rng = seed(1419)
  for (const patch of [
    [-29.88,-77.84,.89,29],[-28.87,-78.64,.81,24],[-29.97,-79.36,.67,23],
    [-31.23,-78.71,.87,15],[-31.92,-79.75,.62,19],[-30.28,-81.13,1.18,16],
    [-27.76,-65.62,1.21,26],[-29.08,-65.33,.93,21],[-30.32,-65.74,.72,12],
    [-32.72,-86.98,.69,12],[-33.49,-88.14,.97,19],
    [45.86,-71.71,.93,19],[45.44,-72.52,.68,10],[49.16,-64.47,.75,16],
    [35.94,-63.16,.86,23],[36.04,-62.11,.68,8],
    [-15.83,-24.73,.59,15],[-16.33,-25.47,.47,13],
    [12.91,8.14,.85,17],[13.47,8.04,.65,8],[-12.56,35.48,.64,16]
  ]) reeds(art,rng,...patch)
}
