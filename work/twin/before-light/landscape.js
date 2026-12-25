import * as T from 'three'
import {noiseMap,random,softDisc} from '../game/materials.js'
import sky from '../game/art/sky.webp'
import storm from '../game/art/storm.webp'
import shale from '../game/art/dark_rock_diff_1k.jpg'
import relief from '../game/art/dark_rock_disp_1k.jpg'
import {materialFor} from './pigment.js'
import {settleSnow} from './drifts.js'
import bark from '../game/art/fine_grained_wood_col_1k.jpg'
import {surface} from './ground.js'
import {skyAndWater,portal,weather} from './light.js'

export const restFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const {sin,cos,PI}=Math

function sheet(paint){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  const rng=random(175)
  paint(ctx,rng)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}
function cherrySpray(ctx,rng){
  for(let k=0;k<20;k++){
    const a=k*2.399
    const r=42+164*rng()
    const x=256+r*cos(a),y=256+r*sin(a)
    ctx.strokeStyle='#734136'
    ctx.lineWidth=3.6
    ctx.beginPath()
    ctx.moveTo(258,280)
    ctx.quadraticCurveTo((256+x)/2,(268+y)/2+28,x,y)
    ctx.stroke()
    for(let j=0;j<12;j++){
      const radius=8+15*rng()
      const brightness=78+22*rng()
      ctx.save()
      ctx.translate(x+103*(rng()-.5),y+91*(rng()-.5))
      ctx.rotate(PI*rng())
      ctx.scale(1,.46+rng()*.68)
      for(let i=0;i<5;i++){
        ctx.rotate(2*PI/5)
        const grad=ctx.createLinearGradient(0,0,0,radius)
        grad.addColorStop(0,'#df91aa')
        grad.addColorStop(.86,'hsl(349,78%,'+brightness+'%)')
        grad.addColorStop(1,'#ffedf7')
        ctx.fillStyle=grad
        ctx.beginPath()
        ctx.moveTo(0,0)
        ctx.bezierCurveTo(-radius*.9,radius*.51,-radius*.32,radius*1.24,0,radius*.86)
        ctx.bezierCurveTo(radius*.38,radius*1.22,radius*.77,radius*.58,0,0)
        ctx.fill()
      }
      ctx.fillStyle='#ffc785'
      ctx.beginPath()
      ctx.arc(0,0,radius*.143,0,2*PI)
      ctx.fill()
      ctx.restore()
    }
  }
}
function pineSpray(ctx,rng){
  for(let j=0;j<54;j++){
    const a=2.4*j,d=rng()**.6
    const x=256+205*d*cos(a),y=247+157*d*sin(a)
    ctx.strokeStyle='#473b27'
    ctx.lineWidth=4
    ctx.beginPath()
    ctx.moveTo(251,358)
    ctx.lineTo(x,y)
    ctx.stroke()
    for(let i=0;i<87;i++){
      const angle=PI*(1.14*rng()-.09)
      const len=15+rng()*55
      const u=x+21*(rng()-.5),v=y+25*rng()
      ctx.strokeStyle='hsl('+(69+30*rng())+',27%,'+(25+20*rng()+29*(1-y/512))+'%)'
      ctx.lineWidth=1.4+2*rng()
      ctx.beginPath()
      ctx.moveTo(u,v)
      ctx.lineTo(u+len*cos(angle),v-len*sin(angle))
      ctx.stroke()
    }
  }
}
async function loadImage(src){
  const image=new Image()
  image.src=src
  await image.decode()
  const texture=new T.Texture(image)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=2
  texture.needsUpdate=true
  return texture
}

export async function common(){
  const [dome,overcast,stone,grain,wood]=await Promise.all([sky,storm,shale,relief,bark].map(loadImage))
  for(const map of [dome,overcast])map.wrapS=map.wrapT=T.MirroredRepeatWrapping
  grain.colorSpace=T.NoColorSpace
  return {dome,overcast,stone,grain,wood,soft:softDisc(2.7),noise:noiseMap(),ripples:noiseMap(true)}
}

