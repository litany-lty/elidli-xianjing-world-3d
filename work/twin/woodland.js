import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {seed,tau} from './sculpt.js'
import {elevations} from './real-ground.js'
import {cutSouthPeak} from './hua-ridge.js'

const {hypot,abs,cos,sin,min,max,floor}=Math
const step=(lo,hi,x)=>{
  const t=min(1,max(0,(x-lo)/(hi-lo)))
  return t*t*(3-2*t)
}

// Each sample in the measured walk protects a strip of ground. Index the
// line in plan so outlying slopes never have to search the entire ascent.
function trailMargin(route){
  const width=32
  const cells=new Map()
  const key=(x,z)=>floor(x/width)+2048*floor(z/width)
  for(let i=0;i<route.length;i+=4){
    const p=route[i]
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const cell=key(p[0]+width*a,p[1]+width*b)
      if(!cells.has(cell))cells.set(cell,[])
      cells.get(cell).push(p)
    }
  }
  return (x,z)=>{
    const parts=cells.get(key(x,z))
    if(!parts)return width
    let distance=width*width
    for(const [u,v] of parts)distance=min(distance,(x-u)**2+(z-v)**2)
    return Math.sqrt(distance)
  }
}

// Add metre-scale erosion between the surveyed contours. The same
// quantised samples drive the ground mesh, vegetation and flight floor.
export function weatherRange(settings,source){
  const {site,summit,terrain:{xs,zs}}=settings
  const salt=site.charCodeAt(0)
  const relief=new SimplexNoise({random:seed(7431+salt)})
  const margin=trailMargin(settings.route)
  const heights=source.slice()
  const count=xs.length
  const strength={hua:1.63,heng:1.29,tai:1.12,song:.88,zhu:.73}[site]
  for(let j=1;j<zs.length-1;j++)for(let i=1;i<count-1;i++){
    const x=xs[i],z=zs[j],k=j*count+i
    const near=hypot(x,z),peak=hypot(x-summit[1],z-summit[2])
    if(min(near,peak)>3400 || near<105 || peak<46)continue
    const dx=(source[k+1]-source[k-1])*.05/(xs[i+1]-xs[i-1])
    const dz=(source[k+count]-source[k-count])*.05/(zs[j+1]-zs[j-1])
    const edge=step(.17,.93,hypot(dx,dz))
    if(!edge)continue
    const free=step(7,31,margin(x,z))*step(105,153,near)*step(46,91,peak)
    if(!free)continue
    const u=.87*x+.49*z,v=.87*z-.49*x
    const flow=relief.noise(u*.0032,v*.0051)
    const seam=abs(relief.noise(.018*u+.33*flow,v*.008))
    const flutes=abs(relief.noise(.043*u+.49*seam,.023*v))
    const crest=.51-1.03*seam+.62*(.39-flutes)+.14*flow
    const amplitude=free*edge*strength*(6.7+9.5*step(250,1300,min(near,peak)))
    const delta=amplitude*crest*(1-step(2200,3400,min(near,peak)))
    // Preserve summits and control points even where an adjacent cliff is steep.
    const low=min(source[k-1],source[k+1],source[k-count],source[k+count])
    const high=max(source[k-1],source[k+1],source[k-count],source[k+count])
    if(source[k]>low && source[k]<high){
      heights[k]=min(high,max(low,source[k]+Math.round(delta*20)))
    }
  }
  if(site==='hua')cutSouthPeak(settings,heights)
  return heights
}

// A grove is a group of bent crowns, rooted in one specific land triangle.
// Sparse areas follow granite spines, dense stands follow the sheltered folds.
export function woodland(settings,heights){
  const {site,summit,terrain}=settings
  const ground=elevations(terrain,heights)
  const margin=trailMargin(settings.route)
  const rng=seed(713119+site.charCodeAt(0))
  const field=new SimplexNoise({random:rng})
  const abundant=site==='zhu' || site==='song'
  const granite=site==='hua',dry=site==='heng'
  const groves=[]
  const occupied=new Set()
  const range=granite?1420:1320
  function scatter(cx,cz,radius,attempts){
    for(let n=0;n<attempts;n++){
      const bearing=rng()*tau
      const distance=radius*rng()**.72
      const x=Math.round(2*(cx+distance*cos(bearing)))*.5
      const z=Math.round(2*(cz+distance*sin(bearing)))*.5
      const base=hypot(x,z),crest=hypot(x-summit[1],z-summit[2])
      if(base<(dry?117:abundant?90:70) || crest<(site==='tai'?33:granite?61:19))continue
      if(margin(x,z)<19)continue
      const stand=field.noise(x*.0057,z*.0064)
      const glade=field.noise(.019*x+.31*stand,z*.023)
      const veil=field.noise(.057*x,z*.048)
      const y=ground(x,z)
      const h=hypot(ground(x+6,z)-ground(x-6,z),ground(x,z+6)-ground(x,z-6))/12
      const bed=(abundant?.72:granite?.38:dry?.405:.6)+.43*stand+.28*glade+.15*veil
      const shelter=1-step(.59,granite?1.51:1.19,h)
      const life=bed*shelter*(1-.75*step(830,range,distance))
      if(life<.19 || rng()>life)continue
      const size=(5.7+8.6*rng()+5.4*step(195,910,distance))*(granite?.79:1)
      const heat=.39*glade+.55*stand+.35*field.noise(.013*x,.014*z)+.36*(rng()-.5)
      const hue=heat>.37?2:heat>.17?1:0
      // Half-metre plan coordinates cover the 10 km separation at Songshan.
      // Height and spread use decimetres. The high byte stores species and phase.
      const variation=floor(rng()*64)
      // Thin very dense patches without moving their edges or changing
      // the seed stream. Several overlapping stands share a single crown.
      const cell=floor((x+.5*veil)/10)+4096*floor((z-.5*glade)/10)
      if(occupied.has(cell))continue
      occupied.add(cell)
      groves.push(x*2+32768,Math.round(10*y),z*2+32768,Math.round(size*10)+256*(variation*4+hue))
    }
  }
  scatter(0,0,range,69000)
  if(hypot(summit[1],summit[2])>1500)scatter(summit[1],summit[2],790,26000)
  // Fold the former mid-distance cards into the same root list. Re-sample
  // the height at the encoded coordinates on the final terrain triangles.
  for(const [px,pz,height,angle,species] of terrain.stands){
    const x=Math.round(px*2),z=Math.round(pz*2)
    const heading=Math.round(angle/tau*64)&63
    groves.push(x+32768,Math.round(ground(x*.5,z*.5)*10),z+32768,
      Math.round(height*10)+256*(4*heading+species))
  }
  delete terrain.stands
  return new Uint16Array(groves)
}
