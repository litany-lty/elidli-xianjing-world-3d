import {clamp} from './ground.js'
import {peaks} from './yue-ground.js'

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
    if(event.target.name==='quality' || event.target.id==='ink' || event.target.id==='hour')return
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
  const journal=get('journal')
  const flowers=get('flowers')
  const atlas=get('atlas'),mountains=get('mountains')
  const reading=()=>!options.hidden || !journal.hidden || !mountains.hidden
  const keys=new Set()
  const contacts=new Map()
  const stick=get('stick')
  const thumb=stick.firstElementChild
  const locked=()=>document.pointerLockElement===canvas
  const pressed=(code,arrow)=>Number(keys.has(code) || keys.has(arrow))
  let axisX=0,axisY=0,stickId=null
  let flying=false,quiet=false,riding=false,gateConfirm=0,run=0
  const lockSupported=typeof canvas.requestPointerLock==='function'
  let lockDenied=false

  function hints(){
    const look=locked()?'Esc 释放鼠标':lockSupported && !lockDenied?'拖动环视 · 点击锁定':'拖动环视'
    const mode=riding?'骑乘':flying?'飞行':'行走'
    const toggle=riding?'转御剑':flying?'落地':'御剑'
    const labels=[['WASD',mode],['Shift','加速'],['空格',toggle],
      flying?['Q / E','下降 / 上升']:['V','视距'],['',look]]
    get('tip').replaceChildren(...labels.map(([key,label])=>{
      const span=document.createElement('span')
      if(key){
        const cap=document.createElement('kbd')
        cap.textContent=key
        span.append(cap)
      }
      span.append(label)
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
  function setFlying(value,mounted=false){
    flying=value
    riding=mounted
    get('actionName').textContent=get('callInBook').textContent=mounted?'收回赤龙':'召唤赤龙'
    get('jump').textContent=mounted?'御剑':flying?'落地':'御剑'
    get('elevation').hidden=!flying
    releaseElevation()
    hints()
  }
  function resetStick(){
    axisX=axisY=run=0
    stickId=null
    thumb.style.transform=''
  }
  function clear(){
    gateConfirm=0
    keys.clear()
    contacts.clear()
    resetStick()
    releaseElevation()
    actions.stop()
  }
  function panel(open,target=options){
    if(reading() && document.activeElement.closest('aside'))document.activeElement.blur()
    options.hidden=!open || target!==options
    journal.hidden=!open || target!==journal
    mountains.hidden=!open || target!==mountains
    atlas.setAttribute('aria-expanded',String(!mountains.hidden))
    settings.setAttribute('aria-expanded',String(!options.hidden))
    flowers.setAttribute('aria-expanded',String(!journal.hidden))
    if(open){
      if(locked())document.exitPointerLock()
      actions.resetTiming()
      clear()
    }
  }
  function showJournal(){
    if(quiet)toggleQuiet()
    panel(journal.hidden,journal)
  }
  function summon(){
    if(!actions.idle())return
    panel(false)
    actions.summon()
  }
  function travel(){
    if(!actions.idle())return
    panel(false)
    clear()
    actions.travel()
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
  function openAtlas(){
    if(!actions.idle() || atlas.hidden)return
    if(quiet)toggleQuiet()
    panel(mountains.hidden,mountains)
  }
  for(const peak of peaks){
    const button=document.createElement('button')
    button.dataset.peak=peak.id
    const direction=document.createElement('em')
    direction.textContent=peak.name.slice(0,2)
    const sight=document.createElement('small')
    sight.textContent=peak.sight.split(' · ').at(-1)
    button.append(direction,peak.name.slice(2),sight)
    button.title='前往'+peak.name+' · '+peak.sight
    button.onclick=()=>{
      if(!actions.idle())return
      panel(false)
      actions.visit(peak.id)
    }
    get('summits').append(button)
  }
  get('tourMode').onclick=()=>{
    if(!actions.idle())return
    panel(false)
    actions.tour()
  }
  get('stops').onclick=event=>{
    const {stop}=event.target.dataset
    if(!actions.idle() || stop==null)return
    panel(false)
    actions.stopAt(Number(stop))
  }
  atlas.onclick=openAtlas
  get('closeAtlas').onclick=()=>panel(false)
  settings.onclick=()=>panel(options.hidden)
  flowers.onclick=showJournal
  get('closeBook').onclick=()=>panel(false)
  get('call').onclick=get('callInBook').onclick=summon
  get('backLake').onclick=travel
  // A mouse click leaves the last button focused. Restore game shortcuts
  // without stealing Space from someone navigating buttons with Tab.
  document.addEventListener('click',event=>{
    if(event.detail>0)event.target.closest('button')?.blur()
  })
  get('entries').onclick=event=>{
    const row=event.target.closest('button[data-route]')
    if(!row || row.disabled || !actions.idle())return
    panel(false)
    actions[row.dataset.route]()
  }
  window.addEventListener('pointerdown',event=>{
    if(!reading() || [settings,options,journal,flowers,atlas,mountains].some(node=>node.contains(event.target)))return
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
  for(const name of ['toIsland','toManor','toReeds','toGorge']){
    get(name).onclick=()=>{
      panel(false)
      if(actions.idle())actions[name]()
    }
  }
  function portrait(){
    if(!actions.idle())return
    if(quiet)toggleQuiet()
    panel(false)
    if(locked())document.exitPointerLock()
    actions.portrait()
  }
  get('portrait').onclick=portrait
  get('reset').onclick=()=>{if(actions.idle())actions.reset()}
  get('go').onclick=travel
  get('screen').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }

  window.addEventListener('keydown',event=>{
    const code=event.code
    if(event.altKey || event.ctrlKey || event.metaKey || event.repeat)return
    if(code==='Escape'){
      if(locked())document.exitPointerLock()
      else if(actions.fitting.active)actions.fitting.show(false)
      else if(reading())panel(false)
      else if(!actions.idle())actions.cancel()
      else if(quiet)toggleQuiet()
      clear()
      return
    }
    if(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)return
    if(code==='KeyK'){portrait();return}
    if(actions.fitting.active && ['KeyY','KeyL','KeyJ','KeyF'].includes(code))actions.fitting.show(false)
    if(code==='KeyY' && !atlas.hidden){openAtlas();return}
    if(code==='KeyJ' && actions.idle()){showJournal();return}
    if(code==='KeyL' && !journal.hidden && !get('callInBook').hidden){summon();return}
    if(reading())return
    if(code==='Space' && event.target.matches('button:focus-visible'))return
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
    if(code==='KeyF'){travel();return}
    if(code==='KeyL'){summon();return}
    if(code.startsWith('Arrow'))event.preventDefault()
    if(code==='KeyX')recenter()
    if(code==='KeyV')actions.cycle()
    keys.add(code)
  })
  window.addEventListener('keyup',event=>keys.delete(event.code))
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})

  function look(dx,dy,touch){
    if(!actions.idle() || reading() || keys.has('KeyC'))return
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
    if(actions.fitting.active)return
    if(quiet){toggleQuiet();return}
    if(actions.atGate(event.clientX,event.clientY)){
      if(flying && performance.now()>gateConfirm){
        gateConfirm=performance.now()+2200
        actions.message('再次点击或按 F，'+get('destination').textContent)
      }else travel()
      return
    }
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
    if(!actions.idle() || reading())return
    const units=event.deltaMode===1?22:event.deltaMode===2?innerHeight:1
    actions.zoom(clamp(event.deltaY*units*.009,-1.5,1.5))
  }

  function steer(event){
    if(event.pointerId!==stickId)return
    const rect=stick.getBoundingClientRect()
    const x=event.clientX-rect.left-rect.width*.5,y=event.clientY-rect.top-rect.height*.5
    const radius=Math.hypot(x,y)
    // Keep the inner circle for small adjustments. Drag beyond the
    // rim to accelerate without taking a finger off the camera.
    run=clamp((radius-46)/24,0,1)
    const scale=clamp((radius-6)/28,0,1)/Math.max(radius,1)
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
    setFlying,clear,toggleQuiet,showJournal,
    get quiet(){return quiet},
    get reading(){return reading()},
    get lateral(){return pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+axisX},
    get forward(){return pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')+axisY},
    get vertical(){return Number(keys.has('KeyE') || raise.contact!=null)-Number(keys.has('KeyQ') || lower.contact!=null)},
    get boost(){return keys.has('ShiftLeft') || keys.has('ShiftRight')?1:run},
    get reverse(){return keys.has('KeyC')},
    get follow(){return follow.checked && !contacts.size && !reading()}
  }
}
