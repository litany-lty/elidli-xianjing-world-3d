import * as T from 'three'
import {skyLight} from './firmament.js'
import {wakeSampling} from './wake-field.js'
import {moonLamps} from './lake-lights.js'
import {swimmingCarp,swim} from './lake-fish-form.js'

const {sin,cos,atan2,exp,hypot}=Math
const {smoothstep,clamp}=T.MathUtils

// The lake writes opaque depth. Project each submerged vertex through
// the water/air interface, keeping the mesh below the ripples, the hull
// and the stone lamps in the depth buffer. Never draw into the mirror.
function shallows(world){
  const {normalSampler,iceMap,shore,textureMatrix,mirrorScale,swellMap,swellBox}=world.waterLight
  return new T.ShaderMaterial({
    uniforms:{...world.assets.daylight,clock:world.time,normalSampler,iceMap,shore,textureMatrix,mirrorScale,swellMap,swellBox,
      reflectedLake:{value:normalSampler.value},leap:{value:new T.Vector4()}},
    transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      ${swim}
      ${wakeSampling}
      uniform sampler2D normalSampler;
      uniform float clock;
      uniform vec4 leap;
      attribute vec4 motion;
      varying vec4 wet;
      varying vec3 hue,face;
      varying vec3 traits;
      void spray(){
        gl_Position=vec4(2.,2.,2.,1.);
        if(motion.w<.9)return;
        vec2 direction=leap.xy;
        float duration=leap.z;
        float progress=leap.w/duration;
        float size=length(instanceMatrix[0].xyz);
        vec2 start=instanceMatrix[3].xz-direction*progress;
        vec2 corner=uv*2.-1.;
        if(tissue==5.){
          // The mouth reaches the lake before the centre of mass does.
          // Hand this first small wave over to the main spray at contact.
          float landing=step(.5,progress);
          float nose=(instanceMatrix*vec4(.308,-.017,0.,1.)).y*(1.-2.*landing);
          float age=leap.w-duration*landing;
          if(nose<=0. || age>.06)return;
          float radius=.031*size+.15*sqrt(nose)+.266*nose;
          vec2 at=start+landing*direction+corner*(radius+.024);
          wet=vec4(corner,radius,smoothstep(0.,.038,nose)*(1.-smoothstep(-.013,.06,age)));
          gl_Position=projectionMatrix*viewMatrix*vec4(at.x,.006,at.y,1.);
          return;
        }
        float id=tissue-6.;
        float seed=fract(.3763+id*.731);
        float release=.159+.0241*id+.018*seed;
        float t=leap.w-release*duration;
        if(t<0. || t>.447)return;
        // Reconstruct the tail at release. The bead then keeps only a
        // fraction of the fish's forward speed and falls independently.
        float phase=2.32+release*16.86+.46*sin(release*6.28);
        float kick=cos(release*3.141593);
        float effort=.63+.49*kick*kick;
        vec3 p=position,n=normal;
        stroke(p,n,vec2(phase,effort));
        float up=2.31*size*(1.-2.*release);
        p.yz=hinge(.53*sin(release*5.7)-.12+.112*sin(phase-.61))*p.yz;
        p.xy=hinge(atan(up,length(direction)))*p.xy;
        p.xz=hinge(atan(direction.y,direction.x)-.078*effort*cos(phase))*p.xz;
        p*=size;
        p.xz+=start+direction*release;
        p.y+=2.31*size*release*(1.-release);
        vec3 v=vec3(0.);
        v.xz=direction*(.26+.42*seed)/duration+vec2(-direction.y,direction.x)*(.18*sin(id*2.44));
        v.y=up*(.28+.49*seed)/duration+.41*cos(2.17*id);
        p+=t*v;
        p.y-=4.9*t*t;
        if(p.y<.004)return;
        v.y-=9.8*t;
        vec2 axis=normalize((mat3(viewMatrix)*v).xy+vec2(.0001));
        vec4 eye=viewMatrix*vec4(p,1.);
        float width=size*(.0027+.0036*seed);
        float stretch=1.21+.19*length(v)+4.7*(1.-smoothstep(.0,.094,t));
        eye.xy+=width*(corner.x*vec2(-axis.y,axis.x)+stretch*axis*corner.y);
        wet=vec4(corner,seed,smoothstep(0.,.026,t)*(1.-smoothstep(.26,.447,t)));
        gl_Position=projectionMatrix*eye;
      }
      void main(){
        traits=vec3(position.xy,tissue);
        if(tissue>=5.){
          spray();
          return;
        }
        vec3 p=position,n=normal;
        stroke(p,n,motion.xy);
        p=(instanceMatrix*vec4(p,1.)).xyz;
        face=normalize(mat3(instanceMatrix)*n);
        hue=mix(color,color.bgr*.73+vec3(0.,.023,.021),motion.z);
        vec3 view=normalize(cameraPosition-p);
        float slope=inversesqrt(1.778-dot(view.xz,view.xz));
        vec2 surface=p.xz-p.y*slope*view.xz;
        vec2 current=texture2D(normalSampler,surface*.056+clock*vec2(-.013,.009)).rg-.5;
        vec2 wind=texture2D(normalSampler,surface*vec2(.179,.442)+clock*vec2(.027,.072)+.033*current).rg-.5;
        vec2 eddy=texture2D(normalSampler,mat2(.49,-.36,.36,.73)*surface+clock*vec2(-.061,.037)).rg-.5;
        surface-=p.y*(.083*current+.182*wind+.074*eddy+.174*surfaceWake(surface).xy);
        wet=vec4(surface,-p.y,motion.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(surface.x,.003,surface.y,1.);
      }`,
    fragmentShader:`
      ${skyLight}
      ${wakeSampling}
      uniform float clock;
      uniform sampler2D normalSampler,iceMap,reflectedLake;
      uniform vec2 mirrorScale;
      uniform mat4 textureMatrix;
      uniform vec4 shore;
      varying vec4 wet;
      varying vec3 hue,face;
      varying vec3 traits;
      void main(){
        if(traits.z>4.5){
          float r=length(wet.xy);
          if(traits.z<5.5){
            float a=atan(wet.y,wet.x);
            float d=r*(wet.z+.024)-wet.z+.004*sin(5.*a)+.003*sin(9.*a);
            float edge=exp(-abs(d)/(.005+.48*fwidth(d)));
            vec3 ink=mix(vec3(.018,.069,.086),vec3(.55,.78,.84),smoothstep(-.005,.004,d));
            gl_FragColor=vec4(ink*ambientSky(),(.42+.19*sin(4.*a+.56))*edge*wet.w);
          }else{
            float flash=1.-smoothstep(.036,.59,length(wet.xy-vec2(-.29,.28)));
            vec3 glint=mix(vec3(.057,.15,.218),vec3(.89,.97,1.),.38*r+.71*flash+.16*wet.z);
            gl_FragColor=vec4(glint*ambientSky(),.78*wet.w*(1.-smoothstep(.66,1.,r)));
          }
          #include <colorspace_fragment>
          return;
        }
        if(wet.z<0. || (traits.z<.5 && !gl_FrontFacing))discard;
        vec2 at=wet.xy;
        float coast=texture2D(iceMap,(at-shore.xy)*shore.zw).r;
        // Only open water. The first shore ice is possible at .06.
        float clear=1.-smoothstep(.016,.06,coast);
        vec3 toEye=cameraPosition-vec3(at.x,0.,at.y);
        vec3 view=normalize(toEye);
        clear*=smoothstep(.085,.56,view.y)*(1.-smoothstep(11.,19.,length(toEye)));
        clear*=(1.-smoothstep(.28,.87,wet.z))*(1.-smoothstep(.1,.7,surfaceWake(at).w));
        if(orbit.w>=0.)clear*=.2+.8*orbit.w;
        vec3 light=skyKey(vec3(.297,.146,-.944));
        float glare=pow(max(0.,dot(reflect(-view,vec3(0.,1.,0.)),light)),38.);
        vec2 fine=texture2D(normalSampler,at*vec2(.94,1.4)+clock*vec2(.014,-.119)).rg-.5;
        vec4 echo=textureMatrix*vec4(at.x,0.,at.y,1.);
        vec2 mirror=clamp(echo.xy/echo.w+.011*fine,.002,.998)*mirrorScale;
        vec3 reflected=texture2D(reflectedLake,mirror).rgb;
        clear*=1.-.75*smoothstep(.43,1.08,dot(reflected,vec3(.25,.65,.1)));
        float glint=smoothstep(.005,.221,fine.x+.45*fine.y);
        vec3 n=normalize(face);
        float shade=max(0.,dot(light,n));
        float flash=pow(max(0.,dot(normalize(light+view),n)),18.);
        vec3 tint=hue*(.43+.47*shade+.16*n.y);
        tint+=vec3(.68,.83,.93)*flash*(.32+.68*glint);
        float eye=length(traits.xy-vec2(.227,.021));
        float lid=(1.-smoothstep(.009,.017,eye))*(1.-smoothstep(.012,.031,fwidth(traits.x)));
        tint=mix(tint,vec3(.073,.053,.022)*smoothstep(.008,.011,eye),lid);
        tint*=exp(-wet.z*vec3(2.46,1.19,.86));
        tint+=vec3(.013,.048,.056)*(1.-exp(-6.*wet.z));
        float alpha=clear*(1.-.78*glare)*(.85-.25*glint)*wet.w;
        if(traits.z>.5)alpha*=.67;
        gl_FragColor=vec4(tint*ambientSky(),alpha);
        #include <colorspace_fragment>
      }`
  })
}

function avoid(fry,x,z,radius,force){
  const dx=fry.x-x,dz=fry.z-z
  const squared=dx*dx+dz*dz
  if(squared>=radius*radius || force<=0)return
  const fear=force*(1-smoothstep(squared,0,radius*radius))
  const push=fear/Math.max(.043,Math.sqrt(squared))
  fry.dx+=dx*push
  fry.dz+=dz*push
  fry.fear=Math.max(fry.fear,fear)
}

function separate(a,b){
  const dx=a.x-b.x,dz=a.z-b.z,dy=2.2*(a.depth-b.depth)
  const distance2=dx*dx+dy*dy+dz*dz
  if(distance2>.41*.41)return
  const distance=Math.max(.001,Math.sqrt(distance2))
  const turn=.88*(1-smoothstep(distance,.135,.41))/distance
  a.dx+=turn*dx
  a.dz+=turn*dz
  b.dx-=turn*dx
  b.dz-=turn*dz
  // Bodies already crossing at different depths can pass one another.
  const shift=.5*Math.max(0,.26*(a.size+b.size)/distance-1)
  a.x+=shift*dx
  a.z+=shift*dz
  b.x-=shift*dx
  b.z-=shift*dz
}

// Aim for staggered places on the same bend. A passing bird, a real oar
// stroke or the carp entering the water interrupts the turn. Each fish
// has its own maximum turn rate and takes time to regain its place.
export function fishSchool(world){
  const pressure=new T.Vector3()
  const fry=Array.from({length:7},(_,i)=>({
    phase:i*2.4,size:.274+.109*cos(i*3.87),tail:i*3.71,
    x:0,z:0,dx:0,dz:0,heading:0,fear:0,bank:0,depth:0
  }))
  const capacity=fry.length+1
  const motion=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const g=swimmingCarp()
  g.setAttribute('motion',motion.setUsage(T.DynamicDrawUsage))
  const school=new T.InstancedMesh(g,shallows(world),capacity)
  school.name='lake-minnows'
  school.instanceMatrix.setUsage(T.DynamicDrawUsage)
  school.visible=false
  school.renderOrder=-1
  school.boundingSphere=new T.Sphere(new T.Vector3(),5)
  world.scene.add(school)
  const pose=new T.Object3D()
  let pool,previous=-1,count=0
  school.onBeforeRender=(renderer,scene,camera)=>{
    const above=camera.position.y>0
    school.count=above?count:0
    // The reflected camera writes to this texture. Unbind it even when
    // drawing zero instances to avoid a WebGL feedback loop.
    const texture=above?world.waterLight.mirrorSampler:world.waterLight.normalSampler
    school.material.uniforms.reflectedLake.value=texture.value
  }
  return (t,site,lead,boat,carp,beat)=>{
    school.visible=Boolean(site)
    if(!site)return
    const reset=pool!==site || t<previous || t-previous>.2
    const dt=reset?0:t-previous
    if(reset)school.boundingSphere.center.set(site.x,0,site.z)
    previous=t
    pool=site
    const {x,z,dx,dz}=site
    const age=t-site.next
    const duration=.696*Math.sqrt(site.size*site.swim)
    const impact=age-duration
    const strike=exp(-31*(age+.042)**2),splash=exp(-18*(impact-.044)**2)
    const shadow=1-smoothstep(lead.y,1.37,3.84)
    const {pose:hull,motion:run,blade}=boat
    // Keep all seven in step across quality changes. Only the number of
    // submitted instances changes when switching detail levels.
    count=Math.round(2+5*world.profile.detail)
    for(let i=0;i<fry.length;i++){
      const f=fry[i],seed=f.phase
      const lane=1+.236*sin(seed)
      const angle=.488*t-.42*i+.139*sin(.87*t+seed)
      const tx=x+.32*dx+lane*(.96*cos(angle)+.12*sin(.61*t+seed))
      const tz=z+.32*dz+lane*(.61*sin(angle)+.23*cos(.37*t+seed))
      if(reset){
        f.x=tx
        f.z=tz
        f.heading=atan2(.61*cos(angle),-.96*sin(angle))
        f.tail=seed+9*t
        f.fear=0
        f.bank=0
      }
      f.dx=1.74*(tx-f.x)-.39*sin(angle)
      f.dz=1.74*(tz-f.z)+.26*cos(angle)
      f.fear*=exp(-dt*3.4)
      world.slipstream.sample(f.x,f.z,pressure)
      const push=Math.min(1.74,13*pressure.length())
      f.dx+=17*pressure.x
      f.dz+=17*pressure.y
      f.fear=Math.max(f.fear,push)
      avoid(f,lead.x,lead.z,4.87,1.44*shadow)
      avoid(f,hull.x,hull.y,6.28,run.x)
      avoid(f,blade.x,blade.z,5.5,1.32*run.z)
      avoid(f,x,z,1.64,1.43*strike)
      avoid(f,x+dx,z+dz,2.02,1.85*splash)
      for(const [lx,,lz] of moonLamps)avoid(f,lx,lz,1.14,1.34)
      f.depth=.25+.087*cos(seed+.61*t)+.08*sin(seed)+.129*f.fear
      for(let j=0;j<i;j++)separate(f,fry[j])
    }
    for(let i=0;i<fry.length;i++){
      const f=fry[i]
      const yaw=atan2(f.dz,f.dx)-f.heading
      const rate=2.85+4.1*f.fear+.6*sin(f.phase)
      const turn=clamp(atan2(sin(yaw),cos(yaw)),-rate*dt,rate*dt)
      f.heading+=turn
      const speed=Math.min(.79+.53*f.fear,hypot(f.dx,f.dz))
      f.x+=dt*speed*cos(f.heading)
      f.z+=dt*speed*sin(f.heading)
      f.tail+=dt*(5.27+8.03*speed+4.73*f.fear)
      pose.position.set(f.x,-f.depth,f.z)
      pose.scale.setScalar(f.size)
      const bank=.41*clamp(turn/Math.max(.001,dt*rate),-1,1)
      f.bank+=(bank-f.bank)*(1-exp(-13*dt))
      pose.rotation.set(f.bank,-f.heading,.093*sin(f.phase+t),'YZX')
      pose.updateMatrix()
      school.setMatrixAt(i,pose.matrix)
      motion.setXYZW(i,f.tail,.41+.51*speed,.44-.37*cos(f.phase),.78)
    }
    if(carp.visible){
      school.material.uniforms.leap.value.set(dx,dz,duration,age)
      carp.updateMatrix()
      school.setMatrixAt(count,carp.matrix)
      motion.setXYZW(count,beat.x,beat.y,0,1)
      count++
    }
    school.instanceMatrix.needsUpdate=true
    motion.needsUpdate=true
  }
}
