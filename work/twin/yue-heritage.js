import {rgb, seed, tau} from './sculpt.js'
import {Frame, lantern} from './west-architecture.js'
import {galleryColumn, lintelPaint} from './gallery-detail.js'
import {cloudBracket,lotusTray} from './gallery-carvings.js'
import {corbel,tiledEave,lotusFinial} from './gallery-joinery.js'
import {casting,doorPull} from './fittings.js'
import {plinthGrowth} from './weathering.js'

const {abs, ceil, cos, max, min, PI, round, sin} = Math
const signs = [-1, 1]
const tint = (color, light) => color.clone().multiplyScalar(light)
const ink = rgb(0x25282a), shadow = rgb(0x3c2620), cedar = rgb(0x68392b)
const cypress = rgb(0x945638), red = rgb(0x9b3427), vermilion = rgb(0xb3482d)
const brass = rgb(0xc39045), gilt = rgb(0xe4b663), teal = rgb(0x326963)
const jade = rgb(0x50897a), ochre = rgb(0xd19142), amber = rgb(0xe89952)
const lime = rgb(0xd6c6a9), granite = rgb(0x98958a), coping = rgb(0xbeb9a6)
const shale = rgb(0x6d6c63), mortar = rgb(0x504d47), iron = rgb(0x393e40)
const blueTile = [rgb(0x405258), rgb(0x667875), ink]
const goldTile = [rgb(0xd99a32), rgb(0xf0bc56), rgb(0x96602c)]
const greenTile = [rgb(0x436961), rgb(0x769381), rgb(0x253d39)]
const ironTile = [rgb(0x4a4c4a), rgb(0x71736d), rgb(0x31302c)]
const railCap = casting(.179,.073,.179,.024)
const lockBody = casting(.106,.117,.076,.021)

// All sites face +Z. The compact park uses its original terrace centres.
const park = {
  tai:[112,32,-15], hua:[-116,38,-13], zhu:[14,29,106],
  song:[0,15,0], heng:[9,22,-115]
}

// Text, local centre, clear width and height in metres.
const labels = {
  tai:[['南天门',0,3.997,3.227,2.36,.531],['摩空阁',0,7.197,2.695,1.58,.359]],
  hua:[['翠云宫',0,2.86,3,2.25,.66]],
  zhu:[['祝融峰',0,4.337,5.019,.415,1.026],['祝融殿',0,3.06,.96,2.51,.72]],
  heng:[['悬空寺',0,2.94,4.33,2.68,.72]],
  song:[]
}

const siteLabels = {
  ...labels,
  hua:placeLabels(labels.hua,[0,0,-5.25]),
  zhu:[['祝融峰',0,4.337,16.226,.415,1.026],['祝融殿',0,3.06,-.192,2.51,.72]]
}

// These letters sit on the inlaid stone faces already built into the piers.
const inscriptions = {
  tai:[
    ['門闢九霄仰步三天勝跡',2.544,2.317,3.201,.267,3.039],
    ['階崇萬級俯臨千嶂奇觀',-2.544,2.317,3.201,.267,3.039]
  ],
  zhu:[
    ['寅賓出日',2.334,1.892,16.174,.274,1.459],
    ['峻極於天',-2.334,1.892,16.174,.274,1.459]
  ]
}

function placeLabels(entries,[x,y,z]) {
  return entries.map(([text,u,h,v,w,d]) => [text,x+u,y+h,z+v,w,d])
}

export const plaques = Object.keys(park).flatMap(id => placeLabels(labels[id],park[id]))

function tablets(art,entries) {
  for (const [title,x,y,z,w,h] of entries) {
    const frame = new Frame(art,x,y,z,1,0)
    const stone = ['升仙坊','南天门','摩空阁','祝融峰','敕修玉皇顶','极顶石','古登封台'].includes(title)
    const backing = title === '祝融峰' ? lime : stone ? shale : rgb(0x173d3b)
    const edge = stone ? coping : brass
    frame.box(art.plaster,0,0,-.16,w+.26,h+.245,.193,shadow)
    frame.box(art.plaster,0,0,-.071,w+.19,h+.17,.092,backing)
    for (const side of signs) {
      if (!stone) frame.box(art.timber,side*w*.344,.052,-.359,.148,.256,.498,cedar)
      frame.box(art.plaster,0,side*(h*.5+.044),-.028,w+.17,.049,.065,edge)
      frame.box(art.plaster,side*(w*.5+.045),0,-.03,.052,h+.14,.064,edge)
      for (const end of signs) {
        frame.box(art.plaster,end*(w*.5+.063),side*(h*.5+.062),-.01,.106,.104,.075,stone ? granite : gilt)
      }
    }
  }
  return entries
}

function obstacle(frame,x,z,radius) {
  const [px,,pz] = frame.point(x,0,z)
  frame.art.trunks.push([px,pz,radius*frame.scale])
}

// Overlap the circles slightly so the traveller cannot slip between two
// foundations. The outer tangent, rather than the centres, follows the wall.
function solid(frame,x,z,width,depth) {
  const r = min(.78,width*.5,depth*.5)
  const nx = ceil((width-2*r)/(1.35*r)), nz = ceil((depth-2*r)/(1.35*r))
  for (let i = 0; i <= nx; i++) {
    const u = nx ? (i/nx-.5)*(width-2*r) : 0
    for (let j = 0; j <= nz; j++) {
      const v = nz ? (j/nz-.5)*(depth-2*r) : 0
      obstacle(frame,x+u,z+v,r)
    }
  }
}

function panel(frame,batch,x,y,z,w,h,color) {
  const left = x-w*.5, bottom = y-h*.5
  batch.face([frame.point(left,bottom,z),frame.point(left+w,bottom,z),
    frame.point(left+w,bottom+h,z),frame.point(left,bottom+h,z)],color)
}

// Keep every brick in the plane of its surveyed wall. Break the bond
// by half a brick each course, including around the smaller polygonal towers.
function brickRow(batch,a,b,c,d,color,row) {
  const length = Math.hypot(b[0]-a[0],b[2]-a[2])
  const count = max(2,round(length/.438))
  const gap = .016/length
  const mix = (p,q,t) => p.map((v,i) => v+t*(q[i]-v))
  const mortar = tint(color,.46)
  let left=0
  for (let i=1;i<=count+row%2;i++) {
    const right=min(1,(i-.5*(row%2))/count)
    const end=right===1 ? 1 : right-gap
    const pore=sin(a[0]*3.82+a[2]+i*6.96+row*1.83)
    const brick=tint(color,1.09+.187*pore)
    batch.face([mix(a,b,left),mix(a,b,end),mix(d,c,end),mix(d,c,left)],brick)
    if (right<1) batch.face([mix(a,b,end),mix(a,b,right),mix(d,c,right),mix(d,c,end)],mortar)
    left=right
  }
}

// Each course is [height, apothem, surface colour up to this course].
// Keep crisp edges on the masonry, including horizontal corbel courses.
function courses(frame,batch,sides,profile,plinth=0) {
  let ring, radius
  const ledges=[]
  for (const [y,r,color,bond] of profile) {
    const previous = ring
    const inset = radius>r
    radius=r
    ring = Array.from({length:sides},(_,i) => {
      const a = (i-.5)*tau/sides
      return frame.point(r*sin(a)/cos(PI/sides),y,r*cos(a)/cos(PI/sides))
    })
    if (!previous) continue
    for (let i = 0; i < sides; i++) {
      const next = (i+1)%sides
      const a=previous[i], b=previous[next], c=ring[next], d=ring[i]
      if (bond) brickRow(batch,a,b,c,d,color,bond)
      else if (plinth && y<=plinth) {
        const first=batch.positions.length/3
        for (const p of [a,b,c,d]) {
          const stain=cos(p[0]*3.14+p[2]*.88)*sin(p[2]*2.13+p[0])
          const wet=min(1,max(0,1-y/plinth+.29*stain))
          batch.point(...p,tint(color,(inset?1.24:1)-.49*wet))
        }
        batch.quad(first,first+1,first+2,first+3)
        if (inset && y>.14) ledges.push(...a,...b,...c,...a,...c,...d)
      } else batch.face([a,b,c,d],color)
    }
  }
  if (ledges.length) plinthGrowth(frame.art.dryGrass,ledges,frame.scale)
  const cap = ring.map(p => batch.point(...p,profile.at(-1)[2]))
  for (let i = 2; i < sides; i++) batch.indices.push(cap[0],cap[i-1],cap[i])
}

function lamp(frame,size,drop,base) {
  const {timber,plaster} = frame.art
  frame.box(timber,0,0,-.245,.113,.104,.698,cedar)
  frame.rod(timber,[[0,0,0],[0,-drop,0]],.018,shadow,4)
  lantern(frame.at(0,-drop-.23*size,0),size,plaster,base)
}

