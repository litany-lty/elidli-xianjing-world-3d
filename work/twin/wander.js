import * as T from 'three'
import {clamp,soft} from './ground.js'
import {blossomJourney} from './blossoms.js'
import {createEmberMount} from './ember-mount.js'
import {bindControls} from './controls.js'
import {thirdPerson} from './camera.js'
import {shoeOffset,bankHeight} from './sight.js'
import {lanternFloor} from './lake-lights.js'
import {createSwordWake} from './sword-wake.js'
import {peaks,peakAt} from './yue-ground.js'
import {laneX,shoreZ,islandZ,pavilion} from './extension-ground.js'
import {followIsland,ferryStart,islandEntry,inRetreat} from './taohua-ground.js'
import {followApproach,tower,towerSpan,towerApron,towerRoof,terraceY} from './island-ground.js'
import {inReach,followReach,reachEntries} from './reach-ground.js'
import {toManor,westEntry,spurX,sheltered} from './mei-ground.js'
import {bridgeLamp,bridgeSteps} from './bridge.js'
import {archLevel,lakeObstacle,lakeFlight,openLake,pathX} from './lake-ground.js'
const {sin,cos,atan2,hypot,exp,max,abs}=Math

export function wander(canvas,avatar,camera,assets,events){
  const p=avatar.root.position
  const view=thirdPerson(camera,avatar.root)
  const journey=blossomJourney(assets,events)
  const wake=createSwordWake(avatar)
  let world,face,flight,altitude,flying
  let lateral=0,forward=0,launchLift=0
  let dragon,riding=false,arrival=0,reveal=0,time=0
  let preparing=false,attempted=false,requested=false,interrupted=false
  const gate=new T.Vector3()
  function bankGround(x,z){
    const floor=world.height(x,z)
    const lateral=-x-pathX(z,-1)
    if(lateral<=3.28 || z<=2 || z>=36)return floor
    const weight=soft((lateral-3.28)*2)*soft((z-2)*.5)*soft((36-z)*.5)
    const stone=bankHeight(world,x,z,floor)
    return floor+weight*(stone-floor)
  }
  function hemAt(x,z){
    const edge=-x-pathX(z,-1)
    const weight=soft((edge-1.1)*2)*soft((5.9-edge)*2)*soft((z-2)*.5)*soft((36-z)*.5)
    if(!weight)return p.y
    return p.y+weight*(bankHeight(world,x,z,world.height(x,z))-p.y)
  }
  function bankContact(shoe,lift){
    // Continue from the shoulder of the path to the snow-capped stones.
    const offset=-p.x-pathX(p.z,-1)
    const edge=offset>0 ? 5.8 : 2.35
    const weight=soft((p.z-2)*.5)*soft((36-p.z)*.5)*soft((edge-abs(offset))*2)
    return weight>0 ? weight*shoeOffset(world,shoe,lift):0
  }
  const input=bindControls(canvas,{
    ...events,toggle,atGate,summon,portrait,fitting:view.fitting,
    reset(){reset(world.id==='wuyue'?peakAt(p.x,p.z).pose:world.spawn)},
    visit(id){
      if(world.lake)return
      if(world.site)return id===world.id?reset():events.travel(id)
      const peak=peaks.find(route=>route.id===id)
      if(peak)reset(peak.pose)
    },
    tour(){
      if(world.site)events.travel('wuyue',peaks.find(peak=>peak.id===world.id).pose)
      else events.travel(peakAt(p.x,p.z).id)
    },
    stopAt(index){
      const stop=world.stops?.[index]
      if(stop)reset(stop.pose)
    },
    toIsland(){if(world.taohua)reset(islandEntry)},
    toManor(){if(world.manor)reset(westEntry)},
    toReeds(){if(world.reaches)reset(reachEntries.reeds)},
    toGorge(){if(world.reaches)reset(reachEntries.gorge)},
    turn(dx,dy){interrupted=true;view.turn(dx,dy)},
    center(){interrupted=true;view.center(face)},quiet:view.quiet,
    cycle:view.cycle,zoom:view.zoom,
    stop(){lateral=forward=0}
  })
  function portrait(){
    if(flying || flight>.01 || riding){
      events.message('落地后可近看清灵')
      return
    }
    view.fitting.show(!view.fitting.active)
  }
  function reset(pose=world.spawn){
    events.resetTiming()
    events.proximity(false)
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
    launchLift=0
    riding=requested=false
    arrival=reveal=0
    if(dragon){
      dragon.root.visible=false
      world.scene.add(dragon.root)
    }
    journey.reset(world)
    input.clear()
    p.set(x,flying?altitude:world.height(x,z)+.04,z)
    avatar.root.rotation.set(0,-face,0)
    avatar.root.userData.blossom=null
    avatar.resetGait(flight)
    world.assets.tracks?.reset(avatar)
    wake.reset()
    world.slipstream?.reset()
    input.setFlying(flying)
    view.reset(world,pose)
    events.sight(p,world)
  }
  function enter(next,viewpoint,photo){
    world=next
    world.scene.add(avatar.root)
    wake.enter(world)
    if(photo)input.toggleQuiet()
    reset(viewpoint)
  }
  function atGate(x,y){
    if(world.site || world.expanded && p.z< -15)return false
    if(world.id==='wuyue' && p.distanceTo(gate.fromArray(world.focus))>35)return false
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
  // Allow a low launch under the old cherry. Recover the rest of the
  // usual lift as the rider and camera clear the branches together.
  function boughCover(){
    const edge=hypot(max(0,abs(p.x+15.6)-2.9),max(0,abs(p.z-28.75)-6.16))
    return 1-soft(edge/3.92)
  }
  // The overhanging fork crosses the vertical line above the west-bank
  // path. Slide along the snow bank, like the glide clear of the tower.
  // Use the current position, not a stored destination, so steering or
  // cancelling the ascent immediately hands control back to the player.
  function skirtBranch(dt,y0){
    const x=p.x+15.36,z=p.z-29.72
    const along=.68*x+.733*z
    const across=.68*z-.733*x
    if(abs(along)>1.41 || across<-.57 || across>=1.61)return
    const room=1.61*soft((p.y-1.86)/1.33)
    if(room<=0 || room-across<.0001)return
    // Skew the escape toward the path, leaving room for the rear view.
    const drift=Math.min(5.42*dt,room-across)
    const px=p.x-.50*drift,pz=p.z+.932*drift
    if(!safe(px,pz))return
    p.x=px
    p.z=pz
    // Keep the top of the bun below the snow until the shoulder is clear.
    const roof=2.20+.82*max(0,across+drift)
    if(across+drift<1.1)p.y=Math.min(p.y,max(roof,y0))
  }
  function toggle(){
    if(riding){summon();return}
    if(arrival>0)return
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
    if(!world.lake && world.canWalk(p.x,p.z) && world.flightFloor(p.x,p.z)>world.height(p.x,p.z)+2){
      events.message('门楼上方有檐，移到露天石阶上起落')
      return
    }
    if(flying && !safe(p.x,p.z)){
      events.message(!world.lake?'请到山道、栈桥或庭院上方落地':'请飞到石径、花堤或桥面上方再落地')
      return
    }
    flying=!flying
    launchLift=flying && world.expanded?1.93*boughCover():0
    altitude=flying?p.y+2.84-launchLift:0
    input.setFlying(flying)
    if(flying && !world.lake && input.follow)view.lift()
  }
  async function prepareDragon(){
    attempted=preparing=true
    try{
      const actor=await createEmberMount()
      await events.warm(actor.root)
      dragon=actor
      dragon.root.visible=false
      world.scene.add(dragon.root)
    }catch{
      events.message('赤龙未能显形，请再次召唤')
      requested=false
      return
    }finally{
      preparing=false
    }
    if(requested && events.idle())summon()
    requested=false
  }
  function summon(){
    if(!journey.complete()){
      input.showJournal()
      return
    }
    if(!dragon){
      requested=!requested
      if(requested && !preparing)prepareDragon()
      events.message(requested?'三花引路，赤龙将至':'')
      return
    }
    riding=!riding
    launchLift=0
    interrupted=!riding
    if(riding){
      flying=true
      altitude=max(p.y,world.height(p.x,p.z)+8.7)
      reveal=3.65
      journey.summon(time)
      events.sound.summon()
      events.message('赤龙 · 照鳞')
    }else{
      altitude=p.y
      events.message('已回到剑上，空格落地')
    }
    input.setFlying(true,riding)
  }
  function clearance(x,z){
    if(!world.lake)return max(1,world.flightFloor(x,z)+.57)
    if(abs(z)<2.28 && abs(x)<12.25){
      if(hypot(x,archLevel(p.y+1.65))<4.06)return .18
      const bx=clamp(x,-12,12)
      const deck=world.height(bx,0)+1.25
      const radius=hypot(abs(x)-bridgeLamp.x,z-bridgeLamp.z)
      // Ease up before the copper finial enters the sword's swept path.
      return max(deck,bridgeLamp.y+.86-1.22*max(0,radius-.64)**2)
    }
    const obstacle=world.expanded?max(world.flightFloor(x,z),towerRoof(x,z)):0
    return max(.17,world.height(x,z)+.32,lakeObstacle(x,z),obstacle>0?obstacle+.32:0)
  }
  function bellyClearance(){
    const x=sin(face),z=-cos(face)
    const floor=d=>clearance(p.x+d*x,p.z+d*z)
    // The saddle sits just behind the head. Account for claws and the
    // long tail even when the rider is already over open water.
    return max(floor(0),floor(4.2),floor(-4.3),floor(-8.7),floor(-12.6),floor(8)-1.6)+3.1
  }
  // Guide a straight walk around the shoreline's bends. Turning across
  // the shore or using a strafe key always takes over from this assist.
  function followPath(dx,dz){
    if(world.follow)return world.follow(p.x,p.z,dx,dz)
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
    time=t
    const move=events.idle() && !input.reading && (flying || flight<.48)
    const heading=view.update(dt)
    const xIn=move?input.lateral:0
    const fwd=move?input.forward:0
    arrival=clamp(arrival+dt*(riding?.87:-1.85),0,1)
    const ride=soft(arrival)
    if(xIn || fwd || input.reverse)interrupted=true
    if(view.fitting.active && (xIn || fwd || input.reverse || flying || !events.idle()))view.fitting.show(false)
    reveal=max(0,interrupted?Math.min(2.4,reveal)-dt*6:reveal-dt)
    const boost=flying && world.site?4.2:.95
    // The walk and full run have independent travel speeds. Preserve the
    // complete range of the touch stick and the flight acceleration.
    const rate=flying ? (8.8+3.8*ride)*(1+boost*input.boost)
      : 1.25+(5.109-1.25)*input.boost
    const axis=hypot(xIn,fwd)
    const inputSpeed=rate/max(1,axis)
    // Smooth in camera space so steering stays coupled to the visible
    // heading. Brake faster than we accelerate, especially on narrow paths.
    const response=1-exp(-(xIn || fwd?17-8*ride:30-15*ride)*dt)
    // Reach full sprint over roughly one weight transfer. Cap the
    // increase in speed, leaving steering and braking responsive.
    const speedLimit=!flying && input.boost ? hypot(lateral,forward)+9*dt : Infinity
    lateral+=(xIn*inputSpeed-lateral)*response
    forward+=(fwd*inputSpeed-forward)*response
    if(speedLimit<Infinity){
      const next=hypot(lateral,forward)
      if(next>speedLimit){
        lateral*=speedLimit/next
        forward*=speedLimit/next
      }
    }
    if(!move || abs(lateral)<.002)lateral=0
    if(!move || abs(forward)<.002)forward=0
    const dx=dt*(lateral*cos(heading)+forward*sin(heading))
    let dz=dt*(lateral*sin(heading)-forward*cos(heading))
    const x0=p.x,y0=p.y,z0=p.z
    const atBank=world.lake && x0<0 && !flying && z0>1 && z0<37 && -x0-pathX(z0,-1)>2.45
    const ground=atBank?bankGround:world.height
    let flightPose=Number(flying)
    let gliding=false
    // At the inner edge of the stone terrace the nearest sampled roof
    // can be several storeys up. Glide into the open before lifting.
    const lifting=flying && y0<terraceY+.26
    const descending=!flying && flight>0 && y0>terraceY+1
    const span=world.expanded && (lifting || descending)?towerSpan(x0,z0):Infinity
    if(span>4.23 && span<towerApron){
      const step=Math.min(3.42*dt,towerApron+.01-span)/span
      p.x+=(x0-tower[0])*step
      p.z+=(z0-tower[1])*step
      if(lifting)p.y+=(terraceY+.16-y0)*(1-exp(-12*dt))
      else flightPose=1
    }else if(flying){
      if(!world.lake && (dx || dz)){
        // Climb a little before reaching a vertical face and hold back
        // against the rock until the sword clears it.
        const lead=Math.min(.36/dt,(world.site?15:6)/hypot(dx,dz))
        const crest=max(clearance(p.x+dx*lead,p.z+dz*lead),clearance(p.x+dx*lead*.43,p.z+dz*lead*.43))
        if(crest>p.y+1 && input.vertical>=0)altitude=max(altitude,Math.min(crest+.58,p.y+(world.site?9:4.4)))
      }
      const allowed=(x,z)=>{
        if(!world.expanded && hypot(x,z)>=(world.lake?56:world.gridRadius-5))return false
        if(p.y<2.54 && world.passage && p.y<world.passage.cover(x,z,.44)+.16)return false
        if(world.sails && p.y<world.sails.cover(x,z)+.16)return false
        return clearance(x,z)<p.y+1.03
      }
      const [flyX,flyZ]=world.expanded?lakeFlight(p.x,p.z,dx,dz):[dx,dz]
      if(allowed(p.x+flyX,p.z))p.x+=flyX
      if(allowed(p.x,p.z+flyZ))p.z+=flyZ
      // Looking up or down while sightseeing must not steer altitude.
      const ceiling=world.expanded?openLake.ceiling:world.ceiling||42
      let floor=clearance(p.x,p.z)
      if(world.expanded && !riding){
        const lead=.39/max(.001,dt)
        floor=max(floor,lanternFloor(p.x,p.z,lead*flyX,lead*flyZ))
      }
      const vertical=move?input.vertical:0
      if(vertical)launchLift=0
      if(launchLift>0){
        const pending=Math.min(launchLift,1.93*boughCover())
        altitude+=launchLift-pending
        launchLift=pending
      }
      altitude=clamp(altitude+dt*(6.2+3.1*ride)*(1+(world.site?3.8:0)*input.boost)*vertical,floor,ceiling)
      // With a heading, follow it under the fork. Resume climbing as
      // the trailing camera clears the canopy, without storing a jump.
      if(world.expanded && !riding && (dx || dz) && y0<2.72 && altitude>1.93){
        const edge=hypot(max(0,abs(p.x+15.64)-1.6),max(0,abs(p.z-28.8)-1.52))
        if(edge<4.5)altitude=Math.min(altitude,max(floor,1.93+4.1*soft((edge-.8)/3.7)))
      }
      const lifted=riding?clamp(bellyClearance(),floor,ceiling):floor
      if(vertical>0)altitude=max(altitude,lifted)
      p.y+=(max(altitude,lifted)-p.y)*(1-exp(-(6-2*ride)*dt))
      if(world.expanded && !riding && !dx && !dz && p.y>y0 && y0<3.65 && altitude>2.03){
        skirtBranch(dt,y0)
        gliding=p.x!==x0 || p.z!==z0
      }
    }else{
      const assist=(world.expanded || world.follow) && fwd>.65 && abs(xIn)<.16 && input.follow && !input.reverse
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
      let y=ground(p.x,p.z)+.038
      if(atBank){
        // Blend the riser over a foot length to keep the camera and
        // pelvis moving smoothly. Each shoe still uses the real surface.
        y+=.28*(ground(p.x-.14,p.z)+ground(p.x+.14,p.z)-2*(y-.038))
      }
      const landing=flight>.03 || p.y-y>.32
      p.y+=max(-dt*12,(y-p.y)*(1-exp(-(landing?8:33)*dt)))
      // Keep the flying pose and prevent walking during a high descent.
      if(flight>0)flightPose=clamp((p.y-y)/1.25,0,1)
    }
    flight+=(flightPose-flight)*(1-exp(-8*dt))
    if(flight<.001)flight=0
    const distance=hypot(p.x-x0,p.z-z0)
    const target=distance>.0003 && !gliding?atan2(p.x-x0,z0-p.z):face
    if(!flying && fwd>.65 && abs(xIn)<.16 && distance>.001 && input.follow && !input.reverse){
      const onTrail=!world.lake || world.taohua && p.x>58 || world.manor && p.x< -35 ||
        world.reaches && inReach(p.x,p.z)
      const grade=world.slope?world.slope(p.x,p.z,p.x-x0,p.z-z0):onTrail?(ground(p.x,p.z)-ground(x0,z0))/distance:0
      view.followCourse(dt,target,(world.expanded && p.z<=islandZ) || onTrail,grade)
    }
    const twist=atan2(sin(target-face),cos(target-face))
    face+=twist*(1-exp(-(11-5.4*ride)*dt))
    avatar.root.rotation.y=-face
    const speed=distance/dt,turn=clamp(twist,-1,1)
    let mount
    if(ride>0){
      dragon.root.position.copy(p)
      dragon.root.rotation.y=-face
      mount=dragon.update({time:t,dt,speed,turn,pitch:(p.y-y0)/dt*.034,amount:ride})
    }
    const onBank=world.lake && p.x<0 && flight<.025 && !riding
    const bankOffset=onBank ? -p.x-pathX(p.z,-1) : 0
    const cycle=avatar.update({
      time:t,dt,speed,distance:flying?0:distance,flight,turn,moving:Boolean(xIn || fwd),
      soleOffset:onBank ? bankContact : null,
      hemAt:bankOffset>.8 && bankOffset<6.2 && p.z>1.7 && p.z<36.3 ? hemAt : null,
      groundAt:world.manor && sheltered(p.x,p.z)?world.footHeight:ground,
      steps:world.lake?bridgeSteps:null,ride,mount,reverse:input.reverse
    })
    world.assets.tracks?.update(t,cycle,speed,!flying && !ride && flight<.025,ground)
    world.ripplesAt?.(p)
    view.place(dt,zoom,flight,input.reverse,ride,soft(reveal/2.4))
    // The next animation step sees the last unobstructed view, after
    // orbit, zoom and collision correction, in both camera modes.
    avatar.root.userData.observer=avatar.root.visible ? camera.position : null
    wake.update(t,dt,flight,speed,ride)
    world.slipstream?.step(t,dt,p,face,flight,ride,mount)
    if(dragon)dragon.root.visible=ride>0 && avatar.root.visible
    const blossom=journey.update(p,camera,t,!input.quiet,move && !input.reading)
    avatar.root.userData.blossom=view.fitting.active ? null : blossom
    if(!attempted && journey.complete() && events.idle())prepareDragon()
    events.sound.update({time:t,x:p.x,y:p.y,z:p.z,flying,riding})
    if(move && (distance>0 || world.site && abs(p.y-y0)>.001))events.sight(p,world)
    const [gx,gy,gz]=world.focus
    events.proximity(!world.site && hypot(p.x-gx,p.z-gz)<8 && abs(p.y+1-gy)<8)
  }
  return {enter,step,portrait,position:p,state:()=>({portrait:view.fitting.active,flying,riding,rideAmount:arrival,...journey.state()})}
}
