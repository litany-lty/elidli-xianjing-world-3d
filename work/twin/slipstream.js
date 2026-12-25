import * as T from 'three'
import {soft} from './ground.js'
import {wakeField} from './wake-field.js'
import {spindrift} from './spindrift.js'

const {cos,sin,hypot,max,min}=Math
const tick=1/60

// Sample the head, shoulders, belly and two sweeps of the tail. Each is
// transformed from the current articulated pose, not a straight line cast
// behind the saddle. A sword has one much narrower footprint.
const stations=[
  {joint:1,radius:2.68,push:1.14},
  {joint:24,radius:2.66,push:.88},
  {joint:48,radius:2.34,push:.76},
  {joint:71,radius:1.88,push:.59},
  {joint:93,radius:1.46,push:.42}
]

function pressureSource(){
  return {point:new T.Vector3(),old:new T.Vector3(),jet:new T.Vector3(),load:0,credit:0}
}

export function slipstream(world){
  const field=wakeField(world)
  const mist=spindrift(world)
  // Track the rider separately through a summons. Reusing the muzzle's
  // previous position for the blade would sweep a false jet between them.
  const blade=pressureSource()
  const sword=[blade]
  const mounted=[...stations.map(pressureSource),blade]
  const {origin,width,height}=world.shoreIce
  const coast=world.assets.coast.image.data
  let primed=false,borne=false,carry=0,until=-1,lastSound=-1
  let loudest=0,contact
  const air=world.assets.airstream
  const lights=world.assets.daylight.flyLights.value
  function reset(){
    air.reset()
    field.reset()
    mist.reset()
    for(const light of lights)light.w=0
    for(const source of mounted)source.load=source.credit=0
    primed=borne=false
    carry=loudest=0
    lastSound=until=-1
  }
  function openWater(x,z){
    const u=Math.floor((x-origin[0])*4),v=Math.floor((z-origin[1])*4)
    if(u<0||u>=width||v<0||v>=height)return 0
    const ice=coast[v*width+u]/255
    if(ice>.84)return 0
    // Ignore the bridge deck when passing through the navigable arch.
    if(!(Math.abs(z)<1.94 && Math.abs(x)<4.12) && world.height(x,z)>.012)return 0
    return 1-soft((ice-.29)/.56)
  }
  function sound(t,hear){
    if(t<lastSound || loudest<.21)return
    const {x,z}=contact
    hear('spray',x,0,z,22,.126*loudest,1.02+.12*loudest-.21*Number(borne))
    lastSound=t+.29+.094*sin(4.4*t)
  }
  function step(t,dt,p,face,flight,ride,mount){
    const c=cos(face),s=sin(face)
    const riding=ride>.05
    const sources=riding?mounted:sword
    const headWeight=soft((ride-.09)/.22)
    loudest=0
    // Match the reveal travelling down the spine on summoning. Release
    // pressure with the departing tail, while waves already cast run on.
    for(let i=0;i<sources.length;i++){
      const source=sources[i]
      const dragon=source!==blade
      const {point,old,jet}=source
      old.copy(point)
      if(dragon){
        const bone=mount.spine[stations[i].joint]
        point.set(p.x+c*bone.x-s*bone.z,p.y+bone.y,p.z+s*bone.x+c*bone.z)
      }else point.copy(p)
      if(!primed || (dragon && !borne)){
        old.copy(point)
        source.load=source.credit=0
      }
      jet.subVectors(point,old).multiplyScalar(1/dt)
      const speed=hypot(jet.x,jet.z)
      const plunge=soft(-jet.y/(dragon?8:5))
      const radius=dragon?stations[i].radius:.88
      const reach=dragon?soft((10.4-point.y)/7.1):soft((4.9-point.y)/4.52)
      const gap=reach*(2-reach)
      const amount=dragon?soft((ride-i*.17-.09)/.22):flight*(1-headWeight)
      const drive=soft(speed/(dragon?19:13))
      const emission=dragon?stations[i].push*(2.23+.22*sin(7.6*t-i)):-.88
      if(dragon || !riding)lights[i].set(point.x,point.y+(dragon?.0:.17),point.z,amount*emission)
      const hover=(.05+.022*sin(6*t-(dragon?i*1.43:0)))*(dragon?1.56:1)
      // Forward motion and descent entrain air. The idle pulse can move
      // the surface, but must not toggle spray at a steady cruising height.
      const motion=drive+.71*plunge
      const weight=gap*amount*(hover+motion)
      const water=weight>.002?openWater(point.x,point.z):0
      source.radius=radius*(1+.098*min(6,max(0,point.y-(dragon?3:.3))))
      source.force=water*weight
      source.aeration=.9*soft((motion-.025)/.16)
      source.push=dragon?stations[i].push:1
      // Ease the force in at the waterline without leaving a dry gap
      // between adjacent fast samples.
      if(source.force>.001 || source.load>.001)until=t+2.57
      if(source.force>loudest){
        loudest=source.force
        contact=point
      }
    }
    air.update(t,dt,p,sources,riding?stations.length:1,flight,ride)
    primed=true
    borne=riding
    if(until<0)return
    if(t>until){
      field.reset()
      mist.reset()
      until=-1
      carry=0
      return
    }
    carry+=dt
    // Move the grid only on a simulation step. A faster display must
    // keep the previous texture and its world origin together.
    const steps=Math.floor((carry+1e-9)/tick)
    if(steps){
      const lag=2.68+3.02*headWeight
      field.follow(p.x-s*lag,p.z+c*lag)
    }
    for(let step=0;step<steps;step++){
      carry-=tick
      const f=1-carry/dt
      const stamp=t-carry
      for(let i=0;i<sources.length;i++){
        const source=sources[i]
        const dragon=source!==blade
        const {point,old,jet,radius,push,force}=source
        const power=source.load+(force-source.load)*f
        if(power<.001)continue
        const x=old.x+(point.x-old.x)*f,z=old.z+(point.z-old.z)*f
        const speed=hypot(jet.x,jet.z)
        const fx=speed>.1?jet.x/speed:s,fz=speed>.1?jet.z/speed:-c
        const impact=power*push
        const foam=impact*source.aeration
        const drive=(dragon?.0035:.0165)*impact
        field.press(x,z,radius,drive,.013*foam)
        if(foam>.002){
          // Paired vortices along the flanks break the symmetry of the V.
          const phase=dragon?i:0
          const curl=.39+.037*sin(stamp*13+phase)
          for(const side of [-1,1]){
            const r=side*radius*(curl+.061*sin(stamp*17+side*1.1+phase))
            const beat=1+.29*sin(21*stamp+side*2.41+phase)+.21*cos(stamp*8.81+side*3.73)
            field.press(x-r*fz-.22*radius*fx,z+r*fx-.22*radius*fz,
              radius*.42,(dragon?.0028:.0051)*beat*impact,(dragon?.046:.159)*beat*foam)
          }
          // At speed the air cushion under the dragon’s muzzle divides
          // ahead of the foreclaws. Let both shoulders run out sideways.
          if(dragon && i===0 && speed>2){
            const bow=min(1,speed/11)*impact
            for(const side of [-1,1]){
              const fan=1.43+.29*sin(stamp*7.91+1.78*side)
              const surge=2.08+.52*cos(stamp*5.57+side)
              const sx=x+surge*fx-side*fz*fan,sz=z+surge*fz+side*fx*fan
              if(openWater(sx,sz)>.31)field.press(sx,sz,1.61,.0082*bow,.078*bow)
            }
          }
          const rate=dragon?(i===0?5.9:1.7):5.45
          source.credit+=foam*rate*world.profile.weather
          while(source.credit>=1){
            source.credit--
            const ahead=dragon && i===0?min(1,speed/12)*1.9:0
            const sx=x+ahead*fx,sz=z+ahead*fz
            if(ahead===0 || openWater(sx,sz)>.35)mist.emit(stamp,sx,sz,fx,fz,radius,impact,dragon)
          }
        }
      }
      mist.land(stamp,field,openWater)
      field.advance()
    }
    if(steps)field.upload()
    for(const source of sources)source.load=source.force
    mist.update(t)
  }
  return {step,reset,sound,sample:field.sample}
}
