import * as T from 'three'
import {seed} from './sculpt.js'
import {flyingLight} from './lake-light-field.js'
import {skyLight} from './firmament.js'
import {wakeSampling} from './wake-field.js'

// A sheet torn into droplets at its outside edge, then fine mist. Ballistic
// origins are in lake coordinates, including when the rider doubles back.
export function spindrift(world){
  const sizeLimit=1024
  const impacts=new Float64Array(sizeLimit)
  const origin=new T.InstancedBufferAttribute(new Float32Array(4*sizeLimit),4)
  const launch=new T.InstancedBufferAttribute(new Float32Array(4*sizeLimit),4)
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('start',origin.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('launch',launch.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  const material=new T.ShaderMaterial({
    uniforms:{...world.assets.daylight,clock:world.time,lantern:world.assets.skiffLight},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      ${skyLight}
      ${flyingLight}
      ${wakeSampling}
      attribute vec4 start,launch;
      uniform float clock;
      uniform vec4 lantern;
      varying vec4 tint;
      varying vec2 local;
      varying float clearance;
      void main(){
        float age=clock-start.z;
        bool haze=launch.w<0.;
        float gravity=haze?3.2:9.81;
        float life=2.*launch.y/gravity;
        gl_Position=vec4(2.,2.,2.,1.);
        if(age<0. || age>life || cameraPosition.y<0.)return;
        float f=age/life;
        vec3 p=vec3(start.x,.014,start.y)+launch.xyz*age;
        p.y-=.5*gravity*age*age;
        if(haze)p.y+=.22*f;
        p.xz+=vec2(.46,.129)*age*age;
        vec4 eye=viewMatrix*vec4(p,1.);
        vec3 speed=launch.xyz-vec3(0.,gravity*age,0.);
        vec2 velocity=(viewMatrix*vec4(speed,0.)).xy;
        vec2 along=normalize(velocity+vec2(.00001));
        vec2 across=vec2(-along.y,along.x);
        float radius=abs(launch.w);
        float reach=radius*1.08+min(.041,.0067*length(velocity));
        if(haze){
          radius*=.55+1.78*f;
          reach=1.6*radius;
        }
        vec2 offset=position.x*across*radius+position.y*along*reach;
        eye.xy+=offset;
        // A billowing quad straddles the lake. Fade against the actual
        // water plane before depth testing can cut a hard horizontal lip.
        vec2 foot=p.xz+vec2(dot(viewMatrix[0].xy,offset),dot(viewMatrix[2].xy,offset));
        clearance=(p.y+dot(viewMatrix[1].xy,offset)-wakeElevation(foot))/max(.028,radius*.87);
        gl_Position=projectionMatrix*eye;
        local=position.xy;
        vec3 ray=normalize(cameraPosition-p);
        float scatter=pow(max(0.,dot(-ray,skyKey(vec3(.295,.26,-.92)))),6.);
        vec3 sky=ambientSky()*vec3(.71,.855,.96);
        vec3 light=sky*(1.01+1.08*scatter);
        light+=pilotRadiance(p,vec3(.0,1.,.0),-ray,vec3(.66),.12);
        vec3 beam=p-lantern.xyz;
        light+=vec3(1.08,.44,.12)*lantern.w/(.62+dot(beam,beam));
        float visible=smoothstep(0.,.095,f)*(1.-smoothstep(haze?.56:.81,1.,f));
        visible*=smoothstep(.23,1.27,-eye.z);
        tint=vec4(light,start.w*visible);
      }
    `,
    fragmentShader:`
      varying vec4 tint;
      varying vec2 local;
      varying float clearance;
      void main(){
        float rim=max(0.,1.-dot(local,local));
        gl_FragColor=vec4(tint.rgb,tint.a*rim*rim*smoothstep(.0,1.,clearance));
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='掠水 · 碎沫'
  mesh.frustumCulled=false
  mesh.renderOrder=2
  world.scene.add(mesh)
  const random=seed(46807)
  let cursor=0,dirty=false,last=-Infinity
  function reset(){
    cursor=0
    last=-Infinity
    geometry.instanceCount=0
    impacts.fill(0)
    mesh.visible=false
  }
  reset()
  function emit(t,x,z,fx,fz,radius,power,dragon){
    const side=random()>.5?1:-1
    const angle=side*(1.12+random()*.93)
    const along=Math.cos(angle),across=Math.sin(angle)
    const nx=fx*along-fz*across,nz=fz*along+fx*across
    const distance=radius*((dragon?.42:.19)+.31*random())
    const haze=random()<.129
    const size=(.51+.54*power)*(dragon?1.46:1)
    const reach=(1.63+2.83*random())*size
    const up=(haze?.79+.31*random():1.18+2.53*random())*size
    const drag=1.21+2.13*random()
    const opacity=haze?.11:.73+.27*random()
    const width=haze?-.115-.159*random():.006+.021*random()**1.39
    origin.setXYZW(cursor,x+distance*nx,z+distance*nz,t,opacity*Math.min(1,power*1.6))
    launch.setXYZW(cursor,nx*reach+drag*fx,up,nz*reach+drag*fz,width*size)
    impacts[cursor]=width*size>.014?t+2*up/9.81:0
    cursor=(cursor+1)%sizeLimit
    geometry.instanceCount=Math.min(geometry.instanceCount+1,sizeLimit)
    last=t
    dirty=true
  }
  // Feed the heavier droplets back into the wave equation at the end
  // of their arc. The displacement and wind drift match the vertex path.
  function land(t,field,openWater){
    for(let i=0;i<geometry.instanceCount;i++){
      if(!impacts[i] || impacts[i]>t)continue
      impacts[i]=0
      const age=2*launch.getY(i)/9.81
      const x=origin.getX(i)+age*(launch.getX(i)+.46*age)
      const z=origin.getY(i)+age*(launch.getZ(i)+.129*age)
      const mass=Math.min(1,launch.getW(i)*23)*openWater(x,z)
      if(mass>0)field.press(x,z,.24+mass*.12,.0038*mass,.052*mass)
    }
  }
  function update(t){
    if(dirty){
      origin.needsUpdate=launch.needsUpdate=true
      dirty=false
    }
    if(geometry.instanceCount && t-last>2.4)reset()
    mesh.visible=geometry.instanceCount>0
  }
  return {emit,land,update,reset}
}
