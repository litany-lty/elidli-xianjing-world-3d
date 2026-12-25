// The same survey is used for the masonry, trail following and landing.
// Metres, east = +X and north = -Z. Heights refer to the finished paving.
const {abs,max,min,ceil,hypot}=Math
export const peaks=[
  {id:'songshan',name:'中岳嵩山',sight:'少林塔林',pose:[0,16.6,-.136,.13,0,0,0,{tilt:.096,offset:-.24}]},
  {id:'taishan',name:'东岳泰山',sight:'十八盘 · 南天门',pose:[112,19,0,.403,0,0,0,{tilt:.367,offset:0}]},
  {id:'huashan',name:'西岳华山',sight:'苍龙岭 · 莲花峰',pose:[-113,17,-.288,.125,0,0,0,{tilt:.093,offset:.05}]},
  {id:'hengshan-south',name:'南岳衡山',sight:'祝融峰',pose:[10,131,.172,.234,0,0,0,{tilt:.183,offset:-.05}]},
  {id:'hengshan-north',name:'北岳恒山',sight:'金龙峡 · 悬空寺',pose:[1,-80,.193,.218,0,0,0,{tilt:.178,offset:-.35}]}
]
export function peakAt(x,z){
  if(max(abs(x),abs(z))<49)return peaks[0]
  if(abs(x)>abs(z))return peaks[x>0?1:2]
  return peaks[z>0?3:4]
}

// Bounds x0, x1, z0, z1, elevation.
export const courts={
  song:[-13,13,-6,11,15],
  tai:[102.6,121.4,-20,-10,32],
  hua:[-121.6,-110.4,-17.3,-9,38],
  zhu:[5.8,22.2,99.7,112.4,29],
  watch:[-6.5,14,-89,-77,16],
  gallery:[-7,25,-111.3,-109,22]
}
const trails=[
  // [x,z,y,half-width, construction leaving this point].
  ['song', [0,-5.9,15,2.1],[0,11,15,2.15],[0,18,15,2.16],[-2,26,14,1.78],[-1,35,13.5,1.5,'span'],
    [1,45,12.3,1.36,'span'],[4,54,13.4,1.47],[9,62,14.1,1.55],[20,71,15.7,1.55],
    [26,82,17,1.47],[30,93,18,1.51],[34,113,19.2,1.54],[31,127,20,1.48],
    [22,137,21,1.51],[14,139,21.3,1.65],[10,136,21.7,1.93],[10,131,22,2.05]],
  ['zhu',[10,131,22,2.05],[11.6,125.4,23.1,1.91],[14,119,25.5,1.87],[14,112.4,29,2.52]],
  ['east',[13,7,15,1.67],[22,7,14.8,1.56],[37,3,14.1,1.36],[46,5,13.35,1.34,'span'],
    [56,9,12.22,1.25,'span'],[67,14,13.52,1.34],[76,20,14.8,1.65],[85,26,16,1.8],
    [96,28,16.3,1.87],[106,26,16.6,1.94],[111,23,16.8,2.38],[112,19,17,2.55]],
  ['tai',[112,19,17,2.55],[112,16,17,2.25],[112,8.5,21.23,2.15],[112,7.3,21.23,2.15],
    [112,.2,25.57,2.05],[112,-1.2,25.57,2.05],[112,-10,32,2.35]],
  ['west',[-13,7,15,1.7],[-22,7,15,1.76],[-31,4,16,1.45],[-40,4,16.7,1.35,'span'],
    [-52,8,15.5,1.18,'span'],[-66,12,17.2,1.26],[-73,16,19,1.32],[-82,24,22,1.46],
    [-94,28,25,1.5],[-104,26,28,1.32],[-110,23,29.2,1.29],[-113,17,30,1.26]],
  ['hua',[-113,17,30,1.26],[-114,11,30.94,1.06],[-116,4,33.5,1.08],
    [-116.7,-2,34.7,1.12],[-116,-9,38,1.56]],
  ['north',[-22,7,15,1.7],[-25,1,15.8,1.49],[-26,-11,16.25,1.42],[-24,-23,15.6,1.41],
    [-21,-32,14.2,1.4],[-14,-42,13.4,1.41,'span'],[-10,-51,12.4,1.23,'span'],
    [-5,-62,13.4,1.33],[0,-70,14.8,1.77],[1,-77,16,1.86]],
  ['gallery',[-6.5,-84,16,1.18,'gallery'],[-11.4,-85.3,16.62,1.13,'gallery'],
    [-14.2,-90,17.37,1.1,'gallery'],[-15.25,-98,19,1.06,'gallery'],
    [-14,-106,20.72,1.08,'gallery'],[-11.2,-109.6,21.68,1.12,'gallery'],[-7,-110.15,22,1.15]]
]
function cubic(a,b,c,d,t){
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}
export function survey(){
  return trails.map(([id,...knots])=>{
    const line=[]
    for(let n=0;n<knots.length-1;n++){
      const b=knots[n],c=knots[n+1]
      const a=knots[n-1]||b,d=knots[n+2]||c
      const mode=b[4]||'stone'
      const count=ceil(max(hypot(c[0]-b[0],c[1]-b[1])/(mode==='stone'?.49:.325),abs(c[2]-b[2])/.183))
      for(let i=0;i<count;i++){
        const t=i/count
        const coord=j=>cubic(a[j],b[j],c[j],d[j],t)
        line.push({x:coord(0),z:coord(1),y:b[2]+(c[2]-b[2])*t,w:coord(3),mode})
      }
    }
    const [x,z,y,w]=knots.at(-1)
    line.push({x,z,y,w,mode:line.at(-1).mode})
    for(let i=0;i<line.length;i++){
      const p=line[i],a=line[i-1]||p,b=line[i+1]||p
      const length=hypot(b.x-a.x,b.z-a.z)
      const lo=line[max(0,i-2)],hi=line[min(line.length-1,i+4)]
      p.grade=(hi.y-lo.y)/hypot(hi.x-lo.x,hi.z-lo.z)
      p.dx=(b.x-a.x)/length
      p.dz=(b.z-a.z)/length
    }
    return {id,line}
  })
}

