import {CatmullRomCurve3} from 'three'
import {rgb, seed, tau, vec} from './sculpt.js'

const {sin, cos, PI, min, max} = Math
const golden = PI * (3 - Math.sqrt(5))
const offset = (p, a, reach, rise) =>
  vec(p.x + reach*cos(a), p.y + rise, p.z + reach*sin(a))
const tint = (c, strength) => c.clone().multiplyScalar(strength)
const olive = rgb(0x505343), spring = rgb(0x858872), tipGreen = rgb(0xb5b59a)
const blush = rgb(0xe1afb1), pearl = rgb(0xf7e2da), carmine = rgb(0xa97476)

// Leaf and blossom UVs carry wind response and a shared shoot phase.
function point(batch, p, color, weight, phase) {
  return batch.point(p.x,p.y,p.z,color,weight,phase)
}

// The seed belongs to the location. Root, crown and shoot streams are
// independent so dropping small branches never changes the main silhouette.
function plant(art, x, y, z, scale, yaw, detail, isWillow) {
  const key = Math.imul(Math.round(x*100),73856093) ^ Math.imul(Math.round(z*100),19349663)
  const rng = seed(key ^ (isWillow ? 3593 : 9803))
  const surfaces = isWillow ? [art.trunk,art.leaf] : [art.trunk,art.leaf,art.pink]
  if (art.drift) surfaces.push(art.drift)
  const starts = surfaces.map(batch=>batch.positions.length)
  const bark = isWillow ? rgb(0x635443) : rgb(0x65423a)
  function limb(points, radii, sides, color = bark) {
    if (isWillow && detail && points.length > 3) {
      const curve = new CatmullRomCurve3(points,false,'catmullrom',.46)
      const line = curve.getPoints((points.length-1)*2)
      const taper = line.map((_,i)=>i%2 ? (radii[(i-1)/2]+radii[(i+1)/2])*.5 : radii[i/2])
      art.trunk.tube(line,taper,color,sides)
      return
    }
    art.trunk.tube(points,radii,color,sides)
  }
  const lean = isWillow ? .82 + .34*rng() : .77 + .88*rng()
  const twist = rng() < .5 ? -1 : 1
  const height = isWillow ? 1 : .48 + .16*rng()
  const girth = (isWillow ? 1 : .61) * (.9+.18*rng())
  const knots = [
    [0,-.28,0,.59], [.03,.12,.01,.49], [-.09,.52,.08,.38],
    [-.34,1.11,.05,.34], [-.49,1.59,-.06,.315], [-.48,1.97,-.16,.34],
    [-.73,2.37,-.13,.263], [-1.08,2.83,.04,.241], [-1.18,3.26,.13,.207],
    [-1.06,3.74,.17,.161], [-1.13,4.16,.08,.084]
  ]
  const sweep = (rng()-.5)*.27
  const stem = knots.map(([u,h,v]) =>
    vec(u*lean*height, h*height, (v*twist+h*sweep)*height))
  const rings = detail === 0 && !art.orchard ? [0,3,5,7,10] : knots.map((_,i)=>i)
  limb(rings.map(i=>stem[i]), rings.map(i=>girth*knots[i][3]), art.orchard ? 8 : [4,6,13][detail])

  const roots = [0,4,7][detail]
  for (let i=0; i<roots; i++) {
    const a = i*tau/roots + rng()*.6
    const reach = (.85+.62*rng())*girth
    const heel = offset(stem[1],a,reach*.39,.065)
    const end = offset(stem[1],a-.3,reach,-.26)
    if (detail === 2) {
      const knee = offset(stem[1],a-.11,reach*.67,-.06)
      limb([stem[3],heel,knee,end],[.17,.196,.102,.025].map(r=>r*girth),6)
      // Buttress ridges twist around the older wood and merge into the crotch.
      const ridge = [2,3,4,5].map(j=>
        offset(stem[j],a+.16*twist*(j-1),knots[j][3]*girth*.89,0))
      limb([heel,...ridge],[.12,.12,.084,.062,.011].map(r=>r*girth),5,tint(bark,.88+.24*rng()))
    } else {
      limb([stem[2],heel,end],[.18,.16,.02].map(r=>r*girth),4)
    }
  }
  const tree = {art,key,stem,limb,detail,girth,twist,isWillow}
  crown(tree,isWillow ? willowShoots : peachShoots)
  // Turn the complete local rings, including their bark seam, into world space.
  const c = scale*cos(yaw), s = scale*sin(yaw)
  surfaces.forEach(({positions},j)=>{
    for (let i=starts[j]; i<positions.length; i+=3) {
      const u = positions[i], v = positions[i+2]
      positions[i] = x+c*u+s*v
      positions[i+1] = y+scale*positions[i+1]
      positions[i+2] = z+c*v-s*u
    }
  })
}

