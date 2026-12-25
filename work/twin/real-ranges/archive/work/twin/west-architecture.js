import {rgb, tau, vec} from './sculpt.js'

const {sin, cos, tan, abs, PI} = Math
const sides = [-1, 1]
const lacquer = rgb(0x8e3825), cinnabar = rgb(0xb55332), cedar = rgb(0x60352a)
const shadow = rgb(0x352523), plank = rgb(0x9c613d), brass = rgb(0xc2924d)
const tile = rgb(0x35444a), ink = rgb(0x263137), patina = rgb(0x4b7169)
const ashlar = rgb(0x8a918b), coping = rgb(0xb4b4a3), lime = rgb(0xe0d7bd)
const paper = rgb(0xe6ad65), flame = rgb(0xffad50)
const tint = (color, value) => color.clone().multiplyScalar(value)

// Bake local coordinates into the map's shared surfaces. The packer stores
// the vertex buffers, so offsets and rotations must survive without a scene node.
export class Frame {
  constructor(art, x, y, z, scale, yaw) {
    this.art = art
    this.scale = scale
    this.yaw = yaw
    const c = scale * cos(yaw), s = scale * sin(yaw)
    this.point = (u, h, v) => [x + c*u + s*v, y + scale*h, z + c*v - s*u]
  }
  at(x, y, z, yaw = 0) {
    return new Frame(this.art, ...this.point(x,y,z), this.scale, this.yaw + yaw)
  }
  box(batch, x, y, z, w, h, d, color) {
    const s = this.scale
    batch.box(...this.point(x,y,z), w*s, h*s, d*s, color, this.yaw)
  }
  rod(batch, path, radius, color, count = 5) {
    const radii = path.map((_, i) => (Array.isArray(radius) ? radius[i] : radius) * this.scale)
    batch.tube(path.map(p => vec(...this.point(...p))), radii, color, count)
  }
}

// Radius is measured to the middle of a side, keeping the flats aligned
// with the columns and gallery fronts on both the tower and the pavilion.
function turning(frame, batch, n, profile, color, lid = false) {
  const points = profile.map(([radius, height]) => Array.from({length:n}, (_,i) => {
    const a = (i - .5) * tau / n
    const r = radius / cos(PI / n)
    return frame.point(sin(a)*r, height, cos(a)*r)
  }))
  for (let j = 1; j < profile.length; j++) {
    const lo = points[j-1], hi = points[j]
    const shade = Array.isArray(color) ? color[j-1] : color
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n
      batch.face([lo[i],lo[k],hi[k],hi[i]], shade)
    }
  }
  if (lid) {
    const cap = points.at(-1)
    const shade = Array.isArray(color) ? color.at(-1) : color
    const ids = cap.map(p => batch.point(...p,shade,p[0],p[2]))
    for (let i = 2; i < n; i++) batch.indices.push(ids[0],ids[i-1],ids[i])
  }
}

function sheet(frame, batch, across, down, sample, color) {
  const stride = across + 1
  for (let j = 0; j <= down; j++) {
    for (let i = 0; i <= across; i++) {
      const p = sample(i/across, j/down)
      const c = typeof color === 'function' ? color(i,j) : color
      const index = batch.point(...frame.point(...p), c, i/across, j/down)
      if (i && j) batch.quad(index-stride-1, index-1, index, index-stride)
    }
  }
}

