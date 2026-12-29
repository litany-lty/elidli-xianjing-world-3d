import {pathX} from './lake-ground.js'

const {abs, cos, sin, min, max, sign} = Math

// Name, centre, projected half-length and dx/dz. Keep the outgoing and
// return crossings in walking order so landmarks can use the same survey.
export const sixBridges = [
  ['映波', 24.45, -30.45, 6, -.62],
  ['锁澜', 33.1, -55.8, 6.3, .09],
  ['望山', 24.4, -83.75, 7.4, .58],
  ['压堤', -20.85, -91.8, 6.25, -.409],
  ['东浦', -22.1, -69.7, 5.7, .31],
  ['跨虹', -16.9, -41, 9, -.565]
]
export const shoreZ = -10.75
export const islandZ = -103
export const halfSpan = 9
export const peaks = [1.98, 1.32, 2.13, 1.78, 1.52, 2.68]
const landing = .8
export const steps = 20
export const tread = halfSpan / steps

// The coping follows the continuous profile. The slabs and foot placement
// use exactly the same discrete level on each half-open tread interval.
export function crown(t,index) {
  const d = abs(t)
  const rise = peaks[index] - landing
  const shoulder = index === 0 ? 4.2 : 2.5
  const slope = rise / (halfSpan - shoulder/2)
  const drop = d < shoulder ? d*d/(2*shoulder) : d-shoulder/2
  return peaks[index] - slope*drop
}

export function bridgeHeight(t,index=0) {
  const step = Math.floor(abs(t)/tread + 1e-9)
  return step >= steps ? landing : crown(step*tread,index)
}

function ease(t) {
  const u = max(0, min(1, t))
  return u * u * (3 - 2 * u)
}

// On a crossing the treads run along X. Shear the stonework and its snow
// together so every horizontal joint ends exactly on the adjoining flag.
export function placeSpan(surface, first, index) {
  const [,, z, length, slope] = sixBridges[index]
  const points = surface.positions
  for (let i = first; i < points.length; i += 3) {
    const dz = (points[i+2] - z) * length / halfSpan
    points[i] += slope * dz
    points[i+2] = z + dz
  }
}

// The bridge ends are tangent points for cubic Hermite curves through each
// headland. A pair belonging to the same bridge defines a straight segment.
function ends(index) {
  const [, x, z, length, slope] = sixBridges[index]
  return [length, -length].map(d => [z+d, x+d*slope, slope])
}

const west = [
  [shoreZ, -pathX(shoreZ,-1), .08], [-20.5, -18.45, .51], [-29, -22.83, -.03],
  ...ends(5), [-52.4, -11.54, .31], ...ends(4), [-80.1, -24.86, .02],
  ...ends(3), [islandZ, -18, 0]
]
const east = [
  [shoreZ, pathX(shoreZ,1), .2], [-17, 16.68, -.47],
  ...ends(0), [-47.8, 33.77, .02], ...ends(1), [-71.3, 30.97, .25],
  ...ends(2), [islandZ, 18, 0]
]

export function laneX(z, side) {
  if (z >= shoreZ) return side * pathX(z, side)
  const knots = side < 0 ? west : east
  for (let i = 1; i < knots.length; i++) {
    const [end, x1, slope1] = knots[i]
    if (z < end) continue
    const [start, x0, slope0] = knots[i-1]
    const t = (z - start) / (end - start)
    return x0 + (x1-x0)*ease(t) + (end-start)*t*(1-t)*((1-t)*slope0-t*slope1)
  }
  return side * 18
}

function bridgeGap(z, side) {
  let distance = Infinity
  for (let i = side > 0 ? 0 : 3, end = i + 3; i < end; i++) {
    const [,, center, length] = sixBridges[i]
    distance = min(distance, abs(z-center) - length)
  }
  return distance
}

// Distance from the path to each waterline. The outer bank and the inner
// spits are independent, with the latter swinging out into the basin.
function lobe(z, center, reach) {
  return ease(1 - abs(z-center) / reach)
}

export function laneWidth(z, side, edge = -side) {
  const inner = edge === -side
  const westBank = inner
    ? 2.3*lobe(z,-15.9,4) + 4.1*lobe(z,-27,5.2) + 4.5*lobe(z,-53,6.8)
      + 2.7*lobe(z,-59.6,3.7) + 5.3*lobe(z,-78,6.2)
    : 5.7*lobe(z,-22.9,10.3) + 2.6*lobe(z,-30.5,4.8)
      + 9.4*lobe(z,-58.9,9.8) + 2.18*lobe(z,-83,4.1)
  const eastBank = inner
    ? 3.7*lobe(z,-19,6.3) + 1.8*lobe(z,-47,8.7) + 2.4*lobe(z,-66,5.2) + 1.4*lobe(z,-97,6)
    : 3.45*lobe(z,-16.7,7.5) + 1.28*lobe(z,-40,7.2) + 1.94*lobe(z,-72,6.1)
  const waviness = .35*cos(.61*z+edge) + .25*sin(1.24*z+side) + .11*cos(2.17*z+edge)
  const inlet = ease((shoreZ-z)/4.8)
  const point = (side < 0 ? westBank : eastBank) + waviness*ease((z-islandZ-1)/3)
  const setback = side < 0 ? 1.43 : 1.02
  const spread = inner ? 2.55 : 3.6
  const shore = (setback + point)*ease(bridgeGap(z,side)/spread)
  return 1.42 + inlet*(.76 + shore)
}

// Half-width of the stone paving. The first flag matches the cut end of
// the old single-file path. Both edges meet the first stair at full width.
export function pavingWidth(z) {
  const landing = ease(1 - (z - islandZ) / 3)
  return .82 + 1.003 * ease((shoreZ - z) / 6.7) + .677 * landing
}

