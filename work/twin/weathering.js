import {BufferGeometry,Euler,Float32BufferAttribute,Mesh} from 'three'
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js'
import {MeshSurfaceSampler} from 'three/addons/math/MeshSurfaceSampler.js'
import {rgb,seed,vec} from './sculpt.js'

const {abs,cos,max,min,sin} = Math
const clamp = v=>min(1,max(0,v))
const root = rgb(0x302819), fern = rgb(0x586633), straw = rgb(0xd9a058)

// The root follows the sampled face. Short central blades stand up,
// longer ones arch out past the ledge and catch the wind at their tips.
function spray(batch,p,n,size,rng) {
  const hue = fern.clone().lerp(straw,rng()**2)
  const axis = Math.atan2(n.z,n.x)
  const start = p.clone().addScaledVector(n,-.06*size)
  for (let j=-4;j<=4;j++) {
    const a=axis+j*.344+.32*(rng()-.5)
    const outer=abs(j)*.25
    const length=size*(.69+.53*rng())
    const reach=length*(.31+.66*outer)
    const dx=cos(a)*reach,dz=sin(a)*reach
    const x=p.x+.36*dx,y=p.y+length*(.59-.29*outer),z=p.z+.36*dz
    const tip=hue.clone().multiplyScalar(.8+.65*rng())
    const middle=tip.clone().multiplyScalar(.57)
    const k=batch.point(...start.toArray(),root,2.5,0)
    batch.point(x-.094*dz,y,z+.094*dx,middle,2,.35)
    batch.point(x+.094*dz,y,z-.094*dx,middle,3,.35)
    batch.point(p.x+dx,p.y+length*(.96-1.26*outer),p.z+dz,tip,2.5,.79)
    batch.indices.push(k,k+1,k+2,k+1,k+3,k+2)
  }
}

// Only the upward-facing returns of the lowest courses can catch soil.
// Each tower gets its own seed, independent of the monument survey.
export function plinthGrowth(grass,ledges,scale) {
  const rng=seed(Math.round(73697*ledges[0]+85513*ledges[2]))
  if (rng()<.29) return
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(ledges,3))
  const sampler=new MeshSurfaceSampler({geometry}).setRandomGenerator(rng).build()
  const count=1+Math.floor(4*rng())
  for (let i=0;i<count;i++) {
    const p=vec(),n=vec()
    sampler.sample(p,n)
    spray(grass,p,n,(.107+.176*rng())*min(1,scale),rng)
  }
}

// The decalled surface supplies real rain origins. Give broken shelves
// and projecting mortar joints priority over the broad vertical faces.
function runoff(mesh,centre,size,grass,rng,datum) {
  const cliff = mesh.name==='granite'
  const {position,normal,color} = mesh.geometry.attributes
  const vertices = []
  const inBox = new Uint8Array(position.count)
  for (let i=0;i<position.count;i++) {
    if (abs(position.getX(i)-centre.x)>size.x*.5 ||
        abs(position.getY(i)-centre.y)>size.y*.5 ||
        abs(position.getZ(i)-centre.z)>size.z*.5) continue
    inBox[i]=1
    vertices.push(i)
  }
  // Cull distant triangles before projecting a small part of a whole range.
  const faces=mesh.geometry.index.array, local=[]
  for (let i=0;i<faces.length;i+=3) {
    const a=faces[i],b=faces[i+1],c=faces[i+2]
    if (inBox[a] || inBox[b] || inBox[c]) local.push(a,b,c)
  }
  const surface = new BufferGeometry().setIndex(local)
  surface.setAttribute('position',position)
  surface.setAttribute('normal',normal)
  const patch = new DecalGeometry(new Mesh(surface,mesh.material),centre,new Euler(),size)
  const {uv,normal:facing} = patch.attributes
  if (!uv.count) return
  const weights = new Float32Array(uv.count)
  for (let i=0;i<uv.count;i++) {
    const shelf=max(0,facing.getY(i))
    const middle=clamp(1-abs(2*uv.getX(i)-1)**6)
    weights[i]=middle*clamp(uv.getY(i))*(.032+shelf*shelf)
  }
  patch.setAttribute('rain',new Float32BufferAttribute(weights,1))
  const sampler = new MeshSurfaceSampler({geometry:patch})
    .setWeightAttribute('rain').setRandomGenerator(rng).build()
  if (!sampler.distribution.at(-1)) return
  const count=cliff?Math.round(size.x*2.81):48
  const streams=[]
  for (let j=0;j<count;j++) {
    const p=vec(),n=vec()
    sampler.sample(p,n)
    const width=cliff?.59+2.37*rng():.09+.39*rng()
    const fall=cliff?6+18*rng():.57+2.1*rng()
    streams.push({x:p.x,y:p.y,z:p.z,width,fall})
    if (n.y<.19 || rng()>.57) continue
    if (!cliff && (p.y<.32 || abs(p.x)<4.82 || abs(p.z)<1.714)) continue
    p.y-=datum
    spray(grass,p,n,cliff?.31+.52*rng():.061+.086*rng(),rng)
  }

  // Fold the stain into the original colours. No coplanar geometry or
  // depth bias is needed, even after position quantisation and LOD.
  for (const i of vertices) {
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const scale=cliff?1:6
    const bend=.13*sin(.74*y*scale+.31*x)+.051*sin(2.18*y*scale-1.39*x)
    let wet=0,salt=0
    for (const s of streams) {
      if (abs(x-s.x)>1.39*s.width) continue
      const drop=(s.y-y)/s.fall
      if (drop<-.06 || drop>1 || abs(s.z-z)>(cliff?4:.098)) continue
      const d=abs((x-s.x)/s.width+bend+.18*drop)
      const drift=clamp(1-abs(drop-.09))*clamp(1+drop*17)
      wet=max(wet,clamp(1-d)*drift)
      salt=max(salt,clamp(1-abs(d-.81)*4.5)*drift)
    }
    const edge=max(abs(x-centre.x)/size.x,abs(y-centre.y)/size.y,
      cliff?abs(z-centre.z)/size.z:0)
    const fade=clamp(7*(.5-edge))
    const up=normal.getY(i)
    const lip=cliff?1+.31*up-.21*max(0,-up):1-.41*clamp(1-y)
    const value=lip*(1-.54*wet+.29*salt)
    const shade=1-fade+fade*value
    color.setXYZ(i,color.getX(i)*shade*(1-.31*wet*fade),color.getY(i)*shade,
      color.getZ(i)*shade*(1+(cliff?.19:-.47)*wet*fade))
  }
}

export function cliffSeepage(mesh,grass,datum=0) {
  const centre=datum ? vec(-9,datum-3,0) : vec(9,22,-115)
  const size=datum ? vec(113,84,14) : vec(49,52,14)
  runoff(mesh,centre,size,grass,seed(318021),datum)
}

export function bridgeSeepage(mesh,grass) {
  for (const side of [-1,1]) {
    runoff(mesh,vec(0,1.51,side*1.743),vec(23.96,3.16,.188),grass,seed(388+side),0)
  }
}