// The lower half of a hip-and-gable roof has four curved slopes. Above the
// break only the front and back continue up to the ridge, leaving the two
// triangular gables exposed. The hip and the drip line share the same curl.
function roof(frame,width,depth,rise,tiles,{skirt=0,hard=false,lift=.47,rolled=false,detail=false}={}) {
  const {roof: ceramic,timber,plaster} = frame.art
  const [tile,glaze,rake] = tiles
  const join = hard ? 1 : skirt ? 1-skirt/depth : .44
  const ridge = width-depth*(1-join)
  const thickness = skirt ? .14 : .175
  const sweep = hard ? .065 : lift
  const start = skirt ? join : 0
  const elevation = v => {
    // A juanpeng roof rolls over the crown without a raised ridge or chiwen.
    const run = rolled && v < .25 ? 4*v*v*(2-4*v) : v
    const f = (1-run)/(1-start)
    return rise*(.19*f+.81*f*f)
  }
  function slope(face,end,front=false) {
    const span = end ? depth : width
    const cols = 2*round(2*span/(skirt ? .35 : .278))
    const rows = end || skirt ? 3 : 6
    const first = end || skirt ? join : 0
    const pitch = j => {
      if (first || hard) return first+(1-first)*j/rows
      return j <= 3 ? join*j/3 : join+(1-join)*(j-3)/3
    }
    function surface(t,v,dy=0) {
      const hip = hard ? v : max(0,(v-join)/(1-join))
      const bend = sweep*abs(t)**4.25*hip**2.55
      const half = end ? depth*v : ridge+(width-ridge)*hip
      const run = end ? ridge+(width-ridge)*hip : depth*v
      return [t*(half+.25*bend),elevation(v)+bend+dy,run+.25*bend]
    }
    function strip(batch,steps,sample) {
      for (let j = 0; j <= steps; j++) {
        for (let i = 0; i <= cols; i++) {
          const t = i*2/cols-1
          const [p,color] = sample(t,j,i)
          const k = batch.point(...face.point(...p),color)
          if (i && j) batch.quad(k-cols-2,k-1,k,k-cols-1)
        }
      }
    }
    const dressed=detail && (front || end)
    if (dressed) {
      const pitches=Array.from({length:rows+1},(_,i)=>pitch(i))
      tiledEave(face,cols,surface,pitches,tiles,thickness,end)
    } else {
      strip(ceramic,rows,(t,j,i) => {
        const v = pitch(j)
        const bright = i%2 ? .69 : 1.18
        const ripple = .074*sin(i*1.73)+.056*cos(i*3.78+j*4.72)
        return [surface(t,v,i%2 ? -.013 : .029),tint(tile,bright+ripple+.09*v)]
      })
      strip(ceramic,2,(t,j,i) => {
        const bead = i%2 ? -.013 : .029
        const drop = [bead,-.048,-thickness][j]
        const p = surface(t,1,drop)
        if (j === 1) p[2] += .034
        return [p,[tile,i%2 ? tile : glaze,ink][j]]
      })
    }
    strip(timber,2,(t,j,i) => [
      surface(t,1-j*(1-first)*.5,-thickness),
      j ? shadow : i%2 ? cedar : cypress
    ])
    // Round tile ends close the exposed rolls at the skirt over the gallery.
    // A dark recess separates the glazed lip from its central boss.
    if (skirt && !dressed) {
      for (let i = 2; i < cols; i+=2) {
        const [x,y,z] = surface(i*2/cols-1,1,-.054)
        const hub = ceramic.point(...face.point(x,y,z+.061),glaze)
        for (let j=0;j<8;j++) {
          const a=tau*j/8, u=cos(a), v=sin(a)
          const k=ceramic.point(...face.point(x+.041*u,y+.041*v,z+.046),rake)
          ceramic.point(...face.point(x+.057*u,y+.057*v,z+.06),glaze)
          ceramic.point(...face.point(x+.073*u,y+.073*v,z+.031),tile)
          const next = j===7 ? hub+1 : k+3
          ceramic.indices.push(hub,k,next)
          ceramic.quad(k,k+1,next+1,next)
          ceramic.quad(k+1,k+2,next+2,next+1)
        }
      }
    }
    if (hard) return
    const hip = Array.from({length:6},(_,j) => surface(1,join+(1-join)*j/5,.045))
    const [x,y,z] = hip.at(-1)
    hip.push([x+.11,y+.083,z+.11],[x+.161,y+.26,z+.16])
    face.rod(ceramic,hip,[.106,.123,.12,.104,.115,.123,.08,.019],glaze,6)
    face.rod(timber,[surface(1,join,-.1),surface(1,join+.59*(1-join),-.122),
      surface(1,1,-.103)],[.122,.132,.099],red,5)
    if (skirt) return
    const bell = face.at(x-.141,y-.144,z-.142)
    bell.rod(timber,[[0,0,0],[0,-.44,0]],.014,brass,4)
    courses(bell,plaster,6,[[-.391,.103],[-.329,.076,brass],[-.247,.051,gilt],[-.205,.016,teal]])
  }
  for (const side of signs) {
    const face = frame.at(0,0,0,side === 1 ? 0 : PI)
    slope(face,false,side===1)
    if (!hard) slope(face.at(0,0,0,PI/2),true)
    if (skirt) continue
    const gable = face.at(ridge-.035,0,0,PI/2)
    const sill = elevation(join)-thickness
    gable.box(timber,0,sill+.061,0,depth*join*2+.18,.17,.194,hard ? shale : red)
    for (const sign of signs) {
      const border = []
      const count = hard ? 6 : 3
      for (let i = 0; i <= count; i++) {
        const v = join*i/count
        border.push([sign*depth*v,elevation(v)+(hard ? sweep*v**2.55 : 0),.04])
        if (!i) continue
        const [x1,y1] = border[i-1], [x2,y2] = border[i]
        const corners = [[x1,sill,0],[x2,sill,0],[x2,y2,0],[x1,y1,0]]
        if (sign < 0) corners.reverse()
        plaster.face(corners.map(p => gable.point(...p)),hard ? granite : shadow)
        if (!hard) {
          gable.box(timber,x1*.84,(sill+y1)*.5,.013,.066,y1-sill,.093,red)
        }
      }
      gable.rod(ceramic,border,.119,hard ? shale : rake,6)
      gable.rod(ceramic,border.map(([x,y,z]) => [x,y+.09,z]),.062,glaze)
    }
    if (rolled) continue
    const curlingTail = [[ridge-.28,rise+.096,0],[ridge-.014,rise+.204,0],
      [ridge+.073,rise+.42,0],[ridge-.026,rise+.629,0],[ridge-.27,rise+.728,0]]
    face.rod(ceramic,curlingTail,[.131,.191,.143,.086,.013],glaze,7)
    face.rod(ceramic,[[ridge-.43,rise+.167,0],[ridge-.264,rise+.33,0],
      [ridge-.253,rise+.478,0]],[.062,.127,.049],rake,6)
  }
  if (rolled) {
    frame.box(ceramic,0,rise+.065,0,ridge*2,.19,.309,tile)
  } else if (!skirt) {
    frame.box(ceramic,0,rise+.058,0,ridge*2,.24,.267,rake)
    frame.box(ceramic,0,rise+.181,0,ridge*2+.08,.09,.312,glaze)
  }
}

function pillar(frame,height,r,color=red) {
  const {slate,plaster} = frame.art
  galleryColumn(frame,height,r,color,{stone:slate,shaft:plaster,brass})
}

// Carved spandrels underneath the lintel. The thin gilt return follows the
// same contour as the soffit, including when looking back along the gallery.
function spandrel(frame,side,size) {
  const {plaster} = frame.art
  const outline = [[.075,-.249],[.202,-.249],[.234,-.143],[.269,-.097],
    [.346,-.079],[.423,-.045],[.511,-.045],[.536,.015]]
  if (side < 0) outline.reverse()
  let previous
  for (const [x,y] of outline) {
    const point = (h,z) => frame.point(side*x*size,h*size,z*size)
    const id = plaster.point(...point(.035,.11),teal)
    plaster.point(...point(y+.016,.11),teal)
    plaster.point(...point(y,.102),brass)
    plaster.point(...point(y,.102),shadow)
    plaster.point(...point(y,-.069),shadow)
    plaster.point(...point(.035,-.069),teal)
    if (previous !== undefined) {
      for (const j of [0,1,3,4]) {
        plaster.quad(previous+j,previous+j+1,id+j+1,id+j)
      }
    }
    previous = id
  }
}

function bracket(frame,size) {
  const {timber,plaster} = frame.art
  const block = new Frame(frame.art,...frame.point(0,0,0),size*frame.scale,frame.yaw)
  block.box(timber,0,0,0,.408,.175,.423,cedar)
  block.box(plaster,0,.119,.02,1.045,.117,.223,teal)
  block.box(timber,0,.166,.205,.203,.22,.91,red)
  for (const side of signs) {
    block.box(plaster,side*.457,.236,.07,.21,.147,.303,brass)
    block.rod(timber,[[0,.006,.03],[side*.49,.14,.23],[side*.736,.307,.309]],
      [.089,.074,.104],vermilion,4)
    block.box(plaster,side*.61,.346,.305,.32,.103,.288,jade)
  }
  block.box(timber,0,.394,.32,1.744,.085,.231,red)
  block.box(plaster,0,.33,.605,.212,.137,.256,ochre)
  block.box(plaster,0,.247,.61,.246,.041,.281,teal)
  panel(block,plaster,0,.33,.74,.156,.093,red)
  panel(block,plaster,0,.33,.747,.089,.052,gilt)
}

function joinery(frame,width,height,door,lit) {
  const {timber,plaster} = frame.art
  const sill = door ? .14 : height*.245
  const divider = height*.413
  const top = height-.11
  const glass = top-divider
  const w = width*.91
  frame.box(timber,0,(top+sill)*.5,0,w,top-sill,.105,shadow)
  for (const side of signs) {
    const x = side*w*.245
    panel(frame,plaster,x,(divider+sill)*.5,.064,w*.412,divider-sill-.146,door ? red : cedar)
    panel(frame,lit ? frame.art.wick : plaster,x,(top+divider)*.5,.065,w*.439,glass-.076,lit ? amber : rgb(0x855948))
    frame.box(timber,x,top-.091,.078,w*.456,.071,.069,cypress)
    frame.box(timber,x,divider+.052,.078,w*.456,.074,.069,cypress)
    frame.box(timber,side*w*.474,(top+sill)*.5,.074,.107,top-sill,.082,red)
    if (door) {
      const mid=(divider+sill)*.5
      for (const edge of signs) {
        panel(frame,plaster,x+edge*w*.166,mid,.072,.015,divider-sill-.229,ochre)
        panel(frame,plaster,x,mid+edge*(divider-sill-.229)*.5,.072,w*.331,.013,ochre)
      }
      doorPull(frame.at(side*.137,divider-.151,.088))
    }
    const count = max(3,round(w/.325))
    for (let j = 1; j < count; j++) {
      const mullion=x+(.428*w)*(j/count-.5)
      panel(frame,timber,mullion,(top+divider)*.5,.087,.035,glass,cedar)
      for (const row of [.244,.75]) {
        const h=divider+row*glass
        const size=min(.034,.087*glass,.104*w/count)
        const corners=[[0,-size],[size,0],[0,size],[-size,0]]
        plaster.face(corners.map(([u,v])=>frame.point(mullion+u,h+v,.124)),brass)
      }
    }
  }
  for (const fraction of [.244,.75]) {
    frame.box(timber,0,divider+glass*fraction,.088,w,.046,.057,cedar)
  }
  frame.box(timber,0,(top+sill)*.5,.098,.108,top-sill,.105,red)
  frame.box(plaster,0,sill,.047,w+.126,.105,.204,door ? shale : cypress)
}

