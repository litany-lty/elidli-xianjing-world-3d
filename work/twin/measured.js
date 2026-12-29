import {Surface,rgb,vec,seed,rock,tau} from './sculpt.js'
import {platform,tread,parapet} from './yue-paths.js'
import {buildSite,shengxian,lockPass} from './yue-heritage.js'
import {autumnTree,groveTree,mountainPine} from './yue-trees.js'
import {elevations} from './real-ground.js'
import {verges} from './trail-verges.js'
import {summit as buildSummit} from './summits.js'
import {cliffSeepage} from './weathering.js'

const {hypot,cos,sin,max,min,abs,atan2,round}=Math
const tint=(base,v)=>base.clone().multiplyScalar(v)
const clamp=v=>min(1,max(0,v))
const names=['granite','slate','steps','timber','roof','plaster','wick','trunk','dryGrass','needles','pine','pine2','carvings','metalwork']

function batches(){
  const art={trunks:[],lamps:[]}
  for(const name of names)art[name]=new Surface(name==='metalwork' ? 'carvings' : name)
  return art
}
function finish(art,group,datum,lamps,site){
  for(const [x,y,z] of art.lamps)lamps.push([x,y+datum,z])
  for(const name of names){
    const mesh=art[name]
    for(let i=1;i<mesh.positions.length;i+=3)mesh.positions[i]+=datum
    const part=mesh.mesh(group)
    if(site==='heng' && name==='granite')cliffSeepage(part,art.dryGrass,datum)
  }
}
function frame(route,i){
  const [x,z,y,w]=route[i],a=route[max(0,i-1)],b=route[min(route.length-1,i+1)]
  const length=hypot(b[0]-a[0],b[1]-a[1])
  return {x,z,y,w,dx:(b[0]-a[0])/length,dz:(b[1]-a[1])/length}
}