// The rake and the drip edge lift together. A separate dark soffit makes
// the eave read edge-on, as well as from a boat or a high flying camera.
function roofFace(frame, topWidth, width, inner, outer, y, rise, lift, thickness, detail) {
  const {roof, timber} = frame.art
  const count = detail ? 18 : 10
  const steps = detail ? 6 : 4
  function slope(u, v, drop = 0) {
    const t = 2*u - 1
    const curl = abs(t)**3.6 * v**2.8
    const flare = lift * .31 * curl
    const x = t * (topWidth + (width - topWidth)*(v + flare/(outer-inner)))
    const z = inner + (outer - inner)*v + flare
    const rib = detail && Math.round(u*count)%2 === 0 ? .024*v : 0
    return [x, y + rise*(1-v)**1.9 + lift*curl + rib - drop, z]
  }
  sheet(frame,roof,count,steps,slope,(i,j) => {
    const streak = i%2 ? .81 : 1.17
    return tint(tile, streak * (.94 + .13*sin(i*2.47) + .12*j/steps))
  })
  if (frame.art.snow) {
    // Above the ridges the wind scours the tiles. The lower pitches
    // collect a continuous bank with a turned edge just shy of the drip.
    const phase = frame.yaw * 3.7 + frame.point(0,y,0)[1]
    const margin = (u,v) => {
      const ripple = sin(18*u + phase) + .43*sin(36*u - phase)
      const edge = .971 + .015*ripple
      const [x,h,z] = slope(u,edge*v)
      const cap = (.104 + .023*ripple + .023*sin(6*v+phase+4*u)) / Math.sqrt(frame.scale)
      return [x,h+cap*(.61 + .47*v),z]
    }
    const snow = frame.art.snow
    const white = rgb(0xf6f8ff), cool = rgb(0xc6d3e3)
    sheet(frame,snow,count,steps,margin,white)
    sheet(frame,snow,count,2,(u,v) => {
      const [x,h,z] = margin(u,1)
      const bottom = slope(u,1)[1]
      return [x,h+(bottom-.014-h)*v,z+.046*sin(PI*v)+.022*v]
    }, (i,j) => j === 2 ? cool : white)
  }
  sheet(frame,roof,count,1,(u,v) => slope(u,1,v*thickness), (i,j) => j ? ink : patina)
  sheet(frame,timber,count,2,(u,v) => slope(u,1-v,thickness), (i,j) => j ? shadow : cedar)
  const hip = []
  for (let j = 0; j <= steps; j++) {
    const [x,h,z] = slope(1,j/steps)
    hip.push([x,h+.29*thickness,z])
  }
  const [x,h,z] = hip.at(-1)
  const r = thickness*.58
  hip.push([x+.83*r,h+.96*r,z+.9*r], [x+1.11*r,h+2.14*r,z+1.2*r])
  frame.rod(roof,hip,hip.map((_,i) => i === hip.length-1 ? .17*r : r),patina,detail ? 8 : 5)
  if (!detail) return
  for (let i = 1; i < count/2; i++) {
    const u = i*2/count
    const flute = Array.from({length:steps+1},(_,j) => slope(u,j/steps))
    const end = flute.at(-1)
    flute.push([end[0],end[1]-.018,end[2]+.045])
    frame.rod(roof,flute,flute.map((_,j) => .013+.004*j),tile)
    frame.rod(timber,[slope(u,.36,thickness),slope(u,.78,thickness),slope(u,.97,thickness)],
      [.029,.045,.049],i%2 ? cedar : lacquer,5)
  }
}

export function lantern(frame, size) {
  const {roof, timber, wick, lamps} = frame.art
  const lamp = new Frame(frame.art,...frame.point(0,0,0),frame.scale * size,frame.yaw)
  turning(lamp,wick,6,[[.134,-.19],[.166,-.123],[.166,.125],[.134,.19]],flame)
  turning(lamp,roof,6,[[.19,.168],[.2,.2],[.064,.237],[.029,.291]],[cedar,brass,shadow])
  turning(lamp,timber,6,[[.017,-.35],[.039,-.251],[.174,-.201],[.173,-.167]],[lacquer,brass,cedar])
  for (let i = 0; i < 6; i++) {
    const edge = lamp.at(0,0,0,(i+.5)*tau/6)
    edge.rod(timber,[[0,-.18,.161],[0,-.125,.196],[0,.13,.196],[0,.18,.161]],.01,cedar,4)
  }
  lamps.push(lamp.point(0,0,0))
}

function gallery(frame, halfWidth, y, radius, height, count) {
  const {timber} = frame.art
  for (const h of [.22,.94]) {
    frame.box(timber,0,y+h*height,radius,halfWidth*2,.103*height,.131*height,h>.5 ? cinnabar : cedar)
  }
  for (let i = 0; i < count; i++) {
    const corner = i === 0
    const x = halfWidth * (2*i/count - 1)
    const size = height * (corner ? .172 : .08)
    const h = height * (corner ? 1.17 : .93)
    frame.box(timber,x,y+h*.5,radius,size,h,size,corner ? cinnabar : lacquer)
    if (corner) frame.box(timber,x,y+h,radius,size*1.23,size*.66,size*1.23,brass)
  }
}

