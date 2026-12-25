// Distances are in metres. The west path bends along the water, the east
// path passes behind the garden wall, and the south causeway joins both.
const {abs, sin, cos, max, min, exp} = Math

// The playable ellipse and the mountain rings share one survey, in metres.
export const openLake = {x:23, z:-48, width:200, depth:184, ceiling:68}

export function lakeFlight(x,z,dx,dz) {
  const {x:cx,z:cz,width,depth} = openLake
  const u=(x-cx)/width, v=(z-cz)/depth
  const radius=Math.hypot(u,v)
  if(radius<.94)return [dx,dz]
  // In the last ten metres slow only the outward component. Tangential
  // motion and turning back to shore remain responsive, even at the rim.
  const nx=u/width,nz=v/depth
  const dot=max(0,dx*nx+dz*nz)
  const resist=dot*(1-ease((1-radius)/.055))/(nx*nx+nz*nz)
  const nextX=x+dx-resist*nx-cx,nextZ=z+dz-resist*nz-cz
  const scale=max(1,Math.hypot(nextX/width,nextZ/depth))
  return [cx+nextX/scale-x,cz+nextZ/scale-z]
}

function ease(t) {
  const u = min(1, max(0, t))
  return u * u * (3 - 2 * u)
}

const curve = (z, centre, radius) => exp(-(((z - centre) / radius) ** 2))

export function bankX(z, side = -1) {
  if (side > 0) return 16.25 + 8.8 * ease((z - 1.4) / 18) + 1.23 * sin(z * .17)
  return 14.76 + 3.18 * curve(z, 14.9, 7.31) + 2.87 * curve(z, 6.1, 11.3)
    + .63 * ease((z - 31) / 8) + .78 * sin(z * .245) * ease((5 - z) / 6)
}

export const bank = x => 40.8 + 1.36 * sin(.21 * x) + .47 * cos(.37 * x)
export const wallZ = x => -3.98 + .12 * (x - 12)
// Compress the upper arch and stair flights above the level banks.
export const bridgeRise = .875
export const bridgeLevel = y => y - (1 - bridgeRise) * max(0, y - .92)
export const archLevel = y => y + (1 / bridgeRise - 1) * max(0, y - .92)

export const moonGate = {x:19.53, y:2.045, radius:1.564}
export function pathX(z, side) {
  if (side < 0) return bankX(z)
  const gateZ = wallZ(moonGate.x)
  const bend = moonGate.x - bankX(gateZ, 1)
  return bankX(z, 1) + bend * curve(z, gateZ, 5.35)
}

// The ridge and the outer wing of each tile roof rise above the wall.
// Expand the eave footprint to keep the flying traveller's feet clear.
export function lakeObstacle(x, z) {
  if (x < 11.44 || x > 22.52 || abs(z - wallZ(x)) > 1.36) return 0
  const upper = x >= 14.73
  const centre = upper ? 18.605 : 14.04
  const span = upper ? 3.42 : 2.14
  const upturn = .49 * min(1, abs(x - centre) / span) ** 5
  return (upper ? 7.12 : 5.8) + upturn
}

export function insideWidth(z, side) {
  if (side > 0) return 2.9 + 2.16 * curve(z, 2, 6.6) + .56 * sin(z * .49)
  return 1.16 + .22 * curve(z, 30.6, 1.53) + .065 * sin(z * 1.63) + .76 * curve(z, 0, 3)
}

export function pondDistance(x, z) {
  const side = Math.sign(x)
  const lateral = abs(x) - bankX(z, side)
  const edge = insideWidth(z, side)
  const width = 5.34 + .64 * sin(.62 * z + side) + .52 * cos(z * .38)
  const end = -13.1 + 1.29 * cos(x * .92)
  const strip = max(-lateral - edge, lateral - width, end - z, z - bank(x) - 2.67)
  const rear = max(abs(z - bank(x)) - 3.4, -x - 18.1, x - 27.6)
  const abutment = max(11.65 - abs(x), abs(x) - 18, abs(z) - 1.9)
  const garden = max(11.84 - x, x - 21.5, abs(z + 3.52) - 3.23)
  return min(strip, rear, abutment, garden)
}

export function shore(x, z) {
  const d = pondDistance(x, z)
  const side = Math.sign(x)
  const lateral = abs(x) - pathX(z, side)
  const roughness = .045 * sin(x * 5.3 - 2.7 * z) + .072 * cos(3.74 * z + 2.39 * x)
  const chop = .008 * sin(x * 6.2 + z * 2.69) + .01 * cos(x * 3.3 - z * 4.2)
  const verge = ease((abs(lateral) - .45) / .78) * ease((abs(z - bank(x)) - .8) / .7)
  const drift = ease((lateral - 1.26) / 2.56) * ease((abs(z) - 3.4) / 2.1)
  const apron = ease((abs(z) - 1.47) / 1.14) + ease((abs(x) - 16) / 1.58)
  const hummock = .21 + .17 * cos(1.37 * x + z * .61) + .1 * sin(x * 2.41 - z * 1.2)
  const y = .887 + chop + .017 * sin(.93 * z) + verge * (.068 + .54 * roughness + drift * hummock)
  const drop = 2.24 * ease((d + .11 + roughness) / 1.09)
  return .92 + (y - .92) * min(1, apron) - drop
}

export function lakeSurface(map) {
  const {stairs} = map
  function height(x, z) {
    if (abs(x) <= 12 && abs(z) < 1.93) {
      const n = min((x + 12) * 40, stairs.length - 1)
      const k = Math.floor(n)
      return stairs[k] + ((stairs[k + 1] ?? stairs[k]) - stairs[k]) * (n - k)
    }
    return shore(x, z)
  }
  function canWalk(x, z) {
    if (abs(x) <= 12.2 && abs(z) < 1.41) return true
    if (x > 12 && x < 21.9 && abs(z - wallZ(x)) < .64 && abs(x - moonGate.x) > .82) return false
    return (abs(x) > 11.8 || abs(z) > 2) && pondDistance(x, z) < -.28 && shore(x, z) > .52
  }
  return {height, canWalk}
}
