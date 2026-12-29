import * as T from 'three'
import {clamp} from './ground.js'
import {tower,highEave} from './island-ground.js'
import {lanternPost,islandHeight} from './taohua-ground.js'
import {fittingRoom} from './fitting.js'
import {clearDistance} from './sight.js'

const {sin,cos,atan2,exp,abs,max,PI}=Math
const neutral=-.148
const ranges=[3.45,5.35,8.4]
const rangeNames=['近景','中景','远景']
const delta=angle=>atan2(sin(angle),cos(angle))

// Glide over the projecting lantern arm. Lift before the near plane
// reaches the lamp and re-aim at the same spot on the traveller.
const [postX,postZ]=lanternPost
const postTop=islandHeight(postX,postZ)+2.23
function passLantern(target,ideal){
  const dx=ideal.x-target.x,dz=ideal.z-target.z
  const length=Math.hypot(dx,dz)
  const x=postX-target.x,z=postZ-.19-target.z
  const along=(x*dx+z*dz)/length
  if(along<=0 || along>=length+2)return 0
  const gap=abs(x*dz-z*dx)/length
  const rise=ideal.y-target.y
  const high=target.y+rise*along/length-postTop
  const ease=T.MathUtils.smoothstep
  const cover=(1-ease(gap,.54,1.68))*ease(along,0,2.8)*(1-ease(along,length,length+2))
  const lift=1.25*cover*(1-ease(high,.24,1.32))
  ideal.y+=lift
  return atan2(rise,length)-atan2(rise+lift,length)
}

// The old cherry's two drooping limbs run over the shore path. Measure
// where the sight line crosses their height and ease the eye below the
// canopy as a whole, rather than tracking individual moving twigs.
function underCherry(target,ideal,blend){
  const rise=ideal.y-target.y
  if(ideal.y<=3.86 || rise<=0 || target.y>=3.23)return 0
  const at=Math.min(1,(4.47-target.y)/rise)
  const x=target.x+at*(ideal.x-target.x)
  const z=target.z+at*(ideal.z-target.z)
  const edge=Math.hypot(max(0,abs(x+15.58)-2.34),max(0,abs(z-29.91)-3.2))
  const canopy=1-T.MathUtils.smoothstep(edge,0,1.85)
  const lower=canopy*blend*(1-T.MathUtils.smoothstep(target.y,3.06,3.23))*(ideal.y-3.86)
  if(lower<=0)return 0
  // Let the lens slide under the branches before pulling it in. Preserve
  // a useful difference between the near and far follow distances.
  const radius=Math.hypot(ideal.x-target.x,ideal.z-target.z)
  const shortened=1-.61*lower/rise
  ideal.lerp(target,1-shortened)
  ideal.y=target.y+rise-lower
  return atan2(rise,radius)-atan2(rise-lower,radius*shortened)
}

// In flight the return view crosses the snow-laden fork in lake-cherry.
// Use its plan direction to anticipate contact. A single centre hit here
// would take the lens from behind the tree to the collar in one frame.
function forkClearance(target,ideal,length){
  const dx=ideal.x-target.x,dz=ideal.z-target.z
  const x=target.x+15.36,z=target.z-29.72
  const across=.68*z-.733*x
  const approach=.733*dx-.68*dz
  if(approach<=0 || across<-.6 || across>approach+.6)return length
  const at=clamp(across/approach,0,1)
  const along=.68*(x+at*dx)+.733*(z+at*dz)
  const ease=T.MathUtils.smoothstep
  const branch=(1-ease(abs(along),1.24,2.05))*ease(approach/length,.16,.54)
  const cross=ease(across,-.6,0)*(1-ease(across,approach,approach+.6))
  const cover=ease(target.y,3.05,4.19)*(1-ease(target.y,5.15,6.41))
  const limit=max(1.64,at*length-.54)
  return length-max(0,length-limit)*branch*cross*cover
}

export function fieldOfView(aspect,lake,photo=0){
  if(aspect<1)return 63
  return 48+((lake?40:44)-48)*photo
}