function bracket(frame, wide, fine) {
  const {timber} = frame.art
  frame.box(timber,0,0,0,.46*wide,.26*wide,.46*wide,cedar)
  frame.box(timber,0,.17*wide,.07*wide,1.36*wide,.161*wide,.242*wide,cinnabar)
  frame.box(timber,0,.31*wide,.29*wide,.22*wide,.215*wide,1.16*wide,patina)
  if (!fine) return
  for (const sign of sides) {
    frame.box(timber,.54*sign*wide,.289*wide,.07*wide,.23*wide,.2*wide,.3*wide,brass)
    frame.rod(timber,[[0,0,.032*wide],[sign*.52*wide,.16*wide,.29*wide],
      [sign*.84*wide,.38*wide,.37*wide]],.086*wide,lacquer)
  }
  frame.box(timber,0,.432*wide,.24*wide,1.92*wide,.125*wide,.34*wide,cinnabar)
}

function towerFinial(frame) {
  const {roof} = frame.art
  turning(frame,roof,12,[[.58,-.28],[.71,.05],[.59,.23],[.32,.51],[.35,.71],[.62,.82],
    [.66,1.1],[.58,1.38],[.27,1.67],[.24,1.83],[.4,1.91],[.17,2],[.093,5.14]],
    [ink,patina,patina,brass,patina,brass,brass,brass,cedar,brass,brass,patina])
  for (let i = 0; i < 7; i++) {
    const y = 2.15 + i*.375, r = .73-i*.071
    turning(frame,roof,10,[[.125,y-.1],[r,y],[r*.92,y+.068],[.126,y+.145]], [cedar,brass,patina])
  }
  turning(frame,roof,10,[[.087,4.67],[.37,4.84],[.11,4.94],[.14,5.16],[.263,5.36],
    [.231,5.51],[.08,5.68],[.012,6.36]],brass,true)
}

// Five octagonal galleries around a continuous masonry core, after the
// Southern Song rebuilding shown in the Xihu qingqu tu handscroll.
export function leifengTower(art,x,y,z,scale=1,yaw=0) {
  const frame = new Frame(art,x,y,z,scale,yaw)
  const {stones, plaster, timber, roof, wick} = art
  turning(frame,stones,8,[[6.98,-1.9],[6.98,.18],[6.73,.25],[6.54,.27],
    [6.48,.71],[6.7,.8],[6.7,.98]],[ashlar,coping,coping,ashlar,cedar,coping],true)
  for (let j = 0; j < 5; j++) {
    const height = .21 + j*.153
    frame.box(stones,0,height*.5-.08,7.758-j*.266,2.18,height+.16,.298,j%2 ? ashlar : coping)
  }
  const floors = [.98,7.12,12.64,17.83,22.62]
  for (let i = 0; i < floors.length; i++) {
    const base = floors[i], last = i === floors.length-1
    const size = 1-i*.069
    const core = 4.57*size, post = 5.33*size, eave = (i ? 8.53 : 7.77)*size
    const next = last ? 29.64 : floors[i+1]-.19
    const ceiling = base + [4.26,3.85,3.61,3.38,3.18][i]
    const upper = last ? .37 : core*.87
    const half = tan(PI/8)
    const wallTop = ceiling + (next-ceiling)*((eave-core)/(eave-upper))**1.9 - .09*size
    turning(frame,plaster,8,[[core,base],[core,wallTop]],rgb(0xc69465),true)
    if (i) {
      turning(frame,timber,8,[[core,base-.58],[5.8*size,base-.22],[5.89*size,base-.14],
        [5.89*size,base]],[shadow,patina,cinnabar],true)
    }
    for (let j = 0; j < 8; j++) {
      const face = frame.at(0,base,0,j*tau/8)
      const h = ceiling-base, span = post*half
      const corner = face.at(-span,0,post,-PI/8)
      face.box(timber,0,h-.51*size,post,span*2,.42*size,.31*size,cedar)
      face.box(timber,0,h-.731*size,post,span*2,.088*size,.34*size,brass)
      face.box(timber,0,h*.48,core+.033,core*half*1.48,h*.93,.15,shadow)
      for (const k of [-1,0,1]) {
        const warm = k === 0 || (j+2*i+k)%4 !== 0
        const shade = warm ? flame : (i+j+k)%3 === 0 ? paper : plank
        const dx = .89*k*size
        if (k === 0 && i && j%2 === 0) art.lamps.push(face.point(0,h*.48,core+.25))
        face.box(warm ? wick : timber,dx,h*.48,core+.124,.718*size,h*.57,.07,shade)
        face.box(timber,dx,h*.48,core+.18,.078*size,h*.595,.076,cedar)
      }
      face.box(timber,0,h*.64,core+.201,2.66*size,.116*size,.088,cedar)
      for (const offset of [-span,span*.5,-span*.5]) {
        face.box(timber,offset,h*.456,post,.223*size,h*.92,.223*size,offset===-span ? cinnabar : lacquer)
      }
      bracket(corner.at(0,h-.63*size,0),size,false)
      corner.rod(timber,[[0,h-.27*size,0],[0,h+.27*size,1.29*size]],.151*size,lacquer)
      for (const sign of sides) {
        face.rod(timber,[[sign*span*.5,h-.37*size,post],[sign*span*.61,h-.051*size,6.38*size]],
          .109*size,cedar,4)
      }
      if (i === 0 && j === 0) {
        for (const sign of sides) gallery(face.at(sign*1.678,0,0),.691,0,5.73,.899,2)
        face.box(timber,0,1.238,core+.249,1.594,2.473,.135,shadow)
        face.box(timber,0,2.527,core+.265,1.738,.151,.218,cinnabar)
      } else {
        gallery(face,5.73*size*half,0,5.73*size,.899*size,6)
      }
      roofFace(face,upper*half,eave*half,upper,eave,h,next-ceiling,.968*size,.237*size,false)
      const bell = face.at(0,0,0,-PI/8)
      const az = (eave+.15*size)/cos(PI/8)
      bell.rod(timber,[[0,h+.63*size,az],[0,h+.04*size,az]],.033*size,cedar,4)
      turning(bell.at(0,h,az),roof,5,[[.121*size,-.15*size],[.069*size,.076*size]],brass)
    }
  }
  towerFinial(frame.at(0,29.64,0))
}

