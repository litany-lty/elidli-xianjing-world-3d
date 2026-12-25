import {rgb,tau} from './sculpt.js'
import {Frame} from './west-architecture.js'

const {sin,cos,abs,PI} = Math
const shade = (paint,value) => paint.clone().multiplyScalar(value)
const oxblood=rgb(0x932b22), cinnabar=rgb(0xb2432c), bark=rgb(0x532721)
const pine=rgb(0x153e3d), jade=rgb(0x32766b), turquoise=rgb(0x67a591)
const umber=rgb(0x573626), gold=rgb(0xce9046), light=rgb(0xf4ce80)

function vertex(frame,x,y,z,color,metal=0) {
  return frame.art.metalwork.point(...frame.point(x,y,z),color,metal)
}

// Cross sections run anticlockwise when viewed from the next station.
// Share vertices around a curve, split them at a change in paint or profile.
function bridge(batch,back,front) {
  for (let i=0;i<back.length;i++) {
    const j=(i+1)%back.length
    batch.quad(back[i],back[j],front[j],front[i])
  }
}

function close(batch,ring,tip) {
  for (let i=0;i<ring.length;i++) batch.indices.push(ring[i],ring[(i+1)%ring.length],tip)
}

function octagon(w,h,cut) {
  return [[-w+cut,-h],[w-cut,-h],[w,cut-h],[w,h-cut],
    [w-cut,h],[cut-w,h],[-w,h-cut],[-w,cut-h]]
}

// A timber end seen from the path, including the cut on all four arrises.
function beamEnd(frame,width,height,cut,rows) {
  const batch=frame.art.metalwork
  let last
  for (const [z,inset,color,metal] of rows) {
    const ring=octagon(width/2-inset,height/2-inset,cut).map(
      ([x,y])=>vertex(frame,x,y,z,color,metal))
    if (last) bridge(batch,last,ring)
    last=ring
  }
  const [z,,color,metal]=rows.at(-1)
  close(batch,last,vertex(frame,0,0,z,color,metal))
}

// One compact flower boss serves both the face of the projecting beam
// and the end of a cover tile. The flower sits proud of a recessed ground.
function flower(frame,r,base,edge,glint,well,metal,side=false) {
  const batch=side ? frame.art.roof : frame.art.metalwork
  const pt=(x,y,z,c)=>batch.point(...frame.point(r*x,r*y,r*z),c,metal)
  const facets=side ? 14 : 20
  let last
  const profile=side ?
    [[.94,-.96,base],[1,-.12,base],[.89,.02,glint],[.68,-.11,well],[.22,-.08,well],[.16,.108,edge]] :
    [[.94,-1.04,well],[1,-.17,base],[.973,-.04,edge],
    [.91,.018,glint],[.81,.017,edge],[.756,-.072,base],[.68,-.105,well],[.2,-.08,well],
    [.185,.059,edge],[.136,.132,glint]]
  for (const [radius,z,color] of profile) {
    const ring=Array.from({length:facets},(_,i)=>pt(radius*cos(i*tau/facets),radius*sin(i*tau/facets),z,color))
    if (last) bridge(batch,last,ring)
    else close(batch,[...ring].reverse(),pt(0,0,-1.04,well))
    last=ring
  }
  close(batch,last,pt(0,0,.17,edge))
  for (let i=0;i<8;i++) {
    const a=i*tau/8, u=cos(a), v=sin(a)
    const petal=(x,y,z,c)=>pt(x*u-y*v,x*v+y*u,z,c)
    const leaf=[[.17,0],[.4,-.137],[.56,-.133],[.71,0],[.56,.133],[.4,.137]]
    const rim=leaf.map(([x,y])=>petal(x,y,side ? -.104 : -.014,edge))
    if (!side) bridge(batch,leaf.map(([x,y])=>petal(x,y,-.094,base)),rim)
    close(batch,rim,petal(.47,0,.093,glint))
  }
}

