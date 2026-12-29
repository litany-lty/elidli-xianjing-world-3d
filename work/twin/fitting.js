// Look around the standing player, independently of travel direction and saved view.
// Frame height is in metres so the controls work on both phones and wide screens.
export function fittingRoom(camera,hero,clearDistance){
  const main=document.querySelector('main')
  const target=hero.position.clone(),eye=target.clone()
  const fit=document.getElementById('fit')
  const {PI,cos,sin,atan,exp,min,max}=Math
  let active=false,yaw,pitch,size,wantedYaw,wantedPitch,wantedSize
  let opening=location.hash==='#huimou'
  function listen(delay=0){
    // Resolve the lens direction once, in player space. On a frontal shot
    // glance towards someone just outside the frame instead.
    const a=yaw+hero.rotation.y
    const bearing=Math.atan2(sin(a),-cos(a))
    const distance=max(.98,size*1.96)
    const eyeLevel=1.619-.727*min(1,max(0,(size-.31)/1.71))
    hero.userData.lookAtCall={
      delay,
      yaw:Math.abs(bearing)<.18?-.46:max(-.82,min(.82,bearing)),
      pitch:max(-.13,min(.13,atan((eyeLevel-1.59)/distance)-pitch)),
      vergence:.033/distance
    }
  }
  document.getElementById('listen').onclick=()=>listen()
  function show(open){
    if(active===open)return
    active=open
    main.classList.toggle('studying',open)
    if(!open){
      hero.userData.lookAtCall=null
      return
    }
    yaw=wantedYaw=PI-hero.rotation.y+(opening ? .619:.23)
    pitch=wantedPitch=-.053
    size=wantedSize=opening ? .636:2.07
    zoom(0)
    if(opening){
      listen(1.07)
      opening=false
    }
  }
  function turn(x,y){
    wantedYaw+=x
    wantedPitch=min(.37,max(-.66,wantedPitch+y))
  }
  function zoom(step){
    wantedSize=max(.235,min(2.28,wantedSize*exp(.35*step)))
    fit.textContent=wantedSize<1.24?'看全身':'看面容'
  }
  fit.onclick=()=>{
    wantedSize=wantedSize<1.24?2.12:.48
    zoom(0)
  }
  document.getElementById('leaveFit').onclick=()=>show(false)

  function place(world,dt){
    const ease=1-exp(-18*dt)
    pitch+=(wantedPitch-pitch)*ease
    yaw+=(wantedYaw-yaw)*ease
    size+=(wantedSize-size)*ease
    const full=min(1,max(0,(size-.31)/1.71))
    const frame=size*max(1,min(1.65,(.67-.16*full)/camera.aspect))
    const back=max(.98,frame*1.96)
    target.copy(hero.position)
    target.y+=1.619-.727*full
    eye.set(-sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(back).add(target)
    const distance=clearDistance(world,target,eye)
    if(distance<.4){
      show(false)
      return false
    }
    camera.position.lerpVectors(target,eye,distance/back)
    camera.lookAt(target)
    camera.fov=min(74,360/PI*atan(frame/(2*distance)))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    hero.visible=true
    return true
  }
  return {get active(){return active},show,turn,zoom,place}
}
