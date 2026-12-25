import {rgb, tau} from './sculpt.js'
import {Frame, lantern} from './west-architecture.js'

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

// The lettering is applied by the game, on the +Z face of each tablet.
// Text, world centre, clear width and height in metres.
export const plaques = [
  ['南天门',112,37.38,-11.22,3.5,1.05],
  ['摩空阁',112,41.20,-11.32,2.42,.68],
  ['翠云宫',-116,40.86,-10,2.25,.66],
  ['祝融峰',14,32.56,110.68,2.8,.76],
  ['祝融殿',14,32.06,106.96,2.51,.72],
  ['悬空寺',9,24.94,-110.67,2.68,.72]
]

function tablets(art) {
  for (const [title,x,y,z,w,h] of plaques) {
    const frame = new Frame(art,x,y,z,1,0)
    const backing = title === '祝融峰' ? lime : title === '南天门' ? rgb(0x183750) : rgb(0x173d3b)
    const edge = title === '祝融峰' ? coping : brass
    frame.box(art.plaster,0,0,-.16,w+.26,h+.245,.193,shadow)
    frame.box(art.plaster,0,0,-.071,w+.19,h+.17,.092,backing)
    for (const side of signs) {
      frame.box(art.timber,side*w*.344,.052,-.359,.148,.256,.498,cedar)
      frame.box(art.plaster,0,side*(h*.5+.044),-.028,w+.17,.049,.065,edge)
      frame.box(art.plaster,side*(w*.5+.045),0,-.03,.052,h+.14,.064,edge)
      for (const end of signs) {
        frame.box(art.plaster,end*(w*.5+.063),side*(h*.5+.062),-.01,.106,.104,.075,gilt)
      }
    }
  }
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

// Each course is [height, apothem, surface colour up to this course].
// Keep crisp edges on the masonry, including horizontal corbel courses.
function courses(frame,batch,sides,profile) {
  let ring
  for (const [y,r,color] of profile) {
    const previous = ring
    ring = Array.from({length:sides},(_,i) => {
      const a = (i-.5)*tau/sides
      return frame.point(r*sin(a)/cos(PI/sides),y,r*cos(a)/cos(PI/sides))
    })
    if (!previous) continue
    for (let i = 0; i < sides; i++) {
      const next = (i+1)%sides
      batch.face([previous[i],previous[next],ring[next],ring[i]],color)
    }
  }
  const cap = ring.map(p => batch.point(...p,profile.at(-1)[2]))
  for (let i = 2; i < sides; i++) batch.indices.push(cap[0],cap[i-1],cap[i])
}

function lamp(frame,size,drop) {
  const {timber} = frame.art
  frame.box(timber,0,0,-.245,.113,.104,.698,cedar)
  frame.rod(timber,[[0,0,0],[0,-drop,0]],.018,shadow,4)
  lantern(frame.at(0,-drop-.23*size,0),size)
}

// The lower half of a hip-and-gable roof has four curved slopes. Above the
// break only the front and back continue up to the ridge, leaving the two
// triangular gables exposed. The hip and the drip line share the same curl.
function roof(frame,width,depth,rise,tiles,{skirt=0,hard=false,lift=.47}={}) {
  const {roof: ceramic,timber,plaster} = frame.art
  const [tile,glaze,rake] = tiles
  const join = hard ? 1 : skirt ? 1-skirt/depth : .44
  const ridge = width-depth*(1-join)
  const thickness = skirt ? .14 : .175
  const sweep = hard ? .065 : lift
  const start = skirt ? join : 0
  const elevation = v => {
    const f = (1-v)/(1-start)
    return rise*(.19*f+.81*f*f)
  }
  function slope(face,end) {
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
    // Alternate the high cylindrical cover tiles and recessed pan tiles.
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
    strip(timber,2,(t,j,i) => [
      surface(t,1-j*(1-first)*.5,-thickness),
      j ? shadow : i%2 ? cedar : cypress
    ])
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
    slope(face,false)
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
    const curlingTail = [[ridge-.28,rise+.096,0],[ridge-.014,rise+.204,0],
      [ridge+.073,rise+.42,0],[ridge-.026,rise+.629,0],[ridge-.27,rise+.728,0]]
    face.rod(ceramic,curlingTail,[.131,.191,.143,.086,.013],glaze,7)
    face.rod(ceramic,[[ridge-.43,rise+.167,0],[ridge-.264,rise+.33,0],
      [ridge-.253,rise+.478,0]],[.062,.127,.049],rake,6)
  }
  if (!skirt) {
    frame.box(ceramic,0,rise+.058,0,ridge*2,.24,.267,rake)
    frame.box(ceramic,0,rise+.181,0,ridge*2+.08,.09,.312,glaze)
  }
}

function pillar(frame,height,r,color=red) {
  const {slate,plaster} = frame.art
  courses(frame,slate,8,[[0,r*1.32],[.088,r*1.32,shale],[.17,r*1.13,granite],[.224,r*1.17,coping]])
  frame.rod(plaster,[[0,.189,0],[0,height*.42,0],[0,height,0]],[r,r*1.04,r*.91],color,10)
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
    panel(frame,plaster,x,(top+divider)*.5,.065,w*.439,glass-.076,lit ? amber : rgb(0x855948))
    frame.box(timber,x,top-.091,.078,w*.456,.071,.069,cypress)
    frame.box(timber,x,divider+.052,.078,w*.456,.074,.069,cypress)
    frame.box(timber,side*w*.474,(top+sill)*.5,.074,.107,top-sill,.082,red)
    if (door) {
      frame.box(plaster,side*.096,divider-.123,.081,.094,.19,.054,brass)
      frame.rod(plaster,[[side*.096,divider-.142,.12],[side*.096,divider-.19,.181],
        [side*.096,divider-.27,.125]],.023,gilt)
    }
    const count = max(3,round(w/.325))
    for (let j = 1; j < count; j++) {
      panel(frame,timber,x+(.428*w)*(j/count-.5),(top+divider)*.5,.087,.035,glass,cedar)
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
function facade(frame,width,height,{recess=.39,tone=lime,posts=red}={}) {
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
    bracket(frame.at(x,height-.591*size,.011),size)
    if (j === 0) continue
    const centre = (x+columns[j-1])*.5
    const bay = x-columns[j-1]
    joinery(frame.at(centre,0,-recess+.039),bay-.116,beam,j === 2,j !== 2)
    if (bay > 2.75 && j !== 2) bracket(frame.at(centre,height-.503*size,.034),size*.777)
  }
}

function railing(frame,width,bays,stone=false) {
  const {slate,timber,plaster} = frame.art
  const stock = stone ? slate : timber
  frame.box(stock,0,.189,0,width,.119,.141,stone ? granite : cedar)
  frame.box(stock,0,.877,0,width,.104,.155,stone ? coping : vermilion)
  for (let i = 0; i <= bays; i++) {
    const x = width*(i/bays-.5)
    const post = stone ? .217 : .136
    frame.box(stock,x,.532,0,post,1.063,post,stone ? granite : red)
    frame.box(stone ? slate : plaster,x,1.017,0,post+.047,.081,post+.047,stone ? coping : brass)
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
    }
  }
}

function southGate(art) {
  const frame = new Frame(art,112,32,-15,1,0)
  const {slate,plaster,timber} = art
  const wall = rgb(0xb74c35)
  const r = 1.8, spring = 2.2, depth = 3.6, top = 6.109
  const segments = 21
  function arch(i,radius,z) {
    const a = PI*i/segments
    return [-radius*cos(a),spring+radius*sin(a),z]
  }
  // Use the actual stone intrados as the ceiling of the passage. The two
  // front rings extend a little beyond the face of the vermilion wall.
  for (let i = 0; i < segments; i++) {
    const curve = [arch(i,r,-depth),arch(i+1,r,-depth),arch(i+1,r,depth),arch(i,r,depth)]
    slate.face(curve.map(p => frame.point(...p)),tint(shale,.74+.073*sin(i*2.47)))
  }
  for (const side of signs) {
    const face = frame.at(0,0,0,side === 1 ? 0 : PI)
    face.box(plaster,5.1,top*.5-.281,0,6.6,top+.562,depth*2,wall)
    solid(face,5.1,0,6.6,depth*2)
    face.box(slate,1.897,spring*.5-.135,0,.195,spring+.27,depth*2+.042,shale)
    for (let i = 0; i < segments; i++) {
      const a = arch(i,r,depth), b = arch(i+1,r,depth)
      plaster.face([a,b,[b[0],top,depth],[a[0],top,depth]].map(p => face.point(...p)),wall)
      const crown = i === (segments-1)/2
      const outside = crown ? 2.38 : 2.236
      const z = crown ? depth+.19 : depth+.133
      const innerA = arch(i,r,z), innerB = arch(i+1,r,z)
      const outerA = arch(i,outside,z), outerB = arch(i+1,outside,z)
      const color = crown ? coping : tint(granite,.866+.134*sin(i*2.67))
      slate.face([innerA,innerB,outerB,outerA].map(p => face.point(...p)),color)
      slate.face([a,b,innerB,innerA].map(p => face.point(...p)),shale)
      slate.face([outerA,outerB,arch(i+1,outside,depth),arch(i,outside,depth)]
        .map(p => face.point(...p)),coping)
    }
    for (const end of signs) {
      for (let j = 0; j < 6; j++) {
        face.box(slate,end*2.019,spring*(j+.5)/6,depth+.047,.439,spring/6-.009,.163,
          tint(granite,.88+.19*cos(j*5.16)))
      }
      face.box(slate,end*2.083,spring-.07,depth+.095,.561,.145,.212,coping)
      face.box(slate,end*5.304,.204,depth+.026,6.3,.577,.206,shale)
      face.box(slate,end*5.305,.512,depth+.036,6.316,.116,.226,coping)
      face.box(slate,end*7.705,3.21,depth+.017,.425,5.439,.128,tint(wall,.845))
      face.box(plaster,end*2.876,2.88,depth+.044,.615,4.353,.101,tint(wall,.78))
      lamp(face.at(end*2.876,4.978,depth+.369),1.235,.254)
    }
    railing(face.at(6.985,6.512,3.446),2.55,3,true)
    railing(face.at(-6.985,6.512,3.446),2.55,3,true)
    railing(face.at(8.165,6.512,0,PI/2),6.84,6,true)
  }
  frame.box(slate,0,6.082,0,16.98,.177,7.391,shale)
  frame.box(slate,0,6.226,0,17.169,.138,7.602,granite)
  frame.box(slate,0,6.396,0,17.323,.233,7.726,coping)

  // Mokong Pavilion. Three deep bays, a tiled skirt and a clerestory
  // which spans the opening between the two distinct eave lines.
  const hall = frame.at(0,6.512,0)
  hall.box(plaster,0,1.68,0,10.027,3.425,5.156,red)
  for (const side of signs) {
    const front = hall.at(0,0,side*2.976,side === 1 ? 0 : PI)
    facade(front,9.91,3.354,{tone:vermilion})
    const flank = hall.at(side*5.04,0,0,side*PI/2)
    joinery(flank.at(0,.087,0),3.271,2.41,false,false)
    pillar(flank.at(0,0,.173),2.938,.151)
    bracket(flank.at(0,2.765,.183),.961)
    front.box(plaster,0,4.559,-.393,10.618,1.351,.234,teal)
    for (let i = -5; i <= 5; i++) {
      front.box(timber,i,4.702,-.225,.095,.738,.117,red)
      if (i < 5) panel(front,plaster,i+.5,4.77,-.257,.693,.256,i%2 ? jade : ochre)
    }
    front.box(timber,0,4.986,-.173,10.97,.117,.282,vermilion)
    for (const end of signs) lamp(front.at(end*3.632,3.19,.566),1.107,.194)
  }
  hall.box(plaster,0,4.126,0,10.596,2.312,5.273,red)
  roof(hall.at(0,3.354,0),6.812,4.139,1.101,goldTile,{skirt:1.582,lift:.497})
  roof(hall.at(0,5.227,0),6.136,3.521,2.23,goldTile,{lift:.655})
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
      lock.box(plaster,0,-.065,0,.106,.117,.076,j%2 ? brass : gilt)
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

function cloudPalace(art) {
  const frame = new Frame(art,-116,38,-13,1,0)
  const {slate,plaster,timber} = art
  frame.box(slate,0,-.083,0,8.213,.398,5.159,granite)
  frame.box(slate,0,.14,0,8.353,.126,5.363,coping)
  frame.box(plaster,0,1.862,-.179,7.451,3.438,3.973,lime)
  solid(frame,0,-.112,7.451,4.169)
  facade(frame.at(0,.202,2.227),7.25,3.309,{posts:cedar})
  for (const side of signs) {
    const end = frame.at(side*3.737,.203,-.179,side*PI/2)
    end.box(slate,0,.313,0,4.025,.642,.104,shale)
    end.box(timber,0,3.029,0,4.86,.246,.217,cedar)
    joinery(end.at(0,.524,.047),1.708,2.083,false,false)
    lamp(frame.at(side*2.335,3.317,2.572),1.085,.162)
    obstacle(frame,side*3.625,2.227,.163)
    obstacle(frame,side*1.356,2.227,.16)
    chain(frame.at(side*2.961,0,2.842),2.571,2)
    chain(frame.at(side*4.246,0,0,side*PI/2),5.684,4)
  }
  roof(frame.at(0,3.511,-.012),4.477,3.115,1.971,blueTile,{lift:.668})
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
        panel(frame,slate,(left+right)*.5,h*(j+.5),.012,right-left-.016,h-.013,
          tint(granite,.791+.229*cos(3.7*i+1.42*j)))
      }
      left = right
      i++
    }
  }
}

