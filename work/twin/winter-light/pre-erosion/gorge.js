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
  [-17,-191,34.1,4.3,3.5,-.6,-.13,.17],
  [-16.6,-188.3,34.4,1.62,1.28,.71,-.32,.22],
  [-19.4,-189,32.5,1.33,1.7,.34,-.28,.19],
  [-14.6,-190.6,33.4,2.9,2.5,-.85,.04,.12],
  [-11.6,-190.2,31.6,2.5,3.7,.44,.12,.12],
  [-21.2,-188.7,30.2,3.2,2.77,-.8,-.26,.21],
  [-16.2,-186.9,30.6,1.9,2.83,.56,-.14,.21],
  [-12.7,-186.2,27.9,3.4,2.1,-.46,.21,.18],
  [-12.3,-184.2,28.7,1.34,1.26,-.49,.21,.19],
  [-10.7,-183.8,26.7,1.08,1.54,-.27,.18,.21],
  [-9.2,-186.4,27.2,3.1,2.7,.73,.17,.24],
  [-7.3,-184.9,24.4,2.04,2.35,.62,.08,.24],
  [-4.6,-183.8,22.6,2.6,1.7,.9,.06,.19],
  [-4.4,-182.2,21.6,1.07,1.12,.78,.1,.16],
  [-3.4,-182.3,22.9,.88,.94,.78,.13,.18],
  [-3.3,-181.9,18.3,2.06,1.66,.32,.04,.15],
  [-2.1,-179.6,14.9,1.56,1.26,-.85,.18,.16],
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
  [34.3,-193.2,33.9,4.81,3.4,.68,.29,.13],
  [33.5,-190.4,33.8,2.03,1.64,.3,.31,.21],
  [31.5,-192.8,32.4,2.8,2.7,.75,-.17,.29],
  [36,-190.1,31.3,3.4,2.2,.84,.14,.24],
  [39.7,-189.4,29.1,3.44,2.61,.75,.22,.23],
  [42.8,-186,24.9,3.8,2.78,.76,.12,.19],
  [33.2,-187.6,27.9,3.09,2,.69,.03,.22],
  [32.1,-186,28.9,1.61,1.58,.7,.06,.21],
  [29.5,-186.5,25.3,1.4,1.61,.63,.1,.15],
  [28.4,-189.3,27.2,2.8,2.56,-.15,-.03,.22],
  [25.1,-187.1,24.7,2.72,3.1,.53,.22,.17],
  [22.7,-186.2,23.5,2.83,2.46,-.63,-.16,.24],
  [20.4,-185.5,24.2,1.36,1.08,-.1,-.1,.18],
  [19.9,-183.9,21.4,1.19,1.11,.26,-.09,.19],
  [22,-183.7,19.2,2.64,2.47,.85,-.017,.31],
  [20.1,-180.6,16.5,2.24,2.83,-.65,-.11,.13],
  [19.2,-177.4,12.9,1.58,2.04,-.2,-.11,.06],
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

// Erode the entire bank after the masses have been joined. A slanted
// system of long vertical joints cuts across the softer sediment seams.
function weather(x,y,z,bank){
  const fold=stone.noise3d(.098*x,.077*y,.109*z)
  const u=x-bank*.146*y+.42*fold,v=z+.183*y
  const seam=.92*y-.246*bank*x+.23*z+.58*fold
  const split=stone.noise3d(.26*u,.041*y,.23*v)
  const blade=stone.noise3d(.61*u,.103*y,.53*v)
  const grain=stone.noise3d(.13*x,.57*seam,.103*z)
  const across=.82*u+bank*.49*v+.37*split
  const joint=stone.noise(across*.297,seam*.032)
  const cleft=max(0,1-3.16*abs(joint))
  const cut=max(0,1-3.7*abs(split))
  const ledge=stone.noise3d(.076*x,.209*seam,.079*z)
  return .57*fold+.46*split+.42*cut+.21*blade+.14*grain+
    .24*Math.tanh(6*ledge)+.67*cleft-.41*abs(joint)
}

// Build a single continuous rock surface on each side, including the lake
// bed and the stair cut. Only two horizontal slices are live at a time.
function bankSurface(group,range,start,end,bank){
  const pitch=.25,back=-208
  const nx=(end-start)/pitch+1,nz=68/pitch+1,plane=nx*nz
  const bed=new Float32Array(plane),path=new Float32Array(plane)
  const roots=new Float32Array(plane).fill(-1)
  const anchors=new Uint32Array(plane)
  const field=new Float32Array(2*plane)
  for(let k=0;k<nz;k++){
    for(let i=0;i<nx;i++){
      const x=start+i*pitch,z=back+k*pitch,id=i+k*nx
      const trail=trailAt(x,z)
      bed[id]=reachBed(x,z)
      path[id]=trail.half?trail.distance-trail.half:10
    }
  }

  function slice(y,row){
    for(let id=0;id<plane;id++)field[row+id]=.59*(y-bed[id])
    for(const [cx,cz,top,w,d,angle,dx,dz] of range){
      const drop=top-y
      if(drop< -2)continue
      const x0=cx+drop*dx,z0=cz+drop*dz
      const a=cos(angle),b=sin(angle)
      const size=min(w,d),radius=1+min(.33,drop*.021)
      const extent=max(w,d)*radius+3.6
      const i0=max(0,Math.floor((x0-extent-start)/pitch))
      const i1=min(nx-1,(x0+extent-start)/pitch)
      for(let k=max(0,Math.floor((z0-extent-back)/pitch));k<nz && back+k*pitch<z0+extent;k++){
        const v=back+k*pitch-z0
        for(let i=i0;i<=i1;i++){
          const u=start+i*pitch-x0,id=i+k*nx
          const across=(u*a+v*b)/w,along=(v*a-u*b)/d
          const r=hypot(across,along)
          const flank=(r-radius)*size
          const crown=.75*size*r*r+.48*v+.28*bank*u-drop
          const face=-join(-flank,-crown,.24*size)
          // Keep the ridges recessed behind the walked edge of each stair.
          const cut=max(face,1.12-path[id])
          field[row+id]=join(field[row+id],cut,.43)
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
          dist+=strength*max(-1.68,min(1.68,erosion))
        }
        field[row+id]=dist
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
  slice(-.5,0)
  for(let j=0;j<153;j++){
    const y=-.5+j*pitch,row=(j%2)*plane,next=plane-row
    slice(y+pitch,next)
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
