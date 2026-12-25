import * as T from 'three'
import {clamp,soft} from './ground.js'

// A 40 m strip of stems and branches retains the impulse in world space.
// Each cell holds the spring displacement, its velocity, and the altitude
// and reach of the air moving past. Only the canopy near the pass bends.
const cells=80,scale=2
const {abs,round,min,max,sqrt,exp,floor,ceil}=Math
const stride=9
export function branchFlow(world){
  const data=new Float32Array(cells*cells*stride)
  const pixels=new Uint8Array(cells*cells*4)
  const map=new T.DataTexture(pixels,cells,cells)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  world.owned.add(map)
  const box=new T.Vector4(0,0,scale/cells,0)
  let west=0,north=0,until=-1

  function reset(){
    box.w=0
    until=-1
    data.fill(0)
  }
  function align(p){
    const dx=round(p.x*scale)-cells/2-west,dz=round(p.z*scale)-cells/2-north
    if(box.w && abs(dx)<6 && abs(dz)<6)return
    // Copy whole rows in travel order so an overlapping move is safe.
    if(abs(dx)>=cells || abs(dz)>=cells)data.fill(0)
    else for(let j=0;j<cells;j++){
      const row=dz<0?cells-1-j:j
      const dest=row*cells*stride
      const end=dest+cells*stride
      const src=dest+dz*cells*stride
      if(src<0 || src>=data.length){
        data.fill(0,dest,end)
        continue
      }
      const left=max(0,-dx)*stride
      const right=max(0,dx)*stride
      data.copyWithin(dest+left,src+right,src+cells*stride-left)
      data.fill(0,dest,dest+left)
      data.fill(0,end-right,end)
    }
    west+=dx
    north+=dz
    box.set(west/scale,north/scale,scale/cells,1)
  }
  function gust(source,flight,dragon,ride,index){
    const {point,jet,push}=source
    const speed=sqrt(jet.x*jet.x+jet.z*jet.z)
    const strength=dragon?soft((ride-index*.17-.09)/.22)*push*(.25+min(1,speed/14)):flight*(.061+min(1,speed/11))
    const stir=strength+.38*flight*min(1,abs(jet.y)*.18)
    if(stir<.028)return
    const span=dragon?4.9+1.82*push:2.48+1.16*stir
    const radius=span*scale
    const x=point.x*scale-west-.5,z=point.z*scale-north-.5
    const left=max(0,ceil(x-radius)),right=min(cells-1,floor(x+radius))
    const back=min(cells-1,floor(z+radius))
    const fx=jet.x/max(1,speed),fz=jet.z/max(1,speed)
    for(let j=max(0,ceil(z-radius));j<=back;j++){
      for(let i=left;i<=right;i++){
        const dx=(i-x)/radius,dz=(j-z)/radius
        const distance=dx*dx+dz*dz
        if(distance>=1)continue
        const k=(j*cells+i)*stride
        const force=stir*(1-distance)**2
        if(force<=data[k+3])continue
        // A radial bow wave and an entrained current bend the two sides
        // away from the flight path. Give the tail its own delayed sweep.
        data[k]=force*(2.36*dx+.52*fx)
        data[k+1]=force*(2.36*dz+.52*fz)
        data[k+2]=point.y
        data[k+3]=force
        data[k+7]=span
      }
    }
  }

  // Exact damped oscillator about a constant load over one frame. Keep
  // the return swing after the pressure centre has passed each stem.
  function update(t,dt,p,sources,count,flight,ride){
    if(flight>.03 && p.y<52)until=t+1.55
    if(t>until){
      if(box.w)reset()
      return
    }
    align(p)
    if(flight>.03)for(let i=0;i<count;i++)gust(sources[i],flight,ride>.05,ride,i)
    const w=10.7,drag=3.84
    const decay=exp(-drag*dt)
    const a=decay*Math.cos(w*dt),b=decay*Math.sin(w*dt)/w
    const stiffness=b*(drag*drag+w*w)
    for(let k=0,i=0;k<data.length;k+=stride,i+=4){
      if(!data[k+7]){
        pixels[i]=pixels[i+1]=128
        pixels[i+2]=pixels[i+3]=0
        continue
      }
      const dx=data[k+4]-data[k],dz=data[k+5]-data[k+1]
      const vx=data[k+6],vz=data[k+8]
      data[k+4]=data[k]+(a+drag*b)*dx+b*vx
      data[k+5]=data[k+1]+(a+drag*b)*dz+b*vz
      data[k+6]=(a-drag*b)*vx-stiffness*dx
      data[k+8]=(a-drag*b)*vz-stiffness*dz
      pixels[i]=clamp(round(128+88*data[k+4]),0,255)
      pixels[i+1]=clamp(round(128+88*data[k+5]),0,255)
      pixels[i+2]=clamp(round(4*(data[k+2]+4)),0,255)
      pixels[i+3]=round(32*data[k+7])
      data[k]=data[k+1]=data[k+3]=0
    }
    map.needsUpdate=true
  }
  function sample(x,y,z,out){
    if(!box.w)return out.set(0,0)
    const i=floor(x*scale-west),j=floor(z*scale-north)
    if(i<0 || i>=cells || j<0 || j>=cells)return out.set(0,0)
    const k=(j*cells+i)*stride
    const reach=data[k+7]
    if(!reach)return out.set(0,0)
    const ratio=abs(y-data[k+2])/reach
    return out.set(data[k+4],data[k+5]).multiplyScalar(1-soft((ratio-.17)/.88))
  }
  return {update,sample,reset,uniforms:{airflow:{value:map},airBox:{value:box}}}
}

export const branchWind=`
  uniform vec4 airBox;
  uniform sampler2D airflow;
  vec3 passingAir(vec3 p){
    if(airBox.w<.5)return vec3(0.);
    vec2 uv=(p.xz-airBox.xy)*airBox.z;
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    if(edge>=.49)return vec3(0.);
    vec4 wind=texture2D(airflow,uv)*255.;
    vec2 deflection=(wind.xy-128.)/88.;
    float range=max(.01,wind.w/32.);
    float y=abs(p.y-(wind.z*.25-4.));
    float strength=(1.-smoothstep(.17,1.05,y/range))*(1.-smoothstep(.41,.49,edge));
    return vec3(deflection.x,-.37*length(deflection),deflection.y)*strength;
  }
`