export function thirdPerson(camera,hero){
  const target=new T.Vector3(),ideal=new T.Vector3()
  const fitting=fittingRoom(camera,hero,clearDistance)
  const rangeName=document.getElementById('rangeName')
  let world,yaw,pitch,wantedYaw,wantedPitch,range,wantedRange,preset
  let quiet=false,photo=0,manual=0,centering=false,photoPitch
  let narrowAim=0,narrowPullback=0,scenic,pan
  let height,compression=0,behind=false,close=false,reverseTilt=0

  function setRange(distance){
    wantedRange=clamp(distance,2.75,11.5)
    preset=wantedRange<4.4?0:wantedRange<6.875?1:2
    rangeName.textContent=rangeNames[preset]
  }
  function reset(map,pose=map.spawn){
    fitting.show(false)
    world=map
    photoPitch=pose[3]
    narrowAim=pose[4]??.095
    narrowPullback=pose[5]??0
    scenic=pose[7]
    yaw=wantedYaw=pose[2]
    pan=scenic?.boat && world.passage?{yaw,x:pose[0],z:pose[1],hold:1,close:0,widen:0}:null
    pitch=wantedPitch=scenic?.tilt??neutral
    setRange(world.site && scenic?.range?scenic.range:ranges[1])
    range=wantedRange
    height=hero.position.y
    behind=close=centering=false
    compression=manual=0
    photo=Number(quiet)
    place(0,0,0,false)
  }
  function turn(horizontal,vertical){
    if(fitting.active)return fitting.turn(horizontal,vertical)
    wantedYaw+=horizontal
    wantedPitch=clamp(wantedPitch+vertical,-1.22,.84)
    manual=1.6
    centering=false
  }
  function center(facing){
    fitting.show(false)
    wantedYaw=yaw+delta(facing-yaw)
    wantedPitch=neutral
    manual=1.6
    centering=true
  }
  function update(dt){
    manual=max(0,manual-dt)
    if(pan){
      const p=hero.position
      if(pan.hold<1 || !quiet || manual || behind || abs(p.x-pan.x)+abs(p.z-pan.z)>.01){
        // Release the fixed eye, keeping the new forward direction for play.
        pan.hold=max(0,pan.hold-1.36*dt)
        if(!pan.hold)pan=null
      }else if(world.time.value>0){
        const boat=world.passage.pose
        const dx=boat.x-camera.position.x,dz=camera.position.z-boat.y
        const distance=Math.hypot(dx,dz)
        const near=1-T.MathUtils.smoothstep(distance,23,41)
        // As the skiff turns broadside, include the full sculling stroke.
        pan.close=1-T.MathUtils.smoothstep(distance,8.2,13.7)
        const lead=(.051+.046*pan.close)*clamp((camera.aspect-.6)*1.8,0,1)
        // Portrait framing needs room for the stern, even at full reach.
        const aft=1-T.MathUtils.smoothstep(camera.aspect,.56,1)
        const span=T.MathUtils.radToDeg(2*atan2(5.38,distance*camera.aspect))
        pan.widen=clamp(span-63,0,34)*aft
        const bearing=atan2(dx-aft*boat.z,dz+aft*boat.w)-lead
        const aim=pan.yaw+delta(bearing-pan.yaw)*near
        wantedYaw+=(aim-wantedYaw)*(1-exp(-7*dt))
      }
    }
    // Filter the target angles, not the mouse deltas. A given movement
    // turns the same angle at 30, 60 or 120 Hz.
    const response=1-exp(-(centering?11:35)*dt)
    yaw+=(wantedYaw-yaw)*response
    pitch+=(wantedPitch-pitch)*response
    range+=(wantedRange-range)*(1-exp(-13*dt))
    photo+=(Number(quiet)-photo)*(1-exp(-11*dt))
    if(abs(photo-Number(quiet))<.001)photo=Number(quiet)
    if(centering && abs(wantedYaw-yaw)+abs(wantedPitch-pitch)<.001)centering=false
    return yaw
  }
  function followCourse(dt,course,climbing,grade=0){
    // Only assist forward travel. Rotating behind a held strafe or
    // reversing the view while backing up would feed back into steering.
    if(quiet || manual>0 || behind)return
    const error=delta(course-yaw)
    const rate=climbing?1.26:.68
    if(abs(error)<1.18)wantedYaw+=clamp(error*(climbing?2.34:1.6),-rate,rate)*dt
    // Keep the next bend in sight on the island's steep switchbacks.
    const inclination=!world.lake?clamp(grade*.77,-.51,.51):clamp(grade*(grade<0?.64:.46),-.56,.26)
    wantedPitch+=(neutral+inclination-wantedPitch)*(1-exp(-1.65*dt))
  }
  function place(dt,zoom,flight,reverse,ride=0,arrival=0){
    if(fitting.active && fitting.place(world,dt)){
      world.assets?.flowerSight?.value.set(hero.position.x,hero.position.y+1.55,hero.position.z,1)
      return
    }
    const {x,y,z}=hero.position
    const aspect=camera.aspect
    const frame=clamp((aspect-.56)*1.9,0,1)
    const tracking=pan?T.MathUtils.smoothstep(pan.hold,0,1):0
    const focal=pan?tracking*(frame*(10.8*pan.close-4.2)+pan.widen):0
    const fov=fieldOfView(aspect,world.lake,photo)+focal
    if(camera.fov!==fov){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    // Absorb individual stair treads and keep up with take-off.
    height+=(y-height)*(1-exp(-(10+13*flight)*dt))
    height=clamp(height,y-.32,y+.38)
    const saddle=ride*(1-photo)
    let angle=yaw+(reverse?PI:0)+1.12*arrival*saddle
    if(reverse && world.lake && z>10.36 && z<26 && abs(x+21.94)<8){
      // Look past the lake side of the fork at the footpath bend. Ease
      // the orbit across the whole crown, not each gap between twigs.
      const dx=-21.94-x,dz=10.36-z
      const along=-dx*sin(angle)+dz*cos(angle)
      const across=dx*cos(angle)+dz*sin(angle)
      const ease=T.MathUtils.smoothstep
      const sweep=ease(along,0,2.64)*(1-ease(along,range+.15,range+3.6))
      const branch=1-ease(abs(across-.23),.39,2.12)
      const path=ease(z,10.36,12.41)*(1-ease(abs(dx),3.18,7.9))
      angle-=.48*sweep*branch*path*(1-photo)*(1-flight)
    }
    let tilt=pitch+photo*(photoPitch-(scenic?.tilt??neutral))-.083*saddle
    // On a stair the reverse eye is uphill of the traveller. Following
    // the forward pitch here would put it below the next tread or rail.
    if(reverse && world.site){
      const grade=world.slope(x,z,sin(yaw),-cos(yaw))
      const weight=T.MathUtils.smoothstep(abs(grade),.05,.28)*(1-flight)
      const reversePitch=clamp(neutral-Math.atan(grade),-1.14,.51)
      const desired=tilt+(reversePitch-tilt)*weight
      // Start on the correct side of the rail, then ease over landings.
      reverseTilt=behind?reverseTilt+(desired-reverseTilt)*(1-exp(-11*dt)):desired
      tilt=reverseTilt
    }
    const scenicRange=world.lake?(scenic?.range??5.82)+(1-frame)*narrowPullback:(scenic?.range??6.248)
    const sword=flight*(1-ride)*(1-photo)
    const distance=(range+1.35*sword+photo*(scenicRange-(world.site && scenic?.range?scenic.range:ranges[1]))+saddle*(3.43+2.55*arrival))*(1-.38*zoom)+1.63*max(0,1.38-aspect)
    const back=distance*cos(tilt)
    // Keep the character near the centre at every zoom. In photo mode
    // return to the map's authored view over the lake or the ridge.
    const shoulder=distance*(.108-.04*flight+saddle*(.216-.31*arrival))
    // Keep the same side of the foreground branches in a vertical print.
    const scenicSide=scenic?.offset??(world.lake?2.194:-1.445*frame)
    const offset=frame*shoulder*(1-photo)+photo*scenicSide
    const rise=.084-.059*sword+photo*((scenic?.rise??(world.lake ? .214 : .2))-.084)
    // At close range track the belt so the hem stays above the bottom controls.
    const bodyFraming=(1-T.MathUtils.smoothstep(range,2.68,4.64))*(1-photo)*(1-saddle)*(1-flight)
    target.set(x,height+1.18-.398*bodyFraming-.31*saddle,z)
    const floor=height+.38-flight*distance-(world.site?distance*max(0,sin(tilt)-.17):0)
    const orbit=pan?angle+delta(pan.yaw-angle)*tracking:angle
    ideal.set(x-sin(orbit)*back+cos(orbit)*offset,
      max(floor,target.y+distance*(rise-sin(tilt))),
      z+cos(orbit)*back+sin(orbit)*offset)
    if(scenic?.boat)ideal.y=max(ideal.y,1.32)

    if(world.site && flight<1){
      // A steep uphill shot may point well above the horizon. Keep the
      // lens above the actual landing behind the traveller at the same time.
      const bed=world.cameraFloor(ideal.x,ideal.z)
      ideal.y=max(ideal.y,Math.min(target.y+distance*.29,bed+.81))
    }
    // Pull in at contact. Ease out more slowly so grazing a tree does
    // not cause a second snap when the far side clears the camera.
    if(world.lake && z>13 && z<47 && photo<1){
      tilt+=underCherry(target,ideal,1-photo)
    }
    if(world.taohua && abs(x-postX)<16 && abs(z-postZ)<16)tilt+=passLantern(target,ideal)
    if(world.taohua && flight<1 && photo<1 && x>63 && x<74 && z< -40){
      // On the first switchback the path rises into a low peach bough.
      // Pull the eye under it while climbing, before it crosses the rider.
      const crown=Math.hypot((x-68.7)/4.4,(z+44.1)/3.7)
      const weight=1-T.MathUtils.smoothstep(crown,.39,1)
      const closer=Math.max(0,1-3.14/distance)
      ideal.lerp(target,closer*weight*(1-flight)*(1-photo)*Math.max(0,sin(angle)))
    }
    const length=target.distanceTo(ideal)
    let visible=clearDistance(world,target,ideal)
    const inCherry=world.expanded && flight>0 && abs(x+15.36)<5 && abs(z-29.72)<5
    if(inCherry){
      const limit=forkClearance(target,ideal,length)
      visible=Math.min(visible,length-(length-limit)*flight*(1-photo))
    }
    if(world.expanded && z< -105 && y<highEave){
      // At the lookout the nearest obstruction can be above the centre
      // ray. Reserve room for the top of the frame under the flared eave.
      const radius=Math.hypot(x-tower[0],z-tower[1])
      const rearRadius=Math.hypot(ideal.x-tower[0],ideal.z-tower[1])
      if(rearRadius<5.34 && rearRadius<radius){
        const clearance=Math.max(.06,(radius-5.34)/(radius-rearRadius))
        visible=Math.min(visible,clearance*length)
      }
    }
    if(reverse!==behind)compression=0
    behind=reverse
    compression=max(1-visible/length,compression*exp(-7*dt))
    const actual=max(.025,length*(1-compression))
    camera.position.lerpVectors(target,ideal,actual/length)
    if(inCherry)tilt+=.088*flight*(1-photo)*(1-T.MathUtils.smoothstep(actual,1.61,2.63))
    close=actual<(close?1.02:.78)
    hero.visible=!quiet && !close
    world.assets?.flowerSight?.value.set(x,y+1.13+.42*ride,z,close?0:1-photo)
    const portrait=world.lake ? narrowAim*(1-frame)*photo : 0
    camera.rotation.set(tilt,-angle-portrait,0,'YXZ')
    camera.updateMatrixWorld()
  }
  return {
    reset,turn,center,update,place,followCourse,
    lift(){if(!manual && !quiet && pitch>0){wantedPitch=neutral;centering=true}},
    fitting,
    zoom:amount=>fitting.active?fitting.zoom(amount):setRange(wantedRange+amount),
    cycle:()=>{fitting.show(false);setRange(ranges[(preset+1)%ranges.length])},
    quiet:value=>{fitting.show(false);quiet=value}
  }
}
