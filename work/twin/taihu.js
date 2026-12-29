import * as T from 'three'
import {bank, bankX} from './lake-ground.js'
import {Surface, seed} from './sculpt.js'
import {buildBridge, bridgeHeight, bridgeLamp} from './bridge.js'
import {expandLake} from './lake-details.js'
import {lakeBank} from './lake-bank.js'
import {cherryBanks} from './lake-cherry.js'
import {lakeWall} from './lake-wall.js'
import {bridgeSeepage} from './weathering.js'

export function lakeMap(group) {
  const names = ['snow','drift','snowWalk','stones','trunk','sakura','litter','timber','roof','wick','plaster']
  const art = {bank, bankX, trunks:[], lamps:[], rng:seed(10849)}
  for (const name of names) art[name] = new Surface(name)
  lakeBank(art)
  lakeWall(art)
  art.rng = seed(910429)
  cherryBanks(art,group)
  const map = new T.Texture()
  map.name = 'chalk'
  const masonry = new T.Group()
  const settled = new Surface('drift')
  buildBridge(masonry, map, settled, art)
  bridgeSeepage(masonry.getObjectByName('长春桥 · 青石'),art.litter)
  for (const name of names) art[name].mesh(group)
  masonry.traverse(o => { if (o.isMesh) o.name = 'bridge' })
  group.add(masonry)
  const lake = expandLake(group,art,settled)
  for (const side of [-1,1]) lake.inletLamps.push([side * bridgeLamp.x, bridgeLamp.y, bridgeLamp.z])
  return {
    id:'taihu',
    ...lake,
    stairs:Array.from({length:961}, (_,k) => bridgeHeight(-12 + k / 40)),
    lamps:art.lamps,
    trunks:art.trunks,
    spawn:[-15.38,29.8,.153,-.019],
    gate:[0,0,0],
    radius:3.92
  }
}