function path(art,site,line,land,rng,start){
  const hua=site==='hua',rocky=site==='tai' || hua
  const granite=rgb(hua?0xa49380:site==='zhu'?0x888873:0x948270)
  const stone=rgb(hua?0xa3968c:site==='song'?0xb1a08a:0xbbae96)
  const seam=rgb(0x67594a)
  const edge=(p,s)=>[p.x-p.dz*p.w*s,p.y-.116,p.z+p.dx*p.w*s]
  for(let i=0;i<line.length-1;i++){
    const a=line[i],b=line[i+1]
    const h=(a.y+b.y)*.5
    const joints=a.w<1.1?[-1,1]:[-1,.51*rng()-.27,1]
    const base=tint(stone,.78+.24*rng())
    for(let j=1;j<joints.length;j++){
      tread(art.steps,a,b,joints[j-1]+.002,joints[j]-.002,h,tint(base,.94+.13*rng()),rng,false)
    }
    art.slate.face([edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)],seam)
  }
  // A continuous broken shoulder under each edge of the masonry. The
  // vertical return meets the sampled hillside even at the tight hairpins.
  for(const side of [-1,1]){
    let previous
    const layer=art.granite
    for(let i=0;i<line.length;i++){
      const p=line[i],n=start+i
      const ridge=hua && n<=530
      const bridge=site==='heng'
      const w=ridge?.31:rocky?.71:.57
      const spur=ridge?max(0,.49+.48*sin(n*.142+side)+.31*cos(.351*n)+.17*sin(n*.94)):0
      const lip=w*(.93+.25*sin(n*.069)+.18*cos(.21*n)+.14*rng())+.32*spur
      const low=bridge?-.88:min(-1,land(p.x,p.z)-p.y-1.25)
      const bottom=site==='song'?-.46:ridge?-9.2:low
      const row=[]
      const profile=[[0,-.113],[lip,-.21+rng()*.11],[lip*1.35,-.55]]
      if(hua)profile.push([1.24*lip+.82*spur,-.72-spur*.59],[1.49*lip+.56*spur,-.94-spur*.38])
      profile.push([lip*1.52+.46*spur,bottom])
      for(const [j,[wide,drop]] of profile.entries()){
        const x=p.x-p.dz*(p.w+wide)*side,z=p.z+p.dx*(p.w+wide)*side
        const tone=hua && (j===3 || j===4)?.068:rng()*.12
        const c=tint(granite,(.96+.14*sin(n*.35)+tone)*(1-.11*j)*(j===4?.74:1))
        row.push(layer.point(x,p.y+drop,z,c,x*.2,z*.21))
        if(previous && j){
          const corners=[previous[j-1],previous[j],row[j],row[j-1]]
          layer.quad(...(side>0?corners:corners.reverse()))
        }
      }
      previous=row
      if(bridge && n>=146 && side>0 && i>0){
        const q=line[i-1]
        const rib=(s,y)=>[s.x,s.y+y,s.z+s.w+.11]
        const wall=(s,y)=>[s.x,s.y+y,-3.4]
        const underside=[rib(p,-.75),rib(q,-.75),wall(q,-.75),wall(p,-.75)]
        art.slate.face(underside,seam)
        if(n%2===0){
          // Exposed joist ends carry the continuous stone walkway. The
          // bottom arris catches light reflected up from the gorge.
          const depth=p.z+p.w+3.77
          const middle=(p.z+p.w-3.03)*.5
          art.timber.box(p.x,p.y-.808,middle,.173,.218,depth,rgb(0x633c2d))
          art.timber.box(p.x,p.y-.856,p.z+p.w+.319,.196,.104,.165,rgb(0x986543))
        }
        if(n%5===0){
          const front=vec(p.x,p.y-.919,p.z+p.w+.33)
          const back=vec(p.x,p.y-.65,-8.2)
          const leg=vec(p.x,p.y-4.61,-8.19)
          art.timber.tube([front,back],[.16,.18],rgb(0x623721),7)
          art.timber.tube([front,leg],[.15,.22],rgb(0x845033),7)
        }
      }
      if(bridge && n<146 && n%7===0){
        const x=p.x-p.dz*p.w*.84*side,z=p.z+p.dx*p.w*.84*side
        const y=min(p.y-1,land(x,z)-.25)
        art.slate.box(x,(p.y+y)*.5-.1,z,.44,p.y-y,.48,seam)
      }
      if(rocky && !ridge && rng()<.064){
        const x=p.x-p.dz*(p.w+lip+.28)*side,z=p.z+p.dx*(p.w+lip+.28)*side
        const size=.46+.38*rng()
        rock(layer,rng,x,min(land(x,z)-size*.14,p.y-size*.63),z,size,size*.67,size*1.57,tint(granite,.8+.2*rng()),false,6)
      }
      if(site!=='heng' && !ridge && rng()<.58){
        // Dry needles and the odd fallen maple leaf collect along the edge.
        const sideway=side*p.w*(.48+.51*rng()),angle=rng()*tau
        const x=p.x-p.dz*sideway,z=p.z+p.dx*sideway,y=p.y+.028
        const dx=.068*cos(angle),dz=.068*sin(angle)
        art.dryGrass.face([[x-dx,y,z-dz],[x+.55*dz,y+.003,z-.55*dx],[x+dx,y+.018,z+dz],[x-.38*dz,y,z+.38*dx]],rgb(rng()<.34?0xb84d27:0xc39353))
      }
    }
  }
  if(site!=='song'){
    const rail=site==='heng'?'zhu':site
    parapet(art,line,rail,'stone',rng,true)
  }
}

