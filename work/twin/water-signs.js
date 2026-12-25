import * as T from 'three'
import {skyLight} from './firmament.js'

// One instanced pass for the water's response. Each mark stores the
// contact point, game time and size. Nothing follows the emitter once it
// has left the surface. Negative sizes are quiet rings without spray.
export function waterSigns(world){
  const capacity=48,drops=98
  const events=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
  const impulses=new T.InstancedBufferAttribute(new Float32Array(2*capacity),2)
  const positions=[],indices=[]
  for(let i=0;i<=drops;i++){
    positions.push(-1,-1,i,-1,1,i,1,1,i,1,-1,i)
    const k=i*4
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  // Bend the thinning sheet over its outer rim before it separates.
  const segments=120,levels=5
  const beadEnd=indices.length
  for(let i=0;i<=segments;i++){
    const angle=i*2*Math.PI/segments
    for(let j=0;j<levels;j++){
      const k=positions.length/3
      positions.push(angle,0,-1-j/(levels-1))
      if(i && j)indices.push(k-levels-1,k-levels,k,k-levels-1,k,k-1)
    }
  }
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('contact',events.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('impulse',impulses.setUsage(T.DynamicDrawUsage))
  geometry.setIndex(indices)
  geometry.instanceCount=capacity
  const material=new T.ShaderMaterial({
    uniforms:{
      ...world.assets.daylight,clock:world.time,skiffLight:world.assets.skiffLight,
      grainMap:{value:world.assets.noise},corrugation:{value:world.assets.ripples}
    },
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      ${skyLight}
      attribute vec4 contact;
      attribute vec2 impulse;
      uniform float clock;
      uniform vec4 skiffLight;
      varying vec2 xy;
      varying vec4 wave;
      varying vec3 lighting;
      varying vec2 chart;
      varying float foam;

      void main(){
        gl_Position=vec4(2.,2.,2.,1.);
        float age=clock-contact.z;
        float scale=abs(contact.w);
        if(age<0. || age>2.8 || scale<.01 || cameraPosition.y<0.)return;
        vec3 p=vec3(contact.x,.012,contact.y);
        float depth=length(cameraPosition-p);
        if(depth>65.)return;
        float fade=1.-smoothstep(31.,65.,depth);
        float seed=dot(contact.xy,vec2(1.23,3.92))+contact.z*1.43;
        vec2 lightOffset=skiffLight.xz-contact.xy;
        float amber=skiffLight.w*exp(-.41*dot(lightOffset,lightOffset));
        lighting=ambientSky()+amber*vec3(.91,.367,.073);
        xy=position.xy;
        chart=vec2(0.);
        foam=0.;
        if(position.z==0.){
          // Stretch the leading crest along the approach. The return
          // wave stays centred on the original point of contact.
          float f=age/(1.03+min(1.65,scale*1.46));
          if(f>=1.)return;
          float radius=scale*(.026+1.42*f-.41*f*f);
          vec2 travel=impulse*(1.-f);
          vec2 offset=xy*(radius+.088);
          p.xz+=offset+travel*(.126*radius+.14*dot(travel,offset));
          float presence=smoothstep(.0,.051,age)*(1.-smoothstep(.079,1.,f));
          wave=vec4(radius,fade*presence,seed,0.);
          chart=p.xz+age*vec2(.018,-.086);
          if(contact.w>0.)foam=(1.-smoothstep(.038,.57,age))*min(1.,scale*1.4);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          return;
        }
        if(contact.w<0. || age>.86)return;
        float root=sqrt(min(1.4,scale));
        if(position.z<0.){
          // A thin sheet bends out, tears into fingers, then folds back.
          // Its high points share their launch azimuth with the droplets.
          float t=age/(.241*root);
          if(t>=1. || depth>31.)return;
          float v=-position.z-1.;
          float spin=position.x+seed;
          vec2 axis=vec2(cos(spin),sin(spin));
          float lip=.47+.219*sin(3.*spin+seed)+.139*cos(7.*spin-.93*seed);
          lip+=.097*sin(11.*spin-.51*t)+.045*cos(17.*spin+seed);
          float surge=dot(axis,impulse);
          float tear=.37+1.01*lip+.194*surge;
          float lift=4.*t*(1.-t);
          float r=.057+.11*t+v*v*(.053+.094*t+.019*lip)-.018*lift*sin(3.14159*v);
          p.xz+=scale*(axis*r+impulse*(.008+.086*t));
          p.y+=scale*lift*sin(v*1.77)*.094*max(.05,tear);
          xy=vec2(lip,v);
          chart=vec2(1.66*axis.x+1.79*axis.y+.13*seed,1.97*axis.y+v*.38-t*.43);
          float visibility=fade*(1.-smoothstep(14.,31.,depth));
          wave=vec4(lift,visibility*(1.-smoothstep(.52,.99,t)),surge,-1.);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          return;
        }
        float spin=position.z*2.399963+seed;
        float random=fract(17.619*sin(spin*3.7));
        float mass=fract(23.5*random);
        float t=age-.067*mass;
        vec2 axis=vec2(cos(spin),sin(spin));
        float speed=(.81+2.21*random*random+.36*dot(axis,impulse))*root;
        p.y+=t*(speed-4.9*t);
        if(t<=0. || p.y<.014)return;
        vec2 horizontal=(axis*(.79+.88*mass-.23*random)+impulse*.61)*scale;
        p.xz+=axis*((.062+.034*mass)*scale)+horizontal*t;
        vec4 eye=viewMatrix*vec4(p,1.);
        vec3 velocity=mat3(viewMatrix)*vec3(horizontal.x,speed-9.8*t,horizontal.y);
        float projected=length(velocity.xy);
        vec2 along=projected>.01?velocity.xy/projected:vec2(0.,1.);
        vec2 across=vec2(along.y,-along.x);
        float size=scale*(.0026+.0049*mass*mass);
        eye.xy+=size*(across*xy.x+along*xy.y*(1.+.49*projected));
        gl_Position=projectionMatrix*eye;
        wave=vec4(random,fade*.82*smoothstep(.01,.071,p.y),velocity.y,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grainMap,corrugation;
      varying vec2 xy;
      varying vec4 wave;
      varying vec3 lighting;
      varying vec2 chart;
      varying float foam;
      void main(){
        vec3 cool=vec3(.017,.081,.108);
        vec3 sky=vec3(.768,.89,.979);
        vec3 light;
        float alpha;
        if(wave.w<-.5){
          // Thinner sheets break first at the low saddles, leaving
          // transient filaments, a broken bright lip and a receding toe.
          float film=texture2D(grainMap,chart*vec2(.98,.68)).r;
          float grit=texture2D(grainMap,chart*vec2(2.71,1.94)+.18*film).r;
          vec2 folds=texture2D(corrugation,chart*vec2(.88,.54)).rg-.5;
          float slope=.39*folds.x+.21*folds.y+.42*(film-.5);
          float reach=.16+.81*xy.x+.61*(film-.5)+.62*(grit-.5)+.19*wave.z;
          float height=xy.y-clamp(reach+.24,.03,.953);
          float thickness=.046+.034*grit;
          float strand=exp(-abs(height)/thickness);
          float wet=1.-smoothstep(-.039,.046,height);
          float gloss=smoothstep(-.017,.24,slope+.074*xy.y);
          float toe=1.-smoothstep(.0,.41,xy.y);
          float lace=smoothstep(.32,.62,film+.74*(grit-.51)+.16*wave.z);
          float split=smoothstep(.19,.52,reach-.32*xy.y+.37*toe);
          light=mix(cool,sky,.041+.62*gloss+.47*strand+.19*toe*lace);
          float body=wet*(.065+.19*gloss+.139*toe)*(.48+.73*lace);
          float dissolve=smoothstep(.016,.29,xy.y+.09*slope)*(1.-smoothstep(.9,1.,xy.y));
          alpha=wave.y*split*dissolve*(body+.51*strand*lace)*smoothstep(.0,.29,wave.x);
        }else if(wave.w>.5){
          float r=length(xy*vec2(1.+.164*xy.y,1.));
          float edge=1.-smoothstep(.76,1.,r);
          float highlight=1.-smoothstep(.0,.47,length(xy-vec2(-.18,.24)));
          float bead=.23+.36*smoothstep(.55,.95,r)+1.41*highlight;
          light=mix(cool,sky,bead);
          alpha=wave.y*edge*(.55+.45*wave.x);
        }else{
          float angle=atan(xy.y,xy.x);
          float crest=wave.x*(1.+.023*sin(angle*7.+wave.z)+.017*cos(angle*5.-wave.z));
          vec2 drift=texture2D(corrugation,chart*.83).rg-.5;
          float choppy=drift.y+.46*drift.x;
          float d=length(xy)*(wave.x+.088)-crest+choppy*min(.036,.12*wave.x);
          float pixel=fwidth(d);
          float w=.005+.005*wave.x+min(.036,pixel*.59);
          float cut=1.-smoothstep(.038,.18,pixel);
          float facing=.51+.23*sin(5.*angle+wave.z)+.16*sin(11.*angle-wave.z)+.44*choppy;
          float leader=exp(-abs(d)/w);
          float echo=d+.26*wave.x;
          float behind=exp(-abs(echo)/w);
          float trough=exp(-abs(d+.085*wave.x)/w);
          float shine=smoothstep(-.34*w,.67*w,d)*leader+.47*smoothstep(-w,w,echo)*behind;
          float ring=leader+.47*behind;
          float peak=shine/max(.0001,ring+.54*trough);
          light=mix(cool,sky,.037+peak*(.55+.786*facing));
          alpha=wave.y*(ring+.19*trough)*(.084+.321*facing)*cut;
          if(foam>0.){
            float bubbles=texture2D(grainMap,chart*4.43+.204*drift).r;
            float streak=texture2D(grainMap,chart*1.58+.082*bubbles).r;
            float pinholes=texture2D(grainMap,chart*24.76+.42*drift).r;
            float froth=smoothstep(.54,.88,bubbles+.41*(streak-.5)+.27*choppy+.69*(pinholes-.63));
            float lace=exp(-abs(d+.021)*14.)+.59*(1.-smoothstep(.14,.87,length(xy)));
            float gaps=smoothstep(.35,.72,pinholes+.29*(bubbles-.53));
            float frothAlpha=wave.y*foam*lace*(.012+.41*froth)*(.23+.77*gaps);
            light=mix(light,mix(cool,sky,.28+.74*froth),frothAlpha/max(.001,alpha+frothAlpha));
            alpha+=frothAlpha;
          }
          alpha*=1.-smoothstep(.91,1.,length(xy));
        }
        gl_FragColor=vec4(light*lighting,alpha);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.name='water-touch'
  mesh.renderOrder=1
  world.scene.add(mesh)
  let count=0,dirty=false
  function touch(x,z,t,size,dx=0,dz=0){
    if(count===capacity){
      events.array.copyWithin(0,4)
      impulses.array.copyWithin(0,2)
      count--
    }
    const speed=Math.max(1,Math.hypot(dx,dz))
    events.setXYZW(count,x,z,t,size)
    impulses.setXY(count,dx/speed,dz/speed)
    count++
    dirty=true
  }

  function update(t){
    // Most contacts are small, quiet rings. Retire spent instances in
    // order and skip the entire spray range after the last bead falls.
    let active=0,draw=6
    for(let i=0;i<count;i++){
      const age=t-events.getZ(i)
      const size=events.getW(i)
      if(age>=1.03+Math.min(1.65,Math.abs(size)*1.46))continue
      if(i!==active){
        events.copyAt(active,events,i)
        impulses.copyAt(active,impulses,i)
        dirty=true
      }
      if(size>0 && age<.86){
        const sheet=age<.241*Math.sqrt(Math.min(1.4,size))
        draw=Math.max(draw,sheet?indices.length:beadEnd)
      }
      active++
    }
    count=active
    mesh.visible=count>0
    geometry.instanceCount=count
    geometry.setDrawRange(0,draw)
    if(dirty){
      impulses.needsUpdate=true
      events.needsUpdate=true
      dirty=false
    }
  }
  return {touch,update}
}
