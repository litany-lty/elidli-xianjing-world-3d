import {laneX, pavingHeight} from './extension-ground.js'

const {abs, min, max, sin, cos, hypot, floor, PI} = Math

export const ferryZ = -45
export const ferryStart = laneX(ferryZ,1)+1.33
export const ferryEnd = 61
export const pearl = [98.5,-12]
export const peak = [81,-48]
export const retreat = {x:73.5,z:-31.8,y:4.44,half:1.77}
export const lanternPost = [87.8,-9.38]
export const islandEntry = [laneX(ferryZ,1),ferryZ,PI/2,-.028,-.06]
const landingY = 1.22
const grid = .5

function ease(t) {
  const f = max(0,min(1,t))
  return f*f*(3-2*f)
}

export function crossing(x) {
  const u = (x-ferryStart)/(ferryEnd-ferryStart)
  return ferryZ+1.26*sin(2*PI*u)*sin(PI*u)
}
export function crossingY(x) {
  const u = max(0,min(1,(x-ferryStart)/(ferryEnd-ferryStart)))
  const y = pavingHeight(ferryZ,1)+.036
  return y+(landingY+.035-y)*ease(u)+.62*sin(u*PI)**4
}

function oval(x,z,cx,cz,w,d) {
  return (1-hypot((x-cx)/w,(z-cz)/d))*min(w,d)
}

// The two horns of the bay are independent of the mountain mass. A second,
// smaller inlet cuts through the southern headland to the sea pearl.
export function shoreWidth(x,z) {
  const coast = max(
    oval(x,z,79,-32,21.8,28.5),oval(x,z,71,-43,14.5,14.1),
    oval(x,z,88,-52,20.5,11.2),oval(x,z,102,-51,10.3,7.1),
    oval(x,z,83,-18,19.6,15.9),oval(x,z,95,-10,12.8,8.3),
    oval(x,z,82,-9,10,10.2))
  const bay = 95.5+.038*(z+29)**2-x
  const pool = hypot(x-pearl[0],z-pearl[1])-4.36
  const channel = max(98-x,abs(z+12+.13*(x-98))-2.4-.23*max(0,x-98))
  const rim = min(coast,bay,pool,channel)
  const rough = .41*sin(x*.63+z*.34)+.29*cos(z*.83-x*.52)+.13*sin(2.1*z+x)
  return rim+rough*(1-.68*beach(x,z))
}

export function beach(x,z) {
  return ease((x-85)/9)*ease((17-abs(z+29))/7)
}

export function islandVertex(x,z) {
  const shore = shoreWidth(x,z)
  if(shore < -1.32)return -1.15
  const sand = beach(x,z)
  const crest = max(0,oval(x,z,peak[0],peak[1]-1,19.1,15.8)/15.8)
  const spur = max(0,oval(x,z,71,-32,9.1,13)/9.1)
  const hill = max(0,oval(x,z,83,-22,10,12.1)/10)
  const folds = .45*sin(.59*x+.24*z)+.35*cos(.52*z-.31*x)+.12*sin(.96*x-z)
  const mountain = 8.85*ease(crest*1.07)+3.35*ease(spur)+2.04*ease(hill)
  const ridge = 6.7*ease(oval(x,z,78,-55.6,14,6.5)/6.5)
    +3.9*ease(oval(x,z,94.5,-55.4,10,5.5)/5.5)
  const hilltop = 1.54+mountain+ridge+folds*(.35+.64*ease(mountain/4)+.27*ridge)
  const ledge = max(abs(x-retreat.x),abs(z-retreat.z))
  const relief = hilltop+(retreat.y-.058-hilltop)*ease((3.84-ledge)/2)
  const landing = ease((64-x)/3)*ease((6-abs(z-ferryZ))/3)
  const bed = relief*(1-landing)+landingY*landing
  const cliff = bed*ease((shore+.91)/3.5)-.91*ease(1-shore/2.23)
  const dune = .136*shore+.053*folds
  return cliff+(dune-cliff)*sand
}

// Use the same diagonal as the half-metre survey in the mesh. This also
// keeps the traveller's feet aligned to the steeper parts of the circular walk.
export function islandHeight(x,z) {
  const x0 = floor(x/grid)*grid, z0 = floor(z/grid)*grid
  const u = (x-x0)/grid, v = (z-z0)/grid
  const y0 = islandVertex(x0,z0), y1 = islandVertex(x0+grid,z0+grid)
  const side = u>v ? islandVertex(x0+grid,z0) : islandVertex(x0,z0+grid)
  return y0*(1-max(u,v))+y1*min(u,v)+side*abs(u-v)
}

