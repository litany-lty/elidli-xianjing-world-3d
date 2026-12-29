import {CatmullRomCurve3} from 'three'
import {rgb, seed, tau, vec} from './sculpt.js'

const {cos, sin, PI} = Math
const golden = PI * (3 - Math.sqrt(5))
const offset = (p, angle, reach, rise) =>
  vec(p.x + reach*cos(angle), p.y + rise, p.z + reach*sin(angle))
const tint = (color, value) => color.clone().multiplyScalar(value)
const halfStep = (radii,i) => (radii[Math.floor(i/2)] + radii[Math.ceil(i/2)])*.5

function bough(wood,path,radii,bark,sides) {
  // Round each corner between the two neighbouring span midpoints.
  // Small forks must start on the rounded line, not its control polygon.
  const line = [path[0]]
  for (let i=1; i<path.length-1; i++) {
    const p = path[i].clone().multiplyScalar(.69)
    p.addScaledVector(path[i-1],.155).addScaledVector(path[i+1],.155)
    line.push(path[i-1].clone().lerp(path[i],.5),p)
  }
  line.push(path.at(-2).clone().lerp(path.at(-1),.5),path.at(-1))
  wood.tube(line,line.map((_,i)=>halfStep(radii,i)),bark,sides)
  return line.filter((_,i)=>i%2===0)
}

// Keep the furrows running through the bends. Only the old wood needs
// fluted cross sections, the smaller boughs can use the shared tube mesh.
function bole(wood, knots, radii, bark, rng, sides) {
  const curve = new CatmullRomCurve3(knots)
  const divisions = 2*(knots.length-1)
  const phase = rng()*tau
  const twist = rng() < .5 ? -1 : 1
  const groove = rgb(0x2c211e), worn = rgb(0x987c5c)
  let side = vec(0,0,1)
  for (let i=0; i<=divisions; i++) {
    const t = i/divisions
    const p = curve.getPoint(t)
    const tangent = curve.getTangent(t)
    const across = tangent.clone().cross(side).normalize()
    side = across.clone().cross(tangent).normalize()
    const radius = halfStep(radii,i)
    for (let j=0; j<sides; j++) {
      const a = tau*j/sides
      const turn = a + twist*(1.38*t + .097*sin(a*3 + 8*t + phase))
      const out = side.clone().multiplyScalar(cos(turn)).addScaledVector(across,sin(turn))
      const flute = sin(3*a + phase + t*4)
      const ridge = j%2 ? .83+.21*rng() : .37*rng()
      const r = radius*(.79+.11*flute+.33*ridge)
      const q = p.clone().addScaledVector(out,r)
      const shade = groove.clone().lerp(bark,ridge).lerp(worn,.26*ridge*(1+flute))
      const id = wood.point(q.x,q.y,q.z,shade,j/sides,t*3)
      if (i) {
        const next = j===sides-1 ? id-sides+1 : id+1
        wood.quad(id-sides,next-sides,next,id)
      }
    }
  }
  for (let i=0; i<6; i++) {
    const a = tau*(i+.46*rng())/6
    const r = radii[1]*(.73+.54*rng())
    const heel = offset(knots[1],a,1.22*r,.032)
    const bend = offset(knots[1],a+.31*twist,2.07*r,-.105)
    const toe = offset(knots[1],a+.14*twist,3.17*r,-.4)
    wood.tube([knots[2],heel,bend,toe],[.38*r,.43*r,.215*r,.057*r],bark,5)
  }
}