// The wall plane sits behind the column line. A deeper setback makes a
// sheltered veranda while keeping the walls and the fretwork in one plane.
function facade(frame,width,height,{recess=.39,tone=lime,posts=red,detail=false}={}) {
  const {timber,plaster} = frame.art
  const columns = [-.5,-.187,.187,.5].map(x => x*width)
  const size = min(1,height/3.21)
  const beam = height-.679*size
  frame.box(plaster,0,height*.5,-recess-.11,width+.152,height+.113,.22,tone)
  frame.box(timber,0,beam+.139*size,.01,width+.52,.468*size,.371,cedar)
  frame.box(plaster,0,beam+.05*size,.193,width+.48,.195*size,.062,teal)
  frame.box(plaster,0,beam-.085*size,.196,width+.55,.059,.077,brass)
  frame.box(timber,0,height-.213*size,.295,width+1.08,.168,.316,red)
  for (let j = 0; j < columns.length; j++) {
    const x = columns[j]
    pillar(frame.at(x,0,0),beam+.088,.159*size,posts)
    if (detail) corbel(frame.at(x,height-.701*size,.041),size)
    else bracket(frame.at(x,height-.591*size,.011),size)
    if (j === 0) continue
    const centre = (x+columns[j-1])*.5
    const bay = x-columns[j-1]
    lintelPaint(frame.at(centre,beam+.05*size,.232),plaster,bay-.284*size,.19*size)
    spandrel(frame.at(columns[j-1],beam-.109*size,0),1,size)
    spandrel(frame.at(x,beam-.109*size,0),-1,size)
    joinery(frame.at(centre,0,-recess+.039),bay-.116,beam,j === 2,j !== 2)
    if (bay > 2.75 && j !== 2) bracket(frame.at(centre,height-.503*size,.034),size*.777)
  }
}

function handrail(frame,width) {
  const {timber} = frame.art
  const profile = [[.825,.054,shadow],[.84,.077,red],[.897,.077,red],
    [.923,.056,vermilion],[.929,0,vermilion],[.923,-.056,vermilion],
    [.897,-.077,red],[.84,-.077,red],[.825,-.054,shadow]]
  const start = timber.positions.length/3
  for (const [y,z,color] of profile) {
    timber.point(...frame.point(-width*.5,y,z),color)
    timber.point(...frame.point(width*.5,y,z),color)
  }
  for (let i = 0; i < profile.length; i++) {
    const left = start+2*i, next = start+2*((i+1)%profile.length)
    timber.quad(left,left+1,next+1,next)
  }
  for (const side of signs) {
    const end = profile.map(([y,z]) => timber.point(...frame.point(side*width*.5,y,z),red))
    if (side > 0) end.reverse()
    for (let i = 2; i < end.length; i++) timber.indices.push(end[0],end[i-1],end[i])
  }
}

function railing(frame,width,bays,stone=false,turned=false,sharedStart=false) {
  const {slate,timber,plaster} = frame.art
  const stock = stone ? slate : timber
  frame.box(stock,0,.189,0,width,.119,.141,stone ? granite : cedar)
  if (stone) frame.box(slate,0,.877,0,width,.104,.155,coping)
  else handrail(frame,width)
  for (let i = 0; i <= bays; i++) {
    if (!i && sharedStart) continue
    const x = width*(i/bays-.5)
    if (stone) {
      frame.box(slate,x,.532,0,.217,1.063,.217,granite)
      frame.box(slate,x,1.017,0,.264,.081,.264,coping)
    } else {
      frame.box(timber,x,.481,0,.136,.962,.136,red)
      const post = frame.at(x,0,0)
      if (turned) lotusFinial(post,sin(17.47*i))
      else {
        courses(post,plaster,4,[[.945,.065],[.962,.09,shadow],
          [.979,.09,brass],[1.009,.079,red]])
        railCap(post,plaster,0,1.0265,0,brass)
      }
      post.box(plaster,0,.849,0,.16,.037,.168,brass)
    }
    if (!i) continue
    const centre = x-width/bays*.5
    if (stone) {
      frame.box(slate,centre,.535,0,width/bays-.17,.61,.116,granite)
      frame.box(slate,centre,.542,.054,width/bays-.36,.392,.066,coping)
    } else {
      for (const side of signs) {
        frame.box(timber,centre+side*width/bays*.173,.546,0,.061,.67,.083,red)
      }
      frame.box(timber,centre,.683,0,width/bays,.07,.086,cypress)
      const half = .163*width/bays
      const inset = frame.at(centre,.449,0)
      for (const side of signs) {
        inset.rod(timber,[[0,.207,0],[side*half,0,0],[0,-.207,0]],.023,vermilion,4)
      }
      inset.box(plaster,0,.198,0,.097,.052,.098,brass)
    }
  }
}

// Two granite piers with paired carved drums, five dou blocks and a stone
// hip roof. The footings define the 2.82 m overall width and the ridge 4.60 m.
export function shengxian(art,x,y,z) {
  const frame = new Frame(art,x,y,z,1,0)
  const {slate} = art
  for (const side of signs) {
    const pier = frame.at(side*1.085,0,0)
    pier.box(slate,0,.25,0,.65,.5,1.82,granite)
    pier.box(slate,0,-.26,0,.62,.54,1.77,shale)
    pier.box(slate,0,1.992,0,.383,3.021,.436,coping)
    solid(pier,0,0,.65,1.82)
    for (const end of signs) {
      const drum = pier.at(0,.821,end*.482)
      drum.box(slate,0,-.254,0,.507,.178,.654,shale)
      drum.rod(slate,[[-.264,0,0],[.264,0,0]],.295,granite,16)
      for (const face of signs) {
        const boss = drum.at(face*.264,0,0,face*PI/2)
        boss.box(slate,0,0,-.005,.387,.387,.035,granite)
        boss.rod(slate,[[0,0,-.02],[0,0,.028],[0,0,.044]],[.251,.188,.061],coping,12)
      }
    }
    const face = frame.at(0,0,0,side > 0 ? 0 : PI)
    const front = [[-1.41,3.951,.481],[1.41,3.951,.481],[.891,4.352,0],[-.891,4.352,0]]
    slate.face(front.map(p => face.point(...p)),granite)
    const hip = [[1.41,3.951,.481],[1.41,3.951,-.481],[.891,4.352,0]]
    slate.indices.push(...hip.map(p => slate.point(...face.point(...p),coping)))
    for (let i = -11; i <= 11; i++) {
      const u = i*.12
      face.rod(slate,[[u,3.933,.51],[u*.651,4.357,0]],.033,i%2 ? coping : granite,6)
      face.box(slate,u,3.903,.491,.087,.072,.062,granite)
    }
    face.rod(slate,[[1.369,3.966,.49],[.889,4.365,0],[.994,4.489,0]],
      [.051,.081,.064],coping,8)
    face.box(slate,.938,4.495,0,.156,.21,.193,granite)
  }
  frame.box(slate,0,2.734,0,2.628,.179,.489,granite)
  frame.box(slate,0,3.093,0,2.153,.553,.402,coping)
  frame.box(slate,0,3.416,0,2.682,.151,.557,granite)
  for (let i = -2; i <= 2; i++) {
    const block = frame.at(.546*i,3.49,0)
    block.box(slate,0,.071,0,.214,.142,.386,granite)
    block.box(slate,0,.182,0,.338,.104,.511,coping)
    block.box(slate,0,.266,0,.449,.087,.706,granite)
  }
  frame.box(slate,0,3.873,0,2.82,.159,.964,shale)
  frame.box(slate,0,4.39,0,1.884,.156,.194,coping)
  return tablets(art,[['升仙坊',x,y+3.096,z+.277,1.246,.351]])
}

// Build the tunnel and both archivolts from the same semicircle so that
// the opening, the shaded soffit and the collision contours agree.
// The arris is cut back into the block. Its outer edge lies on the
// original joint line even when two voussoirs meet at a steep angle.
function dressedStone(frame,corners,z,bevel,color) {
  const {slate} = frame.art
  const first = slate.positions.length/3
  for (let i=0;i<4;i++) {
    const [x,y] = corners[i]
    const [px,,pz] = frame.point(x,y,z)
    const rill = .48+.31*sin(3.67*px+4.12*pz+.41*y)+.21*cos(8.27*(px+pz)-.78*y)
    const damp = min(1,max(0,1.07-y+.58*rill))
    const surface = tint(color,1.23-.29*rill-.35*damp)
    const chip = .014+.012*rill
    let u=x, v=y
    for (const sign of signs) {
      const [x1,y1] = corners[(i+4+sign)%4]
      const t = min(.19,chip/Math.hypot(x1-x,y1-y))
      u+=(x1-x)*t
      v+=(y1-y)*t
    }
    const k=slate.point(...frame.point(x,y,z-bevel),tint(surface,.44))
    slate.point(...frame.point(u,v,z),surface)
    const next = i===3 ? first : k+2
    slate.quad(k,next,next+1,k+1)
  }
  slate.quad(first+1,first+3,first+5,first+7)
}

