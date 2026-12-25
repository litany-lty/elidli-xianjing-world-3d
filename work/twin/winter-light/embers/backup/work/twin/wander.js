import * as T from 'three'
import {clamp} from './ground.js'
import {bindControls} from './controls.js'
import {thirdPerson} from './camera.js'
import {laneX,shoreZ,islandZ,pavilion} from './extension-ground.js'
import {followIsland,ferryStart,islandEntry,inRetreat} from './taohua-ground.js'
import {followApproach} from './island-ground.js'
import {inReach,followReach,reachEntries} from './reach-ground.js'
import {toManor,westEntry,spurX,sheltered} from './mei-ground.js'
import {archLevel,lakeObstacle,lakeFlight,openLake,pathX} from './lake-ground.js'
const {sin,cos,atan2,hypot,exp,max,abs}=Math

export function wander(canvas,avatar,camera,assets,events){
  const p=avatar.root.position
  const view=thirdPerson(camera,avatar.root)
  let world,face,flight,altitude,flying
  let lateral=0,forward=0
  const gate=new T.Vector3()
  const input=bindControls(canvas,{
    ...events,reset,toggle,atGate,
    toIsland(){if(world.taohua)reset(islandEntry)},
    toManor(){if(world.manor)reset(westEntry)},
    toReeds(){if(world.reaches)reset(reachEntries.reeds)},
    toGorge(){if(world.reaches)reset(reachEntries.gorge)},
    turn:view.turn,center:()=>view.center(face),quiet:view.quiet,
    cycle:view.cycle,zoom:view.zoom,
    stop(){lateral=forward=0}
  })
  const shade=new T.Mesh(new T.PlaneGeometry(1.55,1.24),new T.MeshBasicMaterial({
    color:0x161721,transparent:true,opacity:.78,map:assets.soft,depthWrite:false
  }))
  shade.rotation.x=-Math.PI/2
  const normal=new T.Vector3()
  function reset(pose=world.spawn){
    events.resetTiming()
    // A narrow screen otherwise cuts through the bridge opening. Aim the
    // traveller and view together so forward input still follows the lens.
    if(world.lake && pose===world.spawn && camera.aspect<.8){
      pose=pose.slice()
      pose[2]+=.171*clamp((.8-camera.aspect)/.32,0,1)
    }
    const [x,z,yaw]=pose
    face=yaw
    // The gallery can start a flight over the bay at a surveyed altitude.
    altitude=pose[6]??0
    flying=altitude>0
    flight=Number(flying)
    input.clear()
    p.set(x,flying?altitude:world.height(x,z)+.04,z)
    avatar.root.rotation.set(0,-face,0)
    avatar.resetGait()
    input.setFlying(flying)
    view.reset(world,pose)
    if(world.expanded)events.sight(p,world)
  }
  function enter(next,viewpoint,photo){
    world=next
    world.scene.add(avatar.root,shade)
    if(photo)input.toggleQuiet()
    reset(viewpoint)
  }
  function atGate(x,y){
    if(world.expanded && p.z< -15)return false
    gate.fromArray(world.focus).project(camera)
    const dx=(gate.x*.5+.5)*innerWidth-x
    const dy=(.5-gate.y*.5)*innerHeight-y
    return gate.z>=-1 && gate.z<1 && hypot(dx,dy)<innerHeight*.135
  }
  function safe(x,z){
    if(world.reaches && inReach(x,z) && world.flightFloor(x,z)>world.height(x,z)+.61)return false
    if(!world.canWalk(x,z)){
      if(!world.walkBank?.(x,z))return false
      const y=world.height(x,z)
      if(y<.28 || world.flightFloor(x,z)>y+.56)return false
      const riseX=world.height(x+.19,z)-world.height(x-.19,z)
      const riseZ=world.height(x,z+.19)-world.height(x,z-.19)
      if(hypot(riseX,riseZ)>.41)return false
    }
    return world.trunks.every(([tx,tz,r])=>hypot(tx-x,tz-z)>r+.14)
  }
  function toggle(){
    if(world.taohua && inRetreat(p.x,p.z,.81)){
      events.message('请移到听潮亭檐外起落')
      return
    }
    if(world.manor && sheltered(p.x,p.z)){
      events.message('请移到梅庄檐外的雪地上起落')
      return
    }
    if(world.expanded && hypot(p.x-pavilion.x,p.z-pavilion.z)<4.3){
      events.message('亭檐下方有遮挡，请在木栈道上起落')
      return
    }
    if(flying && !safe(p.x,p.z)){
      events.message('请飞到石径、花堤或桥面上方再落地')
      return
    }
    flying=!flying
    altitude=flying?p.y+2.84:0
    input.setFlying(flying)
  }
  function clearance(x,z){
    if(!world.lake)return max(1,world.flightFloor(x,z)+.57)
    if(abs(z)<2.28 && abs(x)<12.25){
      if(hypot(x,archLevel(p.y+1.65))<4.06)return .18
      const bx=clamp(x,-12,12)
      return world.height(bx,0)+1.25
    }
    const obstacle=world.expanded?world.flightFloor(x,z):0
    return max(.17,world.height(x,z)+.32,lakeObstacle(x,z),obstacle>0?obstacle+.32:0)
  }
  // Guide a straight walk around the shoreline's bends. Turning across
  // the shore or using a strafe key always takes over from this assist.
  function followPath(dx,dz){
    if(world.reaches && inReach(p.x,p.z)){
      const step=followReach(p.x,p.z,dx,dz)
      if(step)return step
    }
    if(world.manor && p.x<spurX+1.5 && p.z> -66 && p.z< -28){
      const course=toManor(p.x,p.z,dx,dz)
      if(p.x< -32 || course[0]!==dx)return course
    }
    if(world.taohua && p.x>ferryStart-.14)return followIsland(p.x,p.z,dx,dz)
    if(p.z<=islandZ)return followApproach(p.x,p.z,dx,dz)
    if(!dz || abs(dx)>1.19*abs(dz) || abs(p.x)<9 || p.z>36)return [dx,dz]
    const side=Math.sign(p.x)
    const center=z=>z<=shoreZ?laneX(z,side):side*pathX(z,side)
    const previous=center(p.z)
    const offset=p.x-previous
    if(abs(offset)>1.72)return [dx,dz]
    // Track the local tangent over the headlands. Keep the speed along the
    // path constant, and gradually bring the traveller inside the narrow
    // garden gate when returning from the wider causeway.
    const speed=hypot(dx,dz)
    const tangent=(center(p.z+dz)-previous)/dz
    const half=p.z>shoreZ-5?.46:.85
    const correction=clamp(offset,-half,half)-offset
    const steer=clamp(tangent*Math.sign(dz)+correction*.94,-1.24,1.24)
    const advance=speed/hypot(1,steer)
    return [steer*advance,Math.sign(dz)*advance]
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
    let dz=dt*(lateral*sin(heading)-forward*cos(heading))
    const x0=p.x,z0=p.z,ground=world.height
    let flightPose=Number(flying)
    if(flying){
      const allowed=(x,z)=>{
        if(!world.expanded && hypot(x,z)>=(world.lake?56:69))return false
        return clearance(x,z)<p.y+1.03
      }
      const [flyX,flyZ]=world.expanded?lakeFlight(p.x,p.z,dx,dz):[dx,dz]
      if(allowed(p.x+flyX,p.z))p.x+=flyX
      if(allowed(p.x,p.z+flyZ))p.z+=flyZ
      // Looking up or down while sightseeing must not steer altitude.
      const ceiling=world.expanded?openLake.ceiling:world.ceiling||42
      altitude=clamp(altitude+(move?dt*6.2*input.vertical:0),clearance(p.x,p.z),ceiling)
      p.y+=(altitude-p.y)*(1-exp(-6*dt))
    }else{
      const assist=world.expanded && fwd>.65 && abs(xIn)<.16 && input.follow && !input.reverse
      let walkX=dx
      if(assist)[walkX,dz]=followPath(dx,dz)
      if(safe(p.x+walkX,p.z))p.x+=walkX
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
      const onTrail=world.taohua && p.x>58 || world.manor && p.x< -35 ||
        world.reaches && inReach(p.x,p.z)
      const grade=onTrail?(ground(p.x,p.z)-ground(x0,z0))/distance:0
      view.followCourse(dt,target,(world.expanded && p.z<=islandZ) || onTrail,grade)
    }
    const twist=atan2(sin(target-face),cos(target-face))
    face+=twist*(1-exp(-11*dt))
    avatar.root.rotation.y=-face
    avatar.update({time:t,dt,speed:distance/dt,distance:flying?0:distance,flight,turn:clamp(twist,-1,1),groundAt:ground})
    world.ripplesAt?.(p)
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
      if(world.expanded)events.sight(p,world)
      // Crossing the bridge deck never enters the portal below it.
      events.proximity(d,abs(p.y+1-y),flying)
    }
  }
  const zAxis=new T.Vector3(0,0,1)
  return {enter,step,position:p}
}
