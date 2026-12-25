import {laneX, pavingHeight} from './extension-ground.js'

const {abs,cos,sin,hypot,min,max,floor,PI}=Math
export const spurZ=-51.84
export const spurX=laneX(spurZ,-1)-1.2
export const gateX=-61
export const doorZ=-44
export const entryY=2.38
export const courtY=.47
export const studyY=.64
export const moonX=-79
export const westEntry=[laneX(spurZ,-1),spurZ,-PI/2,-.017,-.066]
export const plumBase=[-74.4,-40.56]
export const gardenWalls=[
  [moonX,-67.1,-36.7,3.55],
  [-64,-61,-38.65,3.97],
  [moonX,-66.62,-54.22,3.56],
  [-63.38,gateX,-54.22,4.53]
]

function ease(t){
  const w=min(1,max(0,t))
  return w*w*(3-2*w)
}

// One centre line for the causeway joints, front steps, and walk assist.
export function pathZ(x){
  if(x>=spurX)return spurZ
  if(x>=-40){
    const t=(x-spurX)/(-40-spurX)
    return spurZ+3.72*ease(t)-1.62*sin(t*PI)**2
  }
  if(x>=-51)return -48.12+8.35*ease((-40-x)/11)
  return -39.77-4.23*ease((-51-x)/9.3)
}

export function wayY(x,z=spurZ){
  if(x> -40){
    // The dike slopes across the first course. Follow that camber on
    // both edges and blend it into the flat causeway over four metres.
    const across=spurZ+max(-1.4,min(1.4,z-spurZ))
    const start=pavingHeight(spurZ,-1)+.016
    const bank=(pavingHeight(across,-1)+.016-start)*ease(1-(spurX-x)/4)
    const t=max(0,(x-spurX)/(-40-spurX))
    return start+bank+(.874-start)*ease(t)+.36*sin(PI*t)**4
  }
  if(x>=-51)return .874+.171*ease((-40-x)/11)
  if(x>=-60)return 1.045+1.335*floor((-51-x)/.75+.00001)/12
  if(x>=-62.55)return entryY
  if(x>=-68.55)return entryY-(entryY-studyY)*floor((-62.55-x)/.5+.00001)/12
  return studyY
}

export function roadWidth(x){
  return 1.33+.34*ease((-x-38)/5)+.45*ease((-x-54)/6)
}

function oval(x,z,cx,cz,w,d){
  return min(w,d)*(1-hypot((x-cx)/w,(z-cz)/d))
}
export function gardenEdge(x,z){
  const headland=max(
    oval(x,z,-68,-48,21,17.6),oval(x,z,-78,-45,9,14),
    oval(x,z,-55,-48,13,13.9),oval(x,z,-47,-48,9.7,10.34),
    oval(x,z,-73,-35,11,5.8),oval(x,z,-85,-56,9.7,7.5),
    oval(x,z,-69,-60,13.2,9.1),oval(x,z,-59,-39.3,5.4,4.7))
  const ripple=.47*sin(z*.89+x*.31)+.53*cos(x*.67-z*.42)+.27*sin(2.31*z+.72*x)
  const bank=2.55+.43*sin(x*.53)+.25*sin(x*1.32)
  const neck=min(spurX-x+.8,x+46,bank-abs(z-pathZ(x)))
  return max(headland+ripple,neck+ripple*.28)
}

function pondEdge(x,z){
  // The water in the court is the lake itself, framed by a cut-stone lip.
  const pool=min(x+78.75,-71.22-x,z+49.28,-38.82-z)
  const knoll=oval(x,z,...plumBase,2.71,2.15)+.25*sin(x*2.7+z)
  return min(pool,-knoll)
}

export function gardenVertex(x,z){
  const edge=gardenEdge(x,z)
  if(edge< -1.1)return -1.04
  const wave=.12*sin(1.48*x-z*.43)+.07*cos(2.4*z+1.04*x)+.19*sin(x*.71+z*.32)
  const high=5.3*ease(oval(x,z,-70,-60,16,9)/9)
    +3.98*ease(oval(x,z,-86,-55,10,9)/9)+2.32*ease(oval(x,z,-55,-50,9,9)/9)
  const hill=1.23+wave+.43*sin(.42*x+.57*z)+high*(1+.73*wave)
  const courtyard=ease(min((x+82)/2.4,(-x-60)/2,(z+56)/2.5,(-33-z)/2.5))
  const bed=courtY-.085+wave*.29+1.87*ease((x+68.55)/6.1)
  const berm=hill+(bed-hill)*courtyard
  const way=wayY(x,z)
  const lateral=abs(z-pathZ(x))-roadWidth(x)
  const taper=ease((lateral+.17)/2.8)*ease((-x-38)/7)
  const wind=sin(x*1.68+z*.92)+.51*cos(x*2.91-z*1.84)
  const snow=way-.081+ease((lateral+.49+.18*wind)/.77)*(.218+.26*wave+.07*wind)-.43*ease((x-spurX+3)/3)
  const ribbon=snow+(berm-snow)*taper
  const field=ribbon+(berm-ribbon)*ease((-69-x)/1.3)
  // A level sightline through the moon window, down to open lake water.
  const drop=ease((-x-79)/2.9)*ease((7-abs(z-doorZ))/3)
  const meadow=field+(-.47-field)*drop
  const lip=pondEdge(x,z)
  const bank=meadow+(-.68-meadow)*ease((lip+.16)/.68)
  return -.89+(bank+.89)*ease((edge+.86)/1.73)
}

