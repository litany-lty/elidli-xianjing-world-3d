import {grounded} from './grounded.js'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {Surface,rgb,seed} from './sculpt.js'
import {reachBed,trailAt} from './reach-ground.js'
import {headwall} from './icefall.js'

const {min,max,abs,hypot,sin,cos}=Math
const clamp=x=>max(0,min(1,x))
const stone=new SimplexNoise({random:seed(80419)})

// Each line describes a ridge at its crown: x, z, height, two radii,
// bearing and the horizontal drift per metre of descent. The western
// range fans out from a steep fault. The eastern one folds back in steps.
const west=[
  [-17.5,-191.3,31.6,5.4,3.1,-.91,-.52,.23],
  [-13.9,-191.7,34.5,2.26,1.21,-.94,-.44,.31],
  [-14.4,-190.4,33.6,1.33,.93,-.87,-.76,.47],
  [-12.8,-191.8,33.1,1.46,2.1,.49,-.14,.4],
  [-18.6,-189.1,29.7,2.74,1.64,-.44,-.37,.44],
  [-23.5,-186.3,26.9,4.2,2.33,-.76,-.34,.16],
  [-18.7,-184.5,25.2,4.9,1.77,-.9,-.37,.34],
  [-13.1,-185.6,24.4,3.02,1.28,-.45,-.43,.41],
  [-10.3,-186.8,28.1,1.12,1.52,.46,-.36,.35],
  [-9.8,-185.1,25.3,1.78,1.4,-.31,-.42,.36],
  [-11.2,-181.2,18.4,3.17,2.2,-.74,-.71,.57],
  [-6.9,-183.5,22.6,2.21,1.57,.12,-.21,.33],
  [-5.4,-180.9,20.7,1.82,1.5,-.98,-.11,.29],
  [-6.9,-179.6,16.3,2.88,1.79,-.82,-.31,.41],
  [-3.8,-183.6,17.5,1.64,1.17,.32,-.3,.34],
  [-3.7,-181.7,15.8,1.29,1.53,-.28,-.36,.43],
  [-4.3,-177.7,12.4,2.21,1.17,-.75,.02,.3],
  [-4.3,-183.1,26.8,1.74,1.83,.6,-.26,.11],
  [-4.23,-185.3,29.7,1.67,1.32,-.87,-.14,.12],
  [-.51,-188.17,28.64,1.46,1.31,.15,.14,-.23],
  [-28,-183,23.6,5.2,2.35,-.67,-.22,.24],
  [-32,-180,21.8,3.1,3,.08,-.24,.17],
  [-39,-172,14.3,3.5,2.1,-.6,-.19,.28],
  [-2.6,-162.3,7.6,1.29,1.13,-.7,.26,.24],
  [-.4,-164.8,6.45,1.6,2.19,.32,.19,.12],
  [-.8,-169.7,5.2,1.73,1.32,-.77,.18,.21],
  [1.86,-171.3,2.6,1.51,1.17,-.16,.23,.32],
  [3.42,-172,1.31,.96,.79,.18,.46,.28],
  [1.36,-162.5,1.12,1.35,.68,.59,.11,-.07],
  [2.03,-189.8,9.47,1.67,2.16,-.87,.22,.12],
  [3.14,-191.4,5.18,1.1,1.29,-.11,.19,.12]
]
const east=[
  [33.7,-194.1,33.8,4.02,2.6,.35,.31,.19],
  [31.81,-192.87,34.55,1.78,1.52,.91,.31,.43],
  [30.31,-191.8,32.7,2.21,1.53,.6,-.14,.24],
  [35.96,-191.6,32.4,4.8,1.87,.88,.61,.38],
  [39.5,-189.9,27.6,5.81,2.43,.91,.68,.34],
  [45.2,-185.5,22.1,4.2,2.2,-.67,.42,.48],
  [35.2,-188.8,27.4,4.69,2.28,.73,.52,.37],
  [32.14,-185.4,21.5,2.41,1.43,-.35,.4,.58],
  [29.7,-187.6,28.2,1.54,1.19,.38,.12,.24],
  [28.6,-190.2,27.5,2.62,2.1,-.5,.24,.39],
  [25.8,-187.4,21.4,2.72,2.13,-.75,.19,.13],
  [23.1,-184.9,20.7,2.82,1.57,-.73,.05,.34],
  [20.81,-183.6,17.1,1.53,1.43,-.51,.08,.28],
  [22.16,-184.8,21.5,2.53,1.39,.67,.17,.29],
  [24.6,-187.9,23.57,2.35,1.73,.34,.28,.23],
  [26.2,-186.3,22.23,1.77,1.48,.8,-.11,.28],
  [21.8,-180.34,16.2,3.1,2.46,.85,-.19,.38],
  [20.2,-180.7,15.7,2.1,2.25,-.72,-.21,.18],
  [18.35,-177.57,11.4,1.67,1.39,.18,.18,.43],
  [18.17,-179.9,13.95,1.27,1.77,-.56,.38,.49],
  [21.4,-172.7,8.7,1.7,1.63,.68,.06,.17],
  [24,-170.2,7.5,1.58,1.6,-.1,-.29,.19],
  [28.4,-175.5,8.5,2.16,2.15,-.88,-.14,.36],
  [50.8,-180.5,21.8,3.35,3.2,.31,.19,.41],
  [55.8,-178.8,17.4,2.78,2.46,.59,.29,.11],
  [17.56,-180.8,6.1,1.19,1.38,.69,-.18,.21],
  [16.28,-179.4,2.52,1.21,.94,.77,-.21,.29],
  [18.28,-175.8,2.12,1.38,.91,-.78,.15,.12],
  // Fallen slabs at the end of the rib. The lower strata dip into
  // the water independently, leaving a break for the frozen shallows.
  [20.18,-169.53,2.58,1.21,1.64,.61,-.1,.18],
  [19.32,-168.16,1.73,.76,.68,.26,-.17,.02],
  [21.94,-167.71,1.79,.94,.82,-.8,.14,.13],
  [20.22,-167.38,1.18,.79,.85,-.54,.2,.03],
  [18.68,-168.34,.54,.72,.54,.61,-.23,.12],
  [21.42,-166.85,.75,.78,.72,.4,.13,.19],
  [22.58,-166.22,.48,.69,.77,-.5,.1,.05]
]

