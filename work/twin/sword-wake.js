import * as T from 'three'
import {MeshLineGeometry} from 'meshline'
import {
  BatchedRenderer,ParticleSystem,ConstantValue,ColorOverLife,Gradient,
  SizeOverLife,PiecewiseBezier,Bezier,RotationOverLife,ForceOverLife
} from 'three.quarks'
import {random} from '../game/materials.js'

const {abs,cos,sin,exp,min,max}=Math
const {smoothstep}=T.MathUtils

// Follow the bevel of 玉魄 to the two tips of the cloud-shaped guard.
// The points after the guard sample the path in world space.
const bevel=[[-1.63,.018],[-1.46,.065],[-1.24,.095],[-.68,.105],
  [.33,.116],[.59,.124],[.67,.15],[.72,.178]]
const segments=40
const guard=bevel.length-1
const count=guard+segments+1

function strand(hand,uniforms){
  const geometry=new MeshLineGeometry()
  geometry.setPoints(new Float32Array(3*count),u=>{
    const i=u*(count-1)
    if(i<=guard)return .042+.09*smoothstep(i,guard-3,guard)
    const v=(i-guard)/segments
    return (.132+.37*sin(Math.PI*v))*(1-.83*v)
  })
  for(const name of ['position','previous','next'])geometry.attributes[name].setUsage(T.DynamicDrawUsage)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...uniforms,gold:{value:hand>0?1:0}},
    vertexShader:`
      attribute vec3 previous,next;
      attribute float side,width;
      uniform float rush,gold,lake;
      uniform vec3 foot;
      varying vec2 st;
      varying float fade;
      void main(){
        st=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 tangent=mat3(modelViewMatrix)*(next-previous);
        // A perspective tangent in eye space stays finite across the near
        // plane and has the same metre scale on wide and portrait views.
        vec2 d=tangent.xy*(-p.z)+p.xy*tangent.z;
        vec2 across=vec2(-d.y,d.x)/max(.00001,length(d));
        fade=smoothstep(.6,1.95,-p.z);
        float face=length(d)/max(.00001,length(p.xyz)*length(tangent));
        fade*=smoothstep(.016,.19,face);
        vec3 offset=position-foot;
        float tail=smoothstep(.15,.23,uv.x);
        fade*=mix(1.,smoothstep(.32,.85,length(offset.xz)),tail);
        // In a steep descent a past sample can be above the rider and
        // between the lens and her skirt. Soften that part of the wake.
        vec3 heel=(viewMatrix*vec4(foot,1.)).xyz;
        vec2 local=p.xy*(heel.z/min(-.4,p.z))-heel.xy;
        float body=(1.-smoothstep(.21,.48,abs(local.x)))*smoothstep(.04,.25,local.y);
        fade*=1.-.92*body*tail;
        if(cameraPosition.y<0.)fade*=1.-.52*lake;
        float span=width*(1.-.38*gold)*(.7+.51*rush);
        p.xy+=across*side*.5*span*fade;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float fade;
      uniform float clock,rush,light,gold,lake;
      void main(){
        float u=st.x;
        float tail=smoothstep(.135,.32,u);
        float scroll=13.*u-clock*3.2+1.3*gold;
        float glint=pow(max(0.,cos(scroll)),8.);
        float v=2.*st.y-1.;
        float d=v-.26*tail*sin(scroll);
        float aa=min(.45,.64*fwidth(v));
        float core=1.-smoothstep(.025,.12+aa,abs(d));
        float twist=abs(d-.49*sin(10.2*u-.5*clock));
        float silk=tail*(1.-smoothstep(.01,.066+aa,twist));
        float wash=max(0.,1.-abs(v));
        float trace=.255*wash*wash+.61*core+.414*silk;
        float fall=fade*smoothstep(0.,.11,u)*(1.-smoothstep(.44,.99-.17*gold,u));
        float strength=light*fall*(.39+.25*rush+.24*glint)*(.67+.33*tail);
        vec3 jade=mix(vec3(.11,.63,.56),vec3(.21,.81,.86),lake);
        vec3 amber=mix(vec3(1.08,.61,.18),vec3(1.1,.53,.42),lake);
        vec3 ink=mix(jade,amber,gold);
        vec3 pearl=mix(vec3(.64,1.32,1.07),vec3(1.42,1.01,.54),gold);
        gl_FragColor=vec4(mix(ink,pearl,core*(.52+.39*glint)),strength*trace);
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name=hand>0?'流金':'玉魄'
  mesh.frustumCulled=false
  mesh.renderOrder=4
  return mesh
}

// One instanced batch for the short-lived sparks and slower, turning petals.
// Quarks owns the particle pool, forces, age curves and per-instance buffers.
function spray(){
  let rng,burst,bank,lake,level
  const shape={
    update(){},
    initialize(p){
      const petal=rng()<(burst ? .48 : .23)
      const size=petal ? .052+.057*rng() : .055+.081*rng()
      p.uvTile=petal?1:0
      p.life=petal ? .61+.42*rng() : .27+.33*rng()
      p.rotation=6.28*rng()
      p.startSize.set(size,petal?size*(.4+.46*rng()):size,1)
      if(petal)p.startColor.set(1.22,lake ? .46 : .74,lake ? .57 : .24,.89)
      else if(rng()<.57)p.startColor.set(.69,1.74,1.43,.93)
      else p.startColor.set(1.71,1.17,.46,.98)
      if(burst){
        const angle=6.28*rng(),x=sin(angle),z=cos(angle)
        const radius=.17+.41*rng()
        const outward=.63+1.21*rng()
        const rise=burst>0?2.21+3.55*rng():.48+1.24*rng()
        p.position.set(radius*x,level+.09*rng(),radius*z)
        p.velocity.set(outward*x-.68*z,rise,outward*z+.68*x)
      }else{
        const hand=bank || (rng()<.5?-1:1)
        p.position.set(hand*(.15+.04*rng()),.04,.72+.38*rng())
        p.velocity.set(hand*(.19+rng()*(bank?1.95:.74)),.26+.98*rng(),.61+.98*rng())
      }
    }
  }
  const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  const system=new ParticleSystem({
    material,shape,worldSpace:true,onlyUsedByOther:true,renderOrder:5,uTileCount:2,
    emissionOverTime:new ConstantValue(0),
    behaviors:[
      new ColorOverLife(new Gradient([[new T.Vector3(1,1,1),0],[new T.Vector3(.84,.91,1),1]],
        [[0,0],[1,.1],[.76,.48],[0,1]])),
      new SizeOverLife(new PiecewiseBezier([[new Bezier(.69,1.43,1.1,.22),0]])),
      new RotationOverLife(new ConstantValue(3.74)),
      new ForceOverLife(new ConstantValue(.31),new ConstantValue(-2.67),new ConstantValue(.16))
    ]
  })
  const batch=new BatchedRenderer()
  batch.addSystem(system)
  batch.add(system.emitter)
  const sprites=batch.batches[0]
  sprites.material.vertexShader=sprites.material.vertexShader.replace('#include <soft_vertex>',
    'vColor.a*=smoothstep(.83,2.09,-mvPosition.z)*(cameraPosition.y<0. ? .26 : 1.);')
  sprites.material.fragmentShader=sprites.material.fragmentShader.replace('#include <tile_fragment>',`
    vec2 q=vec2(fract(2.*vUv.x),vUv.y)*2.-1.;
    if(vUv.x>.5){
      q.y+=.24*q.x*q.x;
      q.x+=.16*q.y;
      float notch=.26*smoothstep(.41,.83,q.y)*exp(-23.*q.x*q.x);
      diffuseColor.a*=1.-smoothstep(.53,.94,length(q)+notch);
      diffuseColor.rgb*=.84+.29*smoothstep(-.61,.16,q.x);
    }else{
      float rays=abs(q.x*q.y);
      diffuseColor.a*=exp(-4.1*dot(q,q))*(.34+.66*exp(-44.*rays));
    }`)
  function emit(amount,matrix,world,lift=0,side=0){
    burst=lift
    bank=side
    lake=world.lake
    if(lift){
      const [x,y,z]=matrix.elements.slice(12,15)
      level=world.height(x,z)-y+.12
      if(abs(level)>1.4)return
    }
    // Drive the public emitter explicitly at the sword or the ground contact.
    const state=system.emissionState
    state.waitEmiting=amount
    system.emit(0,state,matrix)
  }
  function reset(){
    rng=random(31391)
    system.restart()
    batch.visible=false
    sprites.geometry.instanceCount=0
  }
  function dispose(){
    system.dispose()
    sprites.dispose()
    sprites.material.dispose()
    sprites.settings.material.dispose()
    material.dispose()
  }
  return {batch,system,emit,reset,dispose}
}

export function createSwordWake(avatar){
  const {root,sword}=avatar
  const group=new T.Group()
  group.name='御剑 · 流云'
  const uniforms={clock:{value:0},rush:{value:0},light:{value:0},lake:{value:0},foot:{value:root.position}}
  const trails=[strand(-1,uniforms),strand(1,uniforms)]
  const sparks=spray()
  group.add(...trails,sparks.batch)
  const marks=Array.from({length:52},()=>({point:new T.Vector3(),side:new T.Vector3(),time:0,stamp:0}))
  const center=new T.Vector3(),side=new T.Vector3(),point=new T.Vector3(),right=new T.Vector3()
  const last=new T.Vector3()
  let world,lastTime,previousFlight,lastYaw,used,rush,remainder
  function reset(){
    group.visible=false
    used=rush=remainder=0
    previousFlight=undefined
    sparks.reset()
  }
  function enter(next){
    world=next
    next.scene.add(group)
    uniforms.lake.value=Number(next.lake)
    reset()
    // Settle the batch's first material update before its first live burst.
    sparks.batch.update(0)
  }
  function trace(time,flight){
    const matrix=sword.matrixWorld
    center.set(0,.026,.72).applyMatrix4(matrix)
    side.setFromMatrixColumn(matrix,0).normalize()
    // Each sample consumes at least its share of .45 s or 7.4 m. Braking
    // on a fast mountain flight cannot pull an older, longer trail back in.
    const head=marks[0]
    const stamp=used?head.stamp+max((time-head.time)/.45,center.distanceTo(head.point)/7.4):0
    if(used<2 || head.time-marks[1].time>=.009){
      marks.unshift(marks.pop())
      used=min(marks.length,used+1)
    }
    marks[0].time=time
    marks[0].stamp=stamp
    marks[0].point.copy(center)
    marks[0].side.copy(side)
    const scale=sword.scale.x
    for(let k=0;k<2;k++){
      const hand=k*2-1
      const {position,previous,next}=trails[k].geometry.attributes
      for(let i=0;i<=guard;i++){
        const [z,x]=bevel[i]
        point.set(x*hand,.006+.02*smoothstep(i,guard-2,guard),z).applyMatrix4(matrix)
        position.setXYZ(2*i,point.x,point.y,point.z)
        position.setXYZ(2*i+1,point.x,point.y,point.z)
      }
      let index=1
      for(let i=1;i<=segments;i++){
        const u=i/segments
        const at=stamp-u
        while(index+1<used && marks[index].stamp>at)index++
        const old=marks[min(index,used-1)],recent=marks[index-1]
        const f=min(1,(recent.stamp-at)/max(.001,recent.stamp-old.stamp))
        point.lerpVectors(recent.point,old.point,f)
        right.lerpVectors(recent.side,old.side,f)
        const wave=8.3*u-3.2*time+hand
        const fan=sin(u*Math.PI)
        const spread=hand*(.178+(.14+.25*rush)*sin(4.45*u))+.218*fan*cos(wave)
        const draw=u*flight*(1.62+.54*rush)
        point.x+=right.x*spread*scale-right.z*draw
        point.z+=right.z*spread*scale+right.x*draw
        point.y=min(point.y,center.y+.39+u*.53)+fan*(.08+.26*sin(wave))-.11*u
        if(world.lake)point.y=max(.058,point.y)
        const j=2*(guard+i)
        position.setXYZ(j,point.x,point.y,point.z)
        position.setXYZ(j+1,point.x,point.y,point.z)
      }
      previous.array.set(position.array.subarray(0,-6),6)
      previous.array.set(position.array.subarray(0,6))
      next.array.set(position.array.subarray(6))
      next.array.set(position.array.subarray(-6),position.array.length-6)
      previous.needsUpdate=position.needsUpdate=next.needsUpdate=true
    }
  }
  function update(time,dt,flight,speed,ride){
    if(!world)return
    if(!root.visible || ride>=.08){
      if(previousFlight!==undefined)reset()
      return
    }
    if(!(dt>0))return
    if(previousFlight!==undefined && (time<=lastTime || time-lastTime>.16 ||
      last.distanceTo(root.position)>1.2+dt*57))reset()
    const lastFlight=previousFlight
    const yaw=root.rotation.y
    const turn=lastFlight===undefined?0:sin(yaw-lastYaw)/dt
    lastTime=time
    lastYaw=yaw
    previousFlight=flight
    last.copy(root.position)
    const active=flight>.12 && sword.visible
    trails[0].visible=trails[1].visible=active
    if(active){
      sword.updateWorldMatrix(true,false)
      const amount=world.profile.weather
      if(!ride && lastFlight<.23 && flight>=.23){
        sparks.emit(Math.round(24*amount),root.matrixWorld,world,1)
      }else if(lastFlight>.33 && flight<=.33){
        sparks.emit(Math.round(18*amount),root.matrixWorld,world,-1)
      }
      const lean=smoothstep(abs(turn),1.6,7)*smoothstep(speed,1,5)
      rush+=(smoothstep(speed,0,13)-rush)*(1-exp(-11*dt))
      uniforms.rush.value=rush
      uniforms.light.value=smoothstep(flight,.12,.71)*(1-smoothstep(ride,0,.08))
      uniforms.clock.value=time%(20*Math.PI)
      trace(time,flight)
      remainder+=dt*(1.6+28*rush+57*lean)*amount*uniforms.light.value
      const number=Math.floor(remainder)
      if(number){
        sparks.emit(number,sword.matrixWorld,world,0,lean>.24?Math.sign(turn):0)
        remainder-=number
      }
    }else used=rush=remainder=0
    if(sparks.system.particleNum)sparks.batch.update(dt)
    sparks.batch.visible=sparks.system.particleNum>0
    group.visible=active || sparks.batch.visible
  }
  function dispose(){
    group.removeFromParent()
    sparks.dispose()
    for(const line of trails){
      line.geometry.dispose()
      line.material.dispose()
    }
    world=null
  }
  return {enter,update,reset,dispose}
}
