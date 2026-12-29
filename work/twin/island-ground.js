const {abs, cos, exp, hypot, max, min, sin} = Math

export const tower = [8.85, -123]
export const terraceY = 4.85
// Heights in the tower's construction frame. The windows, reflected
// light and moving chimes use the same datums as the built galleries.
export const towerScale = .518
export const towerFloors = [.98,7.12,12.64,17.83,22.62]
export const towerClear = [4.26,3.85,3.61,3.38,3.18]
export const gates = [5, 17]
const [cx, cz] = tower
// The second eave is the widest. Include the curled hips, the bells and
// the four neighbouring samples of the half-metre flight survey.
export const towerApron = 4.91
export const highEave = terraceY+15.33
export function towerSpan(x,z) {
  const dx = abs(x-cx), dz = abs(z-cz)
  return max(dx,dz,(dx+dz)*Math.SQRT1_2)
}

export function towerRoof(x,z) {
  if (abs(z-cz)>towerApron || abs(x-cx)>towerApron) return 0
  const span = towerSpan(x,z)
  if (span>=towerApron) return 0
  // Close the gaps between the sampled eaves. Over the lantern, rise
  // with the slope of the top roof and leave headroom at the finial.
  return max(highEave,terraceY+20.03-2.72*max(0,span-.61))
}
const east = .274 + gates[0] * Math.PI / 12
const ux = sin(east), uz = cos(east)

function ease(n) {
  const u = max(0, min(1, n))
  return u * u * (3 - 2 * u)
}

// Each knot gives x, z and the tangent for both adjoining spans. The west
// path skirts the foot of the crag, the east rounds a spur above the cove.
function approach(side, bends) {
  const knots = [
    [side*18, -103, 0, -6.5],
    ...bends,
    [cx+side*9.24*ux, cz+side*9.24*uz, -side*7*ux, -side*7*uz]
  ]
  const path = []
  const courses = 13
  for (let i = 1; i < knots.length; i++) {
    const [ax,az,dx,dz] = knots[i-1], [bx,bz,ex,ez] = knots[i]
    for (let j = i === 1 ? 0 : 1; j <= courses; j++) {
      const t = j/courses, s = 1-t
      const x = ax + (bx-ax)*ease(t) + s*t*(s*dx-t*ex)
      const z = az + (bz-az)*ease(t) + s*t*(s*dz-t*ez)
      const vx = (bx-ax)*6*s*t + s*(1-3*t)*dx + t*(3*t-2)*ex
      const vz = (bz-az)*6*s*t + s*(1-3*t)*dz + t*(3*t-2)*ez
      const size = hypot(vx,vz)
      path.push({x, z, nx:-vz/size, nz:vx/size})
    }
  }
  // Lay out the climb by distance walked. Both ends meet level stone.
  let length = 0
  const distances = path.map((p,i) => {
    if (i) length += hypot(p.x-path[i-1].x,p.z-path[i-1].z)
    return length
  })
  for (const [i,p] of path.entries()) {
    const d = distances[i]
    p.width = 1.38 + 1.12*ease(1-d/6.6) - .42*ease(1-(length-d)/6.4)
    p.y = .8 + (terraceY-.8)*ease(d/length)
  }
  return path
}

export const paths = [
  approach(-1, [[-17.24,-109.67,2.55,-5.5], [-10.62,-115.05,6.63,-4.46], [-6.48,-120.53,4.22,-4.73]]),
  approach(1, [[18.83,-109.33,3.28,-5.5], [23.8,-114.92,4.2,-5.9], [23.37,-121.9,-4.5,-4.2]])
]

// Use the same short segments for the paving courses and the walking plane.
export function pathAt(x, z) {
  const points = paths[x < cx ? 0 : 1]
  let closest = Infinity, y, width, segment, fraction
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i]
    const dx = b.x-a.x, dz = b.z-a.z
    const px = x-a.x, pz = z-a.z
    // Measure between the two joints across a flag. A projection onto
    // the centreline alone can pick the next course on the inside bend.
    const ahead = px*a.nz - pz*a.nx
    const behind = (pz-dz)*b.nx - (px-dx)*b.nz
    const between = ahead >= 0 && behind > 0
    const t = between ? ahead/(ahead+behind) : max(0, min(1, (px*dx+pz*dz)/(dx*dx+dz*dz)))
    const d2 = (px-t*dx)**2 + (pz-t*dz)**2
    const onPath = between && d2 <= max(a.width,b.width)**2
    if (d2 >= closest && !onPath) continue
    closest = d2
    segment = i
    fraction = t
    y = a.y + t*(b.y-a.y)
    width = a.width + t*(b.width-a.width)
    if (onPath) break
  }
  return {distance:Math.sqrt(closest), width, y, segment, fraction}
}