// A ring of fan-shaped paving extends the tower's eight-sided footprint.
// The low rails leave a clear view over the approaching dike when on foot.
export function lookout(art,x,y,z,openings=[]) {
  const {stones,wick,lamps,roof}=art
  const frame=new Frame(art,x,y,z,1,.274)
  const ring=(r,h,a)=>frame.point(r*sin(a),h,r*cos(a))
  const segments=24
  const step=tau/segments
  turning(frame,stones,segments,[[9.29,-1.29],[9.18,-.26],[9.35,-.18],[9.35,-.057]],ashlar,true)
  const palette=[0x989485,0xaba89d,0x868785,0x938b7b,0x888984].map(rgb)
  for(let j=0;j<7;j++){
    const r0=2.62+j*.95,r1=r0+.939
    for(let i=0;i<segments*2;i++){
      const a=step*(i*.5+(j%2)*.25)
      const b=a+step*.5-.0023
      const tone=palette[(i*7+j*11+Math.floor(i/5))%palette.length]
      stones.face([ring(r0,0,a),ring(r1,0,a),ring(r1,0,b),ring(r0,0,b)],tone)
    }
  }
  for(let i=0;i<segments;i++){
    const span=9.07*tan(step*.5)
    const face=frame.at(0,0,0,i*step)
    if(!openings.includes(i)){
      face.box(stones,0,.07,9.12,span*2+.03,.14,.38,ashlar)
      face.box(stones,0,.55,9.07,span*2,.104,.118,coping)
      if (art.snow) {
        const top = Array.from({length:11},(_,k) => [(k/5-1)*span,.612,9.07+.012*sin(k+i*2)])
        face.rod(art.snow,top,top.map((_,k)=>.061+.018*sin(.9*k+i)),rgb(0xf9faff),8)
      }
      face.box(stones,0,.32,9.07,span*2,.073,.086,ashlar)
      for(const dx of [-span*.51,0,span*.51])face.box(stones,dx,.332,9.07,.083,.41,.089,ashlar)
    }
    const post=face.at(-span,0,9.07)
    turning(post,stones,8,[[.19,0],[.19,.21],[.122,.25],[.122,.759],[.167,.823],[.119,.909]],coping,true)
    if(i%4===0){
      turning(post,wick,6,[[.118,.912],[.118,1.148]],paper)
      turning(post,art.timber,6,[[.152,.893],[.152,.92],[.135,.94]],brass)
      turning(post,art.timber,6,[[.141,1.114],[.151,1.14],[.154,1.16]],shadow)
      for(let side=0;side<6;side++){
        const rib=post.at(0,0,0,side*tau/6)
        rib.box(art.timber,.068,1.027,.119,.019,.222,.019,shadow)
        rib.box(art.timber,0,1.076,.12,.124,.007,.006,cedar)
        rib.box(art.timber,0,.978,.12,.124,.007,.006,cedar)
      }
      turning(post,roof,6,[[.21,1.152],[.21,1.197],[.071,1.28],[.038,1.39]],tile,true)
      if (art.snow) turning(post,art.snow,6,[[.215,1.19],[.21,1.228],[.09,1.341],[.043,1.414],[.016,1.425]],rgb(0xf5f7ff),true)
      lamps.push(post.point(0,1.029,0))
    } else if (art.snow) {
      const h=.97+.027*sin(i*7.3)
      post.rod(art.snow,[[0,.88,0],[.004,.916,.003],[.012,h,-.008],[.02,h+.023,-.017]],
        [.131,.146,.101,.001],rgb(0xf7f9ff),10)
    }
  }
}

