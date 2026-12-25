// Plan coordinates in metres. -Z is north. Decks, paving, automatic
// steering and ground queries share the same arc-length samples.
const {min,max,hypot,sin,cos,abs,floor,sqrt}=Math
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a+(b-a)*t
function ease(t){
  const u=clamp(t)
  return u*u*(3-2*u)
}

function trail(knots,pitch,half){
  const route=[]
  let length=0
  for(let i=1;i<knots.length;i++){
    const a=knots[max(0,i-2)],b=knots[i-1],c=knots[i],d=knots[min(knots.length-1,i+1)]
    const count=Math.ceil(hypot(c[0]-b[0],c[1]-b[1])/pitch)
    for(let j=0;j<count;j++){
      const t=j/count
      const value=k=>mix(b[k],c[k],ease(t))+.5*t*(1-t)*((1-t)*(c[k]-a[k])-t*(d[k]-b[k]))
      route.push({x:value(0),z:value(1),y:value(2)})
    }
  }
  const [x,z,y]=knots.at(-1)
  route.push({x,z,y})
  for(const [i,p] of route.entries()){
    const a=route[max(0,i-1)],b=route[min(route.length-1,i+1)]
    const dx=b.x-a.x,dz=b.z-a.z,span=hypot(dx,dz)
    length+=hypot(p.x-a.x,p.z-a.z)
    p.s=length
    p.nx=dz/span
    p.nz=-dx/span
  }
  for(const p of route){
    const lookout=half<1?ease((p.s-length+6)/4):ease((6-abs(p.z-83)-abs(p.x+6)*.6)/4)
    p.half=half+.69*lookout
  }
  return route
}

export const marshWalk=trail([
  [-9,39.5,.951],[-9.53,42.25,1.16],[-12,48,.97],[-20,52,.931],[-22,61,1.08],
  [-32,69,1.25],[-36,76,1.35],[-31,82,1.24],[-17,85,1.31],[-6,83,1.29],
  [5,78,1.04],[14,73,1.21],[17,64,1.15],[13,57,.9],[16,50,.93],[18,43.3,1.18],[19,40.5,.98]
],.295,1.046)
export const fallWalk=trail([
  [-4,-143,.83],[-9,-150,1.19],[-9,-156,1.91],[-18,-163,3.73],[-24,-171,6.35],
  [-20,-178,9.82],[-14,-180,11.65],[-5,-174,8.89],[-2,-167,7.08]
],.433,.971)
export const eastWalk=trail([
  [18,-136,2.64],[23,-144,1.15],[32,-149,1.88],[39,-160,3.21],[46,-169,6.02],
  [44,-177,9.78],[37,-182,12.71],[29,-179,10.86],[24,-174,8.99]
],.433,.971)

function entry(path){
  const {x,z,nx,nz}=path[0]
  return [x,z,Math.atan2(-nz,-nx),-.105,0]
}
export const reachEntries={reeds:entry(marshWalk),gorge:entry(fallWalk),eastpass:entry(eastWalk)}

// Index the nearby segments once. The cost of a ground query is independent
// of the total length of the three trails, including in the flight camera.
const bins=new Map()
const key=(x,z)=>floor(x/6)+128*floor(z/6)
for(const path of [marshWalk,fallWalk,eastWalk]){
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z
    const segment={a,b,dx,dz,scale:1/(dx*dx+dz*dz)}
    for(let j=-1;j<=1;j++){
      for(let k=-1;k<=1;k++){
        const cell=key(a.x+6*j,a.z+6*k)
        if(!bins.has(cell))bins.set(cell,[])
        bins.get(cell).push(segment)
      }
    }
  }
}

const outside={distance:Infinity}
export function trailAt(x,z){
  const local=bins.get(key(x,z))
  if(!local)return outside
  let nearest=30,segment,fraction
  for(const edge of local){
    const {a,dx,dz,scale}=edge
    const u=x-a.x,v=z-a.z
    const t=clamp((u*dx+v*dz)*scale)
    const d=(u-dx*t)**2+(v-dz*t)**2
    if(d>=nearest)continue
    nearest=d
    segment=edge
    fraction=t
  }
  if(!segment)return outside
  const {a,b}=segment,t=fraction
  const nx=mix(a.nx,b.nx,t),nz=mix(a.nz,b.nz,t)
  return {distance:sqrt(nearest),nx,nz,offset:(x-a.x)*nx+(z-a.z)*nz,
    y:mix(a.y,b.y,t),half:mix(a.half,b.half,t),s:mix(a.s,b.s,t)}
}

export function followReach(x,z,dx,dz){
  const {distance,half,nx,nz,offset}=trailAt(x,z)
  if(distance>half+.13 || !Number.isFinite(distance))return
  const speed=hypot(dx,dz),heading=dz*nx-dx*nz
  if(abs(heading)<.48*speed)return
  const k=speed/hypot(1,offset)/hypot(nx,nz)
  const sign=Math.sign(heading)
  return [k*(-sign*nz-offset*nx),k*(sign*nx-offset*nz)]
}