// Each of the four species has a different branching silhouette. Root the
// seam in the twig, with both wings of the spray curled away from the rib.
function spray(batch,base,a,pitch,roll,width,height,color,species,compact=false) {
  const axis = vec(cos(a)*cos(pitch),sin(pitch),sin(a)*cos(pitch))
  const edge = vec(-sin(a),0,cos(a)).applyAxisAngle(axis,roll).multiplyScalar(width*.5)
  const fold = edge.clone().cross(axis)
  const u = species%2*.5+.25, v = species<2 ? .5 : 0
  const du = roll<0 ? -.248 : .248
  const shade = tint(color,.31)
  const step = compact ? 2 : 1
  for(let j=-1;j<=1;j+=step){
    const side = base.clone().addScaledVector(edge,j)
    const foot = side.clone().addScaledVector(axis,-.08*height)
    const tip = side.addScaledVector(axis,.92*height)
    const bend = compact ? .29*j : .38*Math.abs(j)
    foot.addScaledVector(fold,.12*bend)
    tip.addScaledVector(fold,-bend)
    const id=batch.point(foot.x,foot.y,foot.z,shade,u+j*du,v+.002)
    batch.point(tip.x,tip.y,tip.z,j?tint(color,.86+.12*j):color,u+j*du,v+.498)
    if(j>-1)batch.quad(id-2,id,id+1,id-1)
  }
  return base.clone().addScaledVector(axis,.59*height)
}

// A fan of current year's growth, dispersed along last year's branches.
// Keep the short, sun-seeking buds above the flatter older sprays.
function pinePad({trunk, needles}, elbow, tip, angle, size, bark, rng) {
  const shade = rgb(0x42695a).lerp(rgb(0x87a159),rng()*.76)
  for (let j=-1; j<=1; j++) {
    const shoot = tip.clone()
    const start = elbow.clone()
    let heading=angle
    if (j) {
      const side = angle+j*(1.24+.56*rng())
      heading=side
      shoot.copy(offset(tip,side,size*(.19+.26*rng()),size*(.17*rng()-.14)))
      start.lerp(tip,.08+.61*rng())
      trunk.tube([start,shoot],[.012,.003],bark,3)
    }
    const scale = size*(.78+.32*rng())
    for (let i=0; i<8; i++) {
      const top=i===4 || i===6
      const pitch = (top ? .84 : .14)+.54*rng()
      const width = scale*(.62+.46*rng())*(top ? .69 : 1)
      const color = tint(shade,1.04+.71*rng()+.55*pitch)
      const roll = 1.07*(rng()-.5)
      const height = width*(.65+.28*rng())
      // Keep the old branch sequence for the next limb.
      if(i>=(j ? 6 : 7))continue
      const base=start.clone().lerp(shoot,Math.min(1,.27+.145*i))
      const a = heading+1.44*sin(1.92*i)+roll*.61
      spray(needles,base,a,pitch,roll,width,height,color,0)
    }
  }
}

function oldPine(art,rng) {
  const bark = rgb(0x69503b)
  const lean = .59+.78*rng()
  const turn = rng()<.5 ? -1 : 1
  const sweep = rng()-.5
  const curl = rng()-.5
  const knots = [
    [0,-.28,0],[0,.17,0],[-.09,.67,.04],[.11,1.19,.14],
    [.49,1.64,.07],[.73,2.05,-.09],[.67,2.42,-.19],
    [.44,2.78,-.14],[.52,3.09,.07],[1.02,3.41,.095],
    [1.32,3.76,-.04],[1.23,4.09,-.15],[.97,4.42,.04],
    [1.09,4.64,.14],[1.34,4.76,.09]
  ].map(([u,h,v])=>vec(u*lean+curl*.12*h*sin(2.5*h),h,turn*v+sweep*h*.31))
  const radii = [.49,.395,.314,.287,.256,.237,.216,.19,.164,.14,.124,.105,.084,.069,.059]
  bole(art.trunk,knots,radii,bark,rng,14)

  // The long lower arm reaches over the drop. The counterweight and
  // the rear forks have different elevations to leave windows of sky.
  const boughs = [
    [5,.04,2.97,.26,4],[6,-1.24,1.46,.31,3],[8,3.17,2.02,.32,4],
    [9,1.67,1.38,.12,3],[10,-.25,1.87,.19,4],[11,2.72,1.59,.31,3],
    [12,-1.96,1.35,.18,3],[14,.19,.83,.125,3]
  ]
  for (const [joint,bearing,length,rise,count] of boughs) {
    const root = knots[joint]
    const a = bearing*turn+.44*(rng()-.5)
    const reach = length*(.82+.31*rng())
    const lift = rise+.26*(rng()-.5)
    const bend = .71*(rng()-.5)
    const dip = (.064+.16*rng())*Math.sqrt(.52*reach)
    const path = [root,
      offset(root,a+bend,reach*.17,lift*.23+.057),
      offset(root,a+bend*.62,reach*.45,lift*.26-dip),
      offset(root,a-bend*.21,reach*.68,lift*.53-dip*.66),
      offset(root,a-bend*.43,reach*.86,lift*.64),
      offset(root,a,reach,lift)]
    const thickness = radii[joint]*.69
    const taper = [1,.85,.61,.45,.25,.13].map(r=>r*thickness)
    const joints = bough(art.trunk,path,taper,bark,count===4 ? 6 : 5)
    for (let k=0; k<count; k++) {
      const index = joints.length-count+k
      const start = joints[index]
      const side = k%2 ? turn : -turn
      const angle = a + (k===count-1 ? .32 : 1.33)*side + .54*(rng()-.5)
      const width = .23+.49*rng()
      const elbow = offset(start,angle+side*.24,width*.69,.065)
      const tip = offset(start,angle,width,.111+.19*rng())
      const base = Math.min(.041,taper[index])
      art.trunk.tube([start,elbow,tip],[base,base*.64,.004],bark,4)
      pinePad(art,elbow,tip,angle,.64+.38*rng(),bark,rng)
    }
    // Broken twigs on the bare underside of the windward limbs.
    if (count===4) {
      const spur = offset(joints[1],a+1.05,.42,-.13)
      const tip = offset(spur,a+.71,.32,.03)
      art.trunk.tube([joints[1],spur,tip],[.049,.029,.005],bark,4)
      art.trunk.tube([spur,offset(spur,a+1.6,.21,.14)],[.018,.003],bark,3)
    }
  }
}