export function songPavilion(art,x,y,z,scale=1,yaw=0) {
  const frame = new Frame(art,x,y,z,scale,yaw)
  const {stones, timber, roof} = art
  turning(frame,stones,6,[[2.04,-.94],[2.04,.032],[1.95,.091],[1.95,.122],[2,.156],[2,.21]],
    [ashlar,coping,ashlar,ashlar,coping],true)
  const post = 1.58, span = post*tan(PI/6)
  for (let j = 0; j < 6; j++) {
    const face = frame.at(0,0,0,j*tau/6)
    const column = face.at(-span,0,post,-PI/6)
    turning(column,stones,8,[[.193,.21],[.192,.262],[.153,.312],[.151,.374],[.112,.421]],ashlar)
    turning(column,timber,12,[[.113,.414],[.117,.578],[.111,1.52],[.098,2.79]],lacquer)
    turning(column,timber,12,[[.119,.426],[.119,.474]],brass)
    bracket(column.at(0,2.772,0),.82,true)
    bracket(face.at(0,2.781,post),.63,true)
    face.box(timber,0,2.696,post,span*2,.183,.155,cedar)
    face.box(timber,0,2.626,post,span*2,.034,.173,brass)
    face.box(timber,0,3.061,post,span*2,.128,.23,patina)
    face.box(timber,0,3.139,post+.461,span*2.58,.207,.149,cedar)
    if (j%3 !== 0) {
      gallery(face,span,.21,post,.83,6)
      face.box(timber,0,.591,post-.157,span*1.87,.083,.345,plank)
      if (art.snow) {
        const line = [[-span,.968,post],[-.46,.976,post],[.27,.951,post],[span,.973,post]]
        face.rod(art.snow,line,[.043,.067,.034,.058],rgb(0xf8f9ff),7)
      }
      for (const sign of sides) {
        face.box(timber,sign*.58,.403,post-.172,.077,.37,.233,cedar)
      }
    }
    if (j === 1 || j === 4) {
      face.rod(timber,[[0,3.19,2.09],[0,2.817,2.09]],.014,brass)
      lantern(face.at(0,2.51,2.09),1.09)
    }
    roofFace(face,.061*tan(PI/6),2.47*tan(PI/6),.061,2.47,3.21,1.848,.511,.133,true)
    const rafter = column.at(0,0,-post/cos(PI/6))
    rafter.rod(timber,[[0,4.887,.09],[0,3.79,1.049],[0,3.213,1.925],[0,3.365,2.614],
      [0,3.574,2.956]],[.065,.084,.096,.097,.074],cinnabar,7)
  }
  turning(frame,roof,10,[[.072,4.861],[.211,5.046],[.185,5.121],[.091,5.16],[.133,5.227],
    [.097,5.268],[.059,5.32],[.141,5.433],[.13,5.543],[.029,5.686],[.008,5.804]],
    [ink,patina,patina,brass,brass,patina,brass,brass,brass,brass],true)
}