// Past the last bridge the two paths turn back on themselves. Use the same
// local normal as the flagstones, including on the bend above the east cove.
export function followApproach(x, z, dx, dz) {
  if (hypot(x-cx,z-cz) < 8.57) return [dx,dz]
  const {distance,width,segment,fraction:t} = pathAt(x,z)
  if (distance > width) return [dx,dz]
  const points = paths[x < cx ? 0 : 1]
  const a = points[segment-1], b = points[segment]
  const nx = a.nx + t*(b.nx-a.nx), nz = a.nz + t*(b.nz-a.nz)
  const speed = hypot(dx,dz)
  const forward = nz*dx - nx*dz
  if (abs(forward) < .44*speed) return [dx,dz]
  const offset = (x-a.x-t*(b.x-a.x))*nx + (z-a.z-t*(b.z-a.z))*nz
  const side = -.72*offset
  const step = speed/hypot(nx,nz)/hypot(1,side)
  const along = Math.sign(forward)
  return [step*(along*nz+side*nx),step*(side*nz-along*nx)]
}

// A wooded ridge breaks into headlands on the west. Recess the middle of
// the shore right beneath the lookout to open up the tower reflection.
const spurs = [
  [-12.4,-128.4,17.6,16.7], [-22.8,-120,9.9,13.8],
  [-6.4,-114.3,10.95,9.57], [8.3,-128,17.56,18.38],
  [22.3,-123,9.9,15.82], [4,-140.6,12.2,7.39]
]

export function islandEdge(x, z) {
  let rim = 12.86 - hypot(x-cx,z-cz)
  for (const [px,pz,w,d] of spurs) {
    const edge = min(w,d)*(1-hypot((x-px)/w,(z-pz)/d))
    rim = max(rim,edge) + max(0,3-abs(rim-edge))**2/12
  }
  const ripple = .84*sin(.41*x+.17*z) + .65*cos(.31*x-.52*z)
    + .33*sin(.76*x+.66*z) + .17*cos(1.7*x-.82*z)
  const spit = 8.4 - hypot((abs(x)-18)*1.21, z+109.4)
  return max(rim+ripple,spit) + max(0,3-abs(rim+ripple-spit))**2/12
}

export function islandBed(x, z, edge = islandEdge(x,z), path = pathAt(x,z)) {
  const dx = x-cx, dz = z-cz
  const flank = hypot(dx, dz) - 9.31
  const slope = ease(flank/(6.9+1.37*cos(x*.42)+1.21*sin(z*.37)))
  const ridge = 5.72*exp(-(((x+12)/10)**2+((z+128)/8)**2))
    + 2.7*exp(-(((x+22)/6)**2+((z+119)/8)**2))
    + 2.33*exp(-(((x+5)/7)**2+((z+112)/5)**2))
    + 3.2*exp(-(((x-22)/7)**2+((z+130)/8)**2))
  const folds = .59*sin(.33*x-.162*z) + .34*cos(.57*x+.29*z) + .17*sin(.82*x-z*.74)
  const frost = .047*cos(2.74*x-z*.79) + .039*sin(1.83*z-1.17*x)
  const hill = max(.37, 4.26 + slope*(ridge+folds-3.26)) + frost
  const ribbon = path.distance - path.width
  const verge = ease((ribbon+.37)/.72)
  const bed = path.y - .094 + verge*(.196+frost)
  const bank = min(bed + (hill-bed)*ease((ribbon-.24)/3.58),
    terraceY-.09+3*ease(flank/2.8))
  const shore = .51 + (bank-.51)*ease(edge/3.47)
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
      const steps = dz > 0 && dz < 4.74 && abs(dx) < .92
      return towerSpan(x,z) > 4.23 && !steps
    }
    if (radius < 9.4) return abs(dx*uz-dz*ux) < .76
    const path = pathAt(x,z)
    return path.distance < path.width-.2
  }
  function walkBank(x,z){
    if(z> -102.8)return base.walkBank(x,z)
    return abs(x)<34 && z> -150 && hypot(x-cx,z-cz)>9.6 && islandEdge(x,z)>.72
  }
  return {...base, height, canWalk, walkBank}
}