function stoneArch(frame,width,depth,top,radius,spring,wall,ring) {
  const {slate,plaster} = frame.art
  const half = depth/2
  const pierWidth = width/2-radius
  const segments = 24
  function arch(i,r,z) {
    const angle = PI*i/segments
    return [-r*cos(angle),spring+r*sin(angle),z]
  }
  // The wall and the arch share their spring line. Grade the limewash
  // towards the plinth and darken the narrow strip beneath the drip edge.
  function wallPanel(face,a,b) {
    const first=plaster.positions.length/3
    for (const t of [0,.23,.69,.93,1]) {
      for (const [x,base,z] of [a,b]) {
        const y=base+t*(top-base)
        const stain=.43+.34*sin(x*3.11+.16*y)+.23*cos(8.17*x-.31*y)
        const foot=max(0,1-y*.74)
        const shade=1.14-.181*stain-(.23+.27*stain)*foot-.36*max(0,12*t-11)
        plaster.point(...face.point(x,y,z),tint(wall,shade))
      }
    }
    for(let k=first;k<first+8;k+=2)plaster.quad(k,k+1,k+3,k+2)
  }
  for (let i = 0; i < segments; i++) {
    const courses = ceil(depth/.947)
    for (let j=0;j<courses;j++) {
      const z0=depth*(j/courses-.5), z1=z0+depth/courses
      const curve=[arch(i,radius,z0),arch(i+1,radius,z0),arch(i+1,radius,z1),arch(i,radius,z1)]
      const light=.74+.14*sin(i*2.47+j*7.8)+.16*cos(j*3.27)
      slate.face(curve.map(p=>frame.point(...p)),tint(shale,light))
    }
  }
  for (const side of signs) {
    const face = frame.at(0,0,0,side > 0 ? 0 : PI)
    const edge = width/2
    const centre = radius+pierWidth/2
    solid(face,centre,0,pierWidth,depth)
    for (const y of [-.28,top]) {
      const cap = [[radius,y,half],[edge,y,half],[edge,y,-half],[radius,y,-half]]
      plaster.face((y>0 ? cap : cap.reverse()).map(p=>face.point(...p)),wall)
    }
    wallPanel(face,[radius,spring,-half],[radius,spring,half])
    const cuts=ceil(pierWidth/.26)
    for (let j=0;j<cuts;j++) {
      const a=radius+j*pierWidth/cuts,b=radius+(j+1)*pierWidth/cuts
      wallPanel(face,[a,-.28,half],[b,-.28,half])
      wallPanel(face,[b,-.28,-half],[a,-.28,-half])
    }
    for (let j=0;j<ceil(depth/.29);j++) {
      const step=depth/ceil(depth/.29)
      wallPanel(face,[edge,-.28,half-j*step],[edge,-.28,half-(j+1)*step])
    }
    face.box(slate,radius+.0755,spring*.5-.068,0,.151,spring+.136,depth+.014,shale)
    for (let i = 0; i < segments; i++) {
      const a = arch(i,radius,half), b = arch(i+1,radius,half)
      wallPanel(face,a,b)
      const z = half+.034
      const innerA = arch(i,radius,z), innerB = arch(i+1,radius,z)
      const outerA = arch(i,radius+ring,z), outerB = arch(i+1,radius+ring,z)
      dressedStone(face,[innerA,innerB,outerB,outerA],half+.054,.02,
        tint(granite,1.14+.163*sin(i*2.67)))
      slate.face([a,b,innerB,innerA].map(p => face.point(...p)),shale)
      slate.face([outerA,outerB,arch(i+1,radius+ring,half),arch(i,radius+ring,half)]
        .map(p => face.point(...p)),coping)
    }
    for (const end of signs) {
      const rows = round(spring/.352)
      for (let j = 0; j < rows; j++) {
        face.box(slate,end*(radius+ring*.5),spring*(j+.5)/rows,half+.024,
          ring,spring/rows-.009,.06,tint(granite,.927+.138*cos(j*5.16)))
      }
    }
  }
}

// An inset, closed portal. Its frame sits proud of the wall, unlike the
// passable arches at the bottom of the gate towers.
function archedDoor(frame,r,spring,border) {
  const {slate,timber,plaster} = frame.art
  frame.box(timber,0,spring/2,0,r*2,spring,.054,shadow)
  const centre = slate.point(...frame.point(0,spring,.027),shadow)
  for (const sign of signs) {
    frame.box(slate,sign*(r+border/2),spring/2,.035,border,spring,.119,granite)
    frame.box(timber,sign*r*.49,spring/2,.029,r*.932,spring-.023,.017,cedar)
    if (r>.5) {
      doorPull(frame.at(sign*.129,.72*spring,.061))
      for (const y of [.18,.94]) {
        frame.box(timber,sign*r*.49,y*spring,.053,r*.942,.083,.051,red)
        for (let j=1;j<=3;j++) frame.box(plaster,sign*r*j*.238,y*spring,.079,.041,.042,.031,brass)
      }
    }
  }
  for (let j = 0; j < 16; j++) {
    const a = PI*j/16, b = PI*(j+1)/16
    const point = (angle,radius,z) => frame.point(radius*cos(angle),spring+radius*sin(angle),z)
    const u = slate.point(...point(a,r,.027),shadow)
    const v = slate.point(...point(b,r,.027),shadow)
    slate.indices.push(centre,u,v)
    slate.face([point(a,r,.095),point(a,r+border,.095),point(b,r+border,.095),
      point(b,r,.095)],tint(granite,.959+.087*cos(4.773*j)))
    slate.face([point(a,r,.027),point(a,r,.095),point(b,r,.095),point(b,r,.027)],shale)
  }
}

// The structure at the fork above Five Cloud Peak is documented as a
// stone arch with a gatehouse. Its spans are reconstructed to the path.
export function lockPass(art,p,yaw) {
  const frame=new Frame(art,p.x,p.y,p.z,1,yaw)
  const {slate,plaster,timber}=art
  stoneArch(frame,7.12,3.1,4.29,1.08,1.88,granite,.267)
  for(const side of signs) {
    frame.box(slate,side*2.32,-2.48,0,2.46,5.36,3.16,shale)
    for(let i=0;i<7;i++){
      frame.box(slate,side*2.38,.31+i*.53,1.56,2.322,.49,.107,tint(granite,.8+.14*sin(i*2.36)))
    }
    for(const v of [-1.43,1.43]){
      frame.box(slate,side*3.28,2.14,v,.418,4.5,.47,coping)
    }
  }
  frame.box(slate,0,4.3,0,7.64,.21,3.49,coping)
  frame.box(slate,0,4.47,0,7.39,.156,3.28,shale)
  const hall=frame.at(0,4.55,0)
  hall.box(plaster,0,1.15,0,5.83,2.3,2.65,lime)
  for(const end of signs) {
    const face=hall.at(0,0,1.343*end,end>0?0:PI)
    for(const x of [-1.81,0,1.81])joinery(face.at(x,.093,.018),1.53,1.84,x===0,false)
    for(const x of [-2.71,-.9,.9,2.71])pillar(face.at(x,0,.157),2.28,.09,cedar)
    face.box(timber,0,2.15,.165,6.016,.243,.234,teal)
    railing(face.at(0,0,.27),6.81,8,true)
  }
  roof(hall.at(0,2.3,0),7.56,4.01,1.633,ironTile,{lift:.49})
  frame.box(plaster,0,3.694,1.637,2.45,.729,.121,ink)
  for(const side of signs)frame.box(plaster,0,3.694+.341*side,1.701,2.41,.04,.022,brass)
  return ['金锁关',...frame.point(0,3.694,1.713),2.189,.556,yaw]
}

function southGate(frame,ground,full) {
  const {slate,plaster,timber} = frame.art
  const wall = rgb(0xb45140)
  // Tai'an gazetteer dimensions. The central crown is at 1.40 + 1.85.
  stoneArch(frame,9.65,6.26,4.439,1.85,1.4,wall,.32)
  frame.box(slate,0,4.436,0,9.696,.094,6.301,shale)
  frame.box(slate,0,4.507,0,9.818,.111,6.412,granite)
  frame.box(slate,0,4.623,0,9.967,.154,6.526,coping)
  for (const side of signs) {
    const face = frame.at(0,0,0,side > 0 ? 0 : PI)
    for (const end of signs) {
      face.box(slate,end*3.501,.156,3.157,2.648,.39,.164,shale)
      face.box(slate,end*3.501,.394,3.174,2.641,.092,.166,granite)
      face.box(slate,end*2.544,2.317,3.136,.409,3.242,.086,coping)
      const stone = full && side>0 ? tint(shale,.651) : tint(granite,1.064)
      face.box(slate,end*2.544,2.317,3.182,.302,3.135,.015,stone)
    }
    // Retaining walls join the original park terrace outside the gate.
    if (!full) {
      face.box(plaster,6.62,1.72,0,3.6,4.081,6.214,wall)
      face.box(slate,6.62,3.804,0,3.628,.162,6.351,coping)
      solid(face,6.62,0,3.6,6.214)
    }
  }

  const hall = frame.at(0,4.7,0)
  hall.box(plaster,0,1.496,0,8.43,2.992,5.2,wall)
  hall.box(plaster,0,3.35,0,7.863,.877,4.705,wall)
  for (const side of signs) {
    const face = hall.at(0,0,side*2.6,side > 0 ? 0 : PI)
    archedDoor(face,.603,1.337,.169)
    for (const end of signs) {
      const window = face.at(end*2.461,.316,.018)
      joinery(window,.983,1.893,false,false)
      window.box(plaster,0,1.803,.052,1.072,.129,.184,tint(wall,.806))
      window.box(slate,0,.411,.053,1.104,.106,.166,granite)
    }
    face.box(timber,0,2.821,.013,8.586,.191,.155,teal)
    face.box(timber,0,2.948,.054,8.682,.091,.186,jade)
    face.box(timber,0,3.58,-.161,8.001,.167,.182,teal)
    for (let i = -7; i <= 7; i++) {
      face.box(timber,i*.558,2.868,.16,.132,.176,.386,i%2 ? teal : jade)
      face.box(plaster,i*.53,3.637,-.038,.115,.165,.24,i%2 ? jade : teal)
    }
    const flank = hall.at(side*4.215,0,0,side*PI/2)
    flank.box(timber,0,2.819,0,5.306,.179,.138,teal)
    flank.box(timber,0,3.587,-.248,4.917,.174,.191,teal)
  }
  roof(hall.at(0,3.016,0),5.076,3.369,.563,goldTile,{skirt:1.081,lift:.26})
  roof(hall.at(0,3.752,0),4.77,3.049,1.388,goldTile,{rolled:true,lift:.278})
}

