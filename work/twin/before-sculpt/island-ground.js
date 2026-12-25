const {abs, cos, exp, hypot, max, min, sin} = Math

export const tower = [8.85, -123]
export const terraceY = 4.85
export const gates = [5, 17]
const [cx, cz] = tower
const east = .274 + gates[0] * Math.PI / 12
const ux = sin(east), uz = cos(east)

function ease(n) {
  const u = max(0, min(1, n))
  return u * u * (3 - 2 * u)
}

// Each path leaves the end of its dike facing north, then turns to meet
// one open bay of the terrace at right angles. Both ends are level.
function approach(side, count) {
  const endX = cx + side * 9.24 * ux
  const endZ = cz + side * 9.24 * uz
  const turn = side < 0 ? 11.3 : 11.9
  const startX = side * 18
  const bendX = endX + side * turn * ux
  const bendZ = endZ + side * turn * uz
  const path = Array.from({length:count + 1}, (_, i) => {
    const t = i / count, s = 1 - t
    const x = startX*s*s*(1+2*t) + 3*bendX*s*t*t + endX*t*t*t
    const z = -103*s*s*s - 3*112*s*s*t + 3*bendZ*s*t*t + endZ*t*t*t
    const dx = 2*s*t*(bendX-startX) + t*t*(endX-bendX)
    const dz = -9*s*s + 2*s*t*(bendZ+112) + t*t*(endZ-bendZ)
    const size = hypot(dx, dz)
    const width = 1.4 + 1.1*ease(1-t*3.7) - .44*ease((t-.72)/.28)
    return {x, z, width, nx:-dz/size, nz:dx/size}
  })
  // Spread the climb over the distance walked. The short flags on the
  // inside of the eastern bend would otherwise have a much steeper grade.
  let length = 0
  const distances = path.map(({x,z}, i) => {
    if (i) length += hypot(x-path[i-1].x, z-path[i-1].z)
    return length
  })
  for (const [i,p] of path.entries()) p.y = .8 + (terraceY-.8)*ease(distances[i]/length)
  return path
}

export const paths = [approach(-1, 48), approach(1, 48)]

// Use the same short segments for the paving courses and the walking plane.
export function pathAt(x, z) {
  const points = paths[x < cx ? 0 : 1]
  let closest = Infinity, y, width
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i]
    const dx = b.x-a.x, dz = b.z-a.z
    const px = x-a.x, pz = z-a.z
    const t = max(0, min(1, (px*dx+pz*dz)/(dx*dx+dz*dz)))
    const d2 = (px-t*dx)**2 + (pz-t*dz)**2
    if (d2 >= closest) continue
    closest = d2
    y = a.y + t*(b.y-a.y)
    width = a.width + t*(b.width-a.width)
  }
  return {distance:Math.sqrt(closest), width, y}
}

// Two low spits wrap the landings. A signed distance gives the snow,
// stones and waterline a common, irregular edge.
export function islandEdge(x, z) {
  const u = abs((x + .72*sin(z*.32)) / 31.8)
  const v = abs((z + 124.3) / 23.4)
  const rim = 25*(1-(u**2.5+v**2.5)**.4) + 1.23*sin(.32*x+.17*z)
    + .86*cos(.23*x-.48*z) + .48*sin(.76*x+.66*z) + .19*cos(1.7*x-.82*z)
  const spit = 8.4 - hypot((abs(x)-18)*1.21, z+109.4)
  return max(rim, spit) + max(0, 3-abs(rim-spit))**2/12
}

export function islandBed(x, z, edge = islandEdge(x,z), path = pathAt(x,z)) {
  const dx = x-cx, dz = z-cz
  const flank = hypot(dx, dz) - 8.6
  const slope = ease(flank/(11.2+1.37*cos(x*.42)+1.21*sin(z*.37)))
  const knoll = 2.53*exp(-(((x+9)/11)**2+((z+127)/9)**2))
    + 1.87*exp(-(((x+22)/9)**2+((z+131)/10)**2))
  const folds = .42*sin(.33*x-.162*z) + .27*cos(.57*x+.29*z) + .14*sin(.82*x-z*.74)
  const frost = .047*cos(2.74*x-z*.79) + .039*sin(1.83*z-1.17*x)
  const hill = max(.34, 4.18 + slope*(knoll+folds-3.41)) + frost
  const ribbon = path.distance - path.width
  const verge = ease((ribbon+.37)/.72)
  const bed = path.y - .094 + verge*(.196+frost)
  const bank = min(bed + (hill-bed)*ease((ribbon-.24)/3.26),
    terraceY-.09+.25*ease((flank-.88)/.62))
  const shore = .67 + (bank-.67)*ease(edge/4.3)
  return -.84 + (shore+.84)*ease((edge+1.05)/2.1)
}

export function islandSurface(base) {
  function height(x, z) {
    if (z > -102.8) return base.height(x,z)
    if (hypot(x-cx,z-cz) < 9.35) return terraceY
    const edge = islandEdge(x,z)
    if (edge < -1.05) return -.84
    const path = pathAt(x,z)
    return path.distance <= path.width ? path.y : islandBed(x,z,edge,path)
  }
  function canWalk(x, z) {
    if (z > -102.8) return base.canWalk(x,z)
    const dx = x-cx, dz = z-cz
    const radius = hypot(dx,dz)
    if (radius < 8.62) {
      const baseDistance = max(abs(dx), abs(dz), (abs(dx)+abs(dz))*Math.SQRT1_2)
      const steps = dz > 0 && dz < 4.74 && abs(dx) < .92
      return baseDistance > 4.23 && !steps
    }
    if (radius < 9.4) return abs(dx*uz-dz*ux) < .76
    const path = pathAt(x,z)
    return path.distance < path.width-.2
  }
  return {...base, height, canWalk}
}
