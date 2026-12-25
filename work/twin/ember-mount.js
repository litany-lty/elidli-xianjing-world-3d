import * as T from 'three'
import {pigments} from './ember-scales.js'
import {bytes} from './landscape.js'

const {sin,cos,abs,exp,min,max}=Math
const {clamp,lerp,smoothstep}=T.MathUtils
const joints=245, spineCount=101, saddle=16
const appendages=joints-spineCount
const unit=.296, spacing=.47*unit
const up=new T.Vector3(0,1,0)

// Native 赤龙 · 照鳞 r4. Each row of the archive carries one attribute
// channel. The six flight samples are local to the animated parent joint.
async function unpack(){
  const encoded=bytes(document.getElementById('asset-scales').textContent)
  const stream=new Blob([encoded]).stream().pipeThrough(new DecompressionStream('gzip'))
  const buffer=await new Response(stream).arrayBuffer()
  const [count,size]=new Uint32Array(buffer,0,2)
  const bind=new Float32Array(buffer,8,3*joints)
  const samples=new Float32Array(buffer,8+bind.byteLength,6*appendages*8)
  const parents=new Uint8Array(buffer,samples.byteOffset+samples.byteLength,appendages)
  const deltas=new Int16Array(buffer,parents.byteOffset+parents.byteLength,size)
  const data=new Uint8Array(buffer,deltas.byteOffset+deltas.byteLength)
  const indices=new Uint32Array(size)
  let vertex=0
  for(let i=0;i<size;i++){
    vertex+=deltas[i]
    indices[i]=vertex
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(new T.BufferAttribute(indices,1))
  const position=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    position[i*3]=(data[i]+256*data[i+count])/1024-55
    position[i*3+1]=(data[i+count*2]+256*data[i+count*3])/4096-8
    position[i*3+2]=(data[i+count*4]+256*data[i+count*5])/4096-8
  }
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  function attribute(name,start,width,Type,normalized=false){
    const values=new Type(count*width)
    for(let j=0;j<width;j++){
      const offset=count*(start+j)
      for(let i=0;i<count;i++)values[i*width+j]=data[offset+i]
    }
    geometry.setAttribute(name,new T.BufferAttribute(values,width,normalized))
  }
  attribute('normal',6,3,Int8Array,true)
  attribute('finish',9,4,Uint8Array)
  attribute('joint',13,3,Uint8Array)
  attribute('blend',16,2,Uint8Array,true)
  return {geometry,bind,samples,parents}
}

const skinning=`
  uniform sampler2D skeleton;
  mat3x4 bone(int index){
    return mat3x4(texelFetch(skeleton,ivec2(0,index),0),
                  texelFetch(skeleton,ivec2(1,index),0),
                  texelFetch(skeleton,ivec2(2,index),0));
  }`