// The altitude datum is the highest exposed point of the summit stone.
// Its irregular lower courses stay below that point, even on a cut terrace.
function summitStone(frame,height) {
  const {slate} = frame.art
  const rim = [[-1.411,.293],[-1.052,.971],[-.444,1.11],[.573,.982],
    [1.352,.495],[1.434,-.658],[.547,-1.081],[-.589,-.926],[-1.23,-.693]]
  const top = slate.point(...frame.point(0,height,0),coping)
  const bottom = rim.map(([x,z]) => frame.point(x,-.078,z))
  const shoulder = rim.map(([x,z],i) => frame.point(x*.93,height*(.451+.21*sin(i*2.18)),z*.94))
  const crest = rim.map(([x,z],i) => frame.point(x*.66,height*(.861+.105*sin(i*1.618)),z*.72))
  for (let i = 0; i < rim.length; i++) {
    const j = (i+1)%rim.length
    slate.face([bottom[i],bottom[j],shoulder[j],shoulder[i]],shale)
    slate.face([shoulder[i],shoulder[j],crest[j],crest[i]],tint(granite,.913+.142*cos(2*i)))
    const edge1 = slate.point(...crest[i],granite)
    const edge2 = slate.point(...crest[j],coping)
    slate.indices.push(top,edge1,edge2)
  }
  solid(frame,0,0,3.884,3.208)
  for (const side of signs) {
    for (const [x,z,yaw,span] of [[0,1.604*side,side>0 ? 0 : PI,3.884],
      [1.942*side,0,side*PI/2,3.208]]) {
      const edge = frame.at(x,0,z,yaw)
      edge.box(slate,0,.097,0,span+.202,.236,.247,granite)
      edge.box(slate,0,.653,0,span+.222,.144,.209,coping)
      for (let i = 0; i < 6; i++) {
        edge.box(slate,(i/6-.5)*span,.413,0,.165,.503,.163,granite)
      }
      chain(edge,span,3)
    }
  }
  frame.box(slate,0,.721,1.243,.561,1.356,.28,coping)
  frame.box(slate,0,1.411,1.243,.466,.117,.259,coping)
  frame.box(slate,0,1.493,1.243,.341,.051,.254,coping)
}

function jadeSideHall(frame,width,eave,depth,rise,rooms) {
  const {slate,plaster,timber} = frame.art
  const half = depth/2
  frame.box(slate,0,.042,0,width+.159,.258,depth+.152,granite)
  frame.box(plaster,0,eave*.51,0,width,eave-.053,depth-.93,red)
  solid(frame,0,0,width,depth)
  for (const side of signs) {
    const face = frame.at(0,.141,side*half,side>0 ? 0 : PI)
    face.box(timber,0,eave-.343,0,width+.062,.341,.281,cedar)
    for (let j = 0; j <= rooms; j++) {
      const x = width*(j/rooms-.5)
      pillar(face.at(x,0,0),eave-.355,.121)
      if (j===rooms) continue
      const opening = face.at(x+width/(2*rooms),0,-.418)
      joinery(opening,width/rooms-.253,eave-.596,side>0 || j===1,false)
    }
  }
  roof(frame.at(0,eave,0),width/2+.316,half+.491,rise,ironTile,{hard:true,rolled:true})
}

// The court, halls and gate follow the dimensions recorded in Tai'an's
// gazetteer. The summit remains at local (0,0,0), with the court below.
export function jadeTemple(art,ground) {
  const y = ground(0,4)
  const frame = new Frame(art,0,y,0,1,0)
  const {slate,plaster,timber} = art
  const gate = frame.at(0,0,8.5)
  stoneArch(gate,3.57,2.5,3.203,.75,1.6,red,.231)
  roof(gate.at(0,3.238,0),2.241,1.707,1.052,ironTile,{rolled:true,lift:.194})
  const hall = frame.at(0,0,-9.293)
  hall.box(slate,0,.064,0,10.376,.329,8.279,granite)
  hall.box(plaster,0,1.889,0,10,3.714,6.374,red)
  solid(hall,0,0,10,8)
  const cobalt = rgb(0x234977)
  for (const side of signs) {
    const porch = hall.at(0,.227,side*3.91,side > 0 ? 0 : PI)
    facade(porch,9.689,3.505,{recess:.719,tone:red,posts:cobalt})
    porch.box(plaster,0,2.879,.205,9.857,.145,.057,cobalt)
    for (let j = -4; j <= 4; j++) {
      porch.box(plaster,j*1.021,2.866,.247,.313,.084,.023,j%2 ? gilt : jade)
    }
    lamp(porch.at(side*3.277,3.177,.538),1,.163)
    const east = side===1
    const yaw = -side*PI/2
    jadeSideHall(frame.at(side*10.538,0,1.121,yaw),8.27,3.713,6.8,1.927,3)
    const width = east ? 10.2 : 6.8
    jadeSideHall(frame.at(side*11.824,0,-3.014-width/2,yaw),width,2.547,4.1,.993,east ? 3 : 2)
  }
  roof(hall.at(0,3.732,0),5.056,4.498,1.627,ironTile,{hard:true})
  // The front boundary has a single gap, exactly the width of the gatehouse.
  const wall = (f,width) => {
    f.box(plaster,0,.971,0,width,2.079,.44,red)
    f.box(slate,0,.164,0,width,.418,.483,shale)
    f.box(slate,0,2.061,0,width+.011,.139,.523,granite)
    f.box(slate,0,2.159,0,width+.013,.093,.598,iron)
    solid(f,0,0,width,.44)
  }
  for (const side of signs) {
    wall(frame.at(side*8.0175,0,9.53),12.465)
    wall(frame.at(side*14.03,0,-2,side*PI/2),23.071)
  }
  wall(frame.at(0,0,-13.53),28.5)
  summitStone(frame,-y)
  const stele = frame.at(-3.207,0,-1.123)
  stele.box(slate,0,.217,0,1.188,.531,.947,shale)
  stele.box(slate,0,1.391,0,.828,2.026,.334,granite)
  stele.box(slate,0,2.419,0,1.013,.186,.459,coping)
  stele.box(slate,0,2.541,0,.887,.087,.416,granite)
  solid(stele,0,0,1.188,.947)
  return tablets(art,[
    ['敕修玉皇顶',0,y+2.884,9.865,1.817,.323],
    ['玉皇殿',0,y+2.966,-4.984,2.039,.532],
    ['极顶石',0,y+1.092,1.435,.231,.479],
    ['古登封台',-3.207,y+1.484,-.854,.343,1.37]
  ])
}

function chain(frame,width,count) {
  const {timber,slate,plaster} = frame.art
  for (let i = 0; i <= count; i++) {
    const x = width*(i/count-.5)
    const post = frame.at(x,0,0)
    courses(post,slate,6,[[-.12,.107],[.097,.132,granite],[.204,.095,coping]])
    post.rod(timber,[[0,.159,0],[0,1.024,0]],.046,iron,6)
    courses(post,plaster,6,[[.92,.062],[1.012,.079,iron],[1.075,.024,brass]])
    obstacle(post,0,0,.086)
    if (i === count) break
    const link = Array.from({length:8},(_,n) => [n*width/(7*count),.923-.173*sin(n*PI/7),0])
    post.rod(timber,link,.032,iron,5)
    post.rod(timber,link.map(([u,y,z]) => [u,y-.389,z]),.023,iron,5)
    // Small brass locks and windswept ribbons tied at different heights.
    for (let j = 1; j <= 5; j++) {
      const [u,y] = link[j]
      const phase = 2.17*i+.837*j+frame.yaw
      const lock = post.at(u,y,.013,.19*sin(phase))
      lockBody(lock,plaster,0,-.065,0,j%2 ? brass : gilt)
      if (j%3 === 0) continue
      const points = [[0,-.09,0],[.03,-.214,.054],[.088,-.309,.119],
        [.165+.051*sin(phase),-.382+.08*cos(phase),.168]]
      for (let k = 1; k < points.length; k++) {
        const [a,b,c] = points[k-1], [d,e,f] = points[k]
        const vertices = [[a-.037,b,c],[d-.033,e,f],[d+.038,e+.017,f-.023],[a+.038,b+.017,c-.023]]
        plaster.face(vertices.map(p => lock.point(...p)),j%2 ? vermilion : red)
      }
    }
  }
}

// Cuiyun Palace has two storeys, a front range and a rear hall connected
// by side ranges. The park's smaller ledge carries the rear hall alone.
function cloudPalace(origin,ground,full) {
  const frame = full ? origin.at(0,0,-5.25) : origin
  const {slate,plaster,timber} = frame.art
  frame.box(slate,0,-.083,0,8.213,.398,5.159,granite)
  frame.box(slate,0,.14,0,8.353,.126,5.363,coping)
  solid(frame,0,-.112,7.451,4.169)
  for (let level = 0; level < 2; level++) {
    const storey = frame.at(0,.202+level*3.186,0)
    const h = level ? 2.603 : 3.19
    storey.box(plaster,0,h*.498,-.179,7.451,h,3.973,level ? red : lime)
    facade(storey.at(0,0,2.227),7.25,h,{posts:level ? vermilion : cedar})
    if (level) {
      storey.box(timber,0,-.131,0,8.353,.23,5.521,cedar)
      storey.box(plaster,0,-.033,0,8.412,.075,5.587,red)
      railing(storey.at(0,0,2.694),8.163,8)
      for (const side of signs) railing(storey.at(side*4.081,0,0,side*PI/2),5.388,5)
    }
    for (const side of signs) {
      const end = storey.at(side*3.737,0,-.179,side*PI/2)
      if (!level) end.box(slate,0,.313,0,4.025,.642,.104,shale)
      end.box(timber,0,h-.193,0,4.86,.246,.217,cedar)
      joinery(end.at(0,.424,.047),1.708,h-.746,false,false)
      joinery(storey.at(side*1.878,.197,-2.182,PI),2.007,h-.524,false,false)
    }
  }
  for (const side of signs) {
    lamp(frame.at(side*2.335,3.087,2.572),1.085,.162)
    obstacle(frame,side*3.625,2.227,.163)
    obstacle(frame,side*1.356,2.227,.16)
    if (!full) {
      chain(frame.at(side*2.961,0,2.842),2.571,2)
      chain(frame.at(side*4.246,0,0,side*PI/2),5.684,4)
    }
  }
  roof(frame.at(0,5.991,-.012),4.32,3.134,1.192,blueTile,{hard:true})
  if (!full) return

  // The central lane under the upper floor remains open to the court.
  const front = origin.at(0,0,5.312)
  for (const side of signs) {
    const wing = origin.at(side*5.759,0,0,-side*PI/2)
    wing.box(slate,0,.051,0,13.581,.359,2.742,granite)
    wing.box(plaster,0,2.351,-.219,13.344,4.468,2.079,lime)
    solid(wing,0,-.219,13.344,2.079)
    for (let j = -2; j <= 2; j++) {
      const bay = wing.at(j*2.608,0,.854)
      joinery(bay.at(0,.155,0),2.063,2.135,j === 0,j !== 0)
      joinery(bay.at(0,2.417,0),2.063,1.916,false,false)
      pillar(bay.at(1.291,0,.364),4.55,.098)
      obstacle(bay,1.291,.364,.129)
    }
    wing.box(timber,0,2.346,1.103,13.459,.212,.604,cedar)
    wing.box(timber,0,4.431,1.107,13.588,.199,.583,red)
    roof(wing.at(0,4.589,0),6.937,1.575,.852,blueTile,{hard:true})

    const pier = front.at(side*2.866,0,0)
    pier.box(slate,0,.141,0,2.96,.402,3.76,shale)
    pier.box(plaster,0,1.537,0,2.916,2.48,3.644,lime)
    joinery(pier.at(0,.287,1.862),1.872,2.109,false,false)
    joinery(pier.at(0,.287,-1.862,PI),1.872,2.109,false,false)
    solid(pier,0,0,2.96,3.76)
    chain(origin.at(side*3.924,0,7.991),4.459,3)
    lamp(pier.at(-side*1.195,2.704,2.091),.965,.187)
  }
  front.box(timber,0,2.798,0,8.914,.279,4.131,cedar)
  front.box(plaster,0,4.04,-.149,8.23,2.31,3.29,red)
  front.box(timber,0,2.461,0,2.897,.198,3.694,cedar)
  facade(front.at(0,2.926,1.866),8.134,2.308,{tone:vermilion})
  railing(front.at(0,2.938,2.028),8.469,8)
  roof(front.at(0,5.229,0),4.512,2.391,.966,blueTile,{hard:true})
}