export function hippedRoof(frame, width, depth, y, rise, lift, thickness) {
  const {roof} = frame.art
  const ridge = width-depth
  for (const sign of sides) {
    const face = frame.at(0,0,0,sign === 1 ? 0 : PI)
    const end = face.at(0,0,0,PI/2)
    roofFace(face,ridge,width,0,depth,y,rise,lift,thickness,false)
    roofFace(end,.012,depth,ridge,width,y,rise,lift,thickness,false)
    const h = y+rise
    const crest = [[ridge-.28*thickness,h,0],[ridge+.54*thickness,h+.78*thickness,0],
      [ridge+.98*thickness,h+2.34*thickness,0],[ridge+.62*thickness,h+2.91*thickness,0]]
    face.rod(roof,crest,[1.15*thickness,1.21*thickness,.59*thickness,.1*thickness],patina,6)
  }
  frame.box(roof,0,y+rise,0,2*ridge,1.52*thickness,1.89*thickness,ink)
  frame.box(roof,0,y+rise+.74*thickness,0,2*ridge,.58*thickness,1.57*thickness,patina)
}

function hall(frame, width, depth, height, bays, main) {
  const {timber, stones, plaster, wick} = frame.art
  const eave = main ? 1.66 : .99
  frame.box(stones,0,-.73,0,width+1.35,1.94,depth+1.35,ashlar)
  frame.box(stones,0,.29,0,width+1.53,.157,depth+1.57,coping)
  frame.box(plaster,0,(height+.425)*.5,0,width,height+.425,depth,main ? rgb(0xd3a566) : lime)
  frame.box(timber,0,height-.06,0,width+.54,.52,depth+.54,cedar)
  frame.box(timber,0,height+.12,0,width+1.03,.157,depth+1.03,patina)
  for (const sign of sides) {
    const front = frame.at(0,0,0,sign === 1 ? 0 : PI)
    const bay = width/bays
    for (let j = 0; j <= bays; j++) {
      const dx = -width*.5+j*bay
      front.box(timber,dx,height*.52,depth*.5+.25,.205,height*.97,.205,lacquer)
      if (main) bracket(front.at(dx,height-.341,depth*.5+.26),.79,false)
      if (j === bays) continue
      const door = front.at(dx+bay*.5,.31,depth*.5+.039)
      const glow = j%3 === 0 && sign === 1
      door.box(timber,0,height*.39,0,bay*.794,height*.78,.086,shadow)
      door.box(glow ? wick : timber,0,height*.453,.072,bay*.649,height*.407,.091,glow ? flame : plank)
      door.box(timber,0,height*.437,.126,.097,height*.51,.069,cedar)
      door.box(timber,0,height*.55,.126,bay*.71,.084,.089,lacquer)
    }
    front.box(timber,0,height-.31,depth*.5+.36,width+.179,.086,.092,brass)
  }
  hippedRoof(frame,width*.5+eave,depth*.5+eave,height+.317,depth*.401,depth*.113,depth*.046)
}

export function templeCompound(art,x,y,z,scale=1,yaw=0) {
  const frame = new Frame(art,x,y,z,scale,yaw)
  const {roof, stones, plaster} = art
  frame.box(stones,0,-.963,0,28.36,2.03,18.42,ashlar)
  hall(frame.at(0,0,-5.23),11.14,5.79,4.89,5,true)
  hall(frame.at(0,0,7.5),5.82,3.67,3.46,3,false)
  for (let i = 0; i < 8; i++) {
    frame.box(stones,0,.049,-1.174+i*.809,2.86,.074,.795,tint(coping,.81+.08*(i%3)))
  }
  frame.box(stones,0,.12,-1.39,3.58,.201,.38,coping)
  frame.box(stones,0,.12,4.731,3.35,.201,.38,coping)
  const censer = frame.at(0,.085,.528)
  turning(censer,stones,8,[[.567,0],[.557,.121],[.45,.185]],ashlar,true)
  turning(censer,roof,8,[[.31,.184],[.242,.361],[.446,.621],[.433,.763],[.478,.821]],
    [patina,patina,ink,brass],true)
  for (const sign of sides) {
    censer.rod(roof,[[sign*.39,.594,0],[sign*.671,.831,0],[sign*.51,1.071,0],[sign*.4,.821,0]],.052,patina)
  }
  for (const sign of sides) {
    hall(frame.at(11.39*sign,0,-.58,-sign*PI/2),12.98,3.926,3.18+sign*.17,7,false)
    frame.box(plaster,sign*8.53,.85,7.69,11.2,2.12,.348,lime)
    frame.box(roof,sign*8.53,1.933,7.69,11.2,.27,.852,tile)
    frame.box(roof,sign*8.53,2.108,7.69,11.2,.14,.37,ink)
    frame.box(stones,sign*8.53,.237,7.69,11.2,.474,.399,ashlar)
    frame.box(plaster,sign*8.68,.93,-8.19,7.75,2.11,.321,lime)
    frame.box(roof,sign*8.68,2.05,-8.19,7.93,.31,.73,tile)
  }
}