// Script delivery permits local double-click play. Each request owns its own
// callback, including when a cancelled load finishes after a newer one.
function readPackage(id,signal){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    function remove(){
      clearTimeout(timer)
      signal?.removeEventListener('abort',fail)
      script.onload=script.onerror=null
      script.remove()
      script.accept=()=>{}
    }
    const fail=()=>{remove();reject(new Error('无法读取地图资源'))}
    const timer=setTimeout(fail,12000)
    signal?.addEventListener('abort',fail,{once:true})
    script.src='烟柳·山河入梦/三维地图/'+(id==='taihu'?'太湖':'黄山')+'.js'
    script.accept=data=>{remove();resolve(data)}
    script.onerror=script.onload=fail
    document.head.append(script)
  })
}
function bytes(data){
  return Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) : Uint8Array.from(atob(data),c=>c.charCodeAt(0))
}
// Cache compressed source bytes only. A new map evicts the oldest entry.
// Keep the live scene, GPU objects and decoded images out of this cache.
const sourceCache=new Map()
const budget=20*1024*1024
let spareBuffer
async function sourceFor(id,signal){
  if(sourceCache.has(id)){
    const cached=sourceCache.get(id)
    sourceCache.delete(id)
    sourceCache.set(id,cached)
    return cached
  }
  const pack=await readPackage(id,signal)
  if(pack.settings.id!==id)throw Error('景点与地图资源不匹配')
  pack.data=new Blob([bytes(pack.data)])
  let size=pack.data.size
  for(const [key,data] of Object.entries(pack.images)){
    const type=data.slice(5,data.indexOf(';'))
    pack.images[key]=new Blob([bytes(data.slice(data.indexOf(',')+1))],{type})
    size+=pack.images[key].size
  }
  pack.bytes=size
  return pack
}
function remember(id,pack){
  if(pack.bytes>budget||sourceCache.has(id))return
  if(sourceCache.size===2)sourceCache.delete(sourceCache.keys().next().value)
  if(sourceCache.size && sourceCache.values().next().value.bytes+pack.bytes>budget)sourceCache.clear()
  sourceCache.set(id,pack)
}
async function unpack(pack){
  const buffer=spareBuffer?.byteLength>=pack.size?spareBuffer:new ArrayBuffer(pack.size)
  spareBuffer=null
  const target=new Uint8Array(buffer,0,pack.size)
  let offset=0
  const stream=pack.data.stream().pipeThrough(new DecompressionStream('gzip'))
  await stream.pipeTo(new WritableStream({
    write(chunk){
      target.set(chunk,offset)
      offset+=chunk.byteLength
    }
  }))
  if(offset!==pack.size)throw Error('地图数据不完整')
  return buffer
}
async function decodeSurface(blob){
  const bitmap=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none'})
  const texture=new T.Texture(bitmap)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=2
  texture.flipY=false
  texture.needsUpdate=true
  return texture
}

function meshFor(part,buffer,textures,lake){
  const {name,count,indices,wide,origin,scale,offsets,peak}=part
  const g=new T.BufferGeometry()
  const [p,n,c,u,i]=offsets
  g.setAttribute('position',new T.BufferAttribute(new Uint16Array(buffer,p,3*count),3,true))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,n,3*count),3,true))
  g.setAttribute('color',new T.BufferAttribute(new Uint8Array(buffer,c,3*count),3,true))
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(buffer,u,2*count),2))
  g.setIndex(new T.BufferAttribute(wide?new Uint32Array(buffer,i,indices):new Uint16Array(buffer,i,indices),1))
  if(name==='drift')settleSnow(g,origin,scale)
  g.boundingSphere=new T.Sphere(new T.Vector3(.5,.5,.5),.867)
  const material=materialFor(part,textures,lake)
  const mesh=new T.Mesh(g,material)
  mesh.name=name
  mesh.position.fromArray(origin)
  mesh.scale.setScalar(scale)
  mesh.updateMatrix()
  mesh.matrixAutoUpdate=false
  mesh.receiveShadow=!['litter','pine','pine2','wick','islands'].includes(name)
  mesh.castShadow=mesh.receiveShadow && !['snowWalk','dryGrass','granite'].includes(name)
  return mesh
}

