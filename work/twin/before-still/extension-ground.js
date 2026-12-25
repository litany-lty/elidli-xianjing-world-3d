import {pathX} from './lake-ground.js'

const {abs, cos, sin, min, max, sign} = Math

// Name, centre, projected half-length and dx/dz. Keep the outgoing and
// return crossings in walking order so landmarks can use the same survey.
export const sixBridges = [
  ['映波', 25, -37, 6.5, -.29],
  ['锁澜', 30, -64, 6, .22],
  ['望山', 22, -89, 7.5, .43],
  ['压堤', -19, -90, 6.25, -.26],
  ['东浦', -18.5, -66, 6.25, .23],
  ['跨虹', -16, -40, 9, -.46]
]
export const shoreZ = -10.75
export const islandZ = -103
export const halfSpan = 9
export const peaks = [1.96, 1.58, 3.26, 2.05, 1.71, 4.18]
const landing = .8
export const steps = 20
export const tread = halfSpan / steps

// The coping follows the continuous profile. The slabs and foot placement
// use exactly the same discrete level on each half-open tread interval.
export function crown(t,index) {
  const d = abs(t)
  const rise = peaks[index] - landing
  const slope = rise / (halfSpan - 1.25)
  return peaks[index] - slope * (d < 2.5 ? d*d/5 : d - 1.25)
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
  [shoreZ, -pathX(shoreZ,-1), .08], [-20.5, -18.45, .51], [-27.6, -20.92, 0],
  ...ends(5), [-50.8, -11.55, .1], ...ends(4), [-77, -21.32, .06],
  ...ends(3), [islandZ, -18, 0]
]
const east = [
  [shoreZ, pathX(shoreZ,1), .2], [-17, 16.68, -.47], [-24.1, 20.72, -.58],
  ...ends(0), [-52, 31.08, -.31], ...ends(1), [-76.1, 26.36, .19],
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
    ? 2.3*lobe(z,-15.9,4) + 1.26*lobe(z,-26,4) + 5.35*lobe(z,-54.9,6.8) + 4.8*lobe(z,-77.3,6.8)
    : 2.65*lobe(z,-24.3,7.7) + 6.82*lobe(z,-53.9,7.2) + 2.34*lobe(z,-79,5.6)
  const eastBank = inner
    ? 2.24*lobe(z,-23.8,6.9) + 6.62*lobe(z,-50.1,9.3) + 3.08*lobe(z,-74.7,7.8)
    : 2.72*lobe(z,-18.2,8) + 3.85*lobe(z,-46.7,8.6) + 3.35*lobe(z,-78.2,7.4)
  const waviness = .46*cos(.65*z+edge) + .28*sin(1.24*z+side) + .16*cos(2.17*z+edge)
  const inlet = ease((shoreZ-z)/4.8)
  const point = (side < 0 ? westBank : eastBank) + waviness*ease((z-islandZ-1)/3)
  return 1.42 + inlet*(.76 + (1.6 + point)*ease(bridgeGap(z,side)/3.62))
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
  const lift = side < 0 ? .35*lobe(z,-54.2,5.1) + .41*lobe(z,-77.8,5.45)
    : .32*lobe(z,-25,5.46) + .64*lobe(z,-50.45,6.94) + .24*lobe(z,-75.5,5.5)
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
  const ridge = .46 + .09*sin(1.03*x-.43*z) + .06*cos(1.5*z+.92*x)
  const shoulder = ease((offset-path-.23)/2.4) * ease((width-offset)/2.35)
  const hill = max(0, width-3.75)*ridge*shoulder*(side>0 && dx<0 ? .39 : .64)
  const bed = pavingHeight(z, side) + verge*drift + hill
  return bed - (bed+.54)*ease((offset-width+.29)/.87)
}

export const pier = {start:-17.88, end:-9.38, z:-20.5, level:.998}

export function pierWidth(x) {
  return x < -12.75 ? 1.09 : 1.76
}

function onPier(x,z,margin) {
  return x >= pier.start && x < pier.end-margin && abs(z-pier.z)<pierWidth(x)-margin
}

export function extendLake(base) {
  function onRun(x, z) {
    return z <= shoreZ && z >= islandZ && abs(x) > 2 && abs(x) < 46
  }

  function height(x, z) {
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
    const y = dike(x, z)
    return z > -15.5 ? max(y, base.height(x, z)) : y
  }

  function canWalk(x, z) {
    if (onPier(x,z,.25)) return true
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

  return {...base, height, canWalk, alongDike}
}