function zhurong(art) {
  const frame = new Frame(art,14,29,106,1,0)
  const {slate,timber,plaster} = art
  // Iron-tile, flush-gabled sanctuary behind a shallow open courtyard.
  const hall = frame.at(0,0,-2.233)
  hall.box(slate,0,.019,0,12.733,.364,5.603,granite)
  hall.box(slate,0,2.03,-.244,12.106,3.857,4.908,shale)
  ashlar(hall.at(0,0,-2.719,PI),12.467,3.914,11)
  facade(hall.at(0,.201,2.652),10.517,3.643,{recess:.579,tone:granite})
  roof(hall.at(0,3.844,0),6.318,3.113,2.12,ironTile,{hard:true})
  solid(hall,0,-.16,12.654,5.196)
  for (const side of signs) {
    ashlar(hall.at(side*6.277,0,0,side*PI/2),5.827,3.865,11)
    const wall = frame.at(side*6.578,0,2.243,side*PI/2)
    ashlar(wall,4.578,2.778,8)
    solid(wall,0,-.256,4.578,.62)
    roof(wall.at(0,2.79,-.495),2.493,.936,.577,ironTile,{hard:true})
    for (const x of [-1.65,.137,1.85]) {
      pillar(wall.at(x,0,-1.085),2.781,.115,cedar)
      obstacle(wall,x,-1.085,.125)
    }
    lamp(frame.at(side*2.781,3.582,.784),1.013,.172)
    obstacle(frame,side*1.967,.418,.172)
    obstacle(frame,side*5.258,.418,.172)
  }
  // Four granite piers support three separate pavilions over the portals.
  const gate = frame.at(0,0,4.291)
  for (const side of signs) {
    for (const x of [2.227,6.039]) {
      const height = x < 3 ? 4.245 : 3.39
      const pier = gate.at(side*x,0,0)
      courses(pier,slate,4,[[-.19,.441],[.231,.441,shale],[.32,.388,coping],
        [.766,.347,granite],[.854,.39,coping],[.94,.257,granite],
        [height-.408,.242,granite],[height-.364,.32,coping],
        [height-.186,.367,granite],[height-.076,.471,coping]])
      pier.box(slate,0,height-.126,0,1.362,.257,.724,granite)
      pier.box(slate,0,height-.041,0,1.045,.152,1.195,coping)
      pier.box(plaster,0,1.862,.256,.228,1.597,.052,shale)
      obstacle(pier,0,0,.456)
    }
    const wing = gate.at(side*4.13,0,0)
    wing.box(slate,0,2.951,0,3.794,.708,.476,granite)
    wing.box(slate,0,2.567,0,3.777,.126,.587,coping)
    wing.box(slate,0,3.302,0,3.914,.186,.715,coping)
    for (let i = -2; i <= 2; i++) {
      wing.box(slate,i*.496,2.924,.227,.395,.415,.112,shale)
      wing.box(slate,i*.496,2.924,.291,.236,.212,.066,coping)
    }
    roof(wing.at(0,3.409,0),2.311,.908,.727,ironTile,{lift:.27})
    gate.rod(timber,[[side*2.034,2.098,0],[side*1.731,2.626,0],[side*1.271,2.936,0]],
      [.103,.173,.127],cedar,5)
  }
  gate.box(slate,0,3.537,0,4.457,1.152,.485,granite)
  gate.box(slate,0,2.909,0,4.555,.193,.64,coping)
  gate.box(slate,0,4.209,0,4.747,.181,.769,coping)
  roof(gate.at(0,4.273,0),2.961,1.185,1.027,ironTile,{lift:.463})
}

