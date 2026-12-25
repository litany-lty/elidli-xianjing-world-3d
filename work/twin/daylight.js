import * as T from 'three'
import {getPosition,getTimes,getMoonPosition,getMoonIllumination} from 'suncalc'
import survey from './real-ranges/survey-meta.json'

const minute=60000
// Near full moon in the lake's snow season and in the ranges' autumn.
const winter=Date.UTC(2026,1,2)
const autumn=Date.UTC(2026,10,24)
const {smoothstep,lerp,degToRad}=T.MathUtils
const {sin,cos}=Math
const storageKey='yanliu.daylight.v1'

export function skyUniforms(){
  return {
    orbit:{value:new T.Vector4(0,1,0,-1)},
    weatherFront:{value:new T.Vector4(0,1,0,0)},
    solarRay:{value:new T.Vector3(0,1,0)},
    morningLight:{value:0},
    lunarRay:{value:new T.Vector4(0,1,0,0)},
    horizonTint:{value:new T.Color()},
    beamTint:{value:new T.Color()}
  }
}

function direction(vector,{azimuth,altitude},north){
  const az=degToRad(azimuth+north),alt=degToRad(altitude)
  vector.x=sin(az)*cos(alt)
  vector.y=sin(alt)
  vector.z=-cos(az)*cos(alt)
}

// Capture only the live world's authored lighting. Passing a portal releases
// the previous binding, including its textures and mirror uniforms.
function bind(world){
  const {scene,sun,fill,skyLight,assets,lake,waterLight}=world
  const saved=[sun,fill,skyLight].map(light=>[light,light.color.clone(),light.intensity])
  const originalGround=skyLight.groundColor.clone()
  const fog=scene.fog.color.clone(),ambient=scene.environmentIntensity
  const offset=new T.Vector3().subVectors(sun.position,sun.target.position)
  const source=waterLight?.sunDirection.value.clone()
  const reflection=waterLight?.sunColor.value.clone()
  const {orbit,solarRay,lunarRay,horizonTint,beamTint}=assets.daylight
  // survey.py turns the east/south tangent plane by the site's bearing.
  // The compressed tour shares Songshan's sky. Frame the fictional lake
  // around the view from the bridge towards the tower.
  const [lng,lat]=lake?[120.22,31.52]:(survey[world.site]??survey.song).center
  const north=lake?-96:T.MathUtils.radToDeg(world.bearing??0)
  const times=getTimes(lake?winter:autumn,lat,lng,0,480)
  const dates={
    dawn:+times.sunrise+47*minute,noon:+times.solarNoon,
    dusk:+times.sunset-31*minute,night:+times.sunset+(lake?73:56)*minute
  }
  const direction3=new T.Vector3()
  const previous=new T.Vector3()
  function reset(){
    for(const [light,color,intensity] of saved){
      light.color.copy(color)
      light.intensity=intensity
    }
    sun.position.copy(sun.target.position).add(offset)
    scene.fog.color.copy(fog)
    skyLight.groundColor.copy(originalGround)
    scene.environmentIntensity=ambient
    if(waterLight){
      waterLight.sunDirection.value.copy(source)
      waterLight.sunColor.value.copy(reflection)
    }
    orbit.value.w=-1
    previous.setScalar(0)
  }
  function sample(date){
    const solar=getPosition(date,lat,lng)
    const moon=getMoonPosition(date,lat,lng)
    const illumination=getMoonIllumination(date).fraction
    direction(solarRay.value,solar,north)
    direction(lunarRay.value,moon,north)
    lunarRay.value.w=illumination
    const day=smoothstep(solar.altitude,-10,7)
    const clear=smoothstep(solar.altitude,1.5,30)
    const direct=smoothstep(solar.altitude,-.5,10)
    const silver=smoothstep(moon.altitude,-.5,8)*illumination
    const nightKey=(1-smoothstep(solar.altitude,-8,-2.5))*silver
    // Change the casting light at the bottom of twilight, while both
    // sources are faint. Keep the ambient light continuous at the handoff.
    if(solar.altitude< -2.5)direction3.copy(lunarRay.value)
    else direction3.copy(solarRay.value)
    direction3.y=Math.max(.032,direction3.y)
    direction3.normalize()
    orbit.value.set(direction3.x,direction3.y,direction3.z,day)
    const morning=day*(1-clear)*(1-smoothstep(solar.azimuth,136,170))
    assets.daylight.morningLight.value=morning
    const warmth=day*(1-clear)-.42*morning
    sun.color.setRGB(.496+.504*day,.71-.131*day+.37*clear+.115*morning,.986-.758*day+.64*clear+.237*morning)
    sun.intensity=(lake?3.72:4.84)*direct*(.66+.34*clear)+1.49*nightKey
    beamTint.value.copy(sun.color).multiplyScalar(.86*nightKey+direct)
    horizonTint.value.setRGB(.049+.375*day+.274*warmth,.091+.48*day-.175*warmth,.204+.51*day-.35*warmth)
    scene.fog.color.copy(horizonTint.value)
    skyLight.color.setRGB(.33+.39*day+.14*warmth,.51+.346*day-.143*warmth,1-.196*warmth)
    skyLight.groundColor.setRGB(.134+.259*day+.17*warmth,.171+.226*day,.323+.113*day)
    skyLight.intensity=lerp(.693+.23*silver,1.86,day)
    fill.color.setRGB(.46+.54*day,.67+.213*day,.991-.33*day)
    fill.intensity=lerp(.216,lake?.49:.818,day)
    scene.environmentIntensity=ambient*(.18+.82*day)
    if(waterLight){
      waterLight.sunDirection.value.copy(direction3)
      waterLight.sunColor.value.copy(beamTint.value)
    }
    return {altitude:solar.altitude,moonAltitude:moon.altitude,moonlight:illumination}
  }
  function aim(force){
    // Shadows track movement in short angular steps. Reuse the existing
    // map when light travelled less than a few texels over a nearby ledge.
    if(!force && previous.distanceToSquared(direction3)<.000012)return false
    previous.copy(direction3)
    sun.position.copy(sun.target.position).addScaledVector(previous,53)
    return true
  }
  return {world,dates,sample,aim,reset}
}

