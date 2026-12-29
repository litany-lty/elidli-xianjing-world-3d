import * as T from 'three'
import {clamp,soft} from './ground.js'

// An Eulerian patch in lake coordinates. The edge travels in integer cells,
// never dragging an old crest around a turn. At 60 Hz and 15.625 cm per
// cell this gives 4.9 m/s waves (Courant number .52 < 1/sqrt(2)).
const side=256
const cells=side*side
const scale=6.4
const span=side/scale
const byte=x=>Math.max(0,Math.min(255,x+.5))

// Two triangles cover the undisturbed lake. During a pass, a moving
// lattice replaces them. Its samples are the very same centres as the
// pressure solver; the outer fans stitch it to the four fixed corners.
export function lakeSurface(){
  const geometry=new T.BufferGeometry()
  const positions=new Float32Array(3*(4+cells))
  positions.set([-800,800,0, -800,-800,0, 800,-800,0, 800,800,0])
  const faces=new Uint32Array(6+6*(side-1)**2+12*side)
  faces.set([0,1,3,1,2,3])
  let cursor=6
  function triangle(a,b,c){
    faces[cursor++]=a
    faces[cursor++]=b
    faces[cursor++]=c
  }
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const k=4+j*side+i
    positions[3*k]=(i+.5)/scale
    positions[3*k+1]=-(j+.5)/scale
    if(i===0 || j===0)continue
    triangle(k-side-1,k-1,k-side)
    triangle(k-1,k,k-side)
  }
  const corners=[4,4+cells-side,3+cells,3+side]
  for(let a=0;a<4;a++){
    const b=(a+1)%4
    const advance=(corners[b]-corners[a])/(side-1)
    triangle(a,b,corners[b])
    for(let i=corners[a];i!==corners[b];i+=advance)triangle(a,i+advance,i)
  }
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  geometry.setIndex(new T.BufferAttribute(faces,1))
  geometry.setDrawRange(0,6)
  return geometry
}