// Dressed granite blocks laid in broken courses, with the mortar left
// visible between stones. Use face colours as well as the rock shader.
function ashlar(frame,width,height,rows) {
  const {slate} = frame.art
  frame.box(slate,0,height*.5,-.182,width,height,.351,mortar)
  const h = height/rows
  for (let j = 0; j < rows; j++) {
    let left = -width*.5
    let i = 0
    while (left < width*.5) {
      const stride = i === 0 && j%2 ? .563 : 1.079+.233*sin(5.53*i+1.92*j)
      const right = min(left+stride,width*.5)
      if (right-left > .035) {
        const a=left+.008,b=right-.008,lo=j*h+.007,hi=(j+1)*h-.006
        dressedStone(frame,[[a,lo],[b,lo],[b,hi],[a,hi]],.012,.015,
          tint(granite,.967+.231*cos(3.7*i+1.42*j)))
      }
      left = right
      i++
    }
  }
}

// The entrance at Zhurong Peak reads as a single arch in the granite wall.
// Shallow carved caps carry the upturned ends of the three stone pavilions.
function gateCap(frame,span) {
  const {slate} = frame.art
  frame.box(slate,0,.049,0,span,.159,1.352,shale)
  frame.box(slate,0,.145,0,span+.129,.123,1.476,granite)
  frame.box(slate,0,.223,0,span+.186,.064,1.537,coping)
  for (const side of signs) {
    const edge = frame.at(0,0,side*.727)
    for (const end of signs) {
      edge.rod(slate,[[end*(span/2-.48),.188,0],[end*(span/2+.014),.237,0],
        [end*(span/2+.19),.384,0],[end*(span/2+.117),.485,0]],[.087,.102,.086,.051],granite,8)
    }
  }
}

function zhurong(frame,ground,full) {
  const {slate,plaster} = frame.art
  const hallZ = full ? -3.385 : -2.233
  // OSM way 942662861 bounds the entire place of worship (14.94 × 32.11).
  const gateZ = full ? 15.498 : 4.291
  const wallX = full ? 7.47 : 6.578
  const hall = frame.at(0,0,hallZ)
  hall.box(slate,0,.019,0,12.733,.364,5.603,granite)
  hall.box(slate,0,2.03,-.244,12.106,3.857,4.908,shale)
  ashlar(hall.at(0,0,-2.719,PI),12.467,3.914,11)
  facade(hall.at(0,.201,2.652),10.517,3.643,{recess:.579,tone:granite,posts:granite})
  roof(hall.at(0,3.844,0),6.318,3.113,2.12,ironTile,{hard:true})
  solid(hall,0,-.16,12.654,5.196)
  const gate = frame.at(0,0,gateZ)
  stoneArch(gate,5.298,1.113,5.223,1.211,1.983,granite,.336)
  gateCap(gate.at(0,5.224,0),5.37)
  gate.box(slate,0,3.679,.616,4.534,.116,.198,coping)
  gate.box(slate,0,5.001,.617,4.442,.132,.166,shale)
  for (const side of signs) {
    ashlar(hall.at(side*6.277,0,0,side*PI/2),5.827,3.865,11)
    const wallStart = full ? -9.718 : -.047
    const wallLength = gateZ-wallStart
    const wall = frame.at(side*wallX,0,gateZ-wallLength*.5,side*PI/2)
    const halfDepth = .936
    ashlar(wall,wallLength,2.778,8)
    solid(wall,0,-.256,wallLength,.62)
    roof(wall.at(0,2.79,-halfDepth+.439),wallLength*.5+.137,halfDepth,.577,ironTile,{hard:true})
    const bays = full ? 11 : 3
    for (let i = 0; i < bays; i++) {
      const x = wallLength*((i+.5)/bays-.5)
      const postZ = gateZ-wallLength*.5-side*x
      if (full && abs(postZ-hallZ)<2.945) continue
      const z = full ? -1.062 : -1.085
      pillar(wall.at(x,0,z),2.781,.116,granite)
      obstacle(wall,x,z,.152)
    }
    lamp(hall.at(side*2.781,3.582,3.017),1.013,.172)
    obstacle(hall,side*1.967,2.652,.172)
    obstacle(hall,side*5.258,2.652,.172)

    const span = wallX-2.641
    const wing = gate.at(side*(2.641+.5*span),0,0)
    wing.box(slate,0,1.797,0,span,3.802,.938,shale)
    ashlar(wing.at(0,0,.557),span,3.683,9)
    ashlar(wing.at(0,0,-.557,PI),span,3.683,9)
    solid(wing,0,0,span,1.113)
    gateCap(wing.at(0,3.689,0),span)
    for (const x of [2.334,wallX-.271]) {
      const top = x < 3 ? 5.224 : 3.689
      const pier = gate.at(side*x,0,0)
      pier.box(slate,0,.211,0,.816,.64,1.38,shale)
      pier.box(slate,0,.553,0,.857,.123,1.429,coping)
      pier.box(slate,0,(top+.571)/2,0,.563,top-.571,1.251,granite)
      pier.box(slate,0,top-.141,0,.807,.23,1.334,coping)
      pier.box(plaster,0,1.892,.639,.31,2.002,.047,tint(shale,full ? .638 : .932))
      obstacle(pier,0,0,.472)
    }
    for (let j = 0; j < 3; j++) {
      gate.box(slate,side*1.478,3.937+.391*j,.569,1.133,.381,.067,
        tint(granite,1+.066*cos(5*j)))
    }
  }

  if (!full) return
  const rear = frame.at(0,0,-12.858)
  rear.box(slate,0,1.532,-.219,14.776,3.304,5.806,shale)
  ashlar(rear.at(0,0,-3.197,PI),14.94,3.249,9)
  solid(rear,0,0,14.94,6.394)
  facade(rear.at(0,.089,3.097),13.517,3.085,{tone:granite,posts:granite})
  for (const side of signs) {
    ashlar(rear.at(side*7.47,0,0,side*PI/2),6.394,3.185,9)
  }
  roof(rear.at(0,3.161,0),7.534,3.637,1.641,ironTile,{hard:true})
}

function pagoda(frame,sides,levels,brick,detailed=true) {
  const {slate,roof: tile} = frame.art
  const core = levels === 1 ? .826 : .766
  const height = levels === 1 ? 2.819 : 3.092
  const dark = tint(brick,.694), light = tint(brick,1.194)
  const profile = [[-.176,1.011],[.186,1.011,shale],[.302,.961,light],
    [.367,.967,brick],[.431,.817,dark],[.589,.817,brick],
    [.654,.919,light],[.728,.921,brick],[.784,core,dark]]
  const rows = detailed ? 13 : 1
  for (let j = 1; j <= rows; j++) {
    const top = .784+(height-.784)*j/rows
    profile.push([top-.012,core,tint(brick,.978+.103*cos(4.73*j)),detailed && j],[top,core,dark])
  }
  let y = height
  let r = core
  for (let j = 0; j < levels; j++) {
    const next = r*(levels === 1 ? .449 : .918)
    const step = levels === 1 ? 1.064 : .898-.024*j
    if (detailed) {
      profile.push([y+.081,r*1.076,light],[y+.14,r*1.079,brick],
        [y+.214,r*1.22,dark],[y+.277,r*1.25,brick])
    }
    profile.push([y+.328,r*1.358,light],
      [y+.397,r*1.357,shale],[y+step*.814,next,brick],[y+step,next,dark])
    r = next
    y += step
  }
  profile.push([y+.203,.327,shale],[y+.297,.339,light],[y+.367,.183,brick])
  courses(frame,slate,sides,profile,detailed?.73:0)
  courses(frame.at(0,y+.362,0),tile,8,[[0,.159],[.118,.121,shale],
    [.214,.235,dark],[.431,.284,light],[.572,.196,brick],[.654,.102,shale],
    [.729,.141,light],[.851,.137,brick],[1.077,.026,dark]])
  obstacle(frame,0,0,sides === 4 ? 1.203 : 1.102)
  if (!detailed) {
    panel(frame,slate,0,1.845,core+.015,.484,1.211,dark)
    return
  }

  // Recessed stone stela and a corbelled lintel on the south wall.
  const niche = frame.at(0,1.845,core+.015)
  niche.box(slate,0,0,0,.567,1.39,.079,mortar)
  niche.box(slate,0,.035,.048,.443,1.207,.039,light)
  niche.box(slate,0,.731,.026,.711,.131,.199,shale)
  niche.box(slate,0,.834,.024,.523,.088,.146,brick)
  niche.box(slate,0,-.689,.034,.648,.093,.193,dark)
  for (const side of signs) {
    niche.box(slate,side*.132,.035,.073,.035,.923,.025,shale)
  }
  for (let i = 1; i < sides; i++) {
    const wall = frame.at(0,0,0,i*tau/sides)
    panel(wall,slate,0,1.953,core+.014,.367,.717,dark)
    wall.box(slate,0,2.363,core+.019,.482,.104,.121,light)
  }
}

