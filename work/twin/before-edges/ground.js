import {lakeSurface} from './lake-ground.js'
import {summitHeight,canWalkSummit} from './summit-ground.js'
const {max,min}=Math
export const clamp = (v,lo,hi)=>max(lo,min(hi,v))
export const soft = v => {
  const x=clamp(v,0,1)
  return x*x*(3-2*x)
}
export function surface(map){
  if(map.id==='taihu')return lakeSurface(map)
  return {height:summitHeight,canWalk:canWalkSummit}
}
