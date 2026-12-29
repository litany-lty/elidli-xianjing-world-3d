// Budgets are in physical pixels. HUD and controls stay at CSS resolution.
export const profiles={
  high:{
    label:'高',next:'medium',scale:1,dpr:2,pixels:3686400,samples:4,
    shadow:3072,mirror:1440,rest:.105,stride:.043,detail:1,weather:1
  },
  medium:{
    label:'中',next:'low',scale:.8,dpr:1.4,pixels:1555200,samples:2,
    shadow:1536,mirror:896,rest:.17,stride:.075,detail:.71,weather:.74
  },
  low:{
    label:'低',scale:.6,dpr:1,pixels:829440,samples:0,
    shadow:1024,mirror:576,rest:.26,stride:.112,detail:.44,weather:.49
  }
}

export function pixelRatio(profile,width,height,ratio){
  const limit=Math.sqrt(profile.pixels/Math.max(1,width*height))
  return Math.min(ratio*profile.scale,limit,profile.dpr)
}

// Frame intervals include GPU stalls. Simulation time is clamped for physics,
// so the monitor must use the original animation timestamps.
export function frameMonitor(){
  let previous,warmUntil,bad,good,offered
  let duration,count,worst,slow,severe
  function clearWindow(){
    duration=count=worst=slow=severe=0
  }
  function reset(){
    previous=null
    bad=good=0
    offered=false
    clearWindow()
  }
  reset()
  function sample(now){
    if(previous===null)warmUntil=now+4000
    const start=previous
    previous=now
    if(start===null || start<warmUntil || now<=start)return offered
    const dt=now-start
    duration+=dt
    count++
    worst=Math.max(worst,dt)
    if(dt>48)slow++
    if(dt>80)severe++
    if(duration<3000 || count<4)return offered

    // Trim the longest interval in each window. A single scheduling pause
    // or shadow rebuild should never turn a healthy window into a warning.
    const fps=1000*(count-1)/(duration-worst)
    const rough=fps<27.99 || slow-1>=.17*(count-1) || severe-1>=.05*(count-1)
    bad=rough?bad+1:0
    good=rough?0:good+1
    if(bad>=2)offered=true
    if(good>=2)offered=false
    clearWindow()
    return offered
  }
  return {reset,sample}
}

export function qualityControls(apply){
  const main=document.querySelector('main')
  const menu=document.getElementById('options')
  const journal=document.getElementById('journal')
  const mountains=document.getElementById('mountains')
  const group=document.getElementById('quality')
  const note=document.getElementById('advice')
  const switchButton=document.getElementById('reduce')
  const monitor=frameMonitor()
  let level='high',declined=false
  function reset(){
    monitor.reset()
    if(!note.hidden)note.hidden=true
  }
  function choose(next){
    reset()
    if(!Object.hasOwn(profiles,next) || next===level)return
    level=next
    declined=false
    group.querySelector('input[value="'+level+'"]').checked=true
    apply(profiles[level])
  }
  group.addEventListener('change',event=>choose(event.target.value))
  switchButton.onclick=()=>choose(profiles[level].next)
  document.getElementById('dismiss').onclick=()=>{
    declined=true
    reset()
  }
  document.addEventListener('visibilitychange',reset)
  function observe(now,playing){
    if(declined || !profiles[level].next)return
    if(!playing || document.hidden || !menu.hidden || !journal.hidden || !mountains.hidden || main.classList.contains('hide')){
      reset()
      return
    }
    const suggest=monitor.sample(now)
    if(suggest===!note.hidden)return
    if(suggest){
      const next=profiles[profiles[level].next]
      document.getElementById('suggestion').textContent='切到'+next.label+'画质'
    }
    note.hidden=!suggest
  }
  return {reset,observe,get level(){return level}}
}
