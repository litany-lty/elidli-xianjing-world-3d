import * as T from 'three'
import {bank, bankX} from './lake-ground.js'
import {Surface, seed} from './sculpt.js'
import {buildBridge, bridgeHeight} from './bridge.js'
import {expandLake} from './lake-details.js'
import {lakeBank} from './lake-bank.js'
import {cherryBanks} from './lake-cherry.js'
import {lakeWall} from './lake-wall.js'

export function lakeMap(group) {
  const names = ['snow','drift','snowWalk','stones','trunk','sakura','litter','timber','roof','wick','plaster']
  const art = {bank, bankX, trunks:[], lamps:[], rng:seed(10849)}
  for (const name of names) art[name] = new Surface(name)
  lakeBank(art)
  lakeWall(art)
  art.rng = seed(910429)
  cherryBanks(art,group)
  for (const name of names) art[name].mesh(group)

  const map = new T.Texture()
  map.name = 'chalk'
  const masonry = new T.Group()
  const settled = new Surface('drift')
  buildBridge(masonry, map, settled)
  masonry.traverse(o => { if (o.isMesh) o.name = 'bridge' })
  group.add(masonry)
  return {
    id:'taihu',
    ...expandLake(group,art,settled),
    stairs:Array.from({length:961}, (_,k) => bridgeHeight(-12 + k / 40)),
    lamps:art.lamps,
    trunks:art.trunks,
    spawn:[-15.38,29.8,.153,-.019],
    gate:[0,0,0],
    radius:3.92
  }
}