function join(a,b,r){
  const h=max(0,r-abs(a-b))
  return min(a,b)-.25*h*h/r
}

// The eastern slabs dip towards the lake. Across the pass a steeper
// fault cuts the bedding, leaving a lip at the head of each gully.
function weather(x,y,z,bank){
  const fold=stone.noise3d(.075*x,.062*y,.079*z)
  const dip=bank>0?.49:-.31
  const shear=stone.noise3d(.16*x,.08*y,.133*z)
  const seam=y+dip*x+.18*z+1.42*fold+.77*shear
  const u=x+.56*dip*y+.7*fold,v=z+.15*y+.31*shear
  const fault=stone.noise3d(.166*u,.045*y,.171*v)
  const grain=stone.noise3d(.114*x,.56*seam,.105*z)
  const across=.85*u-bank*.49*v+.51*fault
  const joint=stone.noise(across*.24,seam*.047)
  const blade=stone.noise3d(.62*u,.178*y,.61*v)
  const ledge=stone.noise3d(.093*x,.196*seam,.108*z)
  const cut=max(0,1-3.6*abs(joint))
  // One edge of a seam breaks away sharply. The other collects a fan
  // of snow and softens gradually into the next outcrop.
  const lip=.21*Math.tanh(6*ledge)+.29*max(0,1-4.3*abs(ledge-.16))
  const gully=max(0,1-2.13*abs(fault+.17*blade))
  const furrow=max(0,1-4.7*abs(blade+.17*grain))
  return .48*fold+.45*fault+.23*blade+.18*grain+.73*cut-.16*abs(joint)+lip+
    gully*(.61+.44*shear)+.24*furrow
}

