import * as T from 'three'
import {clamp} from './ground.js'
import {archLevel,lakeObstacle} from './lake-ground.js'
const {sin,cos,atan2,hypot,exp,max,min,abs}=Math
const get=id=>document.getElementById(id)

export function wander(canvas,avatar,camera,assets,events){
  const p=avatar.root.position
  const keys=new Set()
  const stick=get('stick')
  const thumb=stick.firstElementChild
  let world,heading,pitch,face,flight,altitude,range,flying
  let drag,axisX=0,axisY=0
  const shade=new T.Mesh(new T.PlaneGeometry(1.55,1.24),new T.MeshBasicMaterial({
    color:0x161721,transparent:true,opacity:.78,map:assets.soft,depthWrite:false
  }))
  shade.rotation.x=-Math.PI/2
  const normal=new T.Vector3()
  function reset(){
    const [x,z,yaw,look]=world.spawn
    face=heading=yaw
    pitch=look
    flying=false
    flight=0
    altitude=0
    range=world.lake?5.82:6.248
    keys.clear()
    p.set(x,world.height(x,z)+.04,z)
    avatar.root.rotation.set(0,-face,0)
    avatar.resetGait()
    get('jump').textContent='御剑'
    hints()
    follow(0)
  }
  function enter(next){
    world=next
    world.scene.add(avatar.root,shade)
    reset()
  }
  function hints(){
    get('tip').innerHTML=flying?
      '<span>WASD  飞行</span><span>Q 降低 · E 升高</span><span>空格  落地</span><span>Shift  加速</span>':
      '<span><kbd>WASD</kbd> 行走</span><span>拖动环视</span><span><kbd>空格</kbd> 御剑</span><span><kbd>Shift</kbd> 加速</span>'
  }
  function safe(x,z){
    return world.canWalk(x,z) && world.trunks.every(([tx,tz,r])=>hypot(tx-x,tz-z)>r+.14)
  }
  function toggle(){
    if(flying && !safe(p.x,p.z)){
      events.message('请飞到石径、花堤或桥面上方再落地')
      return
    }
    flying=!flying
    altitude=flying?p.y+2.84:0
    get('jump').textContent=flying?'落地':'御剑'
    hints()
  }
  function quiet(){
    avatar.root.visible=!document.querySelector('main').classList.toggle('hide')
  }
  function metric(){
    get('meter').hidden=!get('meter').hidden
  }
  get('measure').onclick=metric
  get('hide').onclick=quiet
  get('jump').onclick=()=>{if(events.idle())toggle()}
  get('reset').onclick=()=>{if(events.idle())reset()}
  get('go').onclick=events.travel
  get('screen').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
    if(e.code==='Escape'){
      events.cancel()
      if(!avatar.root.visible)quiet()
    }
    if(e.code==='KeyH')quiet()
    if(e.code==='KeyP')metric()
    if(!events.idle())return
    if(e.code==='KeyF')events.travel()
    if(e.code==='KeyR')reset()
    if(e.code==='Space'){
      e.preventDefault()
      toggle()
    }
    keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{keys.clear();drag=null;center()})
  canvas.onpointerdown=e=>{
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId||!events.idle())return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.total+=hypot(dx,dy)
    heading-=dx*.0045
    pitch=clamp(pitch+dy*.0038,-1.03,.62)
    drag.x=e.clientX
    drag.y=e.clientY
  }
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    if(drag.total<6){
      const ui=document.querySelector('main')
      if(ui.classList.contains('hide'))quiet()
      else if(world){
        const gate=new T.Vector3(...world.focus)
        const pt=gate.project(camera)
        if(pt.z<1 && hypot((pt.x*.5+.5)*innerWidth-e.clientX,(.5-pt.y*.5)*innerHeight-e.clientY)<innerHeight*.135)events.travel()
      }
    }
    drag=null
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onwheel=e=>{
    e.preventDefault()
    if(events.idle())range=clamp(range+e.deltaY*.01,3.3,11.5)
  }
  function center(){
    axisX=axisY=0
    thumb.style.transform=''
  }
  function steer(e){
    if(!stick.hasPointerCapture(e.pointerId))return
    const rect=stick.getBoundingClientRect()
    const x=e.clientX-rect.left-rect.width*.5,y=e.clientY-rect.top-rect.height*.5
    const length=max(33,hypot(x,y))
    axisX=x/length
    axisY=-y/length
    thumb.style.transform='translate('+axisX*32+'px,'+(-axisY*32)+'px)'
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)}
  stick.onpointermove=steer
  stick.onlostpointercapture=center

  function clearance(x,z){
    if(!world.lake)return max(1,world.flightFloor(x,z)+.57)
    if(abs(z)<2.28 && abs(x)<12.25){
      if(hypot(x,archLevel(p.y+1.65))<4.06)return .18
      const bx=clamp(x,-12,12)
      return world.height(bx,0)+1.25
    }
    return max(.17,world.height(x,z)+.32,lakeObstacle(x,z))
  }
  function follow(zoom){
    const distance=range*(1-.38*zoom)+1.63*max(0,1.38-camera.aspect)
    const frame=clamp((camera.aspect-.56)*1.9,0,1)
    const back=distance*cos(pitch)
    const offset=(world.lake?1.884:-1.445)*frame
    const cx=p.x-sin(heading)*back+cos(heading)*offset,cz=p.z+cos(heading)*back+sin(heading)*offset
    const cy=p.y+1.18+distance*((world.lake?.214:.2)-sin(pitch))
    let lift=0
    for(let i=1;i<=8;i++){
      const f=i/8
      const x=p.x+(cx-p.x)*f,z=p.z+(cz-p.z)*f
      if(!world.lake && abs(x)>26)continue
      const floor=world.lake?max(.17,world.height(x,z)+.32):world.height(x,z)+.35
      lift=max(lift,(floor-(p.y+1.23)*(1-f)-cy*f)/f)
    }
    camera.position.set(cx,cy+lift,cz)
    const followHero=avatar.root.visible && world.lake?.102*frame:0
    camera.rotation.set(pitch-atan2(lift,distance)-followHero,-heading-(world.lake?.187:0)*(1-frame),0,'YXZ')
    camera.updateMatrixWorld()
  }
  const pressed=code=>Number(keys.has(code))
  function step(t,dt,zoom){
    const move=events.idle()&&flight<(flying?1.1:.48)
    const xIn=move?pressed('KeyD')-pressed('KeyA')+axisX:0
    const fwd=move?pressed('KeyW')-pressed('KeyS')+axisY:0
    const rate=(flying?8.8:2.62)*(keys.has('ShiftLeft')||keys.has('ShiftRight')?1.95:1)
    const speed=rate/max(1,hypot(xIn,fwd))
    const dx=dt*(xIn*cos(heading)+fwd*sin(heading))*speed
    const dz=dt*(xIn*sin(heading)-fwd*cos(heading))*speed
    const x0=p.x,z0=p.z,ground=world.height
    if(flying){
      const limit=world.lake?56:69
      const allowed=(x,z)=>hypot(x,z)<limit && clearance(x,z)<p.y+1.03
      if(allowed(p.x+dx,p.z))p.x+=dx
      if(allowed(p.x,p.z+dz))p.z+=dz
      altitude=clamp(altitude+dt*(6.2*(pressed('KeyE')-pressed('KeyQ'))+speed*fwd*sin(pitch)),clearance(p.x,p.z),42)
      p.y+=(altitude-p.y)*(1-exp(-6*dt))
    }else{
      if(safe(p.x+dx,p.z))p.x+=dx
      if(safe(p.x,p.z+dz))p.z+=dz
      const y=ground(p.x,p.z)+.038
      p.y+=(y-p.y)*(1-exp(-(flight>.03?8:33)*dt))
    }
    flight+=((flying?1:0)-flight)*(1-exp(-8*dt))
    if(flight<.001)flight=0
    const distance=hypot(p.x-x0,p.z-z0)
    const target=distance>.0003?atan2(p.x-x0,z0-p.z):face
    const twist=atan2(sin(target-face),cos(target-face))
    face+=twist*(1-exp(-11*dt))
    avatar.root.rotation.y=-face
    avatar.update({time:t,dt,speed:distance/dt,distance:flying?0:distance,flight,turn:clamp(twist,-1,1),groundAt:ground})
    shade.visible=flight<.37&&avatar.root.visible
    if(shade.visible){
      shade.position.set(p.x,ground(p.x,p.z)+.096,p.z)
      const a=ground(p.x-.26,p.z)-ground(p.x+.26,p.z)
      const b=ground(p.x,p.z-.26)-ground(p.x,p.z+.26)
      normal.set(a,.52,b).normalize()
      shade.quaternion.setFromUnitVectors(zAxis,normal)
    }
    follow(zoom)
    if(move && distance>0){
      const [x,y,z]=world.gate
      const d=hypot(p.x-x,p.z-z)
      events.proximity(d,abs(p.y+1-y))
    }
  }
  const zAxis=new T.Vector3(0,0,1)
  return {enter,step,position:p}
}