export function gardenHeight(x,z){
  const x0=floor(x*2)/2,z0=floor(z*2)/2
  const u=2*(x-x0),v=2*(z-z0)
  const side=u>v?gardenVertex(x0+.5,z0):gardenVertex(x0,z0+.5)
  return gardenVertex(x0,z0)*(1-max(u,v))+gardenVertex(x0+.5,z0+.5)*min(u,v)+side*abs(u-v)
}

function onWay(x,z){
  return x<=spurX && x>=-69.5 && abs(z-pathZ(x))<roadWidth(x)
}
function onLand(x,z){
  return x< -36 && x> -97 && z< -26 && z> -71
}

export const gallery={x:-69.84,z:doorZ,w:1.43,d:7.21}
export const teaTable={x:-70.93,z:-45.86,width:1.32,depth:.534,top:studyY+.788}
export const music={x:-74.9,z:-51.54,w:4.25,d:2.31}
const inRoom=(x,z,room)=>abs(x-room.x)<room.w && abs(z-room.z)<room.d
export function sheltered(x,z){
  return inRoom(x,z,gallery) || inRoom(x,z,music) || abs(x-gateX)<1.68 && abs(z-doorZ)<2.9
}

function solid(x,z){
  const across=abs(z-doorZ)
  // The main doors fold inward. Leave both garden paths around the pond open.
  if(abs(x-gateX)<.55 && across>1.57 && z> -54.66 && z< -38.23)return true
  if(x<gateX+.4 && x>gateX-2.14 && across>1.31 && across<2.23)return true
  if(abs(x-moonX)<.49 && across<10.54)return true
  for(const [start,end,wallZ] of gardenWalls){
    if(x>start-.3 && x<end+.3 && abs(z-wallZ)<.44)return true
  }
  if(abs(x+74.9)<4.25 && abs(z+53.58)<.27)return true
  if(abs(x+78.84)<.31 && abs(z+51.54)<2.12)return true
  if(abs(x+74.9)<4.25 && abs(z+49.45)<.28 && abs(x+74.9)>1.39)return true
  if(abs(z+51.55)<1.31 && abs(x+77.38)<.76)return true
  if(abs(x+74.08)<1.45 && abs(z+52.3)<.56)return true
  if(abs(x-teaTable.x)<teaTable.depth*.5+.22 && abs(z-teaTable.z)<teaTable.width*.5+.22)return true
  return false
}

export function manorSurface(base){
  const lip=gallery.x-gallery.w
  function height(x,z){
    if(inRoom(x,z,gallery)||inRoom(x,z,music))return studyY
    if(onWay(x,z))return wayY(x,z)
    if(onLand(x,z))return gardenHeight(x,z)
    if(x<spurX && x>=-36 && abs(z-pathZ(x))<4)return gardenHeight(x,z)
    return base.height(x,z)
  }
  function canWalk(x,z){
    if(x>=spurX)return base.canWalk(x,z)
    if(onLand(x,z) && solid(x,z))return false
    if(onWay(x,z))return true
    // Keep a whole standing foot on the last board beside the pond.
    if(inRoom(x,z,gallery))return x>=lip+.214 || pondEdge(lip,z)<-.2
    if(inRoom(x,z,music))return true
    if(!onLand(x,z) && !(x>=-36 && abs(z-pathZ(x))<4))return base.canWalk(x,z)
    if(pondEdge(x,z)>-.2 || gardenEdge(x,z)<.49 || gardenHeight(x,z)<.18)return false
    const slopeX=gardenHeight(x+.2,z)-gardenHeight(x-.2,z)
    const slopeZ=gardenHeight(x,z+.2)-gardenHeight(x,z-.2)
    return hypot(slopeX,slopeZ)<.53
  }
  // A leading toe can pass the edge during braking or a turn. The water
  // below the boards is never the support plane for a foot on the gallery.
  function footHeight(x,z){
    if(x<lip && x>lip-.67 && abs(z-gallery.z)<gallery.d && pondEdge(lip,z)>-.2)return studyY
    return height(x,z)
  }
  return {...base,height,canWalk,footHeight}
}

export function toManor(x,z,dx,dz){
  const speed=hypot(dx,dz)
  if(!speed || abs(z-pathZ(x))>roadWidth(x)+.2 || x< -70.45)return [dx,dz]
  const slope=(pathZ(x+.2)-pathZ(x-.2))*2.5
  const along=(dx+slope*dz)/hypot(1,slope)
  if(abs(along)<.65*speed)return [dx,dz]
  const sign=Math.sign(along)
  const steering=slope*sign+1.18*(pathZ(x)-z)
  const step=speed/hypot(1,steering)
  return [sign*step,steering*step]
}

export function manorView(x,z){
  if(x< -96 || x>spurX+2)return ''
  if(x> -38)return abs(z-pathZ(x))<3.5?'西堤 · 踏雪寻梅':''
  if(z>=-26 || z< -70 || gardenEdge(x,z)< -2.75)return ''
  if(inRoom(x,z,music))return '琴室 · 松风入弦'
  if(x< -81)return '孤山 · 隔水看雪'
  if(x< -63 && abs(z-doorZ)<10.32)return '疏影琴庭'
  if(abs(x-gateX)<9 && abs(z-doorZ)<6)return '朱扉 · 梅庄'
  return '孤山 · 雪里暗香'
}