// The dou flares out under the next member. Its top and foot are housed
// in the adjoining wood, with a shadow line under the projecting lip.
function bearing(frame,w,d,h) {
  const batch=frame.art.metalwork
  let last
  for (const [level,size,color,metal] of [
    [0,.62,bark,0],[.14,.7,oxblood,0],[.42,.96,cinnabar,0],[.53,1,gold,.65],
    [.65,1,light,.75],[.69,.98,pine,0],[.94,.98,jade,0],[1,.92,pine,0]]) {
    const ring=octagon(w*size/2,d*size/2,.012).map(
      ([x,z])=>vertex(frame,x,h*level,-z,color,metal))
    if (last) bridge(batch,last,ring)
    else close(batch,[...ring].reverse(),vertex(frame,0,0,0,bark))
    last=ring
  }
  close(batch,last,vertex(frame,0,h,0,pine))
}

// Sweep a section through the full width of each gong. Both wings rise
// into their seats. A continuous gilded fillet follows the lower curve.
function bow(frame,span,rise,h,d) {
  const batch=frame.art.metalwork
  const section=[
    [-.5,-.73,bark],[-.5,.72,oxblood],[-.36,1,cinnabar],[.46,1,cinnabar],
    [.5,.83,oxblood],[.5,-.79,pine],[.42,-1,jade],[-.5,-1,bark]].reverse()
  let last
  for (const t of [-1,-.9,-.77,-.63,-.45,-.22,0,.22,.45,.63,.77,.9,1]) {
    const x=t*span, turn=Math.sin(abs(t)*1.76)**3
    const y=rise*turn, thick=h*(1-.24*turn)
    const ring=section.map(([dy,dz,c])=>vertex(frame,x,y+thick*dy,d*dz,c))
    if (last) bridge(batch,last,ring)
    else close(batch,[...ring].reverse(),vertex(frame,x,y,0,bark))
    if (t===1) close(batch,ring,vertex(frame,x,y,0,bark))
    last=ring
  }
  for (const [low,high,c,m] of [[-.304,.308,pine,0],[-.24,.245,jade,0],
    [-.216,-.135,light,.74],[.116,.171,turquoise,0]]) {
    let pair
    for (let i=-6;i<=6;i++) {
      const t=i/6*.967, turn=sin(abs(t)*1.76)**3
      const z=d+(c===pine ? .0025 : c===jade ? .004 : .006)
      const line=[low,high].map(v=>vertex(frame,t*span,rise*turn+h*(1-.24*turn)*v,z,c,m))
      if (pair) batch.quad(pair[0],line[0],line[1],pair[1])
      pair=line
    }
  }
}

export function corbel(foot,scale=1) {
  const f=new Frame(foot.art,...foot.point(0,0,0),foot.scale*scale,foot.yaw)
  const {timber}=f.art
  bearing(f.at(0,0,.181),.419,.366,.125)
  bow(f.at(0,.145,.294),.512,.101,.144,.119)
  for (const side of [-1,1]) {
    bearing(f.at(side*.412,.286,.304),.181,.231,.09)
    bearing(f.at(side*.594,.417,.289),.153,.199,.062)
  }
  bow(f.at(0,.353,.285),.704,.037,.102,.106)
  f.box(timber,0,.466,.216,1.51,.06,.413,oxblood)
  beamEnd(f.at(0,.167,0),.238,.176,.032,[
    [.09,0,bark],[.354,0,oxblood],[.437,.005,cinnabar],[.46,.017,gold,.48],[.462,.026,pine]])
  beamEnd(f.at(0,.282,0),.282,.238,.036,[
    [.1,0,bark],[.404,0,oxblood],[.511,.004,cinnabar],[.545,.018,bark],
    [.559,.019,gold,.78],[.568,.025,light,.81],[.573,.032,pine],[.577,.042,jade]])
  flower(f.at(0,.282,.599),.079,pine,gold,light,pine,.72)
}