export function wakeField(world){
  const {origin,width,height}=world.shoreIce
  const coast=world.assets.coast.image.data
  const rgba=new Uint8Array(4*cells)
  const map=new T.DataTexture(rgba,side,side)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  world.owned.add(map)
  const box=new T.Vector4(0,0,1/span,0)
  world.waterLight.swellMap={value:map}
  world.waterLight.swellBox={value:box}
  world.assets.daylight.swellMap=world.waterLight.swellMap
  world.assets.daylight.swellBox=world.waterLight.swellBox
  let current=new Float32Array(cells),past=new Float32Array(cells)
  const foam=new Float32Array(cells)
  const damping=new Float32Array(cells)
  const open=new Float32Array(cells)
  let left=0,top=0
  const {abs,round,max,min,floor,ceil}=Math

  function reset(){
    box.w=0
    current.fill(0)
    past.fill(0)
    foam.fill(0)
  }
  function shift(field,dx,dz){
    if(abs(dx)>=side || abs(dz)>=side)return field.fill(0)
    const skip=dz*side
    if(skip>0){
      field.copyWithin(0,skip)
      field.fill(0,cells-skip)
    }else if(skip<0){
      field.copyWithin(-skip,0,cells+skip)
      field.fill(0,0,-skip)
    }
    if(dx)for(let row=0;row<cells;row+=side){
      if(dx>0){
        field.copyWithin(row,row+dx,row+side)
        field.fill(0,row+side-dx,row+side)
      }else{
        field.copyWithin(row-dx,row,row+side+dx)
        field.fill(0,row,row-dx)
      }
    }
  }
  function follow(x,z){
    const dx=round(x*scale)-side/2-left,dz=round(z*scale)-side/2-top
    if(box.w && abs(dx)<12 && abs(dz)<12)return
    if(box.w){
      shift(current,dx,dz)
      shift(past,dx,dz)
      shift(foam,dx,dz)
    }
    left+=dx
    top+=dz
    box.set(left/scale,top/scale,1/span,1)
    // The same quarter-metre shoreline used for the frozen lip breaks
    // wave fronts. A sponge at the outer rim removes boundary echoes.
    for(let j=0;j<side;j++){
      const v=floor(((j+top+.5)/scale-origin[1])*4)
      for(let i=0;i<side;i++){
        const u=floor(((i+left+.5)/scale-origin[0])*4)
        const ice=u<0||u>=width||v<0||v>=height?0:coast[u+width*v]/255
        const k=i+j*side
        const margin=min(i,j,side-1-i,side-1-j)
        open[k]=soft((.88-ice)*2.05)
        damping[k]=min(1,margin)*(.81+.19*open[k])*(1-.42*(1-soft(margin/18)))
      }
    }
  }

  // The negative centre and its positive rim have equal area integral.
  // A descending body displaces water outwards without pumping up the lake.
  function press(x,z,radius,force,air){
    const cx=x*scale-left-.5,cz=z*scale-top-.5,r=radius*scale
    const i0=max(1,ceil(cx-r)),i1=min(side-2,floor(cx+r))
    const z0=max(1,ceil(cz-r)),z1=min(side-2,floor(cz+r))
    const inverse=1/(r*r)
    for(let j=z0;j<=z1;j++){
      const dz=(j-cz)**2
      for(let i=i0;i<=i1;i++){
        const d=(dz+(i-cx)**2)*inverse
        if(d>=1)continue
        const k=i+j*side
        const weight=(1-d)**2*open[k]
        past[k]+=force*weight*(1-4*d)
        foam[k]=min(1,foam[k]+air*weight*(.32+5*d))
      }
    }
  }

  function advance(){
    for(let row=side;row<cells-side;row+=side){
      const end=row+side-1
      for(let k=row+1;k<end;k++){
        const h=current[k]
        const lap=current[k-1]+current[k+1]+current[k-side]+current[k+side]-4*h
        const velocity=.958*(h-past[k])+.272*lap
        past[k]=(h+velocity)*damping[k]
        const aeration=max(0,abs(lap)-.014)*.72
        foam[k]=min(1,.966*foam[k]+aeration)*damping[k]
      }
    }
    const previous=past
    past=current
    current=previous
  }
  function upload(){
    for(let row=side;row<cells-side;row+=side){
      const end=row+side-1
      for(let k=row+1;k<end;k++){
        const index=k*4
        rgba[index]=byte(128+(current[k-1]-current[k+1])*1510)
        rgba[index+1]=byte(128+(current[k-side]-current[k+side])*1510)
        rgba[index+2]=byte(128+current[k]*792)
        rgba[index+3]=byte(255*foam[k])
      }
    }
    map.needsUpdate=true
  }
  // Fish react to the travelling pressure front as well as its source.
  function sample(x,z,out){
    const i=floor(x*scale-left),j=floor(z*scale-top)
    if(!box.w || i<2 || i>=side-2 || j<2 || j>=side-2)return out.set(0,0,0)
    const k=i+j*side
    return out.set(current[k-1]-current[k+1],current[k-side]-current[k+side],foam[k])
  }
  return {follow,press,advance,upload,reset,sample}
}

export const wakeSampling=`
  uniform sampler2D swellMap;
  uniform vec4 swellBox;
  vec4 surfaceWake(vec2 place){
    vec2 coord=(place-swellBox.xy)*swellBox.z;
    float d=max(abs(coord.x-.5),abs(coord.y-.5));
    if(swellBox.w<.5 || d>=.49)return vec4(0.);
    vec4 energy=texture2D(swellMap,coord);
    energy.xyz=(energy.xyz-128./255.)*2.;
    return energy*(1.-smoothstep(.398,.49,d));
  }
  float wakeElevation(vec2 p){
    return surfaceWake(p).z*(127.5/792.);
  }
`

export const surfaceVertex=`
  ${wakeSampling}
  uniform mat4 textureMatrix;
  varying vec4 mirrorCoord,worldPosition;
  void main(){
    vec3 point=position;
    if(gl_VertexID>=4){
      point.xy+=vec2(swellBox.x,-swellBox.y);
      point.z=wakeElevation(vec2(point.x,-point.y));
    }
    worldPosition=modelMatrix*vec4(point,1.);
    mirrorCoord=textureMatrix*worldPosition;
    gl_Position=projectionMatrix*(modelViewMatrix*vec4(point,1.));
  }
`