function pagoda(frame,sides,levels,brick) {
  const {slate,roof: tile} = frame.art
  const core = levels === 1 ? .826 : .766
  const height = levels === 1 ? 2.819 : 3.092
  const dark = tint(brick,.694), light = tint(brick,1.194)
  const profile = [[-.176,1.011],[.186,1.011,shale],[.302,.961,light],
    [.367,.967,brick],[.431,.817,dark],[.589,.817,brick],
    [.654,.919,light],[.728,.921,brick],[.784,core,dark]]
  for (let j = 1; j <= 13; j++) {
    const top = .784+(height-.784)*j/13
    profile.push([top-.012,core,tint(brick,.978+.103*cos(4.73*j))],[top,core,dark])
  }
  let y = height
  let r = core
  for (let j = 0; j < levels; j++) {
    const next = r*(levels === 1 ? .449 : .918)
    const step = levels === 1 ? 1.064 : .898-.024*j
    profile.push([y+.081,r*1.076,light],[y+.14,r*1.079,brick],
      [y+.214,r*1.22,dark],[y+.277,r*1.25,brick],[y+.328,r*1.358,light],
      [y+.397,r*1.357,shale],[y+step*.814,next,brick],[y+step,next,dark])
    r = next
    y += step
  }
  profile.push([y+.203,.327,shale],[y+.297,.339,light],[y+.367,.183,brick])
  courses(frame,slate,sides,profile)
  courses(frame.at(0,y+.362,0),tile,8,[[0,.159],[.118,.121,shale],
    [.214,.235,dark],[.431,.284,light],[.572,.196,brick],[.654,.102,shale],
    [.729,.141,light],[.851,.137,brick],[1.077,.026,dark]])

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
  obstacle(frame,0,0,sides === 4 ? 1.203 : 1.102)
}