// The pan between two rolls discharges over a pointed lip. Carry the
// moulding into the side returns so the lip also reads from underneath.
function drip(frame,width,[tile,glaze,dark],side) {
  const batch=side ? frame.art.roof : frame.art.metalwork
  const pt=(x,y,z,c)=>batch.point(...frame.point(x,y,z),c,.17)
  const outline=[[0,-.113],[.36,-.069],[.83,-.046],[.98,.022],[.99,.083],
    [.5,.059],[0,.05],[-.5,.059],[-.99,.083],[-.98,.022],[-.83,-.046],[-.36,-.069]]
  let last
  const profile=side ? [[1,-.038,dark],[.97,.021,glaze],[.63,.013,dark]] :
    [[1,-.038,dark],[1,.024,tile],[.9,.039,glaze],[.79,.039,tile],
    [.68,.031,dark],[.5,.032,dark],[.24,.044,tile]]
  for (const [size,z,color] of profile) {
    const ring=outline.map(([x,y])=>pt(x*width*size,y*size,z,color))
    if (last) bridge(batch,last,ring)
    else close(batch,[...ring].reverse(),pt(0,0,z,dark))
    last=ring
  }
  close(batch,last,pt(0,0,side ? .036 : .05,glaze))
  if (side) return
  for (const angle of [-.94,0,.94]) {
    const u=cos(angle),v=sin(angle)
    const leaf=(x,y,z,c)=>vertex(frame,u*x-v*y,.015+v*x+u*y,z,c,.18)
    const rim=[[-.018,-.036],[-.014,-.055],[0,-.08],[.014,-.055],[.018,-.036],[0,-.009]]
      .map(([x,y])=>leaf(x,y,.043,tile))
    close(batch,rim,leaf(0,-.045,.062,glaze))
  }
}

export function tiledEave(face,cols,surface,pitches,tiles,thickness,side) {
  const {roof}=face.art
  const [tile,glaze,dark]=tiles
  const count=cols/2
  // Both halves of a cover, the edges of the pans and their drain.
  // Sample the hip itself so the spacing and rise follow the upturned corners.
  const section=[[0,.06,1.21],[.116,.051,1.1],[.198,.027,.93],[.223,-.012,.43],
    [.276,-.001,.86],[.5,-.026,.63],[.724,-.001,.86],[.777,-.012,.43],
    [.802,.027,.93],[.884,.051,1.1]]
  const tracks=[]
  for (let i=0;i<count;i++) {
    for (const [t,h,l] of section) tracks.push([2*(i+t)/count-1,h,l])
  }
  tracks.push([1,.06,1.21])
  let last
  function strip(sample) {
    const row=tracks.map(([t,h,l],i)=>{
      const [p,c]=sample(t,h,l,i)
      return roof.point(...face.point(...p),c)
    })
    if (last) {
      for (let i=1;i<row.length;i++) roof.quad(last[i-1],row[i-1],row[i],last[i])
    }
    last=row
  }
  for (let j=0;j<pitches.length;j++) {
    const v=pitches[j]
    strip((t,h,l,i)=>[surface(t,v,h),shade(tile,l+.084*sin(.84*i+j*2.7))])
    if (j===pitches.length-1) break
    const end=pitches[j+1]
    for (const f of [.87,.91,.95]) {
      const raised=f===.91
      strip((t,h,l)=>[surface(t,v+(end-v)*f,h+(raised ? .01 : 0)),
        shade(tile,l*(raised ? 1.19 : f===.95 ? .66 : 1))])
    }
  }
  strip(t=>[surface(t,1,-.067),dark])
  strip(t=>[surface(t,1,-thickness),shade(dark,.52)])
  for (let i=0;i<count;i++) {
    const t=(2*i+1)/count-1
    const lo=surface(t-1/count,1), hi=surface(t+1/count,1)
    const half=(hi[0]-lo[0])/2
    const yaw=-Math.atan2(hi[2]-lo[2],2*half)
    const pan=face.at(...surface(t,1,-.081),yaw)
    drip(pan,half*.81,tiles,side)
    if (!side) {
      const rafter=face.at(...surface(t,1,-thickness-.034),yaw)
      beamEnd(rafter,.143,.111,.019,[
        [-.74,0,bark],[-.202,0,oxblood],[-.118,0,cinnabar],[-.11,.004,gold,.64],
        [-.104,.016,gold,.7],[-.101,.02,pine],[-.098,.028,jade]])
    }
    if (!i) continue
    const head=face.at(lo[0],lo[1]-.039,lo[2]+(side ? .056 : .091),yaw)
    flower(head,side ? .087 : .1,tile,glaze,shade(glaze,1.37),shade(dark,.62),.19,side)
  }
}

