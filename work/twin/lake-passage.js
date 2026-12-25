import * as T from 'three'
import {launch} from './lake-craft.js'
import {pressureRibbon,pressureVertex,pressureFragment} from './lake-pressure.js'
import {skyLight} from './firmament.js'

const {sin,cos,abs,max}=Math
const {smoothstep}=T.MathUtils
// Opposite sides of the arch. Keep the eastern return outside the mooring
// rope and the western bend well clear of the three stone lamps.
const waterway=[
  [-1.34,1.4],[-2.26,6.7],[-5.36,13],[-6.15,20],[-3.4,26.8],[3.4,29.7],
  [9.7,26.3],[11.4,19.6],[8.28,13.49],[2.17,9.06],[1.12,5.41],[1.4,.2],
  [2.14,-7],[5.82,-23],[10.1,-39],[11,-58.1],[7.1,-71.4],[1.1,-76.5],
  [-4.2,-72.62],[-2.48,-65],[1.64,-54],[-.63,-42],[.66,-31],
  [1.61,-22.4],[.4,-14],[-1.15,-5.2]
]
export function channel(points){
  const river=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true)
  river.arcLengthDivisions=960
  const length=river.getLength()
  return (distance,out)=>river.getPointAt(T.MathUtils.euclideanModulo(distance,length)/length,out)
}
const sample=channel(waterway)