// Start the oldest sweep low over the lake. Successive forks turn around
// the stem, with shorter, more upright leaders closing the top of the tree.
function crown(tree, shoots) {
  const {key,stem,limb,detail,twist,girth,isWillow} = tree
  const anchors = [5,6,6,7,8,8,9,10]
  for (let i=0; i<anchors.length; i++) {
    const branchKey = key ^ Math.imul(i+1,2654435761)
    const rng = seed(branchKey)
    const root = stem[anchors[i]]
    const a = PI + twist*i*golden + .52*(rng()-.5)
    const spread = isWillow ? .96 : (i === 0 ? 1.14 : .79)
    const reach = (i === 7 ? .64 : 2.35-.12*i+.54*rng()) * spread
    const rise = (1.51+.064*i+.62*rng()) * (isWillow ? 1 : .51)
    const elbow = (rng()-.5)*.86
    const path = [root,
      offset(root,a+elbow,reach*.21,rise*.36),
      offset(root,a+elbow*.77,reach*.43,rise*.53),
      offset(root,a-elbow*.3,reach*.66,rise*.62),
      offset(root,a-elbow*.38,reach*.84,rise*.91),
      offset(root,a,reach,rise)]
    const radius = girth*(.182-.014*i)
    const rings = detail === 0 ? (tree.art.orchard ? [0,2,3,4,5] : [0,2,5]) : [0,1,2,3,4,5]
    const taper = [1,.84,.7,.53,.32,.12]
    const bough = rings.map(j=>path[j])
    const widths = rings.map(j=>radius*taper[j])
    limb(bough,widths,tree.art.orchard ? 5 : [3,5,7][detail])
    if (tree.art.drift) branchSnow(tree.art.drift,bough,widths,rng)
    shoots(tree, path, a, branchKey)
  }
}

// Follow the crown of the wooden limb in its local frame. The rim
// enters the wood where an upright section can no longer carry snow.
export function branchSnow(drift, path, widths, rng) {
  const white = rgb(0xf8f8fa)
  const shade = rgb(0xb0bdce)
  for (let i=0; i<path.length; i++) {
    const along = path[min(i+1,path.length-1)].clone().sub(path[max(i-1,0)]).normalize()
    const normal = vec(0,1,0).addScaledVector(along,-along.y)
    const support = normal.length()
    normal.normalize()
    const cross = along.clone().cross(normal)
    const cap = min(.113,widths[i]*1.15) * support * (.68+.52*rng())
    for (const u of [-1,-.58,.05,.59,1]) {
      const depth = cap*(1-u**4) - .013
      const angle = u*(.71+.49*support) + .16*(rng()-.5)
      const d = widths[i]+depth
      const q = path[i].clone().addScaledVector(normal,d*cos(angle)).addScaledVector(cross,d*sin(angle))
      const p = drift.point(q.x,q.y,q.z,Math.abs(u)===1 ? shade : white,depth,.014)
      if (i && u>-1) drift.quad(p-6,p-1,p,p-5)
    }
  }
}

// Four points, two slightly folded faces. The blade grows directly from
// the centreline, sharing its wind response even when the stem bends.
function blade(tree, p, a, span, drop, width, color, weight, phase) {
  const {art} = tree
  const mid = offset(p,a,span*.55,drop*.34)
  const tip = offset(p,a+.12,span,drop)
  const left = offset(mid,a+PI*.5,width*.5,width*.23)
  const right = offset(mid,a-PI*.5,width*.5,-width*.15)
  const root = point(art.leaf,p,tint(color,.74),weight,phase)
  point(art.leaf,left,color,weight,phase)
  point(art.leaf,tip,tint(color,1.17),weight+.025,phase)
  point(art.leaf,right,color,weight,phase)
  art.leaf.quad(root,root+1,root+2,root+3)
}