function isles(shapes){
  const ellipses=shapes.map(([x,z,w,d,a=0])=>({x,z,w,d,c:cos(a),s:sin(a)}))
  return (x,z)=>{
    let edge=-Infinity
    for(const e of ellipses){
      const u=x-e.x,v=z-e.z
      const r=hypot((e.c*u+e.s*v)/e.w,(e.c*v-e.s*u)/e.d)
      edge=max(edge,(1-r)*min(e.w,e.d))
    }
    return edge
  }
}
const shoal=isles([
  [-38,73,17,9,-.51],[-42,82,11,5,.01],[-17,64,9,5,.24],[-14,85,15,8,.3],
  [-2,82,8,5,-.6],[-6,96,8,5,.16],[18,71,13,8,-.61],[36,61,9,3,-.4],[24,84,10,3,-.5]
])
const heights=isles([
  [-21,-182,27,14,-.39],[-7,-163,10,12,.2],[-35,-167,16,9,-.49],[-3,-188,6,14,.04],
  [31,-183,14,18,-.39],[46,-177,18,12,.57],[36,-160,13,12],[29,-151,9,6,-.48],[55,-163,12,9,.61]
])
const peaks=[[-15,-189,22,16,31],[-31,-180,14,14,20],[-4,-191,9,13,16],
  [35,-192,21,17,29],[49,-180,14,14,20],[25,-187,11.5,12,9.3],[-39,-169,7,8,11]]
function ripple(x,z){
  return .93*sin(.5*x-.31*z)+.5*cos(.5*z+.23*x)+.68*cos(.9*x+.7*z)+.29*sin(x*2.7-z*1.97)
}
export function marshEdge(x,z){
  return shoal(x,z)+ripple(x,z)
}
export function reachVertex(x,z){
  if(z>0){
    const wind=ripple(x,z),edge=shoal(x,z)+wind
    if(edge< -1.35)return -1
    const shoalY=mix(-.72,.84+.22*wind,ease((edge+1.15)/2.23))
    const t=trailAt(x,z)
    return t.distance<2.8?min(shoalY,t.y-.24+.55*ease((t.distance-t.half-.14)/1.21)):shoalY
  }
  const wind=ripple(x,z),edge=heights(x,z)+wind
  if(edge< -1.6)return -1
  let hill=1.83+.47*wind
  for(const [u,v,w,d,h] of peaks){
    hill+=h*max(0,1-hypot((x-u)/w,(z-v)/d))**1.27
  }
  // Ribs diverge from the two summits. A broad talus fan runs into
  // each cleft, while the ribs themselves have sharply cut crowns.
  const spine=x<10?-15:35
  const along=x+.23*(z+189)+.38*sin(.43*z)
  const cross=(along-spine)/(1+.022*max(0,z+193))
  const flutes=abs(sin(.71*cross))+.46*abs(sin(1.37*cross+.19*z))
  const folds=2.28*(.91-flutes)+.52*cos(.43*x-z*1.38)+.29*sin(x*3.6+z*1.81)
  const natural=mix(-1,hill+folds*ease((hill-2)/9),ease((edge+1.04)/3.04))
  const t=trailAt(x,z)
  if(t.distance>=5.2)return natural
  // Cut level shelves into the face and build up the outer cliff under
  // each lookout. The first spans stand on timber in the open water.
  const shoulder=max(0,t.distance-t.half)
  const grade=t.y-.11+.18*ease((shoulder-.19)/.8)
  const cut=mix(grade,natural,ease((shoulder-.41)/3.13))
  return mix(natural,cut,ease((edge+1.06)/2.45))
}

export const cellSize=.5
export function reachBed(x,z){
  const ax=floor(x/cellSize)*cellSize,az=floor(z/cellSize)*cellSize
  const u=(x-ax)/cellSize,v=(z-az)/cellSize
  const a=reachVertex(ax,az),b=reachVertex(ax+cellSize,az+cellSize)
  const side=u>v?reachVertex(ax+cellSize,az):reachVertex(ax,az+cellSize)
  return a*(1-max(u,v))+b*min(u,v)+side*abs(u-v)
}

export function inReach(x,z){
  return (z>38 && z<106 && x> -60 && x<49) || (z< -134 && z> -208 && x> -56 && x<72)
}
export function reachSurface(base){
  function height(x,z){
    if(!inReach(x,z))return base.height(x,z)
    const t=trailAt(x,z)
    const nearBank=z>0?z<46:z> -150
    const bank=nearBank?base.height(x,z):-1
    if(t.distance<=t.half)return max(bank,t.y)
    return max(bank,reachBed(x,z))
  }
  function canWalk(x,z){
    if(!inReach(x,z))return base.canWalk(x,z)
    const t=trailAt(x,z)
    if(t.distance<t.half-.115)return true
    if(z>0?z<46:z> -150)return base.canWalk(x,z)
    const h=reachBed(x,z)
    if(h<.103 || (t.distance<t.half+.24 && abs(h-t.y)>.32))return false
    const sx=reachBed(x+.22,z)-reachBed(x-.22,z)
    const sz=reachBed(x,z+.22)-reachBed(x,z-.22)
    return sx*sx+sz*sz<.29
  }
  return {...base,height,canWalk}
}

export function reachSight(x,z){
  if(!inReach(x,z))return
  if(z>0 && z<44 && trailAt(x,z).distance>2.04)return
  if(z>38)return z>77?'回望长春桥':z>55?'芦花泊舟':'南堤木栈'
  if(z< -136 && abs(x-11)<5.3)return '双峰一线天'
  if(z> -146 && trailAt(x,z).distance>2.3)return
  if(x>4.7 && x<18)return '双峰一线天'
  if(z> -155)return x<9?'西栈入峡':'东麓登山'
  return x<9?'西崖冰瀑':'东岭望湖'
}