const vertexShader=skinning+`
  uniform vec3 pigments[39];
  uniform float clock,wind,breath,steer;
  attribute vec4 finish;
  attribute vec3 joint;
  attribute vec2 blend;
  centroid varying vec3 colour,worldNormal,viewRay,rest;
  centroid varying vec4 surface;

  void main(){
    int slot=int(finish.x);
    int part=int(finish.y);
    float growth=finish.z/255.;
    float occlusion=finish.w/255.;
    rest=position;
    vec3 point=position;
    float seat=1.-smoothstep(1.08,2.62,abs(position.x+7.52));
    float chest=smoothstep(1.8,5.9,-point.x)*(1.-smoothstep(10.,17.,-point.x));
    if(part==1 || part==2){
      if(slot==20)point.yz*=.961;
      // Fold the central fin against the back under the rider's hips.
      if(part==2){
        float tip=smoothstep(.03,.94,growth);
        float ripple=sin(2.64*clock+.89*point.x);
        point.y+=tip*.093*ripple;
        point.z+=tip*(.113+.084*ripple);
        point.z-=seat*.97*max(0.,point.z-1.16);
      }
      point.y*=1.+.067*chest*breath;
    }else if(part==4 || part==11 || part==6 || slot==38){
      float free=part==11 ? smoothstep(1.,6.8,abs(point.y)) : growth*growth;
      float gust=sin(2.63*clock+.93*point.x+.58*point.y);
      point.x-=free*wind*(part==11 ? .72 : .29);
      point.y+=free*(.18*gust+.47*steer);
      point.z+=free*(.15*gust+.086*breath);
    }

    mat3x4 skin=bone(int(joint.x));
    if(blend.x>0.){
      skin*=1.-blend.x-blend.y;
      skin+=bone(int(joint.y))*blend.x;
      if(blend.y>0.)skin+=bone(int(joint.z))*blend.y;
    }
    vec3 local=vec4(point,1.)*skin;
    vec4 world=modelMatrix*vec4(local,1.);
    gl_Position=projectionMatrix*viewMatrix*world;
    worldNormal=normalize(mat3(modelMatrix)*(vec4(normal,0.)*skin));
    viewRay=cameraPosition-world.xyz;

    // Material slots, base colours and strand direction survive the reduction.
    // Use the red lacquer ramp from the original Blender nacre material.
    colour=pigments[slot];
    float shine=.26;
    float glow=0.;
    float armour=0.;
    bool scales=slot==0 || slot==1 || slot==2 || slot==9 || slot==23 || slot==36;
    if(scales){
      float lip=smoothstep(.26,.88,growth);
      colour=mix(.64*colour,vec3(.544,.036,.013),.19+.65*lip);
      if(part==5)colour=mix(colour,vec3(.638,.445,.287),.78);
      shine=.43+.18*lip;
      armour=part==1 ? 1. : .37;
    }else if(slot==20){
      colour*=vec3(.64,.76,.86);
      armour=1.;
    }else if(slot==19){
      colour=mix(colour*.71,vec3(.83,.628,.44),smoothstep(.19,.78,growth));
      shine=.25;
    }else if(slot==35 || slot==8 || slot==34){
      colour=mix(colour*.64,vec3(.738,.339,.112),.19+.66*growth);
      shine=.66;
    }else if(slot==11){
      colour=vec3(.067,.435,.432);
      shine=.88;
      glow=.36;
    }else if(slot==17){
      armour=-1.;
      glow=.45;
      shine=.64;
    }else if(slot==18){
      glow=1.31;
      shine=.89;
    }else if(slot==37 || slot==38 || slot==4){
      colour*=.64+.53*growth;
      shine=.32;
    }else if(part==2 || part==4 || part==6 || slot==3 || slot==5 || slot==14 ||
             slot==24 || slot==25 || slot==26 || slot==29 || slot==30 || slot==31){
      bool silk=slot==25 || slot==31;
      float flame=smoothstep(.29,.99,growth);
      colour=mix(vec3(.082,.003,.003),colour,.32+.52*growth);
      colour=mix(colour,vec3(.964,.204,.026),flame*(part==6 ? .95 : .39));
      float flicker=.77+.23*sin(5.17*clock+position.x*1.72+position.y*2.);
      float fire=part==6 ? 2.75 : (part==2 ? 1.07 : .21);
      glow=flame*flicker*(fire+.38*wind+(silk ? .48 : 0.));
      shine=.38;
    }
    float contact=part==1 ? seat*smoothstep(.49,1.2,point.z) : 0.;
    float ambient=mix(.12,1.,occlusion)*(1.-.56*contact);
    surface=vec4(shine,glow,ambient,armour);
  }`