// The split ginkgo fan and the maple's five points fold along the midrib.
const maple = [[-.82,.26],[-.42,.36],[-.68,.81],[-.18,.57],[0,1.15],
  [.17,.59],[.69,.86],[.39,.33],[.89,.24]]
const ginkgo = [[-.79,.64],[-.51,1.03],[0,.75],[.49,1.01],[.81,.68]]
function leaf(batch, base, angle, length, tilt, color, outline) {
  const axis = vec(cos(angle)*cos(tilt),sin(tilt),sin(angle)*cos(tilt))
  const side = vec(-sin(angle),0,cos(angle))
  const stem = batch.point(base.x,base.y,base.z,tint(color,.42))
  for (const [i,[u,v]] of outline.entries()) {
    const p = base.clone().addScaledVector(axis,v*length).addScaledVector(side,u*length)
    p.y += (.18*Math.abs(u)-.07*v)*length
    const id = batch.point(p.x,p.y,p.z,tint(color,.91+.29*u+.13*v))
    if (i) batch.indices.push(stem,id-1,id)
  }
}

function autumnSpray({needles,dryGrass}, elbow, tip, scale, red, rng) {
  const dark = rgb(red ? 0x9c2622 : 0xca7516)
  const light = rgb(red ? 0xff7629 : 0xffdf64)
  const species=red?2:3
  const phase = rng()*tau
  for (let i=0; i<7; i++) {
    const a = phase+i*golden
    const pitch = -.35+1.58*rng()
    const size = scale*(.35+.24*rng())
    const shade = dark.clone().lerp(light,.28+.36*pitch)
    const start=elbow.clone().lerp(tip,.19+.135*i)
    const joint = spray(needles,start,a,pitch,1.9*(rng()-.5),size,size,tint(shade,2.08),species)
    for (const side of [-1,1]) {
      const angle = a+side*(.42+.76*rng())
      const lift = pitch+side*.47*(.4+rng())
      const width = scale*(.23+.24*rng())
      const color = dark.clone().lerp(light,.31+.27*pitch+.29*rng())
      const p = spray(needles,joint,angle,lift,2.26*(rng()-.5),width,width*1.08,tint(color,2.47),species)
      if (i<6 && (side>0 || !red)) {
        leaf(dryGrass,p,angle,.034+.043*rng(),lift-.35,color,red ? maple : ginkgo)
      }
    }
  }
}