function cliff(art,rng){
  const face=art.granite
  const iron=rgb(0x98684e),sand=rgb(0xcba47e),shade=rgb(0x625049)
  const columns=266,levels=156
  const faults=Array.from({length:columns+1},()=>rng()**8)
  const ledges=Array.from({length:33},()=>[rng()*28,rng()*1.1+.1,rng()*.041+.024])
  const knots=Array.from({length:79},()=>[rng()*184-94,rng()*136-49,2+rng()*12,1.2+rng()*8,(rng()-.46)*4.6])
  function fracture(x,y){
    let v=0
    for(const [a,b,w,h,depth] of knots){
      const px=(x-a+.17*(y-b))/w,py=(y-b-.04*(x-a))/h
      const d=px*px+py*py
      if(d<1)v+=depth*(1-d)*(1-d)
    }
    return v
  }
  function fold(x,y){
    let f=0
    for(let k=0;k<ledges.length;k++){
      const [shift,height,axis]=ledges[k]
      const v=shift+.034*x+sin(x*.14+k)*.54+(k%2===0?.12:-.08)*x
      const range=(k-8)*4.13+v-y
      f+=height*clamp(1-abs(range)*axis*4)*cos(.069*x+shift)
    }
    return f
  }
  for(let j=0;j<=levels;j++){
    const course=rng()
    for(let i=0;i<=columns;i++){
      const t=j/levels
      const x=-87+i*158/columns+.23*sin(t*38+i*.09)+.11*(rng()-.5)
      const y=-48+126*t+sin(x*.16)*1.12+.49*sin(.5*x+7*t)+.29*(rng()-.5)
      const wave=sin(.136*x)+.5*cos(.37*x)+.11*sin(2.1*x)
      const ledge=fold(x,y)
      const breakage=fracture(x,y)
      const bed=sin(y*.73+x*.095+wave+ledge)*.37+.27*cos(.47*y-.47*wave)+ledge+breakage*.21
      const cut=clamp((abs(y-7)-7.8)*.129)
      const lip=clamp((y-14)/7)*clamp((60-y)/22)
      const fractured=.1*sin(x*1.23+.27*y)+.074*bed+cut*(1.28*wave+.65*bed-.53*faults[i]+.39*course-.28+breakage
        +1.17*sin(x*.164+t*2.63)*cos(x*.171-.11*y)+.19*sin(1.82*x+.043*y+.53*ledge))
        +3.7*lip-1.5*clamp((-y-1)/14)-12*clamp((y-52)/14)-7*clamp((abs(x+9)-64)/10)
      // Catch each projecting timber on a recess in the actual rock.
      const contact=clamp((19-abs(x))*.43)*clamp((y+16)*.48)*clamp((1.8-y)*.71)
      // Horizontal beds taper into the cliff, with an undercut shadow
      // directly below the lip. Keep the recess behind the beam ends.
      const faceY=y-.085*x-.34*wave
      const lobe=clamp((32-abs(x))*.14)*(.81+.23*cos(.51*x)+.14*sin(.92*x+.29*y))
      const beds=clamp(1-abs(faceY+14.9)*.19)+clamp(1-abs(faceY-22)*.17)
      const stratum=clamp(.44+sin(2.04*faceY+.21*ledge)*1.43)
      const shelf=lobe*beds*(2.14+.99*stratum)
      // Leave the full flight column above the boardwalk (including
      // the neighbouring half-metre samples used by the clearance grid).
      const wall=fractured+contact*max(0,-.75-fractured)
      // Cut into the parent rock. The two joint sets lean more steeply
      // than the bedding. A broad face breaks into blocks and dark seams
      // without advancing into the support timbers or overhead clearance.
      const u=x+.156*y+.49*ledge+.27*wave
      const ramp=.41*sin(.316*u)+.117*sin(.97*u)+.17*bed
      const level=y-.136*x+ramp+.33*breakage+.68*sin(.137*u)
      const band=level*.139+.19*sin(.19*level)+.191*sin(.153*x)+.094*ledge
      const vein=.083*u+.204*sin(.16*u)-.015*level+.061*breakage+.138*cos(.051*x+.188*y)
      const pocket=clamp(1-abs(vein-round(vein))*6.7)
      const joint=clamp(1-abs(band-round(band))*5.7)
      const dip=clamp((abs(x)-16)*.16+cut)*(.84+.19*sin(.43*u)+.16*wave)
      const channel=dip*(1.06*pocket+1.35*joint+.32*(1-cos(3.4*band)))*(1-contact)
      const z=wall+min(shelf,max(0,2.16-wall))-channel
      const c=tint(iron,.96+.21*course-.091*faults[i]+.044*rng())
        .lerp(sand,clamp(bed*.29+.29)).lerp(shade,clamp(.17-.2*bed+.26*faults[i]))
        .multiplyScalar((1-lobe*beds*(.48-.39*stratum))*(1-.56*clamp(channel*.55)+.13*sin(2.7*band)))
      const id=face.point(x,y,z,c,x*.13,y*.14)
      if(i && j)face.quad(id-columns-2,id-columns-1,id,id-1)
    }
  }
}