const fragmentShader=`
  uniform float amount,clock;
  centroid varying vec3 colour,worldNormal,viewRay,rest;
  centroid varying vec4 surface;
  void main(){
    // Sweep the apparition from muzzle to brush, including all the whiskers.
    float reveal=amount*1.20-.082-(4.83-rest.x)/58.1;
    if(reveal<.11){
      float curl=sin(4.1*rest.z+.52*clock)+.6*sin(5.7*rest.y+clock);
      reveal+=.021*curl+.011*cos(6.1*rest.y+2.3*rest.x-clock*2.);
      if(reveal<0.)discard;
    }
    vec3 v=normalize(viewRay);
    vec3 n=normalize(worldNormal);
    if(!gl_FrontFacing)n=-n;
    vec3 key=normalize(vec3(.302,.34,-.935));
    float direct=max(dot(n,key),0.);
    float sky=clamp(n.y*.48+.52,.0,1.);
    float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
    float halfAngle=max(0.,dot(n,normalize(v+key)));
    float lobe=pow(halfAngle,42.)*.52+pow(halfAngle,142.)*.71;
    float grain=sin(36.*rest.x+sin(29.*rest.y))*cos(28.*rest.z+13.*rest.y);
    float gloss=surface.x*(1.+.123*grain);
    float edge=(.21+.49*direct)*grazing;
    vec3 fill=mix(vec3(.31,.254,.296),vec3(.72,.758,.849),sky);
    vec3 warm=vec3(1.,.783,.59);
    vec3 paint=colour*(1.+surface.w*.064*grain);
    if(surface.w<-.5){
      // Brush the native cornea in its own tangent frame.
      vec3 eye=vec3(rest.x-1.753,abs(rest.y)-.952,rest.z-.372);
      vec2 p=vec2(dot(eye,normalize(vec3(1.,-1.157,0.)))-.002,eye.z+.048)/vec2(.248,.186);
      float radius=length(p);
      float spokes=.79+.16*cos(39.*atan(p.y,p.x)+.85*radius);
      paint=mix(vec3(.946,.377,.033),vec3(.135,.023,.004),smoothstep(.31,.99,radius))*spokes;
    }
    vec3 result=paint*(fill+warm*1.12*direct);
    result+=gloss*(warm*lobe+vec3(.047,.046,.052)*sky*sky);
    result+=edge*(vec3(.131,.087,.064)+paint*.58);
    result*=surface.z;
    result+=surface.y*paint*vec3(1.17,.91,.68);
    result+=vec3(1.64,.362,.044)*(1.-smoothstep(.0,.042,reveal));
    gl_FragColor=vec4(result,1.);
    #include <colorspace_fragment>
  }`

// Fire follows the actual tip joints of the crest and the long central
// plume. The settled rider, whiskers and face stay clear of the sparks.
function plumeLight(bind,uniforms){
  const geometry=new T.BufferGeometry()
  const points=[]
  for(let i=24;i<101;i+=2)points.push(bind[i*3],i,.41+1.64*(1-i/111))
  for(let i=216;i<=227;i++){
    for(let j=0;j<4;j++)points.push(bind[i*3],i,.19*j)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:skinning+`
      uniform float amount,clock,wind;
      varying float alpha;
      varying vec3 tint;
      void main(){
        float index=float(gl_VertexID);
        float brush=step(200.,position.y);
        float seed=fract(index*.618034);
        float age=fract(seed+clock*(.49+.28*fract(index*.726)+.29*wind));
        float flare=step(.83,seed);
        vec3 q=vec3(position.x,(seed-.5)*.46,position.z);
        q+=age*vec3(-.84-1.23*wind,.56*sin(3.6*index+age),.88+seed);
        vec3 local=vec4(q,1.)*bone(int(position.y));
        vec4 eye=modelViewMatrix*vec4(local,1.);
        gl_Position=projectionMatrix*eye;
        float heat=amount*1.20-.082-(4.83-q.x)/58.1;
        float size=mix(35.,346.,flare)*(.91+.42*brush);
        gl_PointSize=clamp(size/max(.3,-eye.z),1.,83.);
        alpha=smoothstep(.0,.085,heat)*smoothstep(1.3,2.8,-eye.z)*sin(age*3.14159);
        alpha*=mix(.93,.14,flare)*(.55+.76*brush+.29*wind);
        tint=vec3(1.48,.14+.31*seed,.022);
      }`,
    fragmentShader:`
      varying float alpha;
      varying vec3 tint;
      void main(){
        float falloff=max(0.,1.-2.*length(gl_PointCoord-.5));
        gl_FragColor=vec4(tint,alpha*falloff*falloff);
        #include <colorspace_fragment>
      }`
  })
  const glow=new T.Points(geometry,material)
  glow.frustumCulled=false
  return glow
}

