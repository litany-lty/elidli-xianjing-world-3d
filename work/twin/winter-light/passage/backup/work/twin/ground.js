import {peachGround} from './taohua-ground.js'
import {reachSurface} from './reach-ground.js'
import {manorSurface} from './mei-ground.js'
import {extendLake} from './extension-ground.js'
import {islandSurface} from './island-ground.js'
import {lakeSurface} from './lake-ground.js'
import {summitHeight,canWalkSummit} from './summit-ground.js'
const {max,min}=Math
export const clamp = (v,lo,hi)=>max(lo,min(hi,v))
export const soft = v => {
  const x=clamp(v,0,1)
  return x*x*(3-2*x)
}
export function surface(map){
  if(map.id==='taihu'){
    const base=lakeSurface(map)
    if(!map.expanded)return base
    const lake=islandSurface(extendLake(base))
    const east=map.taohua?peachGround(lake):lake
    const shores=map.manor?manorSurface(east):east
    return map.reaches?reachSurface(shores):shores
  }
  return {height:summitHeight,canWalk:canWalkSummit}
}
