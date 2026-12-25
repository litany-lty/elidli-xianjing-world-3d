import {bridgeHeight} from './west-bridge.js'

// Local plan, looking south. The outer lake lies to camera left on the dike.
// Distances are compressed, preserving the south-to-north bridge sequence.
export const sixBridges=[
  ['映波',-70],['锁澜',-22],['望山',10],['压堤',42],['东浦',74],['跨虹',106]
]
export const pagoda=[-55,-134]
export const moonGate=[-3.5,2.56,-86]
export const pierZ=-1
const {abs,hypot,min,max,cos,sin}=Math

export const moonLamps=Array.from({length:3},(_,i)=>{
  const a=i*2*Math.PI/3-.47
  return [moonGate[0]+4.65*sin(a),.737,moonGate[2]-4.65*cos(a)]
})

function nearestBridge(z){
  let d=Infinity
  for(const pair of sixBridges)d=min(d,abs(z-pair[1]))
  return d
}
export function bridgeAt(z){
  return sixBridges.findIndex(([,center])=>abs(z-center)<=9)
}
export function laneX(z){
  const d=nearestBridge(z)
  const f=min(1,max(0,(d-9)/6))
  return 18+f*f*(3-2*f)*(.61*sin(z*.145)+.32*cos(z*.121))
}
export function laneWidth(z){
  const d=nearestBridge(z)
  return 2.21+min(1,max(0,(d-8)/5))*(1.39+.29*cos(.63*z)+.15*sin(z*.29))
}
export function dike(x,z){
  const side=abs(x-laneX(z))
  const edge=laneWidth(z)
  const rise=min(1,max(0,(side-1.68)*2))
  return .8-rise*(.045+.048*cos(1.19*x+z*.71))-.24*max(0,side-edge+.84)**2
}
export function sunsetHill(x,z){
  const dx=x-pagoda[0],dz=z-pagoda[1]
  const r=hypot(dx*.84,dz)
  const rim=40+3*sin(.18*x)+2.2*cos(.32*z)
  const flank=max(0,min(1,(r-7)/(rim-7)))
  const height=11.4*(1-flank*flank*(3-2*flank))
  const bank=max(-1,min(.84,(rim-r)*.53))
  const hill=max(bank,height-.34*max(0,r-rim)+.6*sin(.45*x)*sin(.32*z)*sin(flank*Math.PI))
  const terrace=max(0,min(1,(abs(x+45)-7.8)/4),min(1,(abs(z+100)-5.5)/4))
  return .55+(hill-.55)*terrace
}
// The dike meets a wooded bank at each end. Fade the sand into the
// landing and keep the last few paving courses above the wet ground.
export const banks=[[-1,-99],[1,127]]
export function bankHeight(x,z,side,end){
  const distance=side*(z-end)
  const delta=x-18
  const rise=distance-.17*abs(delta)+4.7*sin(.136*delta)+1.1*sin(.73*x)+2
  const shore=min(rise,(side<0?x+7:x+86),131-x)
  const sand=min(.72,max(-.6,shore*.62))
  const slope=min(1,max(0,(shore-5)*.042))
  const knoll=max(0,min(1,(hypot(delta,distance)-12)*.098))
  const cover=min(1,max(0,(hypot(delta,distance)-6)/3))
  const relief=6.3+2.3*cos(.13*x)+sin(.27*z)+2.31*sin(.21*x+.32*z)
  return .715+(sand-.715)*cover+knoll*slope*slope*relief
}

export function westSurface(){
  function height(x,z){
    if(x<1 && z< -90){
      if(hypot(x-pagoda[0],z-pagoda[1])<9.2)return 11.49
      return sunsetHill(x,z)
    }
    if(z< -99)return x>=-9?bankHeight(x,z,-1,-99):-.7
    if(z>127)return x>=-88?bankHeight(x,z,1,127):-.7
    const i=bridgeAt(z)
    if(i>=0 && abs(x-18)<=2.32)return bridgeHeight(z-sixBridges[i][1],i)
    if(abs(z-pierZ)<=2 && x>=3 && x<=17)return .8
    if(abs(x-18)>7 || abs(x-laneX(z))>laneWidth(z)+.5)return -.7
    return dike(x,z)
  }
  function canWalk(x,z){
    if(x<1 && z< -90){
      const r=hypot(x-pagoda[0],z-pagoda[1])
      return r>3.62 && r<8.8
    }
    if(abs(z-pierZ)<1.62 && x>=3.5 && x<17){
      if(x<4.65)return false
      if(x<6.91)return abs(z-pierZ)<(x<6.12?.85:.53)
      return true
    }
    if(z< -99 || z>127)return hypot(x-18,min(abs(z+99),abs(z-127)))<5.4
    if(abs(x-18)>4.9)return false
    return abs(x-laneX(z))<1.72
  }
  function alongDike(x,z){
    const center=laneX(z)
    return min(center+1.71,max(center-1.71,x))
  }
  return {height,canWalk,alongDike}
}
