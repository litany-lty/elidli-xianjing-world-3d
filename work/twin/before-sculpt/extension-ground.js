import {pathX} from './lake-ground.js'

const {abs, cos, sin, min, max, sign} = Math

// Walk out through the moon gate, cross the island, and return along the
// cherry bank. The order also selects each bridge's individual stone profile.
export const sixBridges = [
  ['映波', 18,-31], ['锁澜', 18,-59], ['望山', 18,-87],
  ['压堤',-18,-87], ['东浦',-18,-59], ['跨虹',-18,-31]
]
export const shoreZ = -10.75
export const islandZ = -103
export const halfSpan = 9
export const peaks = [3.24, 3.08, 3.17, 3.04, 3.23, 3.12]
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

// The two runs have opposite numbering but share their longitudinal stations.
function station(z) {
  if (z > (sixBridges[0][2] + sixBridges[1][2]) / 2) return 0
  if (z > (sixBridges[1][2] + sixBridges[2][2]) / 2) return 1
  return 2
}

function fromAbutment(z) {
  return abs(z - sixBridges[station(z)][2]) - halfSpan
}

export function laneX(z, side) {
  const turn = ease((shoreZ - z) / 10.5)
  if (turn < 1) return side * ((1 - turn) * pathX(z, side) + 18 * turn)
  const bend = ease(fromAbutment(z) / 4.9) * ease((z - islandZ - 2) / 3.6)
  return side * 18 + bend * (.42 * sin(.18 * z + side) + .17 * cos(.47 * z))
}

export function laneWidth(z, side) {
  const width = 3.7 + (.26 * cos(.61 * z + side) + .18 * sin(.96 * z)) * ease((z - islandZ - 1) / 3)
  const bank = 2.18 + (width - 2.18) * ease(fromAbutment(z) / 3.6)
  return 1.42 + (bank - 1.42) * ease((shoreZ - z) / 4.7)
}

// Half-width of the stone paving. The first flag matches the cut end of
// the old single-file path. Both edges meet the first stair at full width.
export function pavingWidth(z) {
  const landing = ease(1 - (z - islandZ) / 3)
  return .82 + 1.003 * ease((shoreZ - z) / 6.7) + .677 * landing
}

// The island uses a 20 cm edge allowance. Blend to it before crossing
// the overlap so a traveller hugging the outer edge can walk both ways.
function walkingWidth(z) {
  return pavingWidth(z) - .16 - .04 * ease(1 - (z - islandZ) / 3)
}

export function pavingHeight(z) {
  // Clear the pink-streaked snow shelf under the new flags on both banks.
  const lip = ease((shoreZ - z) / 1.65) * ease((z + 17.35) / 3)
  return .8 + .118 * ease((z + 18.9) / 5) + .118 * lip
}

export function dike(x, z) {
  const side = sign(x)
  const offset = abs(x - laneX(z, side))
  const verge = ease((offset - pavingWidth(z) + .06) / .38)
  const drift = .088 + .047 * sin(2.3 * x + .83 * z) + .032 * cos(4.1 * z - 1.7 * x)
  const drop = 1.32 * ease((offset - laneWidth(z, side) + .29) / .87)
  return pavingHeight(z) + verge * drift - drop
}

// A recessed timber landing brings the three lanterns within walking
// distance. Keep the deck, its collision strip and its sill aligned.
export const pier = {start:-16.9, end:-9.38, z:-45.12, level:.998}

export function pierWidth(x) {
  return x < -12.75 ? 1.09 : 1.76
}

function onPier(x,z,margin) {
  return x >= pier.start && x < pier.end-margin && abs(z-pier.z)<pierWidth(x)-margin
}

export function extendLake(base) {
  function onRun(x, z) {
    return z <= shoreZ && z >= islandZ && abs(abs(x) - 18) < 7
  }

  function height(x, z) {
    if (onPier(x,z,0)) return pier.level
    if (!onRun(x, z)) return base.height(x, z)
    const i = station(z)
    const t = z - sixBridges[i][2]
    if (abs(t) <= halfSpan) {
      if (abs(abs(x) - 18) > 2.31) return base.height(x, z)
      return bridgeHeight(t, x > 0 ? i : 5 - i)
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
    if (abs(x - center) > laneWidth(z, sign(x))) return x
    return min(center + half, max(center - half, x))
  }

  return {...base, height, canWalk, alongDike}
}