// A broad midship deck tapers into a raked bow and a blunter stern.
// The gunwale, waterline and plank seams all follow the same sheer.
function hull(frame, length, beam, freeboard, small) {
  const {timber} = frame.art
  const count = small ? 14 : 22
  const width = t => beam*.5 * (1-(.813+.075*t)*abs(t)**3)**.86
  const sheer = t => freeboard*(1+(.634+.268*t)*t**4)
  const plankRows = [[-.81,.53,.83,shadow],[-.09,.794,.897,shadow],
    [.313,.89,.927,cedar],[.61,.964,.966,small ? plank : lacquer],
    [.86,1,1,brass],[.923,1.017,1,cedar],[1,1.02,1,plank]]
  function point(t, row, sign) {
    const [h,w,l] = plankRows[row]
    return [t*length*.5*l, sheer(t)+freeboard*(h-1), sign*w*width(t)]
  }
  for (const sign of sides) {
    for (let row = 1; row < plankRows.length; row++) {
      sheet(frame,timber,count,1,(u,v) => point(sign*(2*u-1),row-v,sign),plankRows[row-1][3])
      const ends = [point(sign,row-1,sign),point(sign,row-1,-sign),point(sign,row,-sign),point(sign,row,sign)]
      timber.face(ends.map(p => frame.point(...p)),plankRows[row-1][3])
    }
    const rim = Array.from({length:count+1},(_,i) => point(2*i/count-1,6,sign))
    frame.rod(timber,rim,small ? .038 : .067,small ? cedar : cinnabar,5)
    if (frame.art.snow) {
      const snowline = rim.map(([x,h,z]) => [x,h+(small ? .033 : .063),z])
      const cap = rim.map(([x]) => (.74+.26*cos(x*3+sign))*(small ? .032 : .056))
      frame.rod(frame.art.snow,snowline,cap,rgb(0xe0e7ec),6)
    }
  }
  sheet(frame,timber,count,small ? 6 : 10,(u,v) => {
    const t = 2*u-1
    return [t*length*.5, sheer(t), (2*v-1)*width(t)*1.02]
  },(i,j) => tint(plank,.89+.175*sin(j*4.84+i*.49)))
  sheet(frame,timber,count,1,(u,v) => point(2*u-1,0,1-2*v),shadow)
}

function oar(frame, length) {
  const {timber} = frame.art
  frame.rod(timber,[[0,1,0],[-length*.57,.417,.73],[-length,-.186,1.23]],
    [.037,.048,.069],plank,6)
  frame.rod(timber,[[-length*.769,.168,.955],[-length,-.186,1.23]],[.077,.115],cedar,5)
}

