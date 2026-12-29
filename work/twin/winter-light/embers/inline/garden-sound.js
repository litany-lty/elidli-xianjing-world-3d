import {soft} from './ground.js'
import {music as musicRoom,plumBase,studyY} from './mei-ground.js'
import {retreat} from './taohua-ground.js'
import crossing from '../game/audio/crossing.mp3'
import dragonTheme from '../game/audio/dragon-theme.mp3'
import canal from '../game/audio/canal.mp3'
import wind from '../game/audio/wind.mp3'
import bell from '../game/audio/bell.mp3'
import touch from '../game/audio/touch.mp3'
import sweep from '../game/audio/sweep.mp3'

// Local masters: work/sound/theme.m4a (Suno 75e16741-ec17-4015-a8c1-3071d7b948dd)
// and outputs/烟柳·云海龙吟.mp3 (Suno b475a08f-1ba6-40c9-86f2-0b02af30b0e2).
// work/sound/design.py prepares the lake loop and synthesizes the other foley.
const gardenTitle='《烟柳 · 渡云间》 · Suno'
const dragonTitle='《烟柳 · 云海龙吟》 · icelitany · Suno'
const gardenReturn=25.7
const files={crossing,dragonTheme,canal,wind,bell,touch,sweep}
const notes={plum:-7,peach:-3,sakura:0}

async function prepare(context,button){
  // The standalone HTML embeds the MP3s as data URLs. Decode once, after a gesture.
  const clips={}
  await Promise.all(Object.entries(files).map(async ([key,url])=>{
    const response=await fetch(url)
    clips[key]=await context.decodeAudioData(await response.arrayBuffer())
  }))
  const master=context.createGain()
  master.gain.value=0
  master.connect(context.destination)
  function voice(buffer,level,{output=master,loop=false,rate=1,delay=0,offset=0}={}){
    const source=context.createBufferSource()
    const gain=context.createGain()
    source.buffer=buffer
    source.loop=loop
    source.playbackRate.value=rate
    gain.gain.value=level
    source.connect(gain).connect(output)
    source.start(context.currentTime+delay,offset)
    return {source,gain:gain.gain}
  }

  const colour=context.createBiquadFilter()
  colour.type='highshelf'
  colour.frequency.value=1750
  const garden=context.createGain()
  colour.connect(garden).connect(master)
  const score=voice(clips.crossing,0,{loop:true,output:colour})
  // Keep low wave transients clear of the bass line and the dragon's drums.
  const shore=context.createBiquadFilter()
  shore.type='highpass'
  shore.frequency.value=155
  shore.Q.value=.54
  shore.connect(master)
  const water=voice(clips.canal,0,{loop:true,output:shore})
  const breeze=voice(clips.wind,0,{loop:true})
  let nextMix=0,lastBell=-Infinity,dragon

  function scene(lake,{x,y,z,flying,riding}){
    const now=context.currentTime
    if(now<nextMix)return
    nextMix=now+.1
    const height=soft((y-1.8)/15)
    const manor=lake?1-soft((Math.hypot(x-plumBase[0],z-plumBase[1])-8)/18):0
    const island=lake?1-soft((Math.hypot(x-retreat.x,z-retreat.z)-17)/26):0
    const gorge=lake?soft((-z-133)/29):0
    const room=lake?1-soft(Math.hypot((x-musicRoom.x)/musicRoom.w,
      (z-musicRoom.z)/musicRoom.d,(y-studyY)/3)-.57):0
    const air=riding?1:flying?.65:height*.27
    const ripples=lake?(.128+.044*island-.054*manor)*(1-.83*height)*(1-.68*room)*(1-.7*gorge):0
    const gust=(lake?.026+.048*gorge:.085)+.054*air+.025*height
    water.gain.setTargetAtTime(ripples,now,.42)
    breeze.gain.setTargetAtTime(gust*(1-.76*room),now,.38)
    breeze.source.playbackRate.setTargetAtTime(.84+.24*air+.08*gorge,now,.48)
    score.gain.setTargetAtTime(.36+.04*air+.044*room,now,.44)
    colour.gain.setTargetAtTime(-1.45+1.65*island+2.6*room-.8*manor+1.1*air,now,.62)
  }

  function chime(){
    const now=context.currentTime
    if(now-lastBell<24)return
    lastBell=now
    voice(clips.bell,.133)
  }

  function bloom(kind,complete){
    // The porcelain sample is A5. The three flowers answer at D5, F♯5 and A5.
    const root=notes[kind]
    voice(clips.touch,.26,{rate:2**(root/12)})
    voice(clips.touch,.084,{rate:2**(root/12),delay:.215})
    if(complete){
      voice(clips.touch,.155,{rate:2**(5/12),delay:.412})
      voice(clips.bell,.128,{delay:.37})
    }
  }

  function summon(offset){
    const now=context.currentTime
    if(dragon){
      dragon.gain.setTargetAtTime(0,now,.09)
      dragon.source.stop(now+.46)
    }
    // Keep the garden playhead moving. Return on the sustained low E after
    // the final drum, while the last five seconds of the dragon cue decay.
    garden.gain.cancelScheduledValues(now)
    garden.gain.setTargetAtTime(0,now+Math.max(0,.48-offset),.32)
    garden.gain.setTargetAtTime(1,now+gardenReturn-offset,.81)
    if(offset<.3)voice(clips.sweep,.17,{rate:.71})
    dragon=voice(clips.dragonTheme,.46,{offset})
    const current=dragon
    button.title=dragonTitle
    dragon.source.onended=()=>{
      if(current!==dragon)return
      dragon=null
      button.title=gardenTitle
    }
  }
  return {volume:master.gain,scene,chime,bloom,summon}
}