// A pendant is a tapering, triangular live stem, curved out from the
// bough before gravity takes over. Long tips move more than short ones.
function pendant(tree, start, angle, reach, length, rng) {
  const {detail,art} = tree
  const segments = [3,6,8][detail]
  const radius = [.036,.012,.009][detail]*(.79+.34*rng())
  const phase = rng()
  const sway = .06+.12*rng()
  const shoulder = .12 + .19*rng()
  const foliage = olive.clone().lerp(spring,.24+.7*rng())
  const twig = foliage.clone().lerp(rgb(0x75624f),.52)
  const nodes = []
  const flex = t => min(.95,length*.25)*t**1.6
  for (let i=0; i<=segments; i++) {
    const t = i/segments
    const bow = reach*(1-(1-t)**3.25)
    const h = shoulder*4*t*(1-t)-length*t**1.55
    const p = offset(start,angle,bow,h)
    p.x -= t*sway
    p.z += .078*t*sin(phase*tau+t*3.7)
    nodes.push(p)
  }
  for (let i=0; i<segments; i++) {
    const t = i/segments
    const r = radius*(1-.86*t)
    const forward = nodes[i+1].clone().sub(nodes[max(0,i-1)]).normalize()
    const side = vec(-sin(angle),0,cos(angle))
    const normal = forward.clone().cross(side).normalize()
    const base = art.leaf.positions.length/3
    for (let j=0; j<3; j++) {
      const a = tau*j/3
      const q = nodes[i].clone().addScaledVector(side,r*cos(a)).addScaledVector(normal,r*sin(a))
      point(art.leaf,q,twig,flex(t),phase)
      if (i) {
        const id = base+j, next = base+(j+1)%3
        art.leaf.quad(id-3,next-3,next,id)
      }
    }
  }
  // Finish on a single point: the final ring would collapse when the map
  // packs its positions into 16 bits across the full length of the causeway.
  const tip = point(art.leaf,nodes[segments],twig,flex(1),phase)
  art.leaf.indices.push(tip-3,tip-2,tip, tip-2,tip-1,tip, tip-1,tip-3,tip)
  const count = [7,12,23][detail]
  for (let i=0; i<count; i++) {
    const t = ((i+.86*rng())/count)**1.24
    const k = Math.floor(segments*t)
    const fraction = t*segments-k
    const p = nodes[k].clone().lerp(nodes[k+1],fraction)
    const weight = flex(k/segments)*(1-fraction)+flex((k+1)/segments)*fraction
    const a = angle + i*golden + .63*rng()
    const len = [.59,.34,.25][detail]*(.79+.43*rng())*(1-.24*t)
    const width = [.161,.049,.04][detail]*(.74+.43*rng())
    const color = foliage.clone().lerp(tipGreen,.24*t+.27*rng())
    blade(tree,p,a,len*(.42+.29*rng()-.21*t),-len*(.24+.73*t+.23*rng()),width,color,weight,phase)
  }
}

function willowShoots(tree, path, a, key) {
  const {detail,limb} = tree
  const forks = [1,2,3][detail]
  const strands = [5,7,10][detail]
  for (let i=0; i<forks; i++) {
    const rng = seed(key ^ Math.imul(73131,i+1))
    const b = a + [1.02,-.89,.1][i] + .33*(rng()-.5)
    let branch
    if (detail) {
      const start = path[[4,5,3][i]]
      const reach = .57+.47*rng()
      const rise = .16+.51*rng()
      branch = [offset(start,b+.22,reach*.48,rise*.85),offset(start,b,reach,rise)]
      limb([start,...branch],[.041,.024,.007],detail===2 ? 4 : 3)
    } else {
      branch = [path[2].clone().lerp(path[5],.78),path[5]]
    }
    for (let j=0; j<strands; j++) {
      const start = branch[j%2]
      const angle = (detail ? b : a) + (j/strands-.45)*3.9+.42*rng()
      const reach = (detail ? .31 : 1.08) + rng()*.54
      const deep = start.x < -1.5 && j%3 === 0
      const length = deep ? start.y-.06-rng()*.57 : min(start.y-.21,2.76+3.46*rng())
      pendant(tree,start,angle,reach,length,rng)
    }
  }
}

export function willow(art,x,y,z,scale=1,yaw=0,detail=2) {
  plant(art,x,y,z,scale,yaw,detail,true)
}