function autumnCrown(art,rng,red) {
  const bark = rgb(red ? 0x63463b : 0x695746)
  const tilt = (rng()-.5)*(red ? 1.38 : .61)
  const drift = (rng()-.5)*.92
  const knots = [-.24,.17,.68,1.29,1.94,2.56,3.24,3.91,4.24].map(h=>{
    const t = h/4.24
    const bend = red ? .17 : .065
    return vec(tilt*t+bend*sin(3*h),h,drift*t+bend*sin(4*h))
  })
  const radii = [.38,.31,.235,.216,.181,.147,.11,.084,.018]
  bole(art.trunk,knots,radii,bark,rng,10)
  const phase = rng()*tau
  for (let i=0; i<9; i++) {
    const t = i/8
    const joint = i===8 ? 8 : 3+Math.floor(i*.5)
    const root = knots[joint]
    const a = phase+i*golden+.4*(rng()-.5)
    const reach = (red ? 1.68-1.18*t*t : 1.39-1.14*t)*(.87+.29*rng())
    const rise = 2.43+1.95*t+.18*rng()-root.y
    const bend = .72*(rng()-.5)
    const path = [root,
      offset(root,a+bend,reach*.22,rise*.36),
      offset(root,a+bend*.52,reach*.55,rise*.49),
      offset(root,a-bend*.27,reach*.81,rise*.84),
      offset(root,a,reach,rise)]
    const r = Math.min(.124-.069*t,radii[joint])
    const joints = bough(art.trunk,path,[r,.77*r,.49*r,.29*r,.009],bark,5)
    for (const [node,j] of [[2,-1],[3,1],[4,0]]) {
      const start = joints[node]
      const angle = a+j*(.93+.54*rng())
      const length = (red ? .38 : .265)+.29*rng()
      const lift = .23+.32*rng()
      const tip = offset(start,angle,length,lift)
      const elbow = offset(start,angle+j*.32,length*.58,lift*.46)
      const width = j===0 ? .01 : Math.min(.036,.42*r)
      art.trunk.tube([start,elbow,tip],[width,.62*width,.004],bark,3)
      autumnSpray(art,elbow,tip,.95+.33*rng(),red,rng)
    }
  }
}

// A local height field for open sky and another looking back towards the
// west sun. Plot spray centres, then allow light through gaps in each tier.
function canopyLight({positions,colors},start,x,y,z,size){
  const sky=new Float32Array(64*64).fill(-10)
  const sun=new Float32Array(64*64).fill(-10)
  const address=u=>Math.max(1,Math.min(62,Math.floor(32+u*4.5)))
  const cell=(u,v)=>address(u)+64*address(v)
  const stamp=(field,id,value)=>{
    for(let j=-1;j<=1;j++){
      for(let i=-1;i<=1;i++){
        const k=id+64*j+i
        field[k]=Math.max(field[k],value-.079*(i*i+j*j))
      }
    }
  }
  // Each folded spray has six vertices, with the central rib at 2 and 3.
  for(let i=start+6;i<positions.length;i+=18){
    const u=((positions[i]+positions[i+3])*.5-x)/size
    const h=((positions[i+1]+positions[i+4])*.5-y)/size
    const v=((positions[i+2]+positions[i+5])*.5-z)/size
    const west=-.898*u-.44*v
    stamp(sky,cell(u,v),h)
    stamp(sun,cell(.44*u-.898*v,.915*h-.404*west),.915*west+.404*h)
  }
  for(let i=start;i<positions.length;i+=3){
    const u=(positions[i]-x)/size,h=(positions[i+1]-y)/size,v=(positions[i+2]-z)/size
    const west=-.898*u-.44*v
    const cover=sky[cell(u,v)]-h
    const depth=sun[cell(.44*u-.898*v,.915*h-.404*west)]-.915*west-.404*h
    const ambient=.63+.37*Math.exp(-1.7*Math.max(0,cover))
    const direct=Math.exp(-3.1*Math.max(0,depth))
    colors[i]*=ambient*(.72+.73*direct)
    colors[i+1]*=ambient*(.85+.34*direct)
    colors[i+2]*=ambient*(1.04-.11*direct)
  }
}

