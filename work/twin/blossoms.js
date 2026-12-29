import * as T from 'three'
import {soft} from './ground.js'

const get=id=>document.getElementById(id)
const {sin,cos,PI,hypot}=Math
const saveKey='xianjing.blossoms.v1'
const flowers=[
  {id:'sakura',name:'樱花之精',place:'长春桥',clue:'沿湖岸石径，寻雪樱下的微光',route:'reset',
    x:-17.05,z:24.45,petal:'#ffe8ed',heart:'#c85a80'},
  {id:'plum',name:'梅花之精',place:'梅庄',clue:'穿过朱门，在琴庭水边寻梅',route:'toManor',
    x:-72.55,z:-43.18,petal:'#ff8781',heart:'#9c182e'},
  {id:'peach',name:'桃花之精',place:'桃花岛',clue:'过长堤，沿桃林石阶上行',route:'toIsland',
    x:79.28,z:-46.2,petal:'#ffbda1',heart:'#dc4350'}
]

function readFlowers(){
  try{
    const saved=JSON.parse(localStorage.getItem(saveKey))
    if(Array.isArray(saved))return flowers.filter(f=>saved.includes(f.id)).map(f=>f.id)
  }catch{}
  return []
}

// One botanical study serves both the curved world mesh and its entry in the journal.
function study({id,petal,heart}){
  const tile=document.createElement('canvas')
  tile.width=tile.height=256
  const ctx=tile.getContext('2d')
  ctx.translate(128,128)
  ctx.rotate(id==='sakura'?-.29:id==='plum'?.25:.03)
  const bloom=ctx.createLinearGradient(0,0,0,-109)
  bloom.addColorStop(0,heart)
  bloom.addColorStop(.56,petal)
  bloom.addColorStop(1,'#fff6dc')
  for(let i=0;i<5;i++){
    ctx.rotate(PI*.4)
    ctx.save()
    ctx.scale(1+.08*sin(17*i),.97+.078*cos(5*i))
    ctx.fillStyle=bloom
    ctx.strokeStyle='#ffe6b5'
    ctx.lineWidth=1.65
    ctx.beginPath()
    ctx.moveTo(0,5)
    if(id==='sakura'){
      ctx.bezierCurveTo(-20,-13,-94,-90,-13,-113)
      ctx.lineTo(-1,-92)
      ctx.lineTo(10,-114)
      ctx.bezierCurveTo(97,-101,24,-14,0,5)
    }else if(id==='plum'){
      ctx.bezierCurveTo(-26,-9,-96,-105,-5,-113)
      ctx.bezierCurveTo(77,-115,64,-37,0,5)
    }else{
      ctx.bezierCurveTo(-53,-28,-63,-78,4,-119)
      ctx.bezierCurveTo(63,-69,54,-34,0,5)
    }
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle=heart+'54'
    for(let j=-2;j<=2;j++){
      ctx.beginPath()
      ctx.moveTo(0,-3)
      ctx.quadraticCurveTo(j*9,-47,j*16,-69-8*sin(i*9+j*2))
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.fillStyle='#fff1a5'
  ctx.lineWidth=1.6
  ctx.strokeStyle='#fff1bd'
  for(let i=0;i<27;i++){
    ctx.rotate(2.4)
    const length=10+33*i/26
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.quadraticCurveTo(4,-12,0,-length)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0,-length,2.75,0,PI*2)
    ctx.fill()
  }
  return tile
}

function seal(tile){
  const icon=new Image()
  icon.alt=''
  icon.src=tile.toDataURL()
  return icon
}

function flowerMesh(tile){
  const geometry=new T.PlaneGeometry(.59,.59,20,20)
  const pts=geometry.attributes.position
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),y=pts.getY(i)
    pts.setZ(i,(x*x+y*y)*(.86+.44*cos(5*Math.atan2(x,y))))
  }
  const map=new T.CanvasTexture(tile)
  map.colorSpace=T.SRGBColorSpace
  return new T.Mesh(geometry,new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,alphaTest:.04,side:T.DoubleSide,forceSinglePass:true
  }))
}