function walkingWidth(z) {
  return pavingWidth(z) - .16 - .04 * ease(1 - (z - islandZ) / 3)
}

export function pavingHeight(z, side) {
  const lip = ease((shoreZ - z) / 1.65) * ease((z + 17.35) / 3)
  const lift = side < 0 ? .31*lobe(z,-27.6,4.2) + .57*lobe(z,-57,7) + .23*lobe(z,-80.1,4.6)
    : .13*lobe(z,-20.3,3.9) + .19*lobe(z,-44.7,4.8) + .13*lobe(z,-68,5.7)
  return .8 + .118 * ease((z + 18.9) / 5) + .118 * lip + lift
}

export function dike(x, z) {
  const side = sign(x)
  const dx = x - laneX(z, side)
  const offset = abs(dx)
  const width = laneWidth(z, side, sign(dx))
  const path = pavingWidth(z)
  const verge = ease((offset - path + .06) / .38)
  const drift = .088 + .047*sin(2.3*x+.83*z) + .032*cos(4.1*z-1.7*x)
  const ridge = .28 + .065*sin(.83*x-.43*z) + .044*cos(1.5*z+.92*x)
  const shoulder = ease((offset-path-.23)/2.65) * ease((width-offset)/2.35)
  const hill = max(0, width-3.75)*ridge*shoulder*(side > 0 ? .29 : dx < 0 ? .78 : .45)
  const bed = pavingHeight(z, side) + verge*drift + hill
  return bed - (bed+.54)*ease((offset-width+.29)/.87)
}

// Trees and the ground share the profile down to the exposed rock shelf.
export function bankSnow(x, z) {
  const side = Math.sign(x)
  const crest = dike(x, z)
  // On the water side the snow has melted back around exposed stones.
  // Vary the length of the slope without cutting into the walking surface.
  const offset = x - laneX(z, side)
  const width = laneWidth(z, side, Math.sign(offset))
  const inland = width - abs(offset)
  const run = min(width - pavingWidth(z) - .06, .91 + .37*sin(x*.83+z) + .19*cos(z*2.17))
  const t = min(1, max(0, (run - inland) / (run + .43)))
  const melt = .82 + .13*sin(2.31*x+.79*z) + .17*cos(3.67*z-.87*x) + .065*sin(7.8*z+x)
  return crest - max(0, crest+.09) * t*t*(3-2*t) * melt
}

export const pier = {start:-17.88, end:-9.38, z:-20.5, level:.998}

export function pierWidth(x) {
  return x < -12.75 ? 1.09 : 1.76
}

function onPier(x,z,margin) {
  return x >= pier.start && x < pier.end-margin && abs(z-pier.z)<pierWidth(x)-margin
}

// The winter pavilion opens to the west. Its floor and the last board
// meet at the same height. Keep the walkable strip inside the mooring posts.
export const pavilion = {x:48.2,z:-68.4,base:.838,scale:1.23}
export const boardStart = laneX(pavilion.z,1)+1.41
export const boardEnd = pavilion.x - 2*pavilion.scale
export function boardLevel(x) {
  const climb = ease((x-boardStart)/1.65)
  const step = pavingHeight(pavilion.z,1)+.031
  return step + (pavilion.base+.21*pavilion.scale-step)*climb
}

function onBoardwalk(x,z) {
  if (x < boardStart || x > pavilion.x+1.83) return false
  const offset = abs(z-pavilion.z)
  if (x <= pavilion.x-1.42) return offset < .727
  return offset < .748 || (offset < 1.43 && abs(x-pavilion.x) < 1.23)
}

export function extendLake(base) {
  function onRun(x, z) {
    return z <= shoreZ && z >= islandZ && abs(x) > 2 && abs(x) < 46
  }

  function height(x, z) {
    if (onBoardwalk(x,z)) return boardLevel(x)
    if (onPier(x,z,0)) return pier.level
    if (!onRun(x, z)) return base.height(x, z)
    const side = sign(x)
    const center = laneX(z,side)
    for (let i = side > 0 ? 0 : 3, end = i + 3; i < end; i++) {
      const [,, station, length] = sixBridges[i]
      if (abs(z-station) > length) continue
      if (abs(x-center) > 2.31) return base.height(x, z)
      return bridgeHeight((z-station)*halfSpan/length, i)
    }
    const y = abs(x-center)>pavingWidth(z)?bankSnow(x,z):dike(x,z)
    return z > -15.5 ? max(y, base.height(x, z)) : y
  }

  function canWalk(x, z) {
    if (onBoardwalk(x,z) || onPier(x,z,.25)) return true
    if (!onRun(x, z)) return base.canWalk(x, z)
    if (abs(x - laneX(z, sign(x))) < walkingWidth(z)) return true
    return z > -15.5 && base.canWalk(x, z)
  }

  function alongDike(x, z) {
    if (!onRun(x, z)) return x
    const center = laneX(z, sign(x))
    const half = walkingWidth(z) - .01
    if (abs(x-center) > half+.5) return x
    return min(center + half, max(center - half, x))
  }

  // Leave the stair rails solid, but open up the snowy shoulders on land.
  function walkBank(x,z){
    if(!onRun(x,z))return false
    const side=sign(x)
    if(bridgeGap(z,side)<.23)return false
    const dx=x-laneX(z,side)
    if(abs(dx)>laneWidth(z,side,sign(dx))-.45)return false
    return bankSnow(x,z)>.34
  }
  return {...base, height, canWalk, walkBank, alongDike}
}