export function daylight(select,readout){
  const requested=new URLSearchParams(location.search).get('hour')
  let saved
  try{saved=localStorage.getItem(storageKey)}catch{}
  const valid=value=>[...select.options].some(option=>option.value===value)
  select.value=valid(requested)?requested:valid(saved)?saved:'original'
  select.onchange=()=>{
    try{localStorage.setItem(storageKey,select.value)}catch{}
  }
  let sky,mode,anchor,started,sampled=-Infinity,activeDate,info
  function update(world,t,renderer){
    const entered=sky?.world!==world
    if(entered)sky=bind(world)
    const change=mode!==select.value
    mode=select.value
    if(mode==='original'){
      if(!change)return
      if(!entered){
        sky.reset()
        renderer.shadowMap.needsUpdate=true
      }
      readout.value=''
      info=null
      activeDate=undefined
      return
    }
    if(mode==='cycle' && change){
      anchor=activeDate??sky.dates.dawn
      started=t
    }
    const moving=mode==='cycle'
    if(entered || change || moving && t-sampled>=.09){
      sampled=t
      activeDate=moving?anchor+(t-started)*2*minute:sky.dates[mode]
      info=sky.sample(activeDate)
      const hour=new Date(activeDate+480*minute).toISOString().slice(11,16)
      if(readout.value!==hour)readout.value=hour
    }
    if(sky.aim(entered || change || renderer.shadowMap.needsUpdate))renderer.shadowMap.needsUpdate=true
  }
  return {update,state:()=>({mode,hour:readout.value,...info})}
}