// The flight height map cannot see the underside of an overhang. Keep
// one build-time bit per sample and probe the outward hemisphere for
// nearby rock. The exposure travels in the existing sky-light UV.
function recesses(geometry,solid,nx,nz,start,back,pitch){
  const {position,normal,uv}=geometry.attributes
  const plane=nx*nz
  const directions=[]
  const radii=[2,3.5,6]
  for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)for(let i=-1;i<=1;i++){
    const r=hypot(i,j,k)
    if(r)directions.push([i/r,j/r,k/r])
  }
  for(let index=0;index<position.count;index++){
    const x=(position.getX(index)-start)/pitch
    const y=(position.getY(index)+.5)/pitch
    const z=(position.getZ(index)-back)/pitch
    const a=normal.getX(index),b=normal.getY(index),c=normal.getZ(index)
    let weight=0,occlusion=0
    for(const [dx,dy,dz] of directions){
      const cosine=a*dx+b*dy+c*dz
      if(cosine<.09)continue
      weight+=cosine
      for(const distance of radii){
        const i=Math.round(x+.41*a+distance*dx)
        const j=Math.round(y+.41*b+distance*dy)
        const k=Math.round(z+.41*c+distance*dz)
        if(i<0 || i>=nx || k<0 || k>=nz || j<0)break
        const cell=j*plane+k*nx+i
        if(solid[cell>>3]&(1<<(cell&7))){
          occlusion+=cosine*(1.28-.14*distance)
          break
        }
      }
    }
    uv.setX(index,occlusion/max(.001,weight))
  }
}