// Follow the actual curve through the last thirteen metres instead of
// swinging a rigid triangle behind the transom when the boat turns.
export function sternWave(world,route,scale=1,skiff=null){
  const rows=36,g=new T.BufferGeometry(),uv=[],indices=[]
  for(let i=0;i<=rows;i++){
    uv.push(-1,i/rows,1,i/rows)
    const k=2*i
    if(i)indices.push(k-2,k,k-1,k-1,k,k+1)
  }
  const ribbon=skiff && pressureRibbon(skiff,uv,indices)
  const positions=new T.BufferAttribute(new Float32Array(3*uv.length/2),3)
  positions.setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',positions)
  g.setIndex(indices)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const uniforms={...world.assets.daylight,clock:world.time,veil:{value:world.assets.noise},run:{value:1}}
  if(ribbon)Object.assign(uniforms,ribbon.uniforms,{skiffLight:world.assets.skiffLight})
  const m=new T.ShaderMaterial({
    uniforms,defines:ribbon?{SKIFF:1}:{},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 path,place;
      ${pressureVertex}
      void main(){
        path=uv;
        vec3 p=position;
        #ifdef SKIFF
          p=displace(p);
        #endif
        place=p.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${skyLight}
      uniform float clock,run;
      uniform sampler2D veil;
      varying vec2 path,place;
      ${pressureFragment}
      vec4 trail(float oil,float grit){
        // At the clipped leading edge interpolation can produce a small
        // negative v. Keep the square root finite, even on grazing views.
        float v=clamp(path.y,.00001,1.);
        float x=abs(path.x)*(.94+4.21*v);
        float front=x-(.37+3.39*v+.24*sqrt(v))+.29*(oil-.5);
        float power=run;
        #ifdef SKIFF
          float spread=max(0.,flow.w-flow.x);
          front-=.26*spread+.065*flow.y*path.x;
          power=mix(flow.x,run,smoothstep(.092,.264,v));
        #endif
        float ripple=sin(19.*front-2.1*clock+3.2*oil);
        float foam=exp(-abs(front)*(16.-10.*v))+.41*exp(-9.*abs(front+.29));
        float track=exp(-2.9*x/(.53+v))*smoothstep(.19,.42,v)*(1.-v);
        float ridge=exp(-abs(front)*2.81)*(.22+.78*max(0.,ripple));
        float a=(.59*foam+.39*ridge+.24*track)*(.17+1.21*grit)*(.36+oil);
        a*=smoothstep(.0,.102,v)*(1.-smoothstep(.24,1.,v))*power;
        vec3 hue=mix(vec3(.225,.416,.482),vec3(.754,.866,.882),foam);
        #ifdef SKIFF
          float cut=clamp(.24+.53*grit+.27*oil+.095*ripple,.12,.96);
          float second=exp(-abs(front-.31-.32*v)*12.1);
          float foamlets=.29*cut*second*smoothstep(.0,.27,v)*(1.-smoothstep(.37,.92,v));
          a=a*(.21+.54*cut)+foamlets*power;
          hue=mix(vec3(.048,.137,.164),hue,.63+.33*cut);
        #endif
        return vec4(hue*ambientSky(),min(.66,a));
      }
      void main(){
        if(cameraPosition.y<0.)discard;
        float d=length(cameraPosition-vec3(place.x,0.,place.y));
        float oil=texture2D(veil,place*.47+vec2(-.033,.022)*clock).r;
        float grit=texture2D(veil,place*2.16+vec2(.035,.047)*clock).r;
        #ifdef SKIFF
          if(path.y<0.)gl_FragColor=pressure(oil,grit);
          else if(path.y>1.5)gl_FragColor=eddy(oil,grit);
          else gl_FragColor=trail(oil,grit);
        #else
          gl_FragColor=trail(oil,grit);
        #endif
        gl_FragColor.a*=1.-smoothstep(44.,96.,d);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=false
  mesh.name='trailing-wake'
  world.scene.add(mesh)
  const point=new T.Vector3(),ahead=new T.Vector3()
  return (distance,visible,speed)=>{
    mesh.visible=visible
    if(!visible)return
    m.uniforms.run.value=speed
    route(distance+2.37*scale,ahead)
    for(let i=0;i<=rows;i++){
      const f=i/rows
      route(distance+(2.11-13.6*f)*scale,point)
      const n=(.94+4.21*f)*scale/point.distanceTo(ahead)
      const x=(point.z-ahead.z)*n,z=(ahead.x-point.x)*n
      positions.setXYZ(2*i,point.x-x,.011,point.z-z)
      positions.setXYZ(2*i+1,point.x+x,.011,point.z+z)
      ahead.copy(point)
    }
    ribbon?.update(positions,world.time.value)
    positions.needsUpdate=true
  }
}

export function passage(world){
  const flame=[0,0,0,0]
  const hullInverse=new T.Matrix4(),wickCentre=new T.Vector3()
  world.assets.skiffLight={value:flame}
  world.assets.hullInverse={value:hullInverse}
  world.assets.wickCentre={value:wickCentre}
  const {boat,lamp,sweep,row}=launch(world)
  const pose=new T.Vector4(),lantern=new T.Vector3(),blade=new T.Vector3()
  const fore=new T.Vector3(),aft=new T.Vector3(),motion=new T.Vector4(1,0,0,1)
  const wake=sternWave(world,sample,1,{boat,sweep,blade,motion})
  let held=0,drift=1,started=false
  // A traveller giving chase can climb above the awning. In the low arch
  // keep both lanes open by yielding, never by lifting someone into stone.
  function cover(x,z,margin=0){
    x-=pose.x
    z-=pose.y
    if(abs(x)>4+margin || abs(z)>4+margin)return 0
    const u=x*pose.z+z*pose.w,v=abs(z*pose.z-x*pose.w)
    if(v>1.04+margin || u>3.16+margin || u< -3.16-margin)return 0
    if(u< -1.78+margin && u> -2.85-margin && v<.69+margin)return 2.38
    if(u< -1.88-margin)return .952
    if(u>1.98+margin)return .81
    return 1.87
  }
  function cameraLimit(target,dir,limit){
    if(abs(target.x-pose.x)>limit+4 || abs(target.z-pose.y)>limit+4)return limit
    for(let d=.16;d<limit;d+=.15){
      const h=target.y+dir.y*d
      if(h<2.54 && h<cover(target.x+dir.x*d,target.z+dir.z*d,.12)+.16)return d
    }
    return limit
  }
  function progress(t){
    return t*1.427+.114*sin(t*2.15-.2)+.448*sin(t*.53)
  }
  function update(t,camera,player,dt){
    if(!started){
      started=true
      // A saved viewpoint can open directly over the channel.
      sample(progress(t),fore)
      if(player.y<2.54 && fore.distanceToSquared(player)<25)held=7.7
    }
    let yieldTo=1
    if(player.y<2.54){
      const x=player.x-pose.x,z=player.z-pose.y
      if(x*x+z*z<81){
        // Use the next bend rather than the tangent. A stopped sword just
        // inside a turn can be outside the present beam but on the route.
        sample(progress(t-held)+3.17,fore)
        const gap=Math.hypot(player.x-fore.x,player.z-fore.z)
        if(x*pose.z+z*pose.w>0)yieldTo=smoothstep(gap,1.89,4.04)
      }
    }
    drift+=(yieldTo-drift)*(1-Math.exp(-dt*5.1))
    held+=dt*(1-drift)
    const travel=t-held,stroke=travel*2.15
    const distance=progress(travel)
    sample(distance,boat.position)
    sample(distance+1.7,fore)
    sample(distance-1.7,aft)
    // The bend across a boat length drives heel and pressure on the outside.
    const turn=((fore.x-boat.position.x)*(boat.position.z-aft.z)-
      (fore.z-boat.position.z)*(boat.position.x-aft.x))/2.89
    const run=drift*(1+.172*cos(stroke-.2)+.166*cos(.53*travel))
    const heel=T.MathUtils.clamp(turn*run*2.65,-1,1)
    fore.sub(aft).normalize()
    boat.position.y=.021*sin(1.78*t)+.013*cos(t*2.38+.6)
    boat.rotation.set(.019*sin(1.72*t-.7)+.024*heel,-Math.atan2(fore.z,fore.x),
      .009*sin(stroke+.8)*drift+.002*cos(1.77*t),'YXZ')
    lamp.rotation.set(.073*cos(1.83*t)-heel*.061,.076*sin(t*.767),.044*sin(2.23*t+.42))
    const dip=-.032+.121*sin(stroke*2-.63)
    sweep.rotation.set(.24*sin(stroke),.374*sin(stroke),dip*drift-.19*(1-drift),'YZX')
    const distance2=camera.position.distanceToSquared(boat.position)
    boat.visible=distance2<220*220
    // Keep the grip in sync at every visible distance. Rebuild fabric
    // normals only where the moving sleeve fills enough pixels to see.
    if(boat.visible)row(distance2<24*24)
    pose.set(boat.position.x,boat.position.z,fore.x,fore.z)
    boat.updateMatrixWorld()
    lantern.set(0,-.32,0).applyMatrix4(lamp.matrixWorld).toArray(flame)
    hullInverse.copy(boat.matrixWorld).invert()
    wickCentre.copy(lantern).applyMatrix4(hullInverse)
    flame[3]=1.14+.041*sin(4.3*t)+.026*sin(7.21*t+.84)
    blade.set(-2.04,-1.07,0).applyMatrix4(sweep.matrixWorld)
    const immersion=smoothstep(-blade.y,.0,.21)*drift*(.46+.54*abs(cos(stroke)))
    const decay=run<motion.w ? .86 : 1.7
    motion.set(run,heel,immersion,motion.w+(run-motion.w)*(1-Math.exp(-dt*decay)))
    wake(distance,distance2<115*115,motion.w)
  }
  const fixed=world.flightFloor
  world.flightFloor=(x,z)=>max(fixed(x,z),cover(x,z,.44))
  return {pose,flame,blade,motion,cover,cameraLimit,update}
}