export function pleasureBoat(art,x,y,z,scale=1,yaw=0) {
  const frame = new Frame(art,x,y,z,scale,yaw)
  const {timber, wick, plaster} = art
  hull(frame,10.2,2.41,.59,false)
  hippedRoof(frame.at(-.23,0,0),3.21,1.345,2.619,.612,.23,.108)
  frame.box(timber,-.23,2.498,0,5.66,.144,2.027,cedar)
  frame.box(timber,-.23,2.389,0,5.48,.101,1.951,brass)
  frame.box(timber,-1.932,1.483,0,.135,1.821,1.737,shadow)
  frame.box(timber,1.873,.844,0,.334,.513,1.692,cedar)
  for (const sign of sides) {
    const side = frame.at(-.23,0,0,sign === 1 ? 0 : PI)
    for (let i = -3; i <= 3; i++) {
      const dx = i*.837
      side.box(timber,dx,1.544,.884,.091,1.942,.109,lacquer)
      side.box(timber,dx,2.349,.884,.271,.146,.184,cinnabar)
      if (i === 3 || abs(i+.5) < 1) continue
      const shutter = side.at(dx+.419,0,.869)
      shutter.box(timber,0,1.509,0,.767,1.767,.077,cedar)
      const lit = sign*i < 0
      shutter.box(lit ? wick : timber,0,1.708,.048,.672,.986,.05,lit ? flame : paper)
      for (const col of [-1,0,1]) shutter.box(timber,.163*col,1.68,.089,.034,1,.041,lacquer)
      shutter.box(timber,0,1.987,.098,.704,.054,.041,cedar)
      shutter.box(timber,0,1.322,.098,.704,.054,.041,cedar)
    }
    gallery(side,2.56,.599,.964,.562,12)
    side.box(timber,0,2.274,.986,5.67,.126,.097,patina)
    const bow = frame.at(2.628,1.989,sign*.868)
    bow.rod(timber,[[0,.697,0],[0,.257,0]],.018,brass)
    lantern(bow,.931)
    const prow = [[2.36,1.136,sign*.967],[3.25,1.169,sign*.852],
      [4.02,1.279,sign*.657],[4.55,1.514,sign*.432]]
    frame.rod(timber,prow,.044,cinnabar)
    for (const [dx,h,dz] of prow.slice(1)) frame.box(timber,dx,h-.297,dz,.071,.678,.071,cedar)
  }
  frame.box(timber,.12,.823,0,1.251,.456,.549,cedar)
  frame.box(timber,.12,1.076,0,1.336,.082,.672,plank)
  if (art.snow) {
    // A low lantern and an unloaded aft deck on the moored winter boat.
    frame.rod(timber,[[-3.49,.62,.35],[-3.49,2.05,.35],[-3.98,2.05,.35]],.04,cedar)
    frame.rod(timber,[[-3.91,2.05,.35],[-3.91,1.8,.35]],.014,brass)
    lantern(frame.at(-3.91,1.57,.35),1.06)
    frame.rod(art.snow,[[-3.57,2.093,.35],[-3.94,2.091,.35]],.032,rgb(0xeaf1fe))
  } else {
    frame.rod(timber,[[-3.47,.646,.019],[-3.441,3.668,.019]],[.056,.028],cedar,7)
    sheet(frame,plaster,8,2,(u,v) => [-3.44-1.139*u,3.599-(1-u*.64)*v*.52-.177*u,
      .019+.109*sin(u*8+v*.62)], (i,j) => j === 2 ? brass : lime)
  }
  oar(frame.at(-2.41,.107,.312),3.28)
}

export function skiff(art,x,y,z,scale=1,yaw=0) {
  const frame = new Frame(art,x,y,z,scale,yaw)
  const {timber, roof} = art
  hull(frame,5.42,1.391,.341,true)
  const canopy = (u,v) => {
    const a = (v-.5)*PI
    return [-1.48+1.927*u,.423+.819*cos(a),.608*sin(a)]
  }
  sheet(frame,art.snow ? timber : roof,10,12,canopy,(i,j) => tint(ink,.837+.421*cos(j*.253)+.163*(i%2)))
  if (art.snow) {
    sheet(frame,art.snow,22,14,(u,v) => {
      const edge = .18+.041*sin(16*u)+.019*cos(37*u)
      const [dx,h,dz] = canopy(u,edge+v*(.76-edge+.046*cos(21*u+2)))
      const cover = Math.min(1,u*18,(1-u)*23,sin(PI*v)*3)
      return [dx,h+cover*(.112+.027*sin(13*u+3*v))-.012,dz]
    },rgb(0xeceffa))
    const bow = frame.at(-1.39,.857,.465)
    lantern(bow,.57)
  }
  for (let i = 0; i <= 4; i++) {
    const arch = Array.from({length:13},(_,j) => canopy(i/4,j/12))
    frame.rod(timber,arch,.027,i%2 ? cedar : plank,4)
  }
  for (const sign of sides) {
    frame.box(timber,-.511,.411,sign*.592,1.979,.14,.082,cedar)
    frame.box(timber,-.584,.446,sign*.356,1.462,.217,.239,plank)
  }
  frame.box(timber,1.103,.407,0,.32,.126,1.182,plank)
  frame.box(timber,-1.796,.487,0,.287,.108,.966,cedar)
  oar(frame.at(-1.214,-.246,-.373),2.149)
}
