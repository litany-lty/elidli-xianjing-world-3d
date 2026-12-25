import * as T from 'three'
import {loadChelan} from './chelan.js'
// ACCAD Female 1 B02 T2 and C03, adapted with work/motion/accad.py.
import gait from './qingling-gait.json' with {type:'json'}
import {createTraveler} from '../game/traveler.js'
import {createGardenMotion} from '../game/garden-motion.js'
import {profiles,pixelRatio,qualityControls} from './quality.js'
import {common,loadWorld,release,restFrame,tuneWorld} from './landscape.js'
import {places} from './places.js'
import {peaks,peakAt} from './yue-ground.js'
import {laneX,sixBridges,pavilion} from './extension-ground.js'
import {tower} from './island-ground.js'
import {islandEntry,islandSight} from './taohua-ground.js'
import {westEntry,manorView} from './mei-ground.js'
import {reachSight,reachEntries} from './reach-ground.js'
import {moonPool} from './lake-lights.js'
import {wander} from './wander.js'
import {fieldOfView} from './camera.js'
import {soft} from './ground.js'
import {createFinish} from './finish.js'
import {daylight} from './daylight.js'
import {soundscape} from './garden-sound.js'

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

async function boot(){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  renderer.info.autoReset=false
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const camera=new T.PerspectiveCamera(40,1,.065,735)
  let world,staging=null,phase='initial',trips=0,started=0
  const hours=daylight(get('hour'),get('hourValue'))
  const quality=qualityControls(profile=>{
    if(world){
      tuneWorld(world,profile)
      renderer.shadowMap.needsUpdate=true
    }
    resize()
  })
  function resize(){
    quality.reset()
    const profile=profiles[quality.level]
    renderer.setPixelRatio(pixelRatio(profile,innerWidth,innerHeight,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize',resize)
  const [assets,chelan]=await Promise.all([common(),loadChelan()])
  const ink=get('ink')
  ink.onchange=quality.reset
  const lantern={value:new T.Vector4(0,0,0,0)}
  const avatar=createTraveler(lantern,createGardenMotion,chelan,gait)
  const finish=createFinish(renderer,assets.noise,avatar)
  // Project contact from the animated soles in the depth pass. Keep the
  // high resolution shadow map for the fixed trees, stones and snow.
  avatar.root.traverse(node=>{if(node.isMesh)node.castShadow=false})
  const sound=soundscape(get('sound'),message)
  let landmark=''
  function sight({x,y,z},map){
    if(!map.lake){
      const peak=map.site?peaks.find(entry=>entry.id===map.id):peakAt(x,z)
      if(map.site){
        const [name,u,v,level]=map.summit
        const nearSummit=Math.hypot(x-u,z-v)<(map.site==='zhu'?15:42)
        // Use the same positions as the atlas, including visits on foot.
        // A flyover at a different elevation should keep the regional label.
        let stopName
        let closest=18
        for(const stop of map.stops){
          const [sx,sz]=stop.pose
          const distance=Math.hypot(x-sx,z-sz)
          if(distance>=closest || Math.abs(y-(stop.pose[6]||map.height(sx,sz)))>13)continue
          stopName=stop.name
          closest=distance
        }
        if(nearSummit && (!stopName || stopName===name))stopName=name+' '+level.toFixed(1)+' 米'
        const label=peak.name+' · '+(stopName||peak.sight)
        if(get('place').textContent!==label)get('place').textContent=label
      }
      if(landmark!==peak.id){
        landmark=peak.id
        get('name').textContent=places.wuyue.name
        if(!map.site)get('place').textContent=peak.name+' · '+peak.sight
        for(const button of get('summits').children){
          if(button.dataset.peak===peak.id)button.setAttribute('aria-current','location')
          else button.removeAttribute('aria-current')
        }
      }
      return
    }
    const bridge=y<9 && sixBridges.find(([,bx,bz,length])=>
      Math.abs(bz-z)<length && Math.abs(laneX(z,Math.sign(bx))-x)<3.5)
    let view=places.taihu.view
    const east=map.taohua && x>=56 && Math.hypot(x-85,z+31)<83
    const manor=map.manor && manorView(x,z)
    const reach=map.reaches && reachSight(x,z)
    if(reach)view=reach
    else if(manor)view=manor
    else if(east || map.taohua && x>32 && x<56 && Math.abs(z+45)<2.3)view=islandSight(x,z)
    else if(x < -40 || x>56 || z>49 || z< -150)view='太湖 · 雪外烟波'
    else if(bridge)view='苏堤 · '+bridge[0]+'桥'
    else if(Math.hypot(x-pavilion.x,z-pavilion.z)<17.1)view='东汀 · 松亭听雪'
    else if(Math.hypot(x+34.72,z+71.4)<13)view='芦湾 · 寒江独钓'
    else if(Math.hypot(x-moonPool[0],z-moonPool[1])<12)view='湖心 · 三潭印月'
    else if(Math.hypot(x-tower[0],z-tower[1])<30)view='夕照山 · 雷峰塔'
    else if(z< -11)view='苏堤 · 雪里桃柳'
    if(landmark!==view){
      const region=manor && x< -38?'梅庄':east?'桃花岛':places.taihu.name
      get('name').textContent=reach?(z>0?'芦雪汀':'云门雪峡'):region
      landmark=get('place').textContent=view
      if(view==='夕照山 · 雷峰塔' || view==='湖心 · 三潭印月' || view==='桃花峪 · 东海神珠')sound.chime()
    }
  }
  function warm(root,view=camera,scene=world.scene){
    renderer.setRenderTarget(finish.main)
    try{
      return renderer.compileAsync(root,view,scene)
    }finally{
      renderer.setRenderTarget(null)
    }
  }
  const pilot=wander(canvas,avatar,camera,assets,{
    sight,sound,warm,resetTiming:quality.reset,idle:()=>phase==='idle',travel,proximity,cancel,message
  })
  const loadingCamera=camera.clone()
  loadingCamera.userData.preparing=true
  function enter(next,viewpoint,photo=false){
    const old=world
    tuneWorld(next,profiles[quality.level])
    landmark=''
    camera.near=next.site ? .14 : .065
    camera.far=next.site?22000:735
    camera.updateProjectionMatrix()
    pilot.enter(next,viewpoint,photo)
    world=next
    if(old)release(old)
    const place=places[world.id]
    get('toIsland').hidden=!world.taohua
    get('toManor').hidden=!world.manor
    get('toReeds').hidden=get('toGorge').hidden=!world.reaches
    get('atlas').hidden=world.lake
    if(!world.lake){
      get('tourMode').textContent=world.site?'切换至五岳连游':'进入实景山域'
      get('atlasTitle').textContent=world.site?'五岳图 · 实景山域':'五岳图 · 连游'
      get('stops').replaceChildren(...(world.stops||[]).map(({name},n)=>{
        const button=document.createElement('button')
        button.textContent=name
        button.dataset.stop=n
        return button
      }))
    }
    if(!next.expanded && next.lake){
      get('name').textContent=place.name
      landmark=get('place').textContent=place.view
    }
    get('destination').textContent='前往'+places[place.primary].name
    get('go').title=place.passage+'，按 F 或点击前往'+places[place.primary].name
    get('inkOption').hidden=!world.lake
    sound.enter(world.lake)
    // A staged scene has already rendered its fixed shadow map in warmDestination.
    renderer.shadowMap.needsUpdate=!world.sun.shadow.map
  }

  // Only the destination can occupy the second slot. A late result is
  // retired without ever taking the traveller out of the source scene.
  function prepare(target,viewpoint){
    if(staging)return staging
    const job={ready:null,viewpoint,controller:new AbortController()}
    staging=job
    job.ready=(async ()=>{
      let next
      try{
        next=await loadWorld(target,assets,renderer,job.controller.signal)
        if(staging!==job)return
        await compileScene(next,job.controller.signal)
        if(staging!==job)return
        await restFrame()
        if(staging!==job)return
        // Use the same offscreen buffer for warm-up and normal rendering.
        await new Promise((resolve,reject)=>{job.warm={next,resolve,reject}})
        if(staging!==job)return
        job.next=next
        next=null
      }catch(error){
        if(staging===job){
          const visible=phase==='loading'
          staging=null
          phase='idle'
          veil.style.opacity='0'
          if(visible)message('未能抵达，请检查地图文件后重试')
          console.error(error)
        }
      }finally{
        if(next)release(next)
      }
    })()
    return job
  }
  async function travel(target=places[world.id].primary,viewpoint){
    if(phase!=='idle')return
    phase='loading'
    message('正在前往'+(places[target].file||places[target].name)+'…')
    const job=prepare(target,viewpoint)
    // Overlap the first half of the approach with unpacking on every map.
    // The source keeps rendering and Escape can still cancel the job.
    startApproach(job)
    await job.ready
    if(staging!==job || !job.next)return
    message('')
    phase='entering'
  }
  function startApproach(job){
    job.approaching=true
    const focus=new T.Vector3(...world.focus).project(camera)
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
    message('已取消传送')
    veil.style.opacity='0'
  }
  async function compileScene(next,signal){
    loadingCamera.near=next.site ? .14 : .065
    loadingCamera.far=next.site?22000:735
    if(next.reaches){
      // A forward-only warm-up misses the far bank when starting inside
      // the gorge. This overhead frustum includes every coastline batch.
      loadingCamera.position.set(9,253,-43)
      loadingCamera.rotation.set(-Math.PI/2,0,0,'YXZ')
      loadingCamera.fov=82
      loadingCamera.aspect=1.26
    }else{
      const [x,z,yaw,pitch]=next.spawn
      loadingCamera.position.set(x-5.75*Math.sin(yaw),next.height(x,z)+2.36,z+5.75*Math.cos(yaw))
      loadingCamera.rotation.set(pitch,-yaw,0,'YXZ')
      loadingCamera.fov=fieldOfView(camera.aspect,next.lake)
      loadingCamera.aspect=camera.aspect
    }
    loadingCamera.updateProjectionMatrix()
    if(!signal || !next.expanded)return warm(next.scene,loadingCamera,next.scene)
    // Spread the lake's shader work across frames while the previous map
    // is still visible. Borrow references without reparenting the objects.
    // The destination scene supplies all lights and shadows once per batch.
    const batches=Array.from({length:3},()=>new T.Group())
    let index=0
    for(const node of next.scene.children){
      if(!node.isLight)batches[index++%batches.length].children.push(node)
    }
    for(const batch of batches){
      await restFrame()
      signal.throwIfAborted()
      await warm(batch,loadingCamera,next.scene)
    }
  }
  function uploadScene(next){
    const refreshSource=renderer.shadowMap.needsUpdate
    try{
      // Compile alone doesn't upload buffers or bind vertex arrays. Touch
      // each batch with a tiny scissor before accepting movement input.
      finish.main.scissor.set(0,0,64,36)
      finish.main.scissorTest=true
      renderer.setRenderTarget(finish.main)
      renderer.shadowMap.needsUpdate=true
      tuneWorld(next,profiles[quality.level])
      renderer.render(next.scene,loadingCamera)
    }finally{
      finish.main.scissorTest=false
      renderer.shadowMap.needsUpdate=refreshSource
      renderer.setRenderTarget(null)
    }
  }
  function warmDestination(){
    const first=staging.warm
    staging.warm=null
    try{
      uploadScene(first.next)
      first.resolve()
    }catch(error){
      first.reject(error)
    }
  }
  let atLight=false
  function proximity(near){
    if(near===atLight)return
    atLight=near
    // Passing through the light is ordinary movement. Only an explicit
    // travel request can start streaming another map or change the scene.
    get('go').classList.toggle('near',near)
  }
  function transition(now){
    if(staging?.approaching){
      // Keep the source visible and cancellable if compilation runs long.
      if(phase==='loading')started=Math.max(started,now-190)
      const f=soft((now-started)/360)
      veil.style.opacity=f
      if(f>=1 && phase==='entering'){
        enter(staging.next,staging.viewpoint)
        staging=null
        phase='arriving'
        started=now
        return 0
      }
      return f
    }
    if(phase==='arriving'){
      const f=soft((now-started)/510)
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
    scene:world.site?'wuyue':world.id,mountain:world.lake?null:landmark,site:world.site||null,phase,trips,quality:quality.level,textures:info.memory.textures,geometries:info.memory.geometries,
    programs:info.programs.length,calls:info.render.calls,triangles:info.render.triangles,
    width:canvas.width,height:canvas.height,position:pilot.position.toArray(),
    prepared:Boolean(staging?.next),daylight:hours.state(),...pilot.state()
  })
  let last=0,t=0,frames=0,recorded=0
  function tick(now){
    quality.observe(now,phase==='idle' && (!staging || staging.next))
    const dt=last?Math.max(.001,Math.min(.066,(now-last)/1000)):.016
    last=now
    t+=dt
    const zoom=transition(now)
    pilot.step(t,dt,zoom)
    // Relocate the baked shadow field only after crossing into the next
    // stretch of the lake. A stationary view still reuses the same map.
    if(world.expanded){
      const {sun}=world
      const {x,z}=pilot.position
      const center=sun.target.position
      const recenterZ=Math.abs(z-center.z)>20
      // Over open sea, keep the nearest bank in the shadow map.
      const shoreX=Math.max(-96,Math.min(x,104))
      const recenterX=Math.abs(shoreX-center.x)>22
      if(recenterX || recenterZ){
        const next=Math.min(108,Math.max(-198,Math.round(z/18)*18))
        const side=Math.round(shoreX/24)*24
        if(next!==center.z || side!==center.x){
          center.set(side,1,next)
          sun.position.set(side+16,15.2,next-50)
          renderer.shadowMap.needsUpdate=true
        }
      }
    }else if(!world.lake){
      const {sun}=world
      const {x,y,z}=pilot.position
      const center=sun.target.position
      if(Math.abs(x-center.x)>14 || Math.abs(z-center.z)>14 || Math.abs(y-center.y)>11){
        center.set(x,y,z)
        sun.position.set(x-51,y+(world.site?25:19),z-25)
        renderer.shadowMap.needsUpdate=true
      }
    }
    world.time.value=t
    hours.update(world,t,renderer)
    world.assets.localLight.update(camera.position,pilot.position,lantern.value)
    world.story?.(t,camera,pilot.position,dt,sound)
    if(staging?.warm)warmDestination()
    info.reset()
    finish.render(world,camera,ink.checked)
    frames++
    if(now-recorded>540){
      const fps=1000*frames/(now-recorded)
      if(!get('options').hidden)get('rate').textContent=Math.round(fps)+' FPS'
      if(!get('meter').hidden){
        get('meter').textContent=world.profile.label+'画质  ·  '+fps.toFixed(1)+' FPS  ·  '+canvas.width+' × '+canvas.height+
          '\n几何体 '+info.memory.geometries+'   纹理 '+info.memory.textures+'   传送 '+trips
      }
      frames=0
      recorded=now
    }
    requestAnimationFrame(tick)
  }
  // Reopen the gallery's lookout in the playable world. Reset and later
  // trips always use the original shore spawn.
  const link=location.hash.slice(1)
  const [entry,stop]=link.split('/')
  const tour=entry==='tour'
  const initialPeak=peaks.find(peak=>peak.id===(tour?stop:entry))
  const ranges=tour || initialPeak || entry==='wuyue' || entry==='huangshan'
  const requested=tour?'wuyue':initialPeak?.id||'songshan'
  const initial=await loadWorld(ranges?requested:'taihu',assets,renderer)
  if(initial.reaches || ranges){
    await compileScene(initial)
    uploadScene(initial)
    await restFrame()
  }
  if(ranges)enter(initial,tour?initialPeak?.pose:initial.stops?.[Number(stop)]?.pose)
  else enterLake(initial)
  if(link==='qingling'||link==='huimou')pilot.portrait()

  function enterLake(lake){
    const views=new Map([
      // x, z, heading, pitch, portrait yaw and distance, optional flight height.
      ['ferry',[42.1,-44.06,1.343,.004,.109,0,0,{offset:-.18,range:6.45,rise:-.017}]],
      ['ridge',[80,-49.35,2.374,-.246,.02,0,0,{offset:1.11,range:4.5,rise:.21}]],
      ['beach',[94.6,-39.5,2.61,.09,-.068]],
      ['pearl',[92.37,-13,1.68,-.159,-.028,0,0,{offset:.34,range:4.02,rise:.025}]],
      ['peach',[83.44,-12.34,1.881,.023,.02,0,0,{offset:-.48,range:6.49,rise:.081}]],
      ['tide',[92.7,-22,.433,.04,-.123]],
      ['lookout',[94.1,-56.67,-.93,-.04,.03,0,8.8,{offset:1.56,range:4.63,rise:.05}]],
      ['sea',[164,-19,-1.387,-.339,0,0,26.5]],
      ['snow',lake.spawn],
      // Look along the water from the west. Keep the traveller above the
      // yielding height so the skiff can complete its lap beneath the eye.
      ['lanternboat',[-9.42,9.535,.791,.004,0,4.8,2.56,{offset:0,range:4.5,rise:-.53,boat:true}]],
      ['bridge',[-1.88,-.73,.028,-.086,.05]],
      ['gate',[18.29,-9.1,3.117,.052,-.22]],
      ['moon',[-9.76,-20.53,1.286,-.137,-.075,3.36]],
      ['angler',[-24.7,-78.29,-2.192,-.12,-.08]],
      ['pavilion',[32.21,-68.4,Math.PI/2,-.029,-.088]],
      ['plum',[-14.82,32.18,-2.644,.108,-.074]],
      ['tower',[9.28,-114.94,3.088,-.077,.081]]
    ])
    if(lake.manor){
      views.set('approach',[-23,-52,-1.623,.01,.015,0,0,{offset:0}])
      views.set('redgate',[-55.41,-41.71,-1.399,.063,.16,0,0,{offset:-1.28,range:7.37,rise:.166}])
      views.set('courtyard',[-71.04,-44,-Math.PI/2,.034,0,.24,0,{offset:0,range:5.54,rise:.056}])
      views.set('strings',[-74,-50.91,2.88,-.089,-.137])
      views.set('winterisle',[-18,-69,-1.991,-.2,0,0,16.3])
    }
    if(lake.reaches){
      views.set('reedview',[-5.37,82.71,.13,-.072,-.12,1.7,0,{offset:-1.19,range:2.48,rise:.195}])
      views.set('shoals',[-23,89,.222,-.148,.046,0,6.09])
      views.set('boardwalk',[25,84,-.24,-.18,.02,0,5.86,{offset:.08,range:5.4,rise:.05}])
      // Pin the gallery to the original camera positions. Previously the
      // overhanging pine and the east cliff compressed the two camera arms.
      views.set('icefall',[-1.2,-167,.16,.373,-.051,0,0,{offset:.55375,range:.97697,rise:.105}])
      views.set('cloudgate',[11,-138,-.044,.111,0,0,7.1,{offset:.16,range:4.27,rise:.058}])
      views.set('eastpeak',[29,-179,-3.018,-.087,.02,0,0,{offset:-.36238,range:3.24473}])
      views.set('winterlake',[-7,128,.111,-.232,-.055,0,24.37,{offset:0,range:6,rise:.05}])
      views.set('returnpass',[11,-209,-3.118,-.061,0,0,4.49,{offset:.14,range:6.28,rise:.028}])
      views.set('channel',[11,-150,0,.156,0,0,3.2,{offset:0,range:3.5,rise:.021}])
      views.set('reedflight',[-44,77,Math.PI/2,-.133,0,0,3.3])
      views.set('crosslake',[15,88,0,-.2,0,0,23.5])
    }
    ink.checked=link.startsWith('ink/')
    const lookout=views.get(ink.checked?link.slice(4):link)
    const east=link==='taohua' && lake.taohua
    const west=link==='meizhuang' && lake.manor
    const start=lake.reaches && Object.hasOwn(reachEntries,link)?reachEntries[link]:lookout
    enter(lake,west?westEntry:east?islandEntry:start,Boolean(lookout))
  }
  phase='idle'
  tick(performance.now())
  window.shanhe={state}
  loading.classList.add('ready')
}
boot().catch(error=>{
  console.error(error)
  loading.textContent='场景载入失败，请使用支持 WebGL 2 的浏览器并检查三维地图目录'
})