export function blossomJourney(assets,{sound,message}){
  const group=new T.Group()
  const book=get('journal'),button=get('flowers'),clue=get('clue')
  const collected=new Set(readFlowers())
  const complete=()=>collected.size===flowers.length
  const rows=flowers.map(f=>{
    const tile=study(f)
    const icon=seal(tile)
    get('seals').append(icon)
    const link=document.createElement('button')
    link.dataset.route=f.route
    const title=document.createElement('strong')
    title.textContent=f.name+' · '+f.place
    const detail=document.createElement('small')
    detail.textContent=f.clue
    const label=document.createElement('span')
    label.append(title,detail)
    const status=document.createElement('em')
    link.append(seal(tile),label,status)
    get('entries').append(link)
    const bloom=flowerMesh(tile)
    bloom.renderOrder=8
    group.add(bloom)
    return {...f,icon,link,status,bloom}
  })
  const glow=new T.Sprite(new T.SpriteMaterial({
    map:assets.soft,blending:T.AdditiveBlending,transparent:true,depthWrite:false
  }))
  glow.renderOrder=7
  const geometry=new T.BufferGeometry()
  const motes=new T.BufferAttribute(new Float32Array(45*3),3)
  const colors=new T.BufferAttribute(new Float32Array(45*3),3)
  geometry.setAttribute('position',motes)
  geometry.setAttribute('color',colors)
  const pollen=new T.Points(geometry,new T.PointsMaterial({
    map:assets.soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    size:.106,vertexColors:true
  }))
  pollen.renderOrder=9
  pollen.frustumCulled=false
  group.add(glow,pollen)
  let onLake=false,active=null,pickedAt=-Infinity,summonedAt=-Infinity,near=null
  let saved=true
  function refresh(){
    for(const row of rows){
      const found=collected.has(row.id)
      row.icon.classList.toggle('found',found)
      row.link.classList.toggle('found',found)
      row.link.disabled=!onLake
      row.status.textContent=found?'已收':onLake?'前往':'待寻'
      row.link.title='到'+row.place+'的路口'
    }
    get('total').textContent=collected.size+' / 3'
    button.setAttribute('aria-label','三花笺，已收集 '+collected.size+' 朵')
    get('invitation').textContent=complete()?'三花已齐，赤龙「照鳞」听候召唤。':'沿路靠近花灵，集齐三花可唤赤龙。'
    get('unsaved').hidden=saved
    get('call').hidden=get('callInBook').hidden=!complete()
    get('backLake').hidden=onLake
    get('backLake').textContent=complete()?'返回太湖':'返回太湖寻花'
  }
  function reset(world){
    group.visible=false
    world.scene.add(group)
    onLake=Boolean(world.expanded && world.taohua && world.manor)
    for(const row of rows){
      row.bloom.visible=false
      if(onLake)row.y=world.height(row.x,row.z)+1.31
    }
    active=near=null
    pickedAt=summonedAt=-Infinity
    clue.textContent=''
    refresh()
  }
  function gather(f,time){
    for(const id of readFlowers())collected.add(id)
    collected.add(f.id)
    try{
      localStorage.setItem(saveKey,JSON.stringify([...collected]))
      saved=true
    }catch{saved=false}
    pickedAt=time
    sound.bloom(f.id,complete())
    message(complete()?'三花归一　·　赤龙「照鳞」已苏醒':f.name+'　·　已入花笺')
    refresh()
  }
  window.addEventListener('storage',event=>{
    if(event.key!==saveKey)return
    for(const id of readFlowers())collected.add(id)
    refresh()
  })
  function scatter(time,amount,call){
    const turn=time*1.8+amount*4
    for(let i=0;i<motes.count;i++){
      const a=i*2.4+turn
      const t=(time*.34+i*.618)%1
      const r=(.19+.26*sin(i*11.3)+.16*t)*(1+amount*(call?6.8:1.74))
      motes.setXYZ(i,r*cos(a),1.32*(t-.5)+amount*sin(a*1.7),r*sin(a))
      const b=(.38+.43*t+.21*sin(i+time*3))*Math.min(1,6*t,6*(1-t))
      colors.setXYZ(i,2.9*b,(i%3?1.31:2.2)*b,(i%3?.68:1.81)*b)
    }
    motes.needsUpdate=colors.needsUpdate=true
    pollen.material.opacity=1-amount*amount
    pollen.material.size=call?.27:.124
  }
  function update(p,camera,time,visible,playing){
    const call=time-summonedAt<1.82
    const burst=time-pickedAt<1.16 && !call
    if(!burst && active){
      active.bloom.visible=false
      active=null
    }
    group.visible=false
    let nearest=null,dist=33
    if(onLake && visible && !burst && !call && !complete()){
      for(const row of rows){
        if(collected.has(row.id))continue
        const d=hypot(row.x-p.x,row.z-p.z,row.y-(p.y+1.2))
        if(d<dist){nearest=row;dist=d}
      }
    }
    const hint=dist<12?nearest:null
    if(near!==hint){
      near=hint
      clue.textContent=near?near.name+' · 靠近收取':''
    }
    if(!visible || !call && !burst && !nearest)return
    group.visible=true
    if(call){
      const amount=(time-summonedAt)/1.82
      glow.visible=false
      pollen.position.set(p.x,p.y+.8,p.z)
      scatter(time,amount,true)
      return
    }
    const row=burst?active:nearest
    active=row
    const amount=burst?soft((time-pickedAt)/1.16):0
    const {bloom}=row
    bloom.visible=true
    bloom.position.set(row.x,row.y+.112*sin(2.1*time),row.z)
    bloom.position.lerp(p,amount)
    bloom.position.y+=1.13*amount+sin(amount*PI)*.88
    bloom.lookAt(camera.position)
    bloom.rotateY(.41*sin(time*2.1))
    bloom.rotateZ(.35*time+amount*3.8)
    bloom.scale.setScalar((1-amount)*(1+.52*sin(amount*PI)))
    glow.visible=true
    glow.position.copy(bloom.position)
    glow.material.color.set(row.petal)
    glow.material.opacity=(.45+.096*sin(time*3.2))*(1-amount)
    glow.scale.setScalar(2.16+2.3*amount)
    pollen.position.copy(bloom.position)
    scatter(time,amount,false)
    if(!burst && playing && book.hidden && dist<2.03)gather(row,time)
    else if(!burst && playing && hint)return bloom.position
  }
  return {
    reset,update,complete,
    summon(time){summonedAt=time},
    state:()=>({spirits:[...collected],unlocked:complete(),nearSpirit:near?.id??null,progressSaved:saved})
  }
}