// The walk forks just beyond the landing. Both directions climb back to
// the same junction. The pool and the forelands can be explored off the path.
const bends = [
  [58,crossing(58)],[61,-45],[64,-45.08],[67,-45.2],[70.4,-43.5],[74,-42.9],[77,-45.4],peak,
  [85.6,-49.9],[90.2,-49.5],[93.8,-46.2],[96,-43.4],
  [94.7,-39.7],[91.8,-36.7],[91,-30],[91.9,-24],[93.4,-18.8],[92.3,-13.9],
  [89,-11.2],[84,-11.8],[80,-16.8],[77.6,-22],[72,-26.4],
  [66,-31.6],[63.3,-38],[62.8,-40.6],[61.64,-42.99],[59.74,-44.57],[58,crossing(58)]
]
export const circuit = []
for(let i=0;i<bends.length-1;i++){
  const at = k=>bends[max(0,min(i+k,bends.length-1))]
  const a=at(-1), b=at(0), c=at(1), d=at(2)
  const count=Math.ceil(hypot(c[0]-b[0],c[1]-b[1])/1.1)
  for(let k=0;k<count;k++){
    const t=k/count
    const coord=j=>b[j]+(c[j]-b[j])*ease(t)+.5*t*(1-t)*((1-t)*(c[j]-a[j])-t*(d[j]-b[j]))
    circuit.push([coord(0),coord(1)])
  }
}
circuit.push(circuit[0])

export function nearestPath(x,z) {
  let distance=Infinity, alongX, alongZ, normal
  for(let i=1;i<circuit.length;i++){
    const [ax,az]=circuit[i-1], [bx,bz]=circuit[i]
    const dx=bx-ax, dz=bz-az, l2=dx*dx+dz*dz
    const t=max(0,min(1,((x-ax)*dx+(z-az)*dz)/l2))
    const d2=(x-ax-t*dx)**2+(z-az-t*dz)**2
    if(d2>=distance)continue
    distance=d2
    alongX=dx/Math.sqrt(l2)
    alongZ=dz/Math.sqrt(l2)
    normal=(x-ax)*alongZ-(z-az)*alongX
  }
  return {distance:Math.sqrt(distance),alongX,alongZ,normal}
}

function onCrossing(x,z) {
  return x>=ferryStart && x<=ferryEnd && abs(z-crossing(x))<.99
}
function onIsland(x,z) {
  return x>55 && x<114 && z> -65 && z<2
}

export function peachGround(base) {
  function height(x,z) {
    if(onCrossing(x,z))return crossingY(x)
    if(inRetreat(x,z))return retreat.y
    return onIsland(x,z)?islandHeight(x,z):base.height(x,z)
  }
  function canWalk(x,z) {
    if(onCrossing(x,z))return true
    if(!onIsland(x,z))return base.canWalk(x,z)
    const h=islandHeight(x,z)
    if(h<.072)return false
    const slopeX=islandHeight(x+.22,z)-islandHeight(x-.22,z)
    const slopeZ=islandHeight(x,z+.22)-islandHeight(x,z-.22)
    return slopeX*slopeX+slopeZ*slopeZ<.44
  }
  return {...base,height,canWalk}
}

export function followIsland(x,z,dx,dz) {
  const speed=hypot(dx,dz)
  if(x<64.6 && abs(z-crossing(x))<1.48 && abs(dx)>.75*speed){
    const slope=(crossing(x+.25)-crossing(x-.25))*2
    const steer=slope*Math.sign(dx)+.89*(crossing(x)-z)
    const step=speed/hypot(1,steer)
    return [Math.sign(dx)*step,steer*step]
  }
  if(x<59 || !onIsland(x,z))return [dx,dz]
  const {distance,alongX,alongZ,normal}=nearestPath(x,z)
  const heading=dx*alongX+dz*alongZ
  if(distance>1.26 || abs(heading)<.63*speed)return [dx,dz]
  const correction=-.92*normal
  const step=speed/hypot(1,correction)
  const sign=Math.sign(heading)
  return [step*(sign*alongX+correction*alongZ),step*(sign*alongZ-correction*alongX)]
}

export function inRetreat(x,z,margin=0){
  return max(abs(x-retreat.x),abs(z-retreat.z))<retreat.half+margin
}

export function islandSight(x,z) {
  if(inRetreat(x,z,.54))return '桃花坞 · 听潮亭'
  if(x<56)return '桃花渡 · 踏雪过海'
  if(hypot(x-pearl[0],z-pearl[1])<9.2)return '桃花峪 · 东海神珠'
  if(hypot(x-109,z+12)<11)return '桃花峪 · 弹指峰'
  if(x>117 || z>2 || z< -63)return '东海 · 雪外青山'
  if(x>87 && x<107 && z< -52)return '北岬 · 隔水塔灯'
  if(x>86 && z>-44 && z< -16)return '塔湾 · 金沙映雪'
  if(hypot(x-peak[0],z-peak[1])<12.4)return '安期峰 · 望海'
  if(z> -22)return '桃花峪 · 飞花入雪'
  return '雪里桃林'
}