// A broken edge of bedrock, with a sunlit upper plane and a step under
// the cap. Keep the same two shifts and eight rim samples as the boulder
// it replaces, since the next trees share this planting sequence.
function ledge(layer,rng,x,y,z,w,h,d,colour,ground){
  const lean=.57*rng()-.285
  const yaw=.49+rng()*.67
  const rim=Array.from({length:8},(_,i)=>{
    const angle=(i+.5)*tau/8
    const r=.79+rng()*.29
    const u=r*cos(angle),v=r*sin(angle)
    return [u*cos(yaw)-.68*v*sin(yaw),u*sin(yaw)+.68*v*cos(yaw),r]
  })
  // On a sheer face isolated dome-shaped outcrops read as loose boulders
  // suspended in air. Keep embedded stone along the foot of the slope.
  if(ground && hypot(ground(x+w,z)-ground(x,z),ground(x,z+d)-ground(x,z))>1.03*w)return
  let lower
  for(const [rise,radius,light] of [[-1.34,.71,.49],[.14,1,.76],[.33,.82,.45],[.39,.95,.96],[.84,.78,.99],[.94,.62,1.16]]){
    const top=rim.map(([u,v,r])=>{
      const px=u*radius+lean*rise
      const py=rise*(.52+.53*r)+.22*u+.065*v
      const pz=v*(radius-.09*rise)
      const ax=x+px*w,az=z+pz*d
      const height=ground && rise<0?min(y+py*h,ground(ax,az)-.25):y+py*h
      return layer.point(ax,height,az,tint(colour,light*r))
    })
    if(lower)for(let i=0;i<8;i++){
      const j=(i+1)%8
      layer.quad(lower[i],top[i],top[j],lower[j])
    }
    else for(let i=2;i<8;i++)layer.indices.push(top[0],top[i-1],top[i])
    lower=top
  }
  for(let i=2;i<8;i++)layer.indices.push(lower[0],lower[i],lower[i-1])
}

