import * as T from 'three'
import {random} from '../game/materials.js'
import {skyLight} from './firmament.js'
import {interval,gustTime,releaseTime,snowDepthAt,gustPower} from './lake-wind.js'
import {frostPoint as face,iceShards} from './ice-shards.js'

function tracks(){
  const rng=random(78146)
  const scatter=()=>rng()+rng()-1
  const clouds=[],crystals=[]

  // A track represents one release of loose snow. The fine powder trails
  // the heavier grains, hangs in the eddy and spreads further downwind.
  function shed({from,to,start,span,flight,cycle=0,width,spread,lift,amount,size,opacity}){
    for(let i=0;i<amount;i++){
      const powder=i<Math.ceil(amount*.115)
      const side=scatter()*width
      const across=side+scatter()*spread
      const forward=scatter()*spread
      const light=powder?rng():0
      const height=lift+scatter()*size*.23+light*.34
      const delay=span*(.18*Math.abs(side/width)+.82*rng()**1.6)
      const lifetime=flight*(1+(lift>2?.093:.24)*scatter()+.24*light)
      const mass=rng()
      const radius=powder?size*(.41+.47*mass):.012+.032*mass**4
      const alpha=powder?opacity*(.54+.46*rng()):.38+.36*mass
      const layer=powder?clouds:crystals
      layer.push([
        from[0]-.6*side,from[1]+.11*scatter(),from[2]+.8*side,start+delay,
        to[0]-.6*across+.8*forward,to[1]+.14*scatter(),to[2]+.8*across+.6*forward,lifetime,
        cycle,height,rng()*6.283,powder?radius:-radius,alpha,scatter()
      ])
    }
  }

  // The wind combs the western crest first. The lower noses on both
  // sides of the channel answer at their own pace between larger falls.
  for(const [x,y,z,start,cycle,run] of [
    [-14.5,33.12,-190.5,-1.3,10.7,8.1],[-4.48,29.49,-185.31,.3,7.9,6.8],
    [-5.2,20.23,-180.86,1.3,11.1,4.2],[18.1,13.4,-179.57,5.4,9.6,3.9],
    [22.2,20.7,-184.8,6.13,12.7,5.1],[24.6,23.38,-187.4,7.4,14.1,6.8],
    [31.28,34.24,-193.5,9.2,12.3,8.1]
  ]){
    const lee=x<0?[x+run,y-1.6,z+run*.38]:[x+run*.28,y-1.6,z+run]
    shed({from:[x,y,z],to:lee,start,cycle,span:1.4,flight:2.2,
      width:1.15,spread:1.5,lift:1.46,amount:103,size:1.34,opacity:.26})
  }

  // A gust lifts a lip of dry powder. Two streams arrive on the shoulder
  // at 3.2 s, spill over separate flutes and break on the ice foot at 5.1 s.
  shed({from:face(1.04,6.21,27.08),to:face(.38,11.3,25.7),
    start:.83,span:1.3,flight:1.9,width:1.1,spread:1.6,lift:1.12,amount:115,size:1.25,opacity:.29})
  for(const [u,lip,bench,lag,count] of [[1.35,6.04,13.43,0,258],[.18,6.55,13.04,.47,117]]){
    const contact=face(u,9.97,bench)
    shed({from:face(u,lip,27.03),to:contact,
      start:1.4+lag,span:.86,flight:1.8,width:.54,spread:.71,lift:3.69,
      amount:count,size:1.02,opacity:.31})
    shed({from:contact,to:face(u+.17,12.14,bench-1.34),
      start:3.17+lag,span:.82,flight:1.13,width:.46,spread:1.37,lift:.96,
      amount:Math.floor(.58*count),size:1.26,opacity:.26})
    shed({from:face(u,10.48,bench-.38),to:face(u+.23,13.23,.4),
      start:3.36+lag,span:1.13,flight:1.74,width:.52,spread:.99,lift:3.16,
      amount:count,size:1.24,opacity:.31})
  }

  function pool(u,start,scale){
    const foot=face(u,13.23,.4)
    const water=face(u+.15,16.4,.04)
    shed({from:foot,to:water,start,span:.98,flight:.6,width:.69,spread:1.05,lift:.46,
      amount:Math.round(144*scale),size:1.19,opacity:.26})
    shed({from:water,to:face(u-1.02,20.9,.37),start:start+.61,span:1.14,flight:2.25,
      width:.93,spread:1.46,lift:.34,amount:Math.round(125*scale),size:1.09,opacity:.25})
  }
  pool(1.55,5.1,1)
  shed({from:face(-1.62,10.34,10.83),to:face(-1.32,13.23,.4),
    start:15.76,span:.66,flight:1.54,width:.32,spread:.51,lift:2.76,amount:131,size:1.04,opacity:.23})
  pool(-1.32,17.3,.56)

  // Loose needles from three different clusters of pendant ice, with
  // long pauses between the small falls. Keep the flutes visible.
  for(const [u,d,y,start,cycle] of [[2.44,10.66,11.2,8.8,7.2],[-1.47,10.32,10.9,4.9,5.9],[.2,11.85,5.4,2.6,6.3]]){
    shed({from:face(u,d,y),to:face(u,13.37,.64),start,cycle,span:.71,flight:Math.sqrt(y*.21),
      width:.31,spread:.72,lift:y*.23,amount:47,size:.62,opacity:.16})
  }

  // Prefix draws retain powder in reflections and distribute the reduced
  // crystal budget evenly over all events on smaller devices.
  for(let i=crystals.length-1;i>0;i--){
    const k=Math.floor(rng()*(i+1))
    const sample=crystals[i]
    crystals[i]=crystals[k]
    crystals[k]=sample
  }
  const data=new T.InstancedInterleavedBuffer(new Float32Array(clouds.concat(crystals).flat()),14)
  const geometry=new T.InstancedBufferGeometry()
  geometry.setIndex([0,1,2,2,1,3])
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  geometry.setAttribute('launch',new T.InterleavedBufferAttribute(data,4,0))
  geometry.setAttribute('landing',new T.InterleavedBufferAttribute(data,4,4))
  geometry.setAttribute('motion',new T.InterleavedBufferAttribute(data,4,8))
  geometry.setAttribute('weight',new T.InterleavedBufferAttribute(data,2,12))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(11,17,-185),37)
  return {geometry,cloudCount:clouds.length,iceCount:crystals.length}
}