const bricks = [0x79766c,0x918573,0x817f79,0x968876,0x937b65].map(rgb)

function pagodaForest(origin,ground,full) {
  if (full) return surveyForest(origin.art,ground)
  // Stagger the foreground row behind the east-west crossing. Leave the
  // north-south processional way clear through all three ranks.
  const sites = [
    [-10.41,-2.69,4,3,.895],[-7.228,-2.76,4,1,.82],[-4.172,-2.814,6,5,.941],
    [-10.218,.491,4,5,.866],[-7.163,.36,6,7,1.067],[-4.103,.882,4,1,.75],
    [-10.754,3.716,4,1,.786],[-7.547,3.635,4,3,.851],[-4.331,3.978,4,5,.889],
    [4.289,-2.601,4,3,.814],[7.295,-2.744,4,5,1.003],[10.664,-2.398,8,3,.859],
    [4.211,.41,6,5,.949],[7.439,.132,4,1,.782],[10.591,.87,4,7,.913],
    [4.083,3.515,4,1,.693],[7.049,3.481,4,3,.898],[10.232,3.973,6,1,.772]
  ]
  for (const [x,z,sides,levels,scale] of sites) {
    const angle = .138*sin(x*2.37+z)
    const frame = new Frame(origin.art,...origin.point(x,ground(x,z),z),scale,angle)
    const color = bricks[round(abs(3*x+z))%bricks.length]
    if (x === -7.228) {
      fawan(new Frame(origin.art,...frame.point(0,0,0),.543,angle))
    } else {
      pagoda(frame,sides,levels,color)
    }
  }
}

// Tang-period tower no. 154. Measurements refer to the current grade in
// the conservation report, not to the obscured bottom of the foundation.
function fawan(frame) {
  const {slate} = frame.art
  const brick = rgb(0x847d71)
  const profile = [[-.51,1.802],[.079,1.802,shale],[.126,1.742,granite],
    [.156,1.623,brick],[.335,1.623,brick],[.408,1.742,granite],
    [.435,1.751,shale],[.435,1.53,granite]]
  for (let j = 1; j <= 27; j++) {
    const y = .435+4.4*j/27
    profile.push([y-.009,1.53,tint(brick,.968+.075*sin(j*1.713)),j],[y,1.53,shale])
  }
  for (let j = 1; j <= 9; j++) {
    const radius = 1.53+j*.091
    profile.push([4.835+j*.093-.069,radius,shale],[4.835+j*.093,radius,brick])
  }
  profile.push([5.753,2.35,granite],[5.863,2.304,brick],[6.524,1.163,brick],
    [6.626,1.093,shale],[6.699,.791,granite],[6.869,.731,brick],[6.94,.764,granite])
  courses(frame,slate,4,profile,.435)
  courses(frame,slate,12,[[6.939,.549],[7.134,.497,shale],[7.249,.374,granite],
    [7.447,.446,brick],[7.608,.329,granite],[7.647,.226,shale],
    [7.791,.34,brick],[7.992,.342,granite],[8.188,.214,brick],[8.43,.052,shale]])
  for (let i = 0; i < 4; i++) {
    const face = frame.at(0,0,0,i*PI/2)
    for (let j = -5; j <= 5; j++) {
      face.box(slate,j*.289,.243,1.635,.16,.16,.026,mortar)
      face.box(slate,j*.289,.233,1.653,.114,.119,.023,shale)
    }
  }
  const door = frame.at(0,.435,1.536)
  archedDoor(door,.3275,.7225,.152)
  for (const side of signs) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 5; j++) {
        door.box(slate,side*(.041+i*.049),.091+j*.131,.047,.026,.026,.021,granite)
      }
    }
  }
  frame.box(slate,0,1.878,-1.555,1.1,.67,.079,shale)
  frame.box(slate,0,.112,1.881,.989,.243,.406,granite)
  solid(frame,0,0,3.61,3.61)
}

// Inverted-bell stupas replace the normal eave stack on the round plans.
function stupa(frame,height,brick) {
  const {slate} = frame.art
  const width = min(.941,.237*height)
  const profile = [[-.14,1],[.062,1,granite],[.082,.81,brick],[.138,.81,shale],
    [.172,.94,granite],[.216,.69,brick],[.274,.643,shale],[.397,.865,brick],
    [.449,.871,granite],[.521,.718,brick],[.576,.471,brick],[.591,.514,shale]]
  for (let j = 0; j < 7; j++) {
    const y = .61+j*.043
    const r = .483-j*.048
    profile.push([y,r,granite],[y+.019,r,brick],[y+.038,r*.687,shale])
  }
  profile.push([.931,.236,granite],[.971,.105,brick],[1,.034,shale])
  courses(frame,slate,16,profile.map(([y,r,color]) => [y*height,r*width,color]))
  obstacle(frame,0,0,width)
}

// The first eight towers' shapes and above-ground heights are surveyed.
// Positions are a reconstruction of the north-to-south fan in the report,
// with two clear paths through it. See real-ranges/heritage-notes.md.
function surveyForest(art,ground) {
  const random = seed(791154)
  const sites = [
    [-5.81,-45.41,4,1,8.430],   // 154, Fawan
    [-61.46,37.33,4,3,5.060],   // 1
    [-53.13,39.88,4,3,2.895],   // 7
    [-48.17,32.71,4,3,3.250],   // 9
    [-39.29,18.12,4,3,3.835],   // 50
    [-35.17,14.29,4,3,4.755],   // 57
    [-28.47,7.16,4,3,5.205],    // 77
    [-21.21,-5.87,4,5,6.485]    // 86
  ]
  // Sample profiles documented in the Mount Songshan nomination inventory.
  // The 16-sided mesh represents a circular plan.
  const families = {
    4:[[1,2.9],[1,6],[1,8.1],[1,6.4],[1,4.4],[3,3.6],[3,5.5],[3,4.45],[3,5.2],
      [3,5],[3,5.8],[3,4.3],[3,5.7],[3,4],[5,7],[5,6.485],[7,9.42]],
    6:[[5,7.4],[7,9.5],[7,10.1],[7,9.2],[5,7.3],[5,8.9],[5,5]],
    8:[[3,4.73],[5,6.65],[7,8.87]],
    16:[[7,2.3],[7,2.7],[7,5.6],[7,4.2],[7,3.45]]
  }
  // 228 monuments distributed as 166 square, 51 hexagonal, 4 octagonal
  // and 7 round plans. A coprime stride scatters types across the hillside.
  while (sites.length < 228) {
    const z = 92*Math.sqrt(random())-46
    const x = (2*random()-1)*(22+(z+46)*.488)
    if (abs(x)<4.139 || abs(z)<4.139) continue
    if (sites.some(([u,v]) => (u-x)**2+(v-z)**2 < 4.584**2)) continue
    const index = ((sites.length-8)*73)%220
    const sides = index<158 ? 4 : index<209 ? 6 : index<213 ? 8 : 16
    const family = families[sides]
    const [levels,height] = family[Math.floor(random()*family.length)]
    sites.push([x,z,sides,levels,height])
  }
  for (const [index,[x,z,sides,levels,height]] of sites.entries()) {
    const y = ground(x,z)
    if (!index) {
      fawan(new Frame(art,x,y,z,1,0))
      continue
    }
    const brick = bricks[Math.floor(random()*bricks.length)]
    if (sides === 16) {
      stupa(new Frame(art,x,y,z,1,0),height,brick)
      continue
    }
    const standard = levels===1 ? 5.322 : 4.531+.898*levels-.012*levels*(levels-1)
    const yaw = index<8 ? 0 : .115*(2*random()-1)
    const frame = new Frame(art,x,y,z,height/standard,yaw)
    pagoda(frame,sides,levels,brick,index<8 || min(abs(x),abs(z))<9.6)
  }
}

// The brackets enter the cliff at z < -1 in local coordinates. The outer,
// more slender props stand on a lower row of projecting beams and braces.
function cliffSupports(frame) {
  const {timber,plaster} = frame.art
  for (let i = 0; i <= 18; i++) {
    const x = 31.54*(i/18-.5)
    const support = frame.at(x,0,0)
    support.box(timber,0,-.299,2.472,.236,.315,7.412,cedar)
    support.box(plaster,0,-.296,6.123,.277,.347,.145,red)
    support.box(plaster,0,-.296,6.207,.167,.221,.05,ochre)
    const middle = abs(x) < 5.3
    const length = middle ? 3.13 : 7.93+2.844*cos(i*1.93)
    if (middle || i%3 === 1) {
      support.rod(timber,[[0,-length,-1.23],[0,-.398,5.236]],[.14,.102],cedar,7)
      continue
    }
    const foot = 2.465+.57*cos(i*2.49)
    const offset = .246*sin(i*5.79)
    support.box(timber,offset,-length,(foot-1.016)*.5,.336,.31,foot+1.54,cedar)
    support.rod(timber,[[offset,-length-2.692,-1.175],[offset,-length+.026,foot-.111]],
      [.141,.111],shadow,7)
    support.rod(timber,[[offset,-length,foot],[0,-.289,5.589]],[.123,.101],cypress,9)
    support.rod(timber,[[0,-3.993,-1.14],[0,-.274,3.77]],[.122,.09],cedar,7)
    support.box(plaster,offset,-length+.051,foot,.328,.242,.31,iron)
  }
}

// Planked bridge between the two balconies and the stair rising behind it.
function suspendedLink(frame,startY,endY,z,depth,steps) {
  const {timber} = frame.art
  const width = 10
  const point = (t,h,offset) => [width*(t-.5),startY+(endY-startY)*t+h,z+offset]
  for (let i = 0; i < steps; i++) {
    const centre = point((i+.5)/steps,-.086,0)
    frame.box(timber,...centre,width/steps-.006,.177,depth,tint(cypress,.784+.118*cos(3.87*i)))
  }
  for (const side of signs) {
    const edge = side*(depth*.5-.079)
    for (const [h,r,c] of [[-.236,.151,cedar],[.198,.048,red],[.877,.073,vermilion]]) {
      frame.rod(timber,[point(0,h,edge),point(1,h,edge)],r,c,5)
    }
    for (let j = 0; j <= 32; j++) {
      const t = j/32
      const upright = j%4 === 0
      const radius = upright ? .077 : .038
      const length = upright ? 1.099 : .847
      frame.box(timber,...point(t,length*.5,edge),radius*2,length,radius*2,upright ? red : cedar)
    }
  }
  for (let i = 1; i <= 5; i++) {
    const [x,y] = point(i/6,-.323,0)
    const reach = z+depth*.5+.073
    frame.box(timber,x,y,(reach-1.124)*.5,.185,.211,reach+1.124,cedar)
  }
}