function vegetation(art,site,line,land,court,rng,summit,survey){
  const forested=site==='zhu' || site==='song'
  const arid=site==='heng'
  art.stands=[]
  function pine(x,z,size,warm){
    if(hypot(x-summit[1],z-summit[2])<(site==='tai'?29:18))return
    const y=land(x,z)
    const slender=rng()<.33
    const angle=rng()*tau
    // Keep the original sequence for landmark trees and stone placements.
    const tint=rng(),lean=rng(),roll=rng()
    const distance=hypot(x,z)
    const atPath=line.some((p,j)=>j%5===0 && hypot(x-p.x,z-p.z)<22)
    const atGrove=site==='song' && distance<100 && (abs(x)<11 || abs(z)<9)
    if(distance<32 || atPath || atGrove){
      groveTree(art,x,y,z,size,angle,warm,slender)
      return
    }
    const species=warm?(tint>.56?2:1):0
    const spread=slender?.81:1
    art.stands.push([x,z,size*spread,angle+.12*(lean-roll),species])
  }
  // Keep the wall behind the hanging monastery bare. In the tower grove
  // give both approach axes and each pagoda its own clearance.
  function nearBuilding(x,z,r){
    if(court && abs(x)<court[0]+r && abs(z)<court[1]+r)return true
    if(site==='song' && (abs(x)<3.9 || abs(z)<3.7))return true
    return art.trunks.some(([u,v,w])=>hypot(x-u,z-v)<w+r)
  }
  const rockTint=rgb(arid?0xac7655:site==='hua'?0xb6a599:site==='tai'?0x918274:0x837d62)
  for(let i=0;i<4200;i++){
    const a=rng()*tau,d=36+565*rng()**1.55
    const x=cos(a)*d,z=sin(a)*d
    if(site==='song' && abs(x)<78 && abs(z)<65 || arid && abs(x)<91 && z<92 && z>-15)continue
    if(site!=='song' && line.some((p,j)=>j%7===0 && hypot(x-p.x,z-p.z)<7))continue
    // Keep the planting decisions on the original survey. Set roots and
    // boulders on the weathered surface without reseeding the following path.
    const y=land(x,z),level=survey(x,z)
    const slope=hypot(survey(x+3,z)-level,survey(x,z+3)-level)/3
    if(slope<(arid?.32:.7) && rng()<(site==='hua'?.36:.87))pine(x,z,4.2+7.5*rng(),rng()<(forested?.32:.084))
    else if(i%5===0 && d<165){
      const w=1.4+4.65*rng()
      ledge(art.granite,rng,x,y-w*.37,z,w,w*(.7+.6*rng()),w*.96,tint(rockTint,.76+rng()*.39),arid?land:null)
    }
  }
  if(!arid && site!=='song'){
    for(const [i,p] of line.entries()){
      if(site==='hua' && i<563 || i%3)continue
      const side=rng()>.5?-1:1,offset=p.w+5.6+19*rng()
      const x=p.x-p.dz*offset*side,z=p.z+p.dx*offset*side
      if(hypot(x-line.at(-1).x,z-line.at(-1).z)<7.1 || nearBuilding(x,z,3) || line.some((q,j)=>j%5===0 && hypot(x-q.x,z-q.z)<5))continue
      const y=land(x,z)
      if(site==='tai' && i%2 || site==='hua' && rng()<.48){
        const size=.47+rng()*3.21
        ledge(art.granite,rng,x,y-.37*size,z,size*(.82+.31*rng()),size*(.71+.92*rng()),size*.85,tint(rockTint,.73+.42*rng()))
      }else pine(x,z,4+rng()*6,rng()<.18)
    }
  }
  if(arid){
    // Pockets of oak and pine on the dry shoulders facing the monastery.
    // Root the crowns in the same triangles used to survey flight height.
    const grove=seed(136107)
    for(let i=0;i<126;i++){
      const side=i%3===0?-1:1
      const cx=side*(89+grove()*(side>0?290:99))
      const cz=12+grove()*159
      const heat=grove()
      for(let j=0;j<10;j++){
        const x=cx+grove()*28-14,z=cz+grove()*24-12
        if(x<0 && x>-89 && z<24)continue
        const incline=hypot(land(x+3,z)-land(x-3,z),land(x,z+3)-land(x,z-3))/6
        if(incline>1.36 || land(x,z)<-44)continue
        const size=(3.7+7.8*grove())*(1-.32*incline)
        const hue=heat+.47*grove()
        art.stands.push([x,z,size,grove()*tau,hue>.989?2:hue>.764?1:0])
      }
    }
    // A deep apron of fallen blocks obscures the seam at the cliff foot.
    for(let i=0;i<436;i++){
      const x=rng()*156-81,z=1.9+36*rng()**2
      if(line.some((p,j)=>j%4===0 && hypot(p.x-x,p.z-z)<3.3))continue
      const d=clamp(1-z/47),size=.21+(1.26+3.4*d)*rng()**2
      const y=land(x,z)-.33*size
      rock(art.granite,rng,x,y,z,size*1.24,size*(.58+.74*rng()),size,tint(rockTint,.67+.36*rng()),false,7)
      if(i%5===0)pine(x,z+2,2.3+rng()*3.7,rng()<.65)
    }
    for(const [x,z] of [[-22,46],[32,38],[25,17],[-16,8],[-46,6]]){
      autumnTree(art,x,land(x,z)-.34,z,1.16+rng()*.58,rng()*tau,341+z)
    }
  }
  const close={
    song:[[-5,24],[7,23],[-8,10],[6,5],[-6,-7],[9,-16],[6,36],[-9,43],[-5,52],[5,57]],
    tai:[[-9,12],[10,21],[-4,26],[10,37],[-5,44],[6,119],[-5,126],[6,141],[-8,149]],
    hua:[[-8,14],[9,12],[-7,22],[10,31],[7,45]],
    zhu:[[-12,14],[13,9],[7,20],[-6,20],[10,27],[-5,31],[16,49],[-17,26]],
    heng:[[23,56],[17,71],[-4,77],[-12,61]]
  }
  for(const [j,[x,z]] of close[site].entries()){
    if(nearBuilding(x,z,.73) || hypot(x-summit[1],z-summit[2])<17)continue
    const plant=(forested && j%3 || arid)?autumnTree:mountainPine
    const scale=1.03+.62*rng()
    const maple=arid && j===1
    plant(art,x,land(x,z)-.23,z,maple?2.27:scale,tau*rng(),j+239)
  }
  if(site==='song'){
    for(let i=0;i<865;i++){
      const x=rng()*165-82,z=rng()*136-68
      if(!nearBuilding(x,z,1.98) && (abs(x)>14 || abs(z)>19))pine(x,z,4+4.8*rng(),rng()<.53)
    }
  }
}

