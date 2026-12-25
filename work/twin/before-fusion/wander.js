import * as T from 'three'
import {clamp} from './ground.js'
import {bindControls} from './controls.js'
import {thirdPerson} from './camera.js'
import {archLevel,lakeObstacle} from './lake-ground.js'
const {sin,cos,atan2,hypot,exp,max,abs}=Math

export function wander(canvas,avatar,camera,assets,events){
  const p=avatar.root.position
  const view=thirdPerson(camera,avatar.root)
  let world,face,flight,altitude,flying
  let lateral=0,forward=0
  const gate=new T.Vector3()
  const input=bindControls(canvas,{
    ...events,reset,toggle,atGate,
    turn:view.turn,center:()=>view.center(face),quiet:view.quiet,
    cycle:view.cycle,zoom:view.zoom,
    stop(){lateral=forward=0}
  })
  const shade=new T.Mesh(new T.PlaneGeometry(1.55,1.24),new T.MeshBasicMaterial({
    color:0x161721,transparent:true,opacity:.78,map:assets.soft,depthWrite:false
  }))
  shade.rotation.x=-Math.PI/2
  const normal=new T.Vector3()
  function reset(){
    const [x,z,yaw]=world.spawn
    face=yaw-(world.west?clamp((.69-camera.aspect)*.58,0,.14):0)
    flying=false
    flight=0
    altitude=0
    input.clear()
    p.set(x,world.height(x,z)+.04,z)
    avatar.root.rotation.set(0,-face,0)
    avatar.resetGait()
    input.setFlying(false)
    view.reset(world,face)
    if(world.west)events.sight(p)
  }
  function enter(next){
    world=next
    world.scene.add(avatar.root,shade)
    reset()
  }
  function atGate(x,y){
    if(world.west && Math.hypot(p.x-world.gate[0],p.z-world.gate[2])>20)return false
    gate.fromArray(world.focus).project(camera)
    const dx=(gate.x*.5+.5)*innerWidth-x
    const dy=(.5-gate.y*.5)*innerHeight-y
    return gate.z>=-1 && gate.z<1 && hypot(dx,dy)<innerHeight*.135
  }
  function safe(x,z){
    return world.canWalk(x,z) && world.trunks.every(([tx,tz,r])=>hypot(tx-x,tz-z)>r+.14)
  }
  function toggle(){
    if(flying && !safe(p.x,p.z)){
      events.message('请飞到石径、花堤或桥面上方再落地')
      return
    }
    flying=!flying
    altitude=flying?p.y+2.84:0
    input.setFlying(flying)
  }
  function clearance(x,z){
    if(world.west)return max(.19,world.flightFloor(x,z)+.36,world.height(x,z)+.28)
    if(!world.lake)return max(1,world.flightFloor(x,z)+.57)
    if(abs(z)<2.28 && abs(x)<12.25){
      if(hypot(x,archLevel(p.y+1.65))<4.06)return .18
      const bx=clamp(x,-12,12)
      return world.height(bx,0)+1.25
    }
    return max(.17,world.height(x,z)+.32,lakeObstacle(x,z))
  }
  function step(t,dt,zoom){
    const move=events.idle() && (flying || flight<.48)
    const heading=view.update(dt)
    const xIn=move?input.lateral:0
    const fwd=move?input.forward:0
    const rate=(flying?8.8:2.62)*(input.fast?1.95:1)
    const speed=rate/max(1,hypot(xIn,fwd))
    // Smooth in camera space so steering stays coupled to the visible
    // heading. Brake faster than we accelerate, especially on narrow paths.
    const response=1-exp(-(xIn || fwd?17:30)*dt)
    lateral+=(xIn*speed-lateral)*response
    forward+=(fwd*speed-forward)*response
    if(!move || abs(lateral)<.002)lateral=0
    if(!move || abs(forward)<.002)forward=0
    const dx=dt*(lateral*cos(heading)+forward*sin(heading))
    const dz=dt*(lateral*sin(heading)-forward*cos(heading))
    const x0=p.x,z0=p.z,ground=world.height
    let flightPose=Number(flying)
    if(flying){
      const limit=world.flightRadius || (world.lake?56:69)
      const allowed=(x,z)=>hypot(x,z)<limit && clearance(x,z)<p.y+1.03
      if(allowed(p.x+dx,p.z))p.x+=dx
      if(allowed(p.x,p.z+dz))p.z+=dz
      // Looking up or down while sightseeing must not steer altitude.
      altitude=clamp(altitude+(move?dt*6.2*input.vertical:0),clearance(p.x,p.z),world.ceiling||42)
      p.y+=(altitude-p.y)*(1-exp(-6*dt))
    }else{
      if(safe(p.x+dx,p.z))p.x+=dx
      if(safe(p.x,p.z+dz))p.z+=dz
      else if(dz && world.alongDike){
        const x=world.alongDike(p.x,p.z+dz)
        if(abs(x-p.x)<abs(dz)+.02 && safe(x,p.z+dz)){
          p.x=x
          p.z+=dz
        }
      }
      const y=ground(p.x,p.z)+.038
      const landing=flight>.03 || p.y-y>.32
      p.y+=max(-dt*12,(y-p.y)*(1-exp(-(landing?8:33)*dt)))
      // Keep the flying pose and prevent walking during a high descent.
      if(flight>0)flightPose=clamp((p.y-y)/1.25,0,1)
    }
    flight+=(flightPose-flight)*(1-exp(-8*dt))
    if(flight<.001)flight=0
    const distance=hypot(p.x-x0,p.z-z0)
    const target=distance>.0003?atan2(p.x-x0,z0-p.z):face
    if(!flying && fwd>.65 && abs(xIn)<.16 && distance>.001 && input.follow && !input.reverse){
      view.followCourse(dt,target)
    }
    const twist=atan2(sin(target-face),cos(target-face))
    face+=twist*(1-exp(-11*dt))
    avatar.root.rotation.y=-face
    avatar.update({time:t,dt,speed:distance/dt,distance:flying?0:distance,flight,turn:clamp(twist,-1,1),groundAt:ground})
    world.animateGate?.(p)
    view.place(dt,zoom,flight,input.reverse)
    shade.visible=flight<.37&&avatar.root.visible
    if(shade.visible){
      shade.position.set(p.x,ground(p.x,p.z)+.096,p.z)
      const a=ground(p.x-.26,p.z)-ground(p.x+.26,p.z)
      const b=ground(p.x,p.z-.26)-ground(p.x,p.z+.26)
      normal.set(a,.52,b).normalize()
      shade.quaternion.setFromUnitVectors(zAxis,normal)
    }
    if(move && distance>0){
      const [x,y,z]=world.gate
      const d=hypot(p.x-x,p.z-z)
      if(world.west)events.sight(p)
      events.proximity(d,abs(p.y+1-y))
    }
  }
  const zAxis=new T.Vector3(0,0,1)
  return {enter,step,position:p}
}