const vertexShader=`
  ${skyLight}
  uniform float clock,viewport;
  uniform vec3 cornice;
  attribute vec4 launch,landing,motion;
  attribute vec2 weight;
  varying vec4 colour,pattern;
  varying vec2 local;
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);
    bool release=motion.x<.5;
    float age=release?cornice.x-launch.w:mod(clock-launch.w,max(1.,motion.x));
    if(age<0. || age>=landing.w)return;
    float s=age/landing.w;
    float bow=4.*s*(1.-s);
    float episode=release?cornice.y:floor((clock-launch.w)/max(1.,motion.x));
    float phase=motion.z+episode*2.4;
    bool powder=motion.w>0.;
    vec3 delta=landing.xyz-launch.xyz;
    vec3 p=launch.xyz+s*delta;
    p.y+=motion.y*bow;
    float curl=phase+age*2.7;
    p.xz+=bow*(.19+.38*abs(motion.w))*vec2(cos(curl),sin(curl));
    vec4 eye=viewMatrix*vec4(p,1.);
    float depth=-eye.z;
    if(depth<.28 || depth>112.)return;
    float fade=weight.x*smoothstep(.36,powder?3.3:1.24,depth)*(1.-smoothstep(66.,111.,depth));
    fade*=smoothstep(0.,.092,s)*(1.-smoothstep(powder?.45:.81,1.,s));
    vec3 velocity=delta+vec3(0.,(4.-8.*s)*motion.y,0.);
    vec2 screen=(mat3(viewMatrix)*velocity).xy;
    float speed=length(screen);
    float reach=speed/landing.w;
    float radius=abs(motion.w);
    float stretch;
    if(release){
      fade*=cornice.z;
      radius*=.58+.42*cornice.z;
    }
    if(powder){
      radius*=.36+1.19*s;
      stretch=radius*(1.+.38*weight.y)+.107*reach;
      float crosswind=1.-smoothstep(2.,6.,-delta.y);
      radius*=1.-.31*crosswind;
      stretch*=1.+.63*crosswind;
    }else{
      float pixel=2.*depth/(viewport*projectionMatrix[1][1]);
      fade*=clamp(radius/pixel,.27,1.);
      radius=max(radius,.94*pixel);
      stretch=radius+.0047*reach;
    }
    // Stretch in the projected direction of motion. At a turning point or
    // head-on view the tensor tends to a disc without flipping the texture.
    vec2 offset=radius*position.xy+screen*dot(screen,position.xy)*(stretch-radius)/(speed*speed+.24);
    eye.xy+=offset;
    gl_Position=projectionMatrix*eye;
    local=position.xy;
    pattern=vec4(phase,age,motion.w,p.y+dot(viewMatrix[1].xy,offset));
    float back=pow(max(dot(normalize(p-cameraPosition),skyKey(vec3(.297,.146,-.944))),0.),6.);
    float rim=smoothstep(12.,29.,p.y);
    float shine=pow(.5+.5*cos(phase+age*(6.2+1.7*weight.y)),6.);
    vec3 sun=orbit.w<0.?vec3(1.,.7,.45):beamTint;
    vec3 tint=vec3(.404,.557,.746)*ambientSky()+sun*(.056+rim*.24+.14*back);
    if(!powder)tint+=sun*(.04+.77*shine);
    colour=vec4(tint,fade);
  }`