function anatomy(bind,parents,samples){
  const records=Array.from({length:joints},(_,i)=>({
    pivot:new T.Vector3().fromArray(bind,3*i),
    position:new T.Vector3(),
    rotation:new T.Quaternion(),
    scale:unit,
    turn:0
  }))
  const palette=new Float32Array(12*joints)
  const texture=new T.DataTexture(palette,3,joints,T.RGBAFormat,T.FloatType)
  const matrix=new T.Matrix4()
  const axis=new T.Vector3(), left=new T.Vector3(), normal=new T.Vector3()
  const local=new T.Vector3(), offset=new T.Vector3()
  const next=new T.Quaternion(), rotation=new T.Quaternion()
  let lastYaw=0

  // As in dragonRide, propagate the turn down the spine, with the saddle as
  // a fixed point. Integrate direction at fixed arc length in both directions.
  function bend(path,dt,yaw,reset){
    const {pitch,bank,motion:m}=path
    const diff=Math.atan2(sin(yaw-lastYaw),cos(yaw-lastYaw))
    lastYaw=yaw
    const jointTravel=dt*(6.1+min(22,path.speed))
    const response=jointTravel/(jointTravel+spacing)
    const wave=.53-.18*m.rush+.096*m.rest
    const rise=.153+.061*m.breathing+.112*m.rest-.095*m.rush
    const seat=records[saddle]
    seat.position.set(0,.835-1.37*unit,0)
    for(let i=0;i<spineCount;i++){
      const bone=records[i]
      if(i<=saddle || reset)bone.turn=0
      else bone.turn=lerp(clamp(bone.turn+diff,-1.22,1.22),records[i-1].turn,response)
    }
    function segment(i,step){
      const s=(i-saddle)*spacing
      const bend=records[i]
      const neck=smoothstep(-s,.04,2.11)
      const trunk=smoothstep(s,.13,3.86)
      const tip=smoothstep(s,7.7,11.5)
      const phase=m.phase-.863*s
      const yaw=neck*m.neckYaw+trunk*(bend.turn+wave*sin(phase)+.15*tip*sin(phase*1.41))
      const heave=(.204+.15*tip)*trunk*cos(phase-.35)
      const nod=neck*(rise+m.neckPitch+.078*sin(phase)-.106*m.surge)
      const tilt=nod+heave+pitch*(.89*neck+.48*trunk)-.088*trunk*(1.-tip)
      axis.set(sin(yaw)*cos(tilt),sin(tilt),-cos(yaw)*cos(tilt))
      bend.position.copy(records[i-step].position).addScaledVector(axis,-spacing*step)
    }
    for(let i=saddle-1;i>=0;i--)segment(i,-1)
    for(let i=saddle+1;i<spineCount;i++)segment(i,1)
    for(let i=0;i<spineCount;i++){
      const bone=records[i]
      axis.subVectors(records[max(i-1,0)].position,records[min(i+1,100)].position).normalize()
      const free=smoothstep(abs(saddle-i),1,15)
      const roll=free*(.085*sin(m.phase-.076*i)-bank)
      left.crossVectors(up,axis).normalize().applyAxisAngle(axis,roll)
      normal.crossVectors(axis,left)
      bone.rotation.setFromRotationMatrix(matrix.makeBasis(axis,left,normal))
    }
  }

  function animate(path,dt,yaw,amount,reset){
    bend(path,dt,yaw,reset)
    const m=path.motion
    const stroke=.5-.5*cos(m.phase)
    const fold=smoothstep(path.speed,1,13)
    const beat=.5-.5*cos(m.phase*1.68)
    const stride=8*appendages
    for(let i=spineCount;i<joints;i++){
      const bone=records[i]
      const parent=records[parents[i-spineCount]]
      const k=8*(i-spineCount)
      // The native baked flight has a gliding claw pair, two tucked poses,
      // and two moments with the whiskers bent by a crosswind.
      const free=i>=107 && i<=180 || i>=202
      const a=free ? k+4*stride : k
      const b=a+stride
      const t=free ? beat : stroke
      local.fromArray(samples,a).lerp(offset.fromArray(samples,b),t)
      rotation.fromArray(samples,a+3).slerp(next.fromArray(samples,b+3),t)
      if(!free && fold>0){
        next.fromArray(samples,k+2*stride+3).slerp(bone.rotation.fromArray(samples,k+3*stride+3),t)
        rotation.slerp(next,fold)
      }
      if(i===102){
        const open=.24*sin(Math.PI*amount)+.048*m.breathing+.084*m.recovery
        rotation.multiply(next.setFromAxisAngle(up,open))
      }
      bone.scale=parent.scale*samples[a+7]
      bone.position.copy(local).multiplyScalar(parent.scale).applyQuaternion(parent.rotation).add(parent.position)
      bone.rotation.copy(parent.rotation).multiply(rotation)
    }
    for(let i=0;i<joints;i++){
      const {position,rotation,scale,pivot}=records[i]
      local.copy(pivot).applyQuaternion(rotation).multiplyScalar(-scale).add(position)
      matrix.compose(local,rotation,offset.setScalar(scale))
      const values=matrix.elements
      for(let row=0;row<3;row++){
        const start=12*i+4*row
        palette[start]=values[row]
        palette[start+1]=values[row+4]
        palette[start+2]=values[row+8]
        palette[start+3]=values[row+12]
      }
    }
    texture.needsUpdate=true
  }
  return {animate,texture,records}
}

