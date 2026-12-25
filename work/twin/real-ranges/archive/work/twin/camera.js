import * as T from 'three'
import {clamp} from './ground.js'
import {tower,terraceY} from './island-ground.js'
import {clearDistance} from './sight.js'

const {sin,cos,atan2,exp,abs,max,PI}=Math
const neutral=-.148
const ranges=[3.45,5.35,8.4]
const rangeNames=['近景','中景','远景']
const delta=angle=>atan2(sin(angle),cos(angle))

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

export function fieldOfView(aspect,lake,photo=0){
  if(aspect<1)return 63
  return 48+((lake?40:44)-48)*photo
}

export function thirdPerson(camera,hero){
  const target=new T.Vector3(),ideal=new T.Vector3()
  const rangeName=document.getElementById('rangeName')
  let world,yaw,pitch,wantedYaw,wantedPitch,range,wantedRange,preset
  let quiet=false,photo=0,manual=0,centering=false,photoPitch
  let narrowAim=0,narrowPullback=0,scenic
  let height,compression=0,behind=false,close=false

  function setRange(distance){
    wantedRange=clamp(distance,2.75,11.5)
    preset=wantedRange<4.4?0:wantedRange<6.875?1:2
    rangeName.textContent=rangeNames[preset]
  }
  function reset(map,pose=map.spawn){
    world=map
    photoPitch=pose[3]
    narrowAim=pose[4]??.095
    narrowPullback=pose[5]??0
    scenic=pose[7]
    yaw=wantedYaw=pose[2]
    pitch=wantedPitch=scenic?.tilt??neutral
    setRange(ranges[1])
    range=wantedRange
    height=hero.position.y
    behind=close=centering=false
    compression=manual=0
    photo=Number(quiet)
    place(0,0,0,false)
  }
  function turn(horizontal,vertical){
    wantedYaw+=horizontal
    wantedPitch=clamp(wantedPitch+vertical,-1.22,.84)
    manual=1.6
    centering=false
  }
  function center(facing){
    wantedYaw=yaw+delta(facing-yaw)
    wantedPitch=neutral
    manual=1.6
    centering=true
  }
  function update(dt){
    manual=max(0,manual-dt)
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
    const inclination=world.id==='wuyue'?clamp(grade*.77,-.51,.51):clamp(grade*(grade<0?.64:.46),-.56,.26)
    wantedPitch+=(neutral+inclination-wantedPitch)*(1-exp(-1.65*dt))
  }
  function place(dt,zoom,flight,reverse,ride=0,arrival=0){
    const {x,y,z}=hero.position
    const aspect=camera.aspect
    const frame=clamp((aspect-.56)*1.9,0,1)
    const fov=fieldOfView(aspect,world.lake,photo)
    if(camera.fov!==fov){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    // Absorb individual stair treads and keep up with take-off.
    height+=(y-height)*(1-exp(-(10+13*flight)*dt))
    height=clamp(height,y-.32,y+.38)
    const saddle=ride*(1-photo)
    const angle=yaw+(reverse?PI:0)+1.12*arrival*saddle
    let tilt=pitch+photo*(photoPitch-(scenic?.tilt??neutral))-.083*saddle
    const scenicRange=world.lake?(scenic?.range??5.82)+(1-frame)*narrowPullback:6.248
    const distance=(range+photo*(scenicRange-ranges[1])+saddle*(3.43+2.55*arrival))*(1-.38*zoom)+1.63*max(0,1.38-aspect)
    const back=distance*cos(tilt)
    // Keep the character near the centre at every zoom. In photo mode
    // return to the map's authored view over the lake or the ridge.
    const shoulder=distance*(.108-.04*flight+saddle*(.216-.31*arrival))
    // Keep the same side of the foreground branches in a vertical print.
    const scenicSide=scenic?.offset??(world.lake?2.194:-1.445*frame)
    const offset=frame*shoulder*(1-photo)+photo*scenicSide
    const rise=.084+photo*((scenic?.rise??(world.lake ? .214 : .2))-.084)
    target.set(x,height+1.18-.31*saddle,z)
    const floor=height+.38-flight*distance
    ideal.set(x-sin(angle)*back+cos(angle)*offset,
      max(floor,target.y+distance*(rise-sin(tilt))),
      z+cos(angle)*back+sin(angle)*offset)

    // Pull in at contact. Ease out more slowly so grazing a tree does
    // not cause a second snap when the far side clears the camera.
    if(world.lake && z>13 && z<47 && photo<1){
      tilt+=underCherry(target,ideal,1-photo)
    }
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
    if(world.expanded && z< -105 && y<terraceY+4){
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
    close=actual<(close?1.02:.78)
    hero.visible=!quiet && !close
    const portrait=world.lake ? narrowAim*(1-frame)*photo : 0
    camera.rotation.set(tilt,-angle-portrait,0,'YXZ')
    camera.updateMatrixWorld()
  }
  return {
    reset,turn,center,update,place,followCourse,
    lift(){if(!manual && !quiet && pitch>0){wantedPitch=neutral;centering=true}},
    zoom:amount=>setRange(wantedRange+amount),
    cycle:()=>setRange(ranges[(preset+1)%ranges.length]),
    quiet:value=>{quiet=value}
  }
}