// Turn the complete local tree, including bark ridges and leaf folds,
// into the same world-space surfaces as the rest of the mountain.
function plant(art,x,y,z,size,yaw,variation,pine) {
  const rng = seed(Math.imul(variation,0x9e3779b1)^0x33195)
  const surfaces = [art.trunk,art.needles,art.dryGrass]
  const starts = surfaces.map(surface=>surface.positions.length)
  if (pine) oldPine(art,rng)
  else autumnCrown(art,rng,Boolean(variation&1))
  const c = size*cos(yaw), s = size*sin(yaw)
  surfaces.forEach(({positions},j)=>{
    for (let i=starts[j]; i<positions.length; i+=3) {
      const u = positions[i], v = positions[i+2]
      positions[i] = x+c*u+s*v
      positions[i+1] = y+size*positions[i+1]
      positions[i+2] = z+c*v-s*u
    }
  })
  if(!pine){
    // Release a handful of leaves from actual outer twigs on each landmark
    // tree. Their private seed never changes the next tree on the route.
    const fall=seed(variation*28417)
    const branches=art.needles.positions
    for(let i=0;i<13;i++){
      const sprays=(branches.length-starts[1])/18
      const tip=starts[1]+18*Math.floor(fall()*sprays)+9
      const [u,h,v]=branches.slice(tip,tip+3)
      art.autumn??=[]
      art.autumn.push([u,h,v,variation&1])
    }
  }
  canopyLight(art.needles,starts[1],x,y,z,size)
  art.trunks.push([x,z,size*(pine ? .44 : .34)])
}

export function mountainPine(art,x,y,z,size,yaw,variation) {
  plant(art,x,y,z,size,yaw,variation,true)
}

export function autumnTree(art,x,y,z,size,yaw,variation) {
  plant(art,x,y,z,size,yaw,variation,false)
}

// At the forest edge the eye can pass between limbs and look down through
// the crown. Give these trees a shared, tapered stem and staggered tiers.
// Their local seed leaves the trail, rocks and collision survey independent.
export function groveTree({trunk,needles},x,y,z,size,heading,warm,slender){
  const rng=seed(Math.floor(heading*761351))
  const height=size*.81
  const bark=rgb(0x63513e)
  const species=warm ? (rng()<.59?2:3) : (slender?1:0)
  const bush=warm?rgb(species===2?0xd9551f:0xf3b437):
    rgb(0x436556).lerp(rgb(0x9caa5c),rng()*.68)
  const drift=rng()*.115
  const base=vec(x,y,z)
  const spine=[offset(base,heading,0,-.12*height)]
  for(let i=0;i<5;i++){
    const h=.26+.148*i
    const bend=h*drift+.036*sin(1.72*i)
    spine.push(offset(base,heading+.51*sin(i),height*bend,height*h))
  }
  trunk.tube(spine,[.049,.035,.027,.02,.012,.004].map(r=>r*height),bark,5)
  const tiers=slender?9:8
  for(let i=0;i<tiers;i++){
    const top=i===tiers-1
    const t=i/(tiers-1)
    const root=spine[top?5:1+Math.floor(.5*i)]
    const a=heading+i*golden+.84*(rng()-.5)
    const radius=slender ? .26 : .371
    const reach=height*(top ? .036 : radius)*(1-.47*t*t)*(.82+.39*rng())
    const lift=height*((warm ? .19 : .082)+.082*rng()-.068*t)
    const elbow=offset(root,a+.63*(rng()-.5),reach*.51,lift*.24)
    const tip=offset(root,a,reach,lift)
    trunk.tube([root,elbow,tip],[.016*height*(1-.66*t),.008*height,.009],bark,3)
    const spread=height*(slender ? .24 : .32)*(.76+.51*rng())
    const exposure=.89+.45*t+.28*rng()-.26*cos(a-.45)
    for(let k=0;k<7;k++){
      const joint=elbow.clone().lerp(tip,k/6)
      const dir=a+sin(k*2.06)*1.72+.61*(rng()-.5)
      const pitch=(warm ? .27 : .12)+.61*rng()+((k===3||top) ? .36 : 0)
      const width=spread*(.65+.46*rng())
      const amount=exposure*(.78+.44*rng()+.36*pitch)
      spray(needles,joint,dir,pitch,1.34*(rng()-.5),width,width*(slender ? .97 : .74),
        tint(bush,amount),species,true)
    }
  }
}
