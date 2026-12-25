import {slipstream} from './slipstream.js'
import {updateWind} from './lake-wind.js'
import {createEgrets} from './lake-egrets.js'
import {createGorgeWind} from './gorge-wind.js'
import {waterSigns} from './water-signs.js'
import {blossomWind} from './blossom-wind.js'
import {windBells} from './wind-bells.js'
import {fishRise} from './lake-fish.js'
import {music,studyY} from './mei-ground.js'
import {tower,terraceY} from './island-ground.js'
import {towerCall} from './lake-lights.js'

export function lakeStories(world){
  world.slipstream=slipstream(world)
  const birds=createEgrets(world,heard)
  const water=waterSigns(world)
  const wind=createGorgeWind(world,water.touch)
  const windfall=blossomWind(world,water.touch,heard)
  const bells=windBells(world,heard)
  const fishing=fishRise(world,water.touch,heard)
  const boat=world.passage
  const previousBlade=boat.blade.clone()
  let last=-1,bladeWet=false,lastFeather=-1,nextNote=1.69,nextRig=0
  let listener,axes,audio
  function heard(key,x,y,z,reach,volume,pitch=1){
    const dx=x-listener.x,dz=z-listener.z
    const distance=Math.hypot(dx,y-listener.y,dz)
    if(distance>=reach)return
    const pan=.84*(dx*axes[0]+dz*axes[2])/Math.max(2,distance)
    const falloff=(1-distance/reach)**1.45
    audio.accent(key,volume*falloff,pan,pitch)
    return true
  }
  return (t,camera,position,dt,sound)=>{
    listener=position
    axes=camera.matrixWorld.elements
    audio=sound
    world.slipstream.sound(t,heard)
    updateWind(world.assets.daylight.weatherFront.value,t)
    boat.update(t,camera,position,dt)
    world.sails.update(t,camera,position,dt)
    if(t>=nextRig)for(const mast of world.sails.marks){
      if(heard('bough',mast.x,6,mast.y,27,.109,.68)){
        heard('oar',mast.x,0,mast.y,22,.146,.56)
        nextRig=t+4.73
        break
      }
    }
    const {lead,pass}=birds(t,camera,position)
    const birdPass=world.assets.birdPass
    if(pass>=towerCall && birdPass.value<towerCall && pass-towerCall<.12){
      heard('chime',tower[0],terraceY+4,tower[1],123,.124,.352)
    }
    birdPass.value=pass
    world.closeFlight=lead.y<4 && lead.distanceToSquared(camera.position)<29*29
    world.assets.reedWake.value.copy(lead)
    windfall(t,camera,position,lead)
    bells(t,camera,position)
    fishing(t,position,lead,boat)
    world.steam?.(camera)
    if(world.manor && position.x< -65 && t>=nextNote){
      if(heard('qin',music.x+.82,studyY+.98,music.z-.75,16,.137))nextNote=t+39
    }
    const slab=wind(t,camera,position)
    const blade=boat.blade
    if(blade.y<0 && !bladeWet){
      // Interpolate back to first contact. The blade may already be
      // several centimetres underwater at the end of a longer frame.
      const step=t-last
      const traced=last>=0 && step>0 && step<.12
      const rewind=traced ? -blade.y/(previousBlade.y-blade.y) : 0
      const scale=traced ? .43/step : 0
      const dx=blade.x-previousBlade.x,dz=blade.z-previousBlade.z
      water.touch(blade.x-rewind*dx,blade.z-rewind*dz,t-rewind*step,.65,dx*scale,dz*scale)
      heard('oar',blade.x,0,blade.z,32,.174,.84+.072*Math.cos(t))
    }
    previousBlade.copy(blade)
    bladeWet=blade.y<0
    if(lead.y<.85 && t-lastFeather>.324){
      water.touch(lead.x,lead.z,t,-.67)
      lastFeather=t
    }
    if(slab && camera.position.z< -105){
      const now=slab.x
      const since=t-last
      for(const [onset,x,y,z,volume,rate] of iceFall){
        const age=now-onset
        if(age<0 || age>=since)continue
        if(y===0 && age<2)water.touch(x,z,t-age,volume*5.7*slab.z,.8,.6)
        if(age<.1)heard(y===0?'spray':'ice',x,y,z,53,volume*slab.z,rate)
      }
    }
    water.update(t)
    last=t
  }
}

const iceFall=[
  [1.4,-2,30,-187,.099,1.14],[3.2,1.2,13.4,-183,.17,.82],
  [5.1,3.72,.4,-180.96,.19,.64],[5.7,6.17,0,-178.94,.196,.74],
  [17.9,7.89,0,-181.24,.105,1.1]
]