export function soundscape(button,message){
  let context,ready,mix,frame
  let listening=false,lake=true,revision=0,requestAt=-Infinity
  button.title=gardenTitle
  function display(){
    button.textContent=listening?'静音':'听景'
    button.setAttribute('aria-pressed',String(listening))
  }
  function playRequest(){
    if(!mix || !listening || document.hidden)return
    const age=(frame?.time??0)-requestAt
    if(age>=0 && age<gardenReturn)mix.summon(age)
    requestAt=-Infinity
  }
  async function unlock(){
    // A blocked resume may stay pending instead of rejecting. Keep a second
    // tap available in that case, without imposing a deadline on MP3 decoding.
    let timer
    try{
      await Promise.race([
        context.resume(),
        new Promise((_,reject)=>{timer=setTimeout(reject,2500)})
      ])
    }finally{
      clearTimeout(timer)
    }
  }
  async function sync(){
    const token=++revision
    try{
      if(!listening || document.hidden){
        if(!context)return
        mix?.volume.setTargetAtTime(0,context.currentTime,.018)
        if(!document.hidden)await new Promise(resolve=>setTimeout(resolve,100))
        if(token===revision)await context.suspend()
        return
      }
      // Resume synchronously in the click handler, before the first decode.
      context??=new AudioContext({latencyHint:'interactive'})
      const resumed=unlock()
      ready??=prepare(context,button)
      const [,result]=await Promise.all([resumed,ready])
      if(token!==revision)return
      mix=result
      if(frame)mix.scene(lake,frame)
      playRequest()
      mix.volume.setTargetAtTime(1,context.currentTime,.085)
    }catch{
      if(token!==revision)return
      context?.close().catch(()=>{})
      context=ready=mix=null
      listening=false
      button.title=gardenTitle
      display()
      message('声音未能开启，请再点一次听景')
    }
  }
  display()
  button.onclick=()=>{
    listening=!listening
    display()
    sync()
  }
  document.addEventListener('visibilitychange',sync)
  return {
    enter(next){lake=next},
    update(view){
      frame=view
      if(listening && !document.hidden)mix?.scene(lake,view)
    },
    chime(){if(listening && !document.hidden)mix?.chime()},
    bloom(kind,complete){if(listening && !document.hidden)mix?.bloom(kind,complete)},
    summon(){
      requestAt=frame?.time??0
      playRequest()
    }
  }
}