// Run both the bronze lip and the glazed core along the same flutes.
// Their shared ridge closes the surface when looking down on the petals.
export function lotusFinial(post,wear) {
  const batch=post.art.metalwork
  const patina=shade(jade,.66+.15*wear)
  const lip=shade(gold,1+.09*wear)
  let last
  for (const [y,r,color,metal] of [
    [.94,.072,bark,0],[.953,.091,oxblood,0],[.963,.094,lip,.78],
    [.97,.094,light,.86],[.975,.089,pine,.15],[.989,.088,patina,.22],
    [.994,.091,lip,.76],[1.004,.084,lip,.8],[1.013,.066,umber,.69]]) {
    const ring=octagon(r,r,.017).map(([x,z])=>vertex(post,x,y,-z,color,metal))
    if (last) bridge(batch,last,ring)
    else close(batch,[...ring].reverse(),vertex(post,0,y,0,bark))
    last=ring
  }
  close(batch,last,vertex(post,0,1.013,0,umber,.63))
  const point=(r,y,a,c,m)=>vertex(post,r*cos(a),y,-r*sin(a),c,m)
  last=null
  for (const [y,r,color,metal] of [[1.009,.064,umber,.6],[1.016,.072,lip,.8],
    [1.024,.068,light,.78],[1.029,.05,umber,.6],[1.038,.044,pine,.25],[1.052,.057,light,.83]]) {
    const ring=Array.from({length:12},(_,i)=>point(r,y,i*tau/12,color,metal))
    if (last) bridge(batch,last,ring)
    last=ring
  }

  // The height of each seam follows the tip of one of eight petals.
  // Roll it back into a patinated groove just below the upper enamel.
  last=null
  for (const [y,lift,r,fold,body,crest,metal] of [
    [1.046,0,.048,0,umber,umber,.61],
    [1.065,.006,.063,.007,umber,gold,.69],
    [1.082,.019,.07,.013,gold,light,.8],
    [1.089,.04,.072,.004,umber,gold,.78],
    [1.095,.045,.075,-.004,gold,light,.84],
    [1.1,.046,.072,-.006,light,light,.83],
    [1.104,.045,.065,-.006,pine,pine,.26],
    [1.116,.039,.071,-.016,jade,pine,.23],
    [1.143,.021,.064,-.022,patina,pine,.17],
    [1.166,.007,.045,-.016,turquoise,patina,.2],
    [1.177,0,.024,0,umber,umber,.72],
    [1.184,0,.026,0,light,light,.83],
    [1.199,0,.016,0,lip,lip,.7]]) {
    const ring=Array.from({length:32},(_,i)=>{
      const curve=[1,.7,0,.7][i%4]
      const color=i%4===0 ? crest : body
      return point(r+fold*curve,y+lift*curve,i*tau/32,color,metal)
    })
    if (last) bridge(batch,last,ring)
    last=ring
  }
  close(batch,last,vertex(post,0,1.209,0,light,.79))
}