function lighting(scene,lake){
  scene.fog=new T.FogExp2(lake?0xbfc1d1:0xe8b6a3,lake?.007:.005)
  const sun=new T.DirectionalLight(lake?0xffeed9:0xff9b4d,lake?1.84:5.65)
  if(lake){
    sun.position.set(19,31,-23)
    sun.target.position.set(-7,1,18)
  }else{
    sun.position.set(-51,21,-16)
    sun.target.position.set(0,5,9)
  }
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.011
  sun.shadow.bias=-.00012
  const reach=lake?28:19
  Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.3,far:103})
  sun.shadow.camera.updateProjectionMatrix()
  const skyLight=new T.HemisphereLight(lake?0xf0eaff:0xffe6ef,lake?0xb7adbf:0x9792b3,lake?2.03:1.12)
  const fill=new T.DirectionalLight(lake?0xd8deff:0xeed5ca,lake?.48:.285)
  fill.position.set(7,11,16)
  scene.add(skyLight,sun,sun.target,fill)
  return sun
}

export async function loadWorld(id,assets,renderer,signal,preview=false){
  const scene=new T.Scene()
  const lake=id==='taihu'
  const sun=lighting(scene,lake)
  const world={id,scene,lake,sun,owned:new Set(),time:{value:0},assets:{...assets}}
  try{
    const pack=await sourceFor(id,signal)
    signal?.throwIfAborted()
    const entries=Object.entries(pack.images)
    const results=await Promise.allSettled([unpack(pack),...entries.map(([,data])=>decodeSurface(data))])
    world.buffer=results[0].value
    for(const result of results.slice(1)){
      if(result.status==='fulfilled')world.owned.add(result.value)
    }
    const failed=results.find(result=>result.status==='rejected')
    if(failed)throw failed.reason
    const buffer=results[0].value
    for(let i=0;i<entries.length;i++){
      signal?.throwIfAborted()
      const key=entries[i][0]
      const tex=results[i+1].value
      if(key==='powder'||key==='crystals')tex.colorSpace=T.NoColorSpace
      world.assets[key]=tex
      renderer.initTexture(tex)
      await restFrame()
    }
    signal?.throwIfAborted()
    if(preview){
      const foliage=sheet(lake?cherrySpray:pineSpray)
      world.assets[lake?'blossom':'needles']=foliage
      world.owned.add(foliage)
    }
    for(const part of pack.surfaces)scene.add(meshFor(part,buffer,world.assets,lake))
    Object.assign(world,pack.settings,surface(pack.settings))
    if(!lake){
      const samples=new Uint16Array(buffer,world.clearanceOffset,281*281)
      world.flightFloor=(x,z)=>{
        const i=Math.floor(2*x+140)+281*Math.floor(2*z+140)
        return Math.max(samples[i],samples[i+1],samples[i+281],samples[i+282])*.01
      }
    }
    const [x,z]=world.spawn
    if(!world.canWalk(x,z)||!Number.isFinite(world.height(x,z)))throw Error('落脚处不可通行')
    world.focus=lake?[0,1.7,0]:[-17.5,3,-42.3]
    skyAndWater(world)
    if(!preview)portal(world)
    weather(world)
    remember(id,pack)
    return world
  }catch(error){
    if(!signal?.aborted)sourceCache.delete(id)
    release(world)
    throw error
  }
}

export function release(world){
  const resources=world.owned
  world.scene.traverse(node=>{
    if(node.isMesh||node.isPoints){
      resources.add(node.geometry)
      resources.add(node.material)
    }
    if(node.isInstancedMesh)resources.add(node)
  })
  world.sun.shadow.dispose()
  for(const item of resources){
    item.dispose()
    if(item.isTexture)item.image?.close?.()
  }
  resources.clear()
  world.scene.clear()
  // Return a single allocation for the next decode only after all the
  // geometry referencing it has been detached and disposed.
  if(world.buffer?.byteLength<=budget)spareBuffer=world.buffer
  world.buffer=null
}
