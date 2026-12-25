import {clamp} from './ground.js'

const get=id=>document.getElementById(id)
const settingsKey='yanliu.camera.v1'

function preferences(){
  const slider=get('sensitivity')
  const invert=get('invert')
  const follow=get('follow')
  try{
    const saved=JSON.parse(localStorage.getItem(settingsKey))
    if(Number.isFinite(saved?.sensitivity))slider.value=saved.sensitivity
    if(typeof saved?.invert==='boolean')invert.checked=saved.invert
    if(typeof saved?.follow==='boolean')follow.checked=saved.follow
  }catch{
    // Local file storage can be disabled. The controls still work for this visit.
  }
  const display=()=>get('amount').value=slider.value+'%'
  display()
  slider.oninput=display
  get('options').onchange=event=>{
    if(event.target.name==='quality' || event.target.id==='ink')return
    try{
      const values={sensitivity:slider.valueAsNumber,invert:invert.checked,follow:follow.checked}
      localStorage.setItem(settingsKey,JSON.stringify(values))
    }catch{
      // Continue with the live values.
    }
  }
  return {slider,invert,follow}
}

export function bindControls(canvas,actions){
  const {slider,invert,follow}=preferences()
  const options=get('options')
  const settings=get('settings')
  const keys=new Set()
  const contacts=new Map()
  const stick=get('stick')
  const thumb=stick.firstElementChild
  const locked=()=>document.pointerLockElement===canvas
  const pressed=code=>Number(keys.has(code))
  let axisX=0,axisY=0,stickId=null
  let flying=false,quiet=false
  const lockSupported=typeof canvas.requestPointerLock==='function'
  let lockDenied=false

  function hints(){
    const look=locked()?'Esc 释放鼠标':lockSupported && !lockDenied?'点击环视':'拖动环视'
    const labels=flying?
      ['WASD 飞行','Q 降低 · E 升高',look,'空格 落地','Shift 加速']:
      ['WASD 行走',look,'V 视距','空格 御剑','Shift 加速']
    get('tip').replaceChildren(...labels.map(text=>{
      const span=document.createElement('span')
      span.textContent=text
      return span
    }))
  }
  function releaseElevation(){
    for(const button of get('elevation').children){
      const id=button.contact
      if(id!=null && button.hasPointerCapture(id))button.releasePointerCapture(id)
      button.contact=null
    }
  }
  function setFlying(value){
    flying=value
    get('jump').textContent=flying?'落地':'御剑'
    get('elevation').hidden=!flying
    releaseElevation()
    hints()
  }
  function resetStick(){
    axisX=axisY=0
    stickId=null
    thumb.style.transform=''
  }
  function clear(){
    keys.clear()
    contacts.clear()
    resetStick()
    releaseElevation()
    actions.stop()
  }
  function panel(open){
    if(!open && options.contains(document.activeElement))document.activeElement.blur()
    options.hidden=!open
    settings.setAttribute('aria-expanded',String(open))
    if(open){
      actions.resetTiming()
      clear()
    }
  }
  function toggleQuiet(){
    quiet=!quiet
    actions.resetTiming()
    panel(false)
    document.querySelector('main').classList.toggle('hide',quiet)
    actions.quiet(quiet)
  }
  function metric(){
    get('meter').hidden=!get('meter').hidden
    get('measure').setAttribute('aria-pressed',String(!get('meter').hidden))
  }
  function recenter(){
    panel(false)
    if(actions.idle())actions.center()
  }
  settings.onclick=()=>panel(options.hidden)
  window.addEventListener('pointerdown',event=>{
    if(options.hidden || settings.contains(event.target) || options.contains(event.target))return
    panel(false)
    if(event.target===canvas)event.stopPropagation()
  },true)
  get('cycle').onclick=()=>{if(actions.idle())actions.cycle()}
  get('center').onclick=recenter
  get('measure').onclick=()=>{
    metric()
    panel(false)
  }
  get('hide').onclick=toggleQuiet
  get('jump').onclick=()=>{if(actions.idle())actions.toggle()}
  get('toIsland').onclick=()=>{
    panel(false)
    if(actions.idle())actions.toIsland()
  }
  get('toManor').onclick=()=>{
    panel(false)
    if(actions.idle())actions.toManor()
  }
  get('reset').onclick=()=>{if(actions.idle())actions.reset()}
  get('go').onclick=actions.travel
  get('screen').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }

  window.addEventListener('keydown',event=>{
    const code=event.code
    if(event.altKey || event.ctrlKey || event.metaKey || event.repeat)return
    if(code==='Escape'){
      if(locked())document.exitPointerLock()
      else if(!options.hidden)panel(false)
      else if(!actions.idle())actions.cancel()
      else if(quiet)toggleQuiet()
      clear()
      return
    }
    if(!options.hidden || event.target instanceof HTMLInputElement)return
    if(code==='KeyH')toggleQuiet()
    if(code==='KeyP')metric()
    if(!actions.idle())return
    if(code==='KeyM' && !get('inkOption').hidden)get('ink').click()
    if(code==='Space'){
      event.preventDefault()
      actions.toggle()
    }
    if(code==='KeyG' && !quiet && !get('advice').hidden)get('reduce').click()
    if(code==='KeyR')actions.reset()
    if(code==='KeyF')actions.travel()
    if(code==='KeyX')recenter()
    if(code==='KeyV')actions.cycle()
    keys.add(code)
  })
  window.addEventListener('keyup',event=>keys.delete(event.code))
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})

  function look(dx,dy,touch){
    if(!actions.idle() || !options.hidden || keys.has('KeyC'))return
    const sensitivity=slider.valueAsNumber*.01
    const gain=touch?clamp(3.4/Math.min(innerWidth,innerHeight),.004,.008):.0026
    actions.turn(dx*gain*sensitivity,dy*gain*sensitivity*(invert.checked ? .84 : -.84))
  }
  function fallback(){
    if(lockDenied || locked())return
    lockDenied=true
    actions.message('按住鼠标拖动环视，稍后可再点击进入自由环视')
    hints()
  }
  document.addEventListener('pointerlockchange',()=>{
    contacts.clear()
    canvas.classList.toggle('locked',locked())
    if(locked())lockDenied=false
    else clear()
    hints()
  })
  document.addEventListener('pointerlockerror',fallback)
  document.addEventListener('mousemove',event=>{
    if(locked())look(event.movementX,event.movementY,false)
  })
  function tap(event){
    if(quiet){toggleQuiet();return}
    if(actions.atGate(event.clientX,event.clientY)){actions.travel();return}
    if(event.pointerType==='mouse' && lockSupported && event.button===0){
      try{
        canvas.requestPointerLock()?.catch(fallback)
      }catch{
        fallback()
      }
    }
  }
  canvas.oncontextmenu=event=>event.preventDefault()
  canvas.onpointerdown=event=>{
    if(!actions.idle())return
    if(event.button===1){event.preventDefault();recenter();return}
    if(locked() || contacts.size>=2)return
    const point={x:event.clientX,y:event.clientY,moved:false}
    contacts.set(event.pointerId,point)
    if(contacts.size===2)for(const contact of contacts.values())contact.moved=true
    canvas.setPointerCapture(event.pointerId)
  }
  canvas.onpointermove=event=>{
    const point=contacts.get(event.pointerId)
    if(!point || !actions.idle())return
    const x=event.clientX,y=event.clientY
    const dx=x-point.x,dy=y-point.y
    const touch=event.pointerType==='touch'
    if(!point.moved && Math.hypot(dx,dy)<(touch?5:2))return
    point.moved=true
    if(contacts.size===2){
      const [a,b]=contacts.values()
      const other=point===a?b:a
      const before=Math.hypot(point.x-other.x,point.y-other.y)
      const after=Math.hypot(x-other.x,y-other.y)
      actions.zoom((before-after)*.018)
    }else look(dx,dy,touch)
    point.x=x
    point.y=y
  }
  canvas.onpointerup=event=>{
    const point=contacts.get(event.pointerId)
    contacts.delete(event.pointerId)
    if(point && !point.moved && actions.idle() && event.button===0)tap(event)
  }
  canvas.onlostpointercapture=canvas.onpointercancel=event=>contacts.delete(event.pointerId)
  canvas.onwheel=event=>{
    event.preventDefault()
    if(!actions.idle() || !options.hidden)return
    const units=event.deltaMode===1?22:event.deltaMode===2?innerHeight:1
    actions.zoom(clamp(event.deltaY*units*.009,-1.5,1.5))
  }

  function steer(event){
    if(event.pointerId!==stickId)return
    const rect=stick.getBoundingClientRect()
    const x=event.clientX-rect.left-rect.width*.5,y=event.clientY-rect.top-rect.height*.5
    const radius=Math.hypot(x,y)
    const scale=clamp((radius-4)/29,0,1)/Math.max(radius,1)
    axisX=x*scale
    axisY=-y*scale
    thumb.style.transform='translate('+axisX*32+'px,'+(-axisY*32)+'px)'
  }
  stick.onpointerdown=event=>{
    if(stickId!==null || !actions.idle())return
    stickId=event.pointerId
    stick.setPointerCapture(stickId)
    steer(event)
  }
  stick.onpointermove=steer
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=event=>{
    if(event.pointerId===stickId)resetStick()
  }
  const raise=get('raise'),lower=get('lower')
  for(const button of [raise,lower]){
    button.onpointerdown=event=>{
      if(!actions.idle() || button.contact!=null)return
      button.contact=event.pointerId
      button.setPointerCapture(event.pointerId)
    }
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=event=>{
      if(button.contact===event.pointerId)button.contact=null
    }
  }
  return {
    setFlying,clear,toggleQuiet,
    get lateral(){return pressed('KeyD')-pressed('KeyA')+axisX},
    get forward(){return pressed('KeyW')-pressed('KeyS')+axisY},
    get vertical(){return Number(keys.has('KeyE') || raise.contact!=null)-Number(keys.has('KeyQ') || lower.contact!=null)},
    get fast(){return keys.has('ShiftLeft') || keys.has('ShiftRight')},
    get reverse(){return keys.has('KeyC')},
    get follow(){return follow.checked && !contacts.size && options.hidden}
  }
}