function views(settings,line,crest){
  const {site,sections,summit}=settings
  function view(name,x,z,angle,tilt,altitude=0){
    return {name,pose:[x,z,angle,tilt,0,0,altitude,{tilt,offset:0}]}
  }
  function station(name,index,tilt,ahead=20){
    const p=line[index],q=line[min(line.length-1,index+ahead)]
    return view(name,p.x,p.z,atan2(q.x-p.x,p.z-q.z),tilt)
  }
  const sites={
    song:()=>[view('塔林南径',0,26,-.06,.055),view('林间十字径',-13,0,1.57,.14),view('少室远眺',-35,-73,2.72,-.295,634)],
    tai:()=>[station('南天门',line.length-65,.454,64),station('十八盘起点',3,.213),station('升仙坊',sections[2].index-45,.46,45)],
    hua:()=>[station('苍龙岭',13,.44,57),station('五云峰',sections[2].index,.222),station('西峰翠云宫',line.length-24,.38,23)],
    zhu:()=>[station('祝融殿',line.length-24,.159,23),station('上山道',3,.11),view('峰顶云海',23,106,-.2,-.21,1336)],
    heng:()=>[view('隔峡望寺',10,72,-.034,.457),station('崖下石径',126,.21),view('临崖木廊',-13,4.85,1.56,.095)]
  }
  const stops=[...sites[site](),{name:summit[0],pose:crest.pose},{name:'御剑俯瞰',pose:crest.high}]
  if(site==='heng')stops.push(view('凌空望阁',-11,32.4,.377,.046,1249.7))
  if(site==='hua')stops.push(station('金锁关',sections[3].index-38,.32,38))
  return stops
}

export function measuredMap(group,settings,values,samples=values){
  const {site,court,route,datum,summit}=settings
  const rng=seed(10261+site.charCodeAt(0))
  const height=elevations(settings.terrain,values)
  const land=(x,z)=>height(x,z)-datum
  const line=route.map((p,i)=>frame(route,i))
  const art=batches()
  const plaques=buildSite(art,site,land)
  if(court){
    platform(art,site,[-court[0],court[0],-court[1],court[1],0],rng)
    art.slate.box(0,-2.49,0,2*court[0]-.24,3.91,2*court[1]-.24,rgb(0x756b5e))
  }
  if(site==='tai'){
    const p=line[settings.sections[2].index]
    plaques.push(...shengxian(art,p.x,p.y,p.z))
  }
  if(site==='hua'){
    const p=line[settings.sections[3].index]
    const yaw=atan2(-p.dx,-p.dz)
    plaques.push(lockPass(art,p,yaw))
    settings.pass=[p.x,p.z,p.y+datum+8.8,yaw]
  }
  if(site==='heng'){
    cliff(art,rng)
    platform(art,'watch',[5.7,14.3,71.68,77,-37],rng)
    art.slate.box(10,-40.7,74.36,8.54,6.5,5.21,rgb(0x766451))
  }
  vegetation(art,site,line,land,court,rng,summit,elevations(settings.terrain,samples))
  verges(art,site,line,land,court)
  settings.terrain.stands=art.stands
  settings.leafTips=(art.autumn||[]).map(([x,y,z,warm])=>[x,y+datum,z,warm])
  const lamps=[]
  finish(art,group,datum,lamps,site)
  // Quantise each stretch separately. Long mountain paths then retain
  // millimetre-scale joints and small handrails when viewed at arm's length.
  for(let i=0;i<line.length-1;i+=720){
    const section=batches()
    path(section,site,line.slice(i,i+721),land,rng,i)
    finish(section,group,datum,lamps)
  }
  const crown=batches()
  const crest=buildSummit(crown,settings,height,rng)
  finish(crown,group,summit[3],lamps)
  const stops=views(settings,line,crest)
  const labels=plaques.map(([text,x,y,z,w,h,yaw=0])=>[text,x,y+datum,z,w,h,yaw])
  return {...settings,stops,spawn:stops[0].pose,
    plaques:[...labels,...crest.plaques],trunks:[...art.trunks,...crest.trunks],lamps}
}
