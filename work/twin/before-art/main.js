import * as T from 'three'
import {createTraveler} from '../game/traveler.js'
import {common,loadWorld,release,restFrame} from './landscape.js'
import {wander} from './wander.js'
import {soft} from './ground.js'
import ripples from '../game/audio/canal.mp3'
import wind from '../game/audio/wind.mp3'

const get=id=>document.getElementById(id)
const canvas=document.querySelector('canvas')
const loading=get('loading')
const veil=get('veil')
let notice
function message(text){
  get('message').textContent=text
  clearTimeout(notice)
  notice=setTimeout(()=>get('message').textContent='',2300)
}

function soundscape(){
  let source=null,listening=false,lake=true
  function play(){
    if(source){
      source.pause()
      source.removeAttribute('src')
      source.load()
      source=null
    }
    if(listening && !document.hidden){
      const current=source=new Audio(lake?ripples:wind)
      current.loop=true
      current.volume=lake?.29:.21
      current.play().catch(()=>{
        if(source===current){
          listening=false
          get('sound').textContent='听景'
          message('请再点一次听景')
        }
      })
    }
  }
  get('sound').onclick=()=>{
    listening=!listening
    get('sound').textContent=listening?'静音':'听景'
    play()
  }
  document.addEventListener('visibilitychange',play)
  return next=>{lake=next;play()}
}

async function boot(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.info.autoReset=false
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const camera=new T.PerspectiveCamera(52,1,.065,470)
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2400000/(innerWidth*innerHeight)),1.65))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect<1?63:52
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize',resize)
  const assets=await common()
  const avatar=createTraveler()
  const changeSound=soundscape()
  let world,staging=null,phase='initial',trips=0,started=0
  const pilot=wander(canvas,avatar,camera,assets,{idle:()=>phase==='idle',travel,proximity,cancel,message})
  const loadingCamera=camera.clone()
  let lastShadow
  function enter(next){
    const old=world
    pilot.enter(next)
    world=next
    if(old)release(old)
    get('name').textContent=world.lake?'太湖':'黄山'
    get('place').textContent=world.lake?'长春桥 · 雪樱照影':'西海 · 云瀑回天'
    get('destination').textContent=world.lake?'穿过桥影 · 黄山':'踏入云隙 · 太湖'
    changeSound(world.lake)
    lastShadow=null
  }

  // Only the destination can occupy the second slot. A late result is
  // retired without ever taking the traveller out of the source scene.
  function prepare(){
    if(staging)return staging
    const job={ready:null,controller:new AbortController()}
    staging=job
    const target=world.lake?'huangshan':'taihu'
    job.ready=(async ()=>{
      let next
      try{
        next=await loadWorld(target,assets,renderer,job.controller.signal)
        if(staging!==job)return
        const [x,z,yaw,pitch]=next.spawn
        loadingCamera.position.set(x-5.75*Math.sin(yaw),next.height(x,z)+2.36,z+5.75*Math.cos(yaw))
        loadingCamera.rotation.set(pitch,-yaw,0,'YXZ')
        loadingCamera.aspect=camera.aspect
        loadingCamera.updateProjectionMatrix()
        await renderer.compileAsync(next.scene,loadingCamera)
        if(staging!==job)return
        await restFrame()
        if(staging!==job)return
        // Draw on the real output framebuffer, with the same colour space
        // and sample count as gameplay. The source scene covers it in this frame.
        await new Promise((resolve,reject)=>{job.warm={scene:next.scene,resolve,reject}})
        if(staging!==job)return
        job.next=next
        next=null
      }catch(error){
        if(staging===job){
          const visible=phase==='loading'
          staging=null
          phase='idle'
          if(visible)message('未能抵达，请检查地图文件后重试')
          console.error(error)
        }
      }finally{
        if(next)release(next)
      }
    })()
    return job
  }
  async function travel(){
    if(phase!=='idle')return
    phase='loading'
    const job=prepare()
    await job.ready
    if(staging!==job || !job.next)return
    phase='entering'
    const focus=new T.Vector3(...world.gate).project(camera)
    const center=focus.z<1 && Math.abs(focus.x)<1 && Math.abs(focus.y)<1
    veil.style.setProperty('--focus',center?(50+50*focus.x)+'% '+(50-50*focus.y)+'%':'50% 50%')
    started=performance.now()
  }
  function cancel(){
    if(!staging)return
    staging.controller.abort()
    staging.warm?.resolve()
    if(staging.next)release(staging.next)
    staging=null
    phase='idle'
    veil.style.opacity='0'
  }
  function warmDestination(){
    const first=staging.warm
    staging.warm=null
    try{
      renderer.setScissor(0,0,64,36)
      renderer.setScissorTest(true)
      renderer.shadowMap.needsUpdate=true
      renderer.render(first.scene,loadingCamera)
      first.resolve()
    }catch(error){
      first.reject(error)
    }finally{
      renderer.setScissorTest(false)
    }
  }
  function proximity(horizontal,vertical){
    if(horizontal<1.7 && vertical<3.55)travel()
    else if(horizontal<5.9 && vertical<6.3)prepare()
    else if(horizontal>7.5 && staging)cancel()
  }
  function transition(now){
    if(phase==='entering'){
      const f=soft((now-started)/440)
      veil.style.opacity=f
      if(f>=1){
        enter(staging.next)
        staging=null
        phase='arriving'
        started=now
        return 0
      }
      return f
    }
    if(phase==='arriving'){
      const f=soft((now-started)/615)
      veil.style.opacity=1-f
      if(f>=1){
        phase='idle'
        trips++
      }
    }
    return 0
  }

  const {info}=renderer
  const state=()=>({
    scene:world.id,phase,trips,textures:info.memory.textures,geometries:info.memory.geometries,
    programs:info.programs.length,calls:info.render.calls,triangles:info.render.triangles,
    width:canvas.width,height:canvas.height,position:pilot.position.toArray(),
    prepared:Boolean(staging?.next)
  })
  let last=0,t=0,frames=0,recorded=0
  function tick(now){
    const dt=last?Math.max(.001,Math.min(.066,(now-last)/1000)):.016
    last=now
    t+=dt
    const zoom=transition(now)
    pilot.step(t,dt,zoom)
    world.time.value=t
    world.orbit.rotation.z=t*.118
    if(staging?.warm)warmDestination()
    const hero=avatar.root
    if(!lastShadow || lastShadow.visible!==hero.visible ||
      lastShadow.position.distanceToSquared(hero.position)>.0025 ||
      Math.abs(lastShadow.yaw-hero.rotation.y)>.08){
      renderer.shadowMap.needsUpdate=true
      lastShadow={position:hero.position.clone(),yaw:hero.rotation.y,visible:hero.visible}
    }
    info.reset()
    renderer.render(world.scene,camera)
    frames++
    if(now-recorded>540){
      const fps=1000*frames/(now-recorded)
      if(!get('meter').hidden){
        get('meter').textContent=fps.toFixed(1)+' FPS  ·  '+canvas.width+' × '+canvas.height+
          '\n几何体 '+info.memory.geometries+'   纹理 '+info.memory.textures+'   传送 '+trips
      }
      frames=0
      recorded=now
    }
    requestAnimationFrame(tick)
  }
  enter(await loadWorld('taihu',assets,renderer))
  phase='idle'
  tick(performance.now())
  window.shanhe={state}
  loading.classList.add('ready')
}
boot().catch(error=>{
  console.error(error)
  loading.textContent='场景载入失败，请使用支持 WebGL 2 的浏览器并检查三维地图目录'
})