// This mesh is skinned on the GPU. Its bind-pose sphere spans the wrong
// axis for testing the water camera. A plane excludes the whole skin only
// when every influencing joint, with its full allowance, lies outside it.
function cullReflection(mesh,records){
  const clip=new T.Matrix4()
  const frustum=new T.Frustum()
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    const geometry=mesh.geometry
    geometry.setDrawRange(0,geometry.index.count)
    if(camera.position.y>=0)return
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
    frustum.setFromProjectionMatrix(clip)
    // r4: maximum weighted vertex offset 6.30 bind units. The remaining
    // 2.70 cover the folded crest, breathing and swept whiskers.
    for(const plane of frustum.planes){
      if(records.every(joint=>plane.distanceToPoint(joint.position)<-9*joint.scale)){
        geometry.setDrawRange(0,0)
        return
      }
    }
  }
}

export async function createEmberMount(){
  const {geometry,bind,parents,samples}=await unpack()
  const {texture,animate,records}=anatomy(bind,parents,samples)
  const uniforms={
    pigments:{value:Float32Array.from(pigments.flat())},
    skeleton:{value:texture},
    clock:{value:0},wind:{value:0},breath:{value:0},steer:{value:0},amount:{value:0}
  }
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  material.addEventListener('dispose',()=>texture.dispose())
  const dragon=new T.Mesh(geometry,material)
  dragon.name='照鳞 · 鳞甲与焰鬃'
  dragon.frustumCulled=false
  cullReflection(dragon,records)
  const root=new T.Group()
  root.name='赤龙 · 照鳞'
  root.add(dragon,plumeLight(bind,uniforms))

  const motion={
    lead:0,lean:0,phase:0,surge:0,breathing:0,rest:1,
    neckYaw:0,neckPitch:0,recovery:0,rush:0
  }
  // Expose the live local centres to the lake without posing the rig twice.
  const spine=records.slice(0,spineCount).map(joint=>joint.position)
  const path={pitch:0,bank:0,speed:0,motion,spine}
  let previous=0,lastTime=-Infinity
  function update({time=0,dt=0,speed=0,turn=0,pitch=0,amount=1}){
    const reset=previous<=0 || time<lastTime || time-lastTime>.65
    const step=clamp(dt,0,.1)
    const pace=abs(speed)
    const steer=clamp(turn,-1,1)
    const m=motion
    const damp=(from,to,rate)=>reset ? to : lerp(from,to,1-exp(-rate*step))
    path.speed=damp(path.speed,pace,5.6)
    path.pitch=damp(path.pitch,clamp(pitch,-.39,.39),5)
    m.lead=damp(m.lead,steer,11)
    m.lean=damp(m.lean,m.lead,3.45)
    path.bank=-.32*m.lean
    m.surge=damp(m.surge,clamp(.103*(pace-path.speed),-1,1),6)
    m.recovery=damp(m.recovery,max(0,-m.surge),m.surge<-.14 ? 8 : 1.7)
    m.rush=smoothstep(path.speed,5,25)
    m.rest=damp(m.rest,1-smoothstep(pace,.8,4.5),2.9)
    m.phase=reset ? .71 : m.phase+step*(1.26+.75*m.rush+.21*abs(m.lean))
    m.breathing=.5+.5*sin(time*1.73+.09*sin(time*.68))
    m.neckYaw=damp(m.neckYaw,.39*m.lead+.28*sin(.89*time)*m.rest,5.6)
    m.neckPitch=damp(m.neckPitch,.081*cos(.97*time)*m.rest-.073*abs(m.lead),4.8)
    animate(path,step,root.rotation.y,amount,reset)
    uniforms.clock.value=time
    uniforms.wind.value=m.rush
    uniforms.breath.value=m.breathing
    uniforms.steer.value=m.lean
    uniforms.amount.value=amount
    previous=amount
    lastTime=time
    return path
  }
  return {root,update}
}