function pagodaForest(art) {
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
  const bricks = [0x79766c,0x918573,0x817f79,0x968876,0x937b65].map(rgb)
  for (const [x,z,sides,levels,scale] of sites) {
    const angle = .138*sin(x*2.37+z)
    const frame = new Frame(art,x,15,z,scale,angle)
    const color = bricks[round(abs(3*x+z))%bricks.length]
    pagoda(frame,sides,levels,color)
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
  const width = 12.52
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

function cliffTower(frame,storey,tiles) {
  const {timber,plaster} = frame.art
  frame.box(timber,0,-.152,1.343,9.846,.305,4.949,shadow)
  for (let level = 0; level < 3; level++) {
    const upper = level === 2
    const base = frame.at(0,level*storey,0)
    const eave = storey-.864
    const width = 8.256-level*.224
    const front = 3.464-level*.175
    if (level) {
      base.box(timber,0,-.204,1.963,9.233,.371,6.162,cedar)
      base.box(plaster,0,-.058,1.964,9.431,.12,6.234,vermilion)
      railing(base.at(0,0,4.936),9.157,8)
      for (const side of signs) {
        railing(base.at(side*4.575,0,2.44,side*PI/2),4.946,4)
      }
    }
    base.box(plaster,0,eave*.493,front*.5-.724,width,eave+.052,front+.591,ochre)
    facade(base.at(0,0,front),width,eave,{recess:.442,tone:ochre})
    for (const side of signs) {
      const flank = base.at(side*(width*.5+.004),0,1.255,side*PI/2)
      joinery(flank.at(0,.13,.06),2.166,eave-.67,false,false)
      flank.box(timber,0,eave-.451,0,4.713,.243,.321,red)
      const post = base.at(side*4.363,0,level ? 4.687 : 5.682)
      const height = eave+(level ? .352 : .086)
      pillar(post,height,.103,cedar)
      bracket(post.at(0,height-.328,0),.641)
      if (!level) {
        obstacle(post,0,0,.121)
        obstacle(base,side*width*.5,front,.15)
        obstacle(base,side*width*.187,front,.15)
      }
      const lanternRow = base.at(side*(width*.326),eave-.181,front+.462)
      lamp(lanternRow,.846,.194)
    }
    if (upper) {
      roof(base.at(0,eave,2.006),5.478,3.777,2.218,tiles,{lift:.611})
    } else {
      roof(base.at(0,eave,2.014),5.606,4.094,.871,tiles,{skirt:1.136,lift:.404})
    }
  }
  solid(frame,0,1.864,8.421,3.453)
}

function hangingTemple(art) {
  const frame = new Frame(art,9,22,-115,1,0)
  const {timber,plaster} = art
  cliffSupports(frame)
  frame.box(timber,0,-.197,4.851,32,.153,2.308,shadow)
  for (let i = 0; i < 88; i++) {
    const x = 32*((i+.5)/88-.5)
    frame.box(timber,x,-.067,4.85,32/88-.011,.134,2.299,tint(cypress,.789+.173*cos(i*8.218)))
  }
  frame.box(timber,0,-.214,5.972,32.035,.262,.14,red)
  railing(frame.at(0,0,5.896),31.851,25)
  railing(frame.at(15.921,0,4.854,PI/2),2.092,2)
  for (const side of signs) {
    railing(frame.at(side*4.057,0,3.779),3.341,3)
  }
  // A single recessed doorway below the bridge leaves the rock visible
  // through the gap, with three independent roofs at either end.
  frame.box(timber,0,-.092,1.323,5.175,.202,4.794,shadow)
  frame.box(plaster,0,1.775,.984,5.021,3.568,4.37,ochre)
  facade(frame.at(0,0,3.545),4.953,3.542,{tone:ochre})
  frame.box(timber,0,3.537,2.409,5.731,.326,3.181,red)
  solid(frame,0,1.594,5.02,3.264)
  for (const side of signs) {
    lamp(frame.at(side*1.832,3.361,4.076),1.023,.202)
  }
  cliffTower(frame.at(-10.162,0,0),3.886,greenTile)
  cliffTower(frame.at(10.158,0,0),4.202,blueTile)
  suspendedLink(frame,3.886,4.202,3.107,1.658,31)
  suspendedLink(frame,3.886,8.404,1.419,1.229,28)
}

export function buildHeritage(art) {
  southGate(art)
  cloudPalace(art)
  zhurong(art)
  pagodaForest(art)
  hangingTemple(art)
  tablets(art)
}