const fragmentShader=`
  varying vec4 colour,pattern;
  varying vec2 local;
  uniform sampler2D grains;
  void main(){
    float r=dot(local,local);
    if(r>=1. || pattern.w<=0.)discard;
    float alpha=colour.a;
    if(pattern.z>0.){
      vec2 uv=local*vec2(.188,.258)+pattern.x+pattern.y*vec2(.044,.014);
      float roll=texture2D(grains,uv).r;
      float fold=texture2D(grains,uv*2.41+.079*roll-.05*pattern.y).r;
      float fleck=texture2D(grains,uv*7.1+.13*fold).r;
      float density=.46*roll+.34*fold+.25*fleck;
      alpha*=smoothstep(.42,.74,density)*(1.-smoothstep(.03,.94,r));
      alpha*=smoothstep(.0,.24,pattern.w);
    }else{
      float spin=pattern.x+3.1*pattern.y;
      vec2 axis=vec2(cos(spin),sin(spin));
      vec2 q=mat2(axis,vec2(-axis.y,axis.x))*local;
      q.y*=1.+.4*abs(axis.x);
      float edge=max(abs(q.y),dot(abs(q),vec2(.866,.5)));
      float notch=length(q-vec2(-.24,.19))+.16;
      alpha*=1.-smoothstep(.16,.94,min(edge,notch)+.08*q.x);
      alpha*=.76+.24*smoothstep(-.16,.15,q.x+q.y*.43);
    }
    gl_FragColor=vec4(colour.rgb,alpha);
    #include <colorspace_fragment>
  }`

// Broken ice continues falling in real time even if the next gust slows.
// Keep one age for the cascade, collision rings and sound down in the pool.
function shelfRelease(){
  const [x,,z]=face(1.04,6.21,27.08)
  const phase=gustTime(x,z)
  const cornice=new T.Vector3(0,0,1)
  let last=0,previous=0,near=false
  function loosen(t,amount){
    const load=snowDepthAt(t)-snowDepthAt(last)
    if(t-last<21.6 || load<10.4)return
    last=t
    cornice.y++
    cornice.z=Math.min(1.24,.26+.36*amount+.011*load)
  }
  function update(t,p,front){
    // A return from another map can skip one or more fronts. Resolve
    // them in order so the next load starts at the same physical break.
    const start=Math.floor((previous-phase)/interval)+1
    const end=Math.floor((front-phase)/interval)
    for(let i=start;i<=end;i++){
      const onset=releaseTime(phase+i*interval)
      loosen(onset,gustPower(onset))
    }
    const approach=p.y>5.2 && (p.x-x)**2+(p.z-z)**2<13.8**2
    if(approach && !near)loosen(t,.89)
    near=approach
    previous=front
    cornice.x=t-last
  }
  return {cornice,update}
}

export function createGorgeWind(world,touch){
  if(!world.reaches)return ()=>{}
  const {geometry,cloudCount,iceCount}=tracks()
  const history=world.assets.snowHistory
  history.shelf??=shelfRelease()
  const {cornice,update}=history.shelf
  const fragments=iceShards(world,touch)
  world.waterLight.iceSlide.value=cornice
  const clock={value:0},viewport={value:1}
  const wind=new T.Mesh(geometry,new T.ShaderMaterial({
    vertexShader,fragmentShader,transparent:true,depthWrite:false,
    uniforms:{...world.assets.daylight,grains:{value:world.assets.noise},clock,viewport,cornice:{value:cornice}}
  }))
  wind.renderOrder=4
  wind.onBeforeRender=(renderer,scene,camera)=>{
    viewport.value=renderer.getRenderTarget()?.height??renderer.domElement.height
    geometry.instanceCount=cloudCount+(camera.position.y<0?0:Math.round(iceCount*world.profile.weather))
  }
  world.scene.add(wind)
  return (t,camera,p)=>{
    update(t,p,world.assets.daylight.weatherFront.value.x)
    fragments(t,camera,cornice)
    clock.value=t
    wind.visible=camera.position.distanceToSquared(geometry.boundingSphere.center)<149*149
    return cornice
  }
}
