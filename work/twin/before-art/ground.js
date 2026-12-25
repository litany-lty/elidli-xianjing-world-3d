// Both the offline terrain builder and the in-game controller use these surfaces.
const {sin, cos, abs, max, min, hypot, round} = Math
export const clamp = (v,lo,hi)=>max(lo,min(hi,v))
export const soft = v => {
  const x=clamp(v,0,1)
  return x*x*(3-2*x)
}
export const bank = x=>20.9+1.2*sin(.26*x)-.7*cos(.39*x)
export const bankX = z=>16.9+1.1*sin(.29*z)
export const pondDistance = (x,z)=>{
  const side=abs(x)-bankX(z)
  const depth=z-bank(x)
  const d=min(hypot(side*.8,max(0,abs(z-3)-17)),hypot(max(abs(x)-18,0),depth))
  const join=max(abs(x)-17,11.25-abs(x),abs(z)-2)
  return min(d-3.95,join)
}

export function shore(x,z){
  const d=pondDistance(x,z)
  const wave=sin(.45*z+.12*x)*cos(.35*x)+.32*cos(1.27*x+.73*z)
  const lip=.22*sin(x*.97+z)+.13*cos(z*1.81-x*1.77)
  const rise=soft((d+2.2)/2.8)
  const tie=soft((abs(z)-2)/1.6)+soft((abs(x)-12)/2)+soft((11.64-abs(x))/.7)
  const earth=.14*wave+rise*(.13+wave*.18)-soft((d+.38+lip)/1.65)*2.6
  return .92+min(1,tie)*earth
}

export const spine = x=>10.4+2.4*sin(x*.219)+1.45*sin(x*.41-.42)
export const ridgeWidth = x=>2.05+2.35*Math.exp(-x*x/38)+1.3*soft((abs(x)-20)/5)
export function top(x) {
  const rise=max(0,x-3)*.36+max(0,-x-4)*.248
  return 7+round(rise*5.5)/5.5
}
export const stepLength=52.8/126
export const stepAt=x=>(Math.floor(x/stepLength)+.5)*stepLength
export function ridge(x,z){
  const d=abs(z-spine(x))-ridgeWidth(x)
  const rough=.22*sin(.95*x+z)*cos(z*.62)+.07*cos(1.3*z-2*x)
  return top(x)-.29+rough*.74+soft((d+.78)/1.93)*(.57+.38*sin(x*.73))-
    max(0,d+.54*sin(x*1.31+z*.7)+.27*cos(x*2.95+z))**1.41*2
}

export function surface(map){
  if(map.id==='taihu'){
    const stairs=map.stairs
    function height(x,z){
      if(abs(x)<=12 && abs(z)<1.93){
        const n=clamp((x+12)*40,0,stairs.length-1)
        const k=Math.floor(n)
        return stairs[k]+((stairs[k+1]??stairs[k])-stairs[k])*(n-k)
      }
      return shore(x,z)
    }
    const canWalk=(x,z)=>abs(x)<=12.2 && abs(z)<1.41 ||
      (abs(x)>11.8 || abs(z)>2) && pondDistance(x,z)<-.62 && shore(x,z)>.48
    return {height,canWalk}
  }
  const height=(x,z)=>max(top(stepAt(x)),ridge(x,z))
  const canWalk=(x,z)=>abs(x)<26.1 && abs(z-spine(x))<ridgeWidth(x)-.56
  return {height,canWalk}
}
