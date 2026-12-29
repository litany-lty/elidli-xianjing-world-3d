import {random} from '../game/materials.js'

// Short, local responses mixed into 听景. Synthesis is done once, on the
// first user gesture, at 24 kHz. They share the existing master and never
// keep a source running between events.
export function lakeSounds(context,master){
  const rng=random(570224)
  const rate=24000,tau=Math.PI*2
  const {sin,exp}=Math
  const voices=new Set(),clips={}
  function sound(name,seconds,build){
    const buffer=context.createBuffer(1,Math.ceil(rate*seconds),rate)
    const samples=buffer.getChannelData(0)
    function add(start,length,wave){
      const first=Math.round(start*rate),n=Math.min(samples.length-first,Math.round(length*rate))
      for(let j=0;j<n;j++){
        const u=j/n,t=j/rate
        samples[first+j]+=wave(t,u)*Math.min(1,j/55,(n-j)/121)
      }
    }
    build(add)
    const peak=samples.reduce((p,v)=>Math.max(p,Math.abs(v)),.001)
    for(let i=0;i<samples.length;i++)samples[i]*=.83/peak
    clips[name]=buffer
  }
  function wind(add,start,length,level,cut){
    let fast=0,slow=0
    add(start,length,(t,u)=>{
      fast+=(rng()*2-1-fast)*cut
      slow+=(fast-slow)*.028
      return level*(fast-slow)*sin(Math.PI*u)**1.4*(.82+.18*sin(30*t))
    })
  }
  sound('oar',1.26,add=>{
    wind(add,0,.77,.79,.163)
    wind(add,.13,1.13,.32,.078)
    // Wood flexing at the pin, followed by droplets escaping the blade.
    add(0,.27,(t,u)=>.041*sin(tau*(164*t+13*t*t))*sin(Math.PI*u))
    for(let j=0;j<34;j++){
      const f=290+1260*rng()**2
      add(.05+.84*rng()**2,.126,t=>.046*sin(tau*f*t*(1+.92*t))*exp(-36*t))
    }
  })
  sound('spray',.77,add=>{
    wind(add,0,.35,1,.38)
    wind(add,.023,.68,.86,.147)
    for(let i=0;i<31;i++){
      const f=365+1495*rng()
      add(rng()**2*.53,.141,t=>.11*Math.sin(tau*f*t*(1+.84*t))*exp(-47*t))
    }
  })
  sound('wing',.84,add=>{
    for(const d of [0,.245,.533])wind(add,d,.257,.85-d,.059)
  })
  sound('bough',1.96,add=>{
    wind(add,0,1.78,.58,.118)
    for(let i=0;i<61;i++)wind(add,rng()*1.62,.04+rng()*.25,.11*rng(),.38)
  })
  sound('ice',2.34,add=>{
    wind(add,.07,2.27,.73,.077)
    for(let j=0;j<59;j++){
      const start=rng()**2*1.61,f=520+2476*rng()
      add(start,.39,t=>(sin(tau*f*t)+.34*sin(1.88*tau*f*t))*.063*exp(-35*t))
      wind(add,start,.094,.17,.41)
    }
  })
  sound('chime',3.51,add=>{
    for(const [f,v,k] of [[660,.32,1.74],[662,.21,1.92],[1749,.15,3.4],[3191,.053,7.3],[4308,.041,13]]){
      add(0,3.5,t=>v*exp(-k*t)*sin(tau*f*t))
    }
  })
  sound('qin',4.6,add=>{
    for(const [onset,f] of [[0,146.832],[.63,220],[1.6,195.998]]){
      for(let j=1;j<=6;j++){
        const tone=f*j*(1+.00018*j*j)
        add(onset,2.96,t=>sin(tau*tone*t+.1*sin(16*t))*exp(-t*(1+j*.59))/j)
      }
    }
  })
  function strike(key,level,pan,pitch){
    const now=context.currentTime
    if(context.state!=='running' || voices.size>=8 || level<.001)return
    const source=context.createBufferSource()
    source.buffer=clips[key]
    source.playbackRate.value=pitch
    const stereo=context.createStereoPanner()
    stereo.pan.value=pan
    const mix=context.createGain()
    mix.gain.value=level
    source.connect(mix).connect(stereo).connect(master)
    const note={source,gain:mix.gain}
    voices.add(note)
    source.onended=()=>{
      voices.delete(note)
      source.disconnect()
      mix.disconnect()
      stereo.disconnect()
    }
    source.start(now)
  }
  function hush(){
    const now=context.currentTime
    for(const {source,gain} of voices){
      gain.setTargetAtTime(0,now,.018)
      source.stop(now+.102)
    }
  }
  return {strike,hush}
}
