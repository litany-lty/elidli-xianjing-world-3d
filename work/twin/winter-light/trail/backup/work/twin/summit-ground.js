const {abs,cos,exp,floor,max,min,sin}=Math

// The treads, the carved shoulder and the walk controller all use distance
// along the path. The landing bends into two successive arcs at the pine.
export const stepLength=.4
export const stepAt=s=>(floor(s/stepLength)+.5)*stepLength
const blend=x=>min(1,max(0,x))
const interval=.1
const limit=320
const line=Array(2*limit+1)
function heading(s){
  if(s<0)return -.23-.58*blend((-s-.35)/1.62)+.87*blend((-s-3)/3)+.45*sin((s+6)*.43)*blend(-s-6)
  if(s<3.68)return -.23-1.316*blend((s-1.68)/2)
  if(s<5.27)return -1.546+.226*blend((s-3.68)/1.59)
  return -1.32+1.18*blend((s-5.27)/2.21)+.56*sin(.37*(s-7.48))*blend(s-7.48)
}
line[limit]={x:0,z:10.66}
for(const direction of [-1,1]){
  for(let i=1;i<=limit;i++){
    const k=limit+i*direction
    const angle=heading((i-.5)*direction*interval)
    const prev=line[k-direction]
    line[k]={x:prev.x+cos(angle)*interval*direction,z:prev.z+sin(angle)*interval*direction}
  }
}
export function station(s,lateral=0){
  const u=max(0,min(limit*2,limit+s/interval))
  const k=min(line.length-2,floor(u))
  const a=line[k],b=line[k+1]
  const angle=heading(s)
  return {
    x:a.x+(b.x-a.x)*(u-k)-lateral*sin(angle),
    z:a.z+(b.z-a.z)*(u-k)+lateral*cos(angle)
  }
}

export const ridgeWidth=s=>.865+.11*exp(-s*s/6)+.126*exp(-((s-3.3)**2)/2.23)+.057*sin(1.21*s)+.78*blend((-s-25)/2)
export function top(s){
  const stairs=max(0,floor((s-1.6)/stepLength))
  const descent=min(63,max(0,floor((-s-.4)/stepLength)))
  return 7+.163*(stairs-floor(stairs/6))-.148*(descent-floor(descent/5))+.145*max(0,descent-26)
}
export function ridge(s,lateral){
  const margin=abs(lateral)-ridgeWidth(s)
  const noise=.21*sin(s*1.3+.77*lateral)+.097*sin(s*3.6-lateral*1.84)+.062*cos(5.2*s+3.1*lateral)
  const side=max(0,margin+.43)
  const base=min(top(stepAt(s-.041)),top(stepAt(s+.041)))-.194
  return base+noise*min(1,.29+side*.72)+
    min(.45,side*.34)-2.84*max(0,margin-.47+noise)**1.29
}

function nearest(x,z){
  let best=Infinity,stationIndex=0
  // A coarse scan followed by the local segments also works inside the
  // tight hairpin, where a given x can meet several parts of the path.
  for(let i=0;i<line.length;i+=10){
    const p=line[i],d=(p.x-x)**2+(p.z-z)**2
    if(d<best){best=d;stationIndex=i}
  }
  let s=(stationIndex-limit)*interval
  for(let i=max(0,stationIndex-10);i<min(line.length-1,stationIndex+10);i++){
    const a=line[i],b=line[i+1]
    const dx=b.x-a.x,dz=b.z-a.z
    const t=blend(((x-a.x)*dx+(z-a.z)*dz)/(interval*interval))
    const d=(a.x+dx*t-x)**2+(a.z+dz*t-z)**2
    if(d<best){
      best=d
      s=(i+t-limit)*interval
    }
  }
  return {s,distance:Math.sqrt(best)}
}
export function summitHeight(x,z){
  const {s}=nearest(x,z)
  return top(stepAt(s))
}
export function canWalkSummit(x,z){
  const {s,distance}=nearest(x,z)
  const taper=.062*blend((s-21)/2)
  return abs(s)<31.71 && distance<ridgeWidth(s)-.29-taper
}