// Only the three halls' floor areas and each tower's approximate plan are
// documented. Derive the depths from those areas and estimated bay widths.
function cliffTower(frame,storey,south) {
  const {timber,plaster} = frame.art
  const deck = south ? 8 : 7
  const areas = south ? [20,27,20.77] : [11.19,8.34,8.33]
  const widths = south ? [6.41,7.16,6.59] : [5.487,5.063,5.036]
  const tiles = south ? goldTile : greenTile
  for (let level = 0; level < 3; level++) {
    const base = frame.at(0,level*storey,0)
    const eave = storey-.874
    const width = widths[level]
    const depth = areas[level]/width
    const wall = depth-.359
    const front = wall+.373
    const porch = 3.771
    base.box(timber,0,-.204,1.671,deck,.371,4.658,cedar)
    base.box(timber,0,-.058,2,deck,.12,4,cypress)
    if (level) {
      railing(base.at(0,0,3.896),deck-.191,7)
      base.box(timber,0,-.24,4.013,deck,.211,.091,teal)
      base.box(plaster,0,-.336,4.061,deck,.035,.026,brass)
      for (let i=0;i<7;i++) {
        const x=(deck-.191)*(i/7-3/7)
        lintelPaint(base.at(x,-.222,4.069),plaster,deck/7-.084,.174)
      }
      const end = south ? -1 : 1
      railing(base.at(end*(deck/2-.095),0,1.956,end*PI/2),3.881,4)
    }
    const tone = level ? rgb(0x97482c) : ochre
    base.box(plaster,0,eave*.495,wall-depth*.5,width,eave+.04,depth,tone)
    facade(base.at(0,0,front),width,eave,{recess:.373,tone,posts:cedar,detail:!level})
    for (const side of signs) {
      const flank = base.at(side*(width*.5+.004),0,wall-depth*.5,side*PI/2)
      joinery(flank.at(0,.143,.057),depth*.703,eave-.518,false,false)
      flank.box(timber,0,eave-.452,0,depth+.342,.225,.246,red)
      const post = base.at(side*(deck*.5-.226),0,porch)
      pillar(post,eave+.074,.102,cedar)
      if (level) bracket(post.at(0,eave-.325,0),.628)
      else corbel(post.at(0,eave-.459,0),.663)
      if (!level) {
        obstacle(post,0,0,.134)
        obstacle(base,side*width*.5,front,.15)
        obstacle(base,side*width*.187,front,.15)
      }
      lamp(base.at(side*width*.324,eave-.19,front+.363),.813,.135)
    }
    // The short return beside the lower link must end behind the
    // last cover tile. The upper storeys retain their long overhang.
    const beamWidth=south && !level ? deck-.04 : deck+.419
    base.box(timber,0,eave-.119,porch,beamWidth,.217,.263,cedar)
    if (level === 2) {
      roof(base.at(0,eave,1.819),deck*.5+.607,2.806,1.634,tiles,{lift:.476})
    } else if (!south && level === 0) {
      // Wufodian is the exception to the surrounding hip-and-gable roofs.
      roof(base.at(0,eave,1.806),deck*.5+.233,2.553,.433,blueTile,{hard:true,rolled:true,detail:true})
    } else {
      // Terminate the lower south skirt over the landing post. Preserve
      // the outer eave while clearing the carved shoulder below the link.
      const inset = south && level===0 ? .23 : 0
      roof(base.at(-inset,eave,1.779),deck*.5+.561-inset,2.795,.647,tiles,{skirt:.887,lift:.271,detail:!level})
    }
  }
  const depth = areas[0]/widths[0]
  solid(frame,0,depth*.5-.359,widths[0],depth)
}

// The lower link lands on the round gate. Carry it on two short timber
// frames. Keep the stone drums behind the inner edge of the walkway.
function galleryLanding(frame) {
  const {timber,plaster,slate} = frame.art
  const posts = [2.041,3.982,5.963]
  const oxblood = rgb(0x9b2820)
  const green = rgb(0x224946)
  for (const side of signs) {
    const wing = frame.at(4*side,0,3.574)
    wing.box(timber,0,-.124,0,4.379,.248,.671,cedar)
    wing.box(timber,0,3.024,0,4.302,.284,.352,shadow)
    wing.box(plaster,0,3.018,.186,4.248,.178,.064,green)
    wing.box(timber,0,3.267,-.215,4.203,.204,.893,cedar)
    for (const y of [2.916,3.121]) wing.box(plaster,0,y,.21,4.292,.021,.048,brass)
    for (let i=0;i<posts.length;i++) {
      const x=posts[i]
      const foot=frame.at(side*x,0,3.574)
      pillar(foot,2.967,.156,oxblood)
      obstacle(foot,0,0,.206)
      corbel(foot.at(0,2.877,0))
      if (!i) continue
      const bay=x-posts[i-1]
      const mid=frame.at(side*(x-bay*.5),0,3.574)
      lintelPaint(mid.at(0,3.018,.225),plaster,bay-.325,.181)
      for (const sign of signs) cloudBracket(mid.at(sign*bay*.5,2.864,0),-sign)
      if (i===2) lamp(mid.at(0,2.941,.365),.94,.191,lotusTray)
    }

    // Return the sill and window reveals onto the side that the visitor
    // sees on approach, before the arched door is visible.
    const end = frame.at(2.057*side,0,1.597,side*PI*.5)
    end.box(slate,0,.184,0,3.916,.374,.162,shale)
    end.box(slate,0,.391,.047,3.956,.067,.191,granite)
    end.box(timber,0,2.803,0,3.979,.236,.171,cedar)
    for (const u of [-1.763,0,1.763]) end.box(timber,u,1.552,.049,.126,2.289,.155,red)
    for (const u of [-.882,.882]) joinery(end.at(u,.258,.058),1.702,2.478,false,false)

    const jamb=frame.at(1.457*side,0,3.567)
    jamb.box(slate,0,.188,.026,.919,.376,.147,shale)
    jamb.box(slate,0,.388,.052,.953,.066,.159,granite)
    jamb.box(timber,0,.491,.04,.917,.118,.154,shadow)
    jamb.box(timber,0,2.382,.046,.914,.123,.171,cedar)
    for (const edge of signs) {
      jamb.box(timber,edge*.365,1.426,.041,.077,1.811,.089,cedar)
      jamb.box(plaster,edge*.296,1.426,.015,.019,1.703,.034,brass)
      jamb.box(plaster,0,1.426+edge*.847,.015,.585,.022,.034,brass)
    }
    lamp(jamb.at(.121*side,3.066,.411),1.023,.178,lotusTray)
  }
  frame.box(timber,0,2.514,3.661,4.11,.174,.254,shadow)
  frame.box(plaster,0,2.514,3.792,4.054,.131,.034,green)
  for (const side of signs) lintelPaint(frame.at(1.335*side,2.514,3.817),plaster,.986,.125)
}

function hangingTemple(frame) {
  const {art} = frame
  const {timber,plaster} = art
  cliffSupports(frame)
  frame.box(timber,0,-.197,4.851,32,.153,2.308,shadow)
  for (let i = 0; i < 88; i++) {
    const x = 32*((i+.5)/88-.5)
    frame.box(timber,x,-.067,4.85,32/88-.011,.134,2.299,tint(cypress,.789+.173*cos(i*8.218)))
  }
  frame.box(timber,0,-.214,5.972,32.035,.262,.14,red)
  railing(frame.at(0,0,5.896),31.851,25,false,true)
  // Both runs terminate on the same post at the end of the walkway.
  railing(frame.at(15.921,0,5.896-1.046,PI/2),2.092,2,false,true,true)
  for (const side of signs) {
    railing(frame.at(side*4.057,0,3.779),3.341,3,false,true)
  }
  // A round brick portico sits under the two narrow links. It opens onto
  // the continuous visitor deck, at z=4.85 from the cliff face.
  frame.box(timber,0,-.092,1.323,4.299,.202,4.794,shadow)
  frame.box(plaster,0,1.611,1.552,4.113,3.287,4.029,red)
  frame.box(timber,0,3.279,2.318,4.622,.227,3.09,cedar)
  archedDoor(frame.at(0,0,3.585),.804,1.321,.206)
  solid(frame,0,1.572,4.113,4.04)
  galleryLanding(frame)
  const south = 3.603, north = 3.831
  cliffTower(frame.at(-10.162,0,0),south,true)
  cliffTower(frame.at(10.158,0,0),north,false)
  // Short landings bridge the gaps between the gallery ends and balconies.
  for (const [x,y] of [[-6.162,south],[6.658,north],[6.658,2*north]]) {
    const width = abs(x)-5
    const landing = frame.at(x-Math.sign(x)*width/2,y,0)
    const front = y>north ? 2.216 : 3.979
    landing.box(timber,0,-.145,front*.5,width+.02,.29,front,cedar)
    railing(landing.at(0,0,front-.071),width,2)
  }
  suspendedLink(frame,south,north,3.224,.917,31)
  suspendedLink(frame,south,2*north,1.515,.903,26)
}

const builders = {tai:southGate, hua:cloudPalace, zhu:zhurong, song:pagodaForest, heng:hangingTemple}

export function buildHeritage(art) {
  for (const [id,centre] of Object.entries(park)) {
    builders[id](new Frame(art,...centre,1,0),() => 0,false)
  }
  tablets(art,plaques)
}

// Each terrain applies its own rigid transform to the baked art and lettering.
export function buildSite(art,id,ground = () => 0) {
  const frame = new Frame(art,0,0,0,1,0)
  builders[id](frame,ground,true)
  const entries = tablets(art,siteLabels[id].map(entry => entry.slice()))
  for (const line of inscriptions[id] || []) entries.push(line.slice())
  return entries
}