// Build a single continuous rock surface on each side, including the lake
// bed and the stair cut. Only two floating-point slices are live at a time.
function bankSurface(group,range,start,end,bank){
  const pitch=.25,back=-208
  const nx=(end-start)/pitch+1,nz=68/pitch+1,plane=nx*nz
  const bed=new Float32Array(plane),path=new Float32Array(plane)
  const roots=new Float32Array(plane).fill(-1)
  const anchors=new Uint32Array(plane)
  const field=new Float32Array(2*plane)
  const levels=154
  const solid=new Uint8Array(Math.ceil(levels*plane/8))
  for(let k=0;k<nz;k++){
    for(let i=0;i<nx;i++){
      const x=start+i*pitch,z=back+k*pitch,id=i+k*nx
      const trail=trailAt(x,z)
      bed[id]=reachBed(x,z)
      path[id]=trail.half?trail.distance-trail.half:10
    }
  }

  // Vary the cross section and tilt at each outcrop, not at each
  // sample. The long shoulders spread out while the cap stays narrow.
  const spurs=range.map(([cx,cz,top,w,d,angle,dx,dz])=>{
    const lean=stone.noise(.13*cx,.17*cz)
    return {cx,cz,top,w,d,dx,dz,lean,a:cos(angle),b:sin(angle)}
  })
  function slice(level,row){
    const y=-.5+level*pitch
    for(let id=0;id<plane;id++)field[row+id]=.59*(y-bed[id])
    for(const {cx,cz,top,w,d,dx,dz,lean,a,b} of spurs){
      const drop=top-y
      if(drop< -2)continue
      const spread=clamp(drop/8)
      const shift=drop*(.74-.25*spread)
      const x0=cx+shift*dx,z0=cz+shift*dz
      const size=min(w,d)
      const radius=.81+min(.51,drop*(.108+.038*lean))
      const extent=max(w,d)*radius*1.26+3.6
      const i0=max(0,Math.floor((x0-extent-start)/pitch))
      const i1=min(nx-1,(x0+extent-start)/pitch)
      for(let k=max(0,Math.floor((z0-extent-back)/pitch));k<nz && back+k*pitch<z0+extent;k++){
        const v=back+k*pitch-z0
        for(let i=i0;i<=i1;i++){
          const u=start+i*pitch-x0,id=i+k*nx
          const across=(u*a+v*b)/w,along=(v*a-u*b)/d
          const r=hypot(across,along)
          const shoulder=max(abs(across+.19*lean*along),abs(along-.31*across))
          const flank=(.5*(r+shoulder)-radius)*size
          const crown=.81*size*r*r+(.33+.26*lean)*v+bank*(.24-.3*lean)*u-drop
          const face=-join(-flank,-crown,.39*size)
          // Keep the ridges recessed behind the walked edge of each stair.
          const cut=max(face,1.12-path[id])
          field[row+id]=join(field[row+id],cut,.68)
        }
      }
    }
    for(let k=0;k<nz;k++){
      const z=back+k*pitch
      for(let i=0;i<nx;i++){
        const id=i+k*nx,x=start+i*pitch
        let dist=field[row+id]
        let strength=clamp((path[id]-.41)*.89)*clamp((y+.29)*.52)
        if(bank<0 && x> -24 && z< -170){
          const u=.8*(z+190.14)-.6*(x+5.93),d=.8*(x+5.93)+.6*(z+190.14)
          dist=join(dist,max(headwall(u,d,y),1.13-path[id]),.82)
          // The melt channel is smoother than the exposed flanks.
          strength*=.12+.88*clamp((abs(u-.28)-1.47)*.43+max(0,4.2-d)*.3)
        }
        if(abs(dist)<2.6 && strength>0){
          const erosion=weather(x,y,z,bank)
          dist+=strength*max(-.91,min(1.79,erosion))
        }
        field[row+id]=dist
        if(dist<0){
          const cell=level*plane+id
          solid[cell>>3]|=1<<(cell&7)
        }
      }
    }
  }
  const mesh=new Surface('stones')
  const cells=new Int32Array(2*plane)
  const edges=[]
  for(let c=0;c<8;c++){
    for(const axis of [1,2,4])if(!(c&axis))edges.push([c,c+axis,axis])
  }
  const tint=rgb(0x68717b),value=new Float32Array(8)
  slice(0,0)
  for(let j=0;j<levels-1;j++){
    const y=-.5+j*pitch,row=(j%2)*plane,next=plane-row
    slice(j+1,next)
    const dy=next-row
    const corners=[0,1,dy,dy+1,nx,nx+1,nx+dy,nx+dy+1]
    for(let k=0;k<nz-1;k++){
      for(let i=0;i<nx-1;i++){
        const id=row+k*nx+i
        let inside=0
        for(let c=0;c<8;c++){
          value[c]=field[id+corners[c]]
          if(value[c]<0)inside|=1<<c
        }
        if(inside===0 || inside===255)continue
        // Surface nets: average the edge crossings, then join the four
        // cells sharing each crossing. Normals are shared even on the lip.
        let sx=0,sy=0,sz=0,count=0
        for(const [a,b,axis] of edges){
          if((value[a]<0)===(value[b]<0))continue
          const t=value[a]/(value[a]-value[b])
          sx+=axis===1?t:a&1
          sy+=axis===2?t:(a>>1)&1
          sz+=axis===4?t:a>>2
          count++
        }
        const x=start+(i+sx/count)*pitch,z=back+(k+sz/count)*pitch
        const h=y+sy/count*pitch
        const tone=.84+.31*stone.noise3d(.14*x,.1*h,.11*z)+.009*h
        cells[id]=mesh.point(x,h,z,tint.clone().multiplyScalar(tone))
        if(j && k && (value[0]<0)!==(value[1]<0))face(id,dy,-nx)
        if(k && i && (value[0]<0)!==(value[2]<0)){
          face(id,-nx,-1)
          if(value[0]<0){
            roots[id-row]=y+pitch*value[0]/(value[0]-value[2])
            anchors[id-row]=cells[id]
          }
        }
        if(i && j && (value[0]<0)!==(value[4]<0))face(id,-1,dy)
      }
    }
  }
  function face(id,b,c){
    if(value[0]>=0)[b,c]=[c,b]
    mesh.quad(cells[id],cells[id+b],cells[id+b+c],cells[id+c])
  }
  mesh.indices=grounded(mesh.positions,mesh.indices,roots,anchors)
  const cliff=mesh.mesh(group)
  recesses(cliff.geometry,solid,nx,nz,start,back,pitch)
  Object.assign(cliff.userData,{inlet:true,crags:true,relief:true})
  return (x,z)=>{
    const i=Math.round((x-start)/pitch),k=Math.round((z-back)/pitch)
    return i<0 || i>=nx || k<0 || k>=nz?-1:roots[i+k*nx]
  }
}

export function gorge(group){
  const left=bankSurface(group,west,-56,9,-1)
  const right=bankSurface(group,east,13,72,1)
  return (x,z)=>x<11?left(x,z):right(x,z)
}