// Lobed, cupped corollas. Neighbouring flowers face different directions
// around the shoot, so a bloom has both a bright rim and a rose throat.
function blossom(tree, p, angle, radius, color, phase, rng) {
  const {art,detail} = tree
  const facing = .1 + 2*rng()
  const normal = vec(cos(angle)*sin(facing),cos(facing),sin(angle)*sin(facing))
  const side = vec(-sin(angle),0,cos(angle))
  const up = normal.clone().cross(side)
  const turns = [5,10,15][detail]
  const rotate = rng()*tau
  const center = carmine.clone().lerp(color,detail===2 ? .07 : .36)
  const id = point(art.pink,p,center,.028,phase)
  for (let j=0; j<turns; j++) {
    const a = rotate+j*tau/turns
    const notch = detail>0 && j%(turns/5)===0
    const lobe = j%2 ? .896 : 1
    const r = radius*(notch ? .549 : lobe)*(.94+.12*rng())
    const q = p.clone().addScaledVector(side,r*cos(a)).addScaledVector(up,r*sin(a))
    q.addScaledVector(normal,r*(notch ? .23 : .27+.23*rng()))
    const rim = notch ? color : color.clone().lerp(pearl,.38*rng())
    point(art.pink,q,rim,.037,phase)
    art.pink.indices.push(id,id+j+1,id+1+(j+1)%turns)
  }
}

function bud(pink, p, a, phase) {
  const id = point(pink,p,carmine,.028,phase)
  const mid = offset(p,a,.019,.039)
  for (let i=0; i<4; i++) {
    point(pink,offset(mid,a+i*PI*.5,.035,0),blush,.032,phase)
    const j = id+1+i, k = id+1+(i+1)%4
    pink.indices.push(id,j,k,id+5,k,j)
  }
  point(pink,offset(p,a,.031,.085),pearl,.037,phase)
}

function floweringShoot(tree, start, angle, rng) {
  const {detail,limb} = tree
  const phase = rng()
  const length = [.94,.55,.44][detail]*(.68+.63*rng())
  const lift = length*(1.29*rng()-.14)
  const elbow = offset(start,angle-.26,length*.51,lift*.36)
  const tip = offset(start,angle,length,lift)
  if (detail===2) limb([start,elbow,tip],[.016,.01,.003],3,rgb(0x814436))
  else limb([start,tip],[.027,.007],3)
  const count = [3,4,9][detail]
  const tone = blush.clone().lerp(pearl,.12+.66*rng())
  for (let j=0; j<count; j++) {
    const t = .06+.94*(j+.87*rng())/count
    const p = start.clone().lerp(tip,t)
    if (detail===2) {
      if (t<.5) p.copy(start).lerp(elbow,2*t)
      else p.copy(elbow).lerp(tip,2*t-1)
    }
    const a = angle+j*golden+phase*tau
    const radius = [.173,.087,.06][detail]*(.71+.5*rng())
    const color = tone.clone().lerp(rng()<.4 ? blush : pearl,rng()*.63)
    blossom(tree,p,a,radius,color,phase,rng)
    if (detail && j%(detail===2 ? 3 : 6)===0) {
      const green = olive.clone().lerp(spring,.45*rng())
      blade(tree,p,a+PI,.13+.1*rng(),.24*rng()-.07,.064,green,.027,phase)
    }
  }
  if (detail===2) bud(tree.art.pink,tip,angle,phase)
}

function peachShoots(tree, path, a, key) {
  const {detail,limb} = tree
  const forks = [1,3,4][detail]
  const sprays = detail===1 ? 2 : 3
  for (let i=0; i<forks; i++) {
    const rng = seed(key ^ Math.imul(197321,i+1))
    const start = path[[5,4,3,2][i]]
    const b = a + [.09,-1.17,1.12,-.72][i]+.57*(rng()-.5)
    const reach = .42+.35*rng()
    const rise = .12+.46*rng()
    const elbow = offset(start,b+.26,reach*.46,rise*.29)
    const end = offset(start,b,reach,rise)
    if (detail) limb([start,elbow,end],[.036,.021,.009],detail===2 ? 4 : 3)
    for (let j=0; j<sprays; j++) {
      const origin = detail ? (j===1 ? elbow : end) : start
      const angle = b+(j-.79)*1.23+.32*rng()
      floweringShoot(tree,origin,angle,rng)
    }
  }
}

export function peach(art,x,y,z,scale=1,yaw=0,detail=2) {
  plant(art,x,y,z,scale,yaw,detail,false)
}