export function mountainSurface(){
  const grid=new Map(),levels=Object.entries(courts)
  const cell=n=>Math.floor(n/6)
  for(const {line} of survey()){
    for(const p of line){
      for(let i=cell(p.x-3.3);i<=cell(p.x+3.3);i++){
        for(let j=cell(p.z-3.3);j<=cell(p.z+3.3);j++){
          const key=i*128+j
          if(!grid.has(key))grid.set(key,[])
          grid.get(key).push(p)
        }
      }
    }
  }
  function nearest(x,z){
    const points=grid.get(cell(x)*128+cell(z))
    if(!points)return
    let best=16,near
    for(const p of points){
      const d=(p.x-x)**2+(p.z-z)**2
      if(d<best){near=p;best=d}
    }
    return near
  }
  function court(x,z){
    for(const [name,[west,east,north,south,y]] of levels){
      if(x>=west && x<=east && z>=north && z<=south)return {name,y}
    }
  }
  function height(x,z){
    const at=court(x,z)
    if(at)return at.y
    return nearest(x,z)?.y??0
  }
  function canWalk(x,z){
    const at=court(x,z)
    if(at){
      if(at.name==='tai' && abs(z+15)<3.62 && abs(x-112)>1.54)return false
      if(at.name==='hua' && abs(z+13)<3.12 && abs(x+116)<4.53)return false
      if(at.name==='zhu' && z<106.85 && abs(x-14)<6.13)return false
      if(at.name==='gallery' && (z> -109.39 || z< -111.05 || x>24.65))return false
      return true
    }
    const p=nearest(x,z)
    return p && hypot(x-p.x,z-p.z)<p.w-.25
  }
  function follow(x,z,dx,dz){
    const p=nearest(x,z),speed=hypot(dx,dz)
    // Keep a steady heading after leaving the curved plank approach.
    // The columns stand in two rows along the edge of the flat gallery.
    if(court(x,z)?.name==='gallery' && abs(dx)>speed*.62){
      const correction=max(-.38,min(.38,(-110.15-z)*.85))
      return [Math.sign(dx)*speed*Math.sqrt(1-correction*correction),speed*correction]
    }
    if(!p || !speed)return [dx,dz]
    const dot=(p.dx*dx+p.dz*dz)/speed
    const offset=(x-p.x)*p.dz-(z-p.z)*p.dx
    if(abs(dot)<.56 || abs(offset)>p.w+.25)return [dx,dz]
    const side=Math.sign(offset)*min(.55,max(0,abs(offset)-p.w*.19)*.88)
    const forward=Math.sign(dot)*Math.sqrt(1-side*side)
    return [(p.dx*forward-p.dz*side)*speed,(p.dz*forward+p.dx*side)*speed]
  }
  function slope(x,z,dx,dz){
    const p=nearest(x,z)
    return p?p.grade*Math.sign(dx*p.dx+dz*p.dz):0
  }
  return {height,canWalk,follow,slope}
}
