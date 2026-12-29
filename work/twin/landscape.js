import * as T from 'three'
import {snowHistory,winterLoad} from './snow-load.js'
import {createSnowTracks} from './snow-tracks.js'
import {noiseMap,random,softDisc} from '../game/materials.js'
import sky from '../game/art/sky.webp'
import {skyUniforms} from './daylight.js'
import storm from '../game/art/storm.webp'
import shale from '../game/art/dark_rock_diff_1k.jpg'
import relief from '../game/art/dark_rock_disp_1k.jpg'
import {materialFor} from './pigment.js'
import {courtyardLights} from './courtyard-light.js'
import {cherrySpray} from './cherry-spray.js'
import {settleSnow} from './drifts.js'
import {places} from './places.js'
import {measuredSurface} from './real-ground.js'
import {mountains} from './massif.js'
import {moonShimmer} from './lake-lights.js'
import {passage} from './lake-passage.js'
import {outerSails} from './outer-sails.js'
import {installTransfer} from './lake-light-field.js'
import {branchFlow} from './branch-flow.js'
import {flowerLoss} from './petal-release.js'
import {lakeStories} from './lake-stories.js'
import {gateX,entryY,doorZ,teaTable} from './mei-ground.js'
import {teaService} from './winter-tea.js'
import {profiles} from './quality.js'
import {prepareSight,prepareSnowSight} from './sight.js'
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

function manorPlaque(world){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=192
  const ctx=canvas.getContext('2d')
  ctx.font='148px "STKaiti","Kaiti SC","KaiTi","Songti SC",serif'
  ctx.fillStyle='#f8ce86'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText('梅',160,102)
  ctx.fillText('庄',352,102)
  const gold=new T.CanvasTexture(canvas)
  gold.colorSpace=T.SRGBColorSpace
  world.owned.add(gold)
  const sign=new T.Mesh(new T.PlaneGeometry(1.54,.57),
    new T.MeshBasicMaterial({map:gold,transparent:true,depthWrite:false}))
  sign.rotation.y=PI/2
  sign.position.set(gateX+.461,entryY+3.36,doorZ)
  world.scene.add(sign)
}
function mountainTablets(world){
  for(const [title,x,y,z,w,h,yaw=0,kind] of world.plaques){
    const canvas=document.createElement('canvas')
    const vertical=w<h
    canvas.width=vertical?256:768
    canvas.height=vertical?256*Array.from(title).length:256
    const ctx=canvas.getContext('2d')
    ctx.font='207px "STKaiti","Kaiti SC","KaiTi","Songti SC",serif'
    ctx.fillStyle=kind?'#b92e17':title==='祝融峰'?'#412920':'#ffda84'
    if(kind==='height')ctx.font='bold 142px Georgia,serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    Array.from(title).forEach((letter,i)=>{
      const advance=(i+.5)/title.length
      ctx.fillText(letter,vertical?128:advance*canvas.width,vertical?advance*canvas.height+10:139)
    })
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    world.owned.add(map)
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
      map,transparent:true,depthWrite:false
    }))
    sign.rotation.y=yaw
    sign.position.set(x,y,z)
    world.scene.add(sign)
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
  // The standard materials on the traveller and ornaments use the same
  // sky as the park. The renderer reuses its prefiltered map across trips.
  dome.mapping=T.EquirectangularReflectionMapping
  grain.colorSpace=T.NoColorSpace
  const noise=noiseMap()
  noise.magFilter=T.LinearFilter
  return {dome,overcast,stone,grain,wood,soft:softDisc(2.7),noise,ripples:noiseMap(true),snowHistory:snowHistory()}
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
    script.src='仙境游园/三维地图/'+(places[id].file||places[id].name)+'.js'
    script.accept=data=>{remove();resolve(data)}
    script.onerror=script.onload=fail
    document.head.append(script)
  })
}
export function bytes(data){
  return Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) : Uint8Array.from(atob(data),c=>c.charCodeAt(0))
}
// Cache compressed source bytes only. A new map evicts the oldest entry.
// Keep the live scene, GPU objects and decoded images out of this cache.
const sourceCache=new Map()
// Compressed lake, optical fields and images plus the complete mountain
// circuit total 40.22 MiB. Keep the two-map eviction policy.
const budget=41*1024*1024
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
async function unpack(pack,signal){
  const buffer=spareBuffer?.byteLength>=pack.size?spareBuffer:new ArrayBuffer(pack.size)
  spareBuffer=null
  const target=new Uint8Array(buffer,0,pack.size)
  let offset=0
  // A cached lake can saturate the main thread while gzip drains. Apply
  // stream backpressure during travel, when the source map is still live.
  const interleave=signal && pack.settings.expanded
  let resume=performance.now()
  const stream=pack.data.stream().pipeThrough(new DecompressionStream('gzip'))
  await stream.pipeTo(new WritableStream({
    write(chunk){
      target.set(chunk,offset)
      offset+=chunk.byteLength
      if(interleave && performance.now()-resume>9){
        signal.throwIfAborted()
        return restFrame().then(()=>{resume=performance.now()})
      }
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

// The reflection uses an oblique projection. Reuse planes between draws
// only while both the view and projection matrices match.
const planes=new T.Frustum(),view=new T.Matrix4(),projection=new T.Matrix4(),clip=new T.Matrix4()
function frustumFor(camera){
  if(!view.equals(camera.matrixWorldInverse) || !projection.equals(camera.projectionMatrix)){
    view.copy(camera.matrixWorldInverse)
    projection.copy(camera.projectionMatrix)
    planes.setFromProjectionMatrix(clip.multiplyMatrices(projection,view))
  }
  return planes
}

function stripsFor(zones){
  return zones.map(zone=>({
    start:zone[0],end:zone[0]+zone[1],
    bounds:new T.Box3(new T.Vector3().fromArray(zone,2),new T.Vector3().fromArray(zone,5)).expandByScalar(.35)
  }))
}

function cutToView(mesh,band,world){
  const geometry=mesh.geometry
  const strips=stripsFor(band.zones)
  const far=band.far && stripsFor(band.far)
  const horizon=band.horizon && stripsFor(band.horizon)
  const bounds=new T.Box3()
  for(const strip of strips)bounds.union(strip.bounds)
  const sphere=bounds.getBoundingSphere(new T.Sphere())
  sphere.center.sub(mesh.position).divideScalar(mesh.scale.x)
  sphere.radius/=mesh.scale.x
  geometry.boundingSphere=sphere
  const petals=mesh.name==='pink'
  const smallDetail=petals?35:mesh.name==='sakura'?82:mesh.name==='litter'?93:mesh.name==='leaf'?110:0
  const mirrorScale=mesh.name==='bridge'?.85:.36
  const headwall=mesh.name==='icefall'||mesh.userData.crags
  const fineDetail=['trunk','drift','snowWalk'].includes(mesh.name)
  // Keep independent transition history for the eye and the water. A
  // reflected draw must not flip a shore to low detail for the player.
  const levels=[0,0]
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    const eye=camera.position
    if(petals && (eye.y<=0 || eye.z>=16))return geometry.setDrawRange(0,0)
    const frustum=frustumFor(camera)
    const mirror=world.lake && eye.y<0
    let visible=strips
    if(far || horizon){
      const distance=bounds.distanceToPoint(eye)/world.profile.detail
      const slot=mirror?1:0
      const previous=levels[slot]
      const scale=headwall?mirrorScale-.32*world.mirrorGlide:mirrorScale
      const coast=world.lake?103*(mirror?.91-.49*world.mirrorGlide:1):139
      if(horizon && distance>coast*(previous===2?.91:1)){
        visible=horizon
        levels[slot]=2
      }else if(far && distance>band.distance*(mirror?scale:1)*(previous?.91:1)){
        visible=far
        levels[slot]=1
      }else levels[slot]=0
    }
    // A 15 cm branch cap covers less than one texel in the moving
    // mirror at 102 m. Keep the canopy, bank and architecture silhouettes.
    let limit=!world.lake && mesh.name==='dryGrass'?77:smallDetail
    if(mirror && smallDetail)limit*=.64-.31*world.mirrorGlide
    if(mirror && fineDetail && world.mirrorGlide>.1)limit=102/world.mirrorGlide
    drawVisible(visible,frustum,eye,limit)
  }
  // The light moves in large steps. On those frames only submit the
  // strips in its own frustum, including casters behind the player.
  mesh.onBeforeShadow=(_renderer,_object,_camera,light)=>{
    drawVisible(strips,frustumFor(light),light.position,0)
  }
  function drawVisible(visible,frustum,eye,limit){
    let start=-1,end=0
    for(const strip of visible){
      if(!frustum.intersectsBox(strip.bounds))continue
      if(limit && strip.bounds.distanceToPoint(eye)>limit)continue
      if(start<0)start=strip.start
      end=strip.end
    }
    if(start<0)geometry.setDrawRange(0,0)
    else geometry.setDrawRange(start,end-start)
  }
}

// Set up the extra draws only after camera collision and snow normals have
// read the original triangles. Share all GPU buffers, including the indices.
function installBands(world,part,base){
  const source=base.geometry
  if(part.drawIndices){
    const full=source.index.array
    source.setIndex(new T.BufferAttribute(new full.constructor(full.buffer,full.byteOffset,part.drawIndices),1))
  }
  for(const [i,band] of part.bands.entries()){
    const mesh=i?base.clone(false):base
    if(i){
      mesh.geometry=new T.BufferGeometry()
      Object.assign(mesh.geometry.attributes,source.attributes)
      mesh.geometry.setIndex(source.index)
      world.scene.add(mesh)
    }
    cutToView(mesh,band,world)
  }
}

// Cull individual flowering shoots before submitting their small curved
// petals. Keep the immutable map records separate from the upload buffer.
function nearbyFlowers(mesh) {
  const transforms=mesh.instanceMatrix
  const colours=mesh.instanceColor
  const matrix=new T.Matrix4()
  mesh.geometry.computeBoundingSphere()
  const bounds=Array.from({length:mesh.count},(_,i)=>{
    mesh.getMatrixAt(i,matrix)
    const sphere=mesh.geometry.boundingSphere.clone().applyMatrix4(matrix)
    sphere.radius+=.39 // wind at the edge of the frustum
    return sphere
  })
  mesh.instanceMatrix=transforms.clone().setUsage(T.DynamicDrawUsage)
  mesh.instanceColor=colours.clone().setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.castShadow=false
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    // The moving reflection and shadow map retain the matching coarse cups.
    mesh.geometry.setDrawRange(0,camera.position.y<0 ? 0 : Infinity)
  }
  const selected=new Int32Array(bounds.length).fill(-1)
  return (eye,frustum,reach)=>{
    let count=0,changed=false
    if(mesh.boundingSphere.distanceToPoint(eye)<reach && frustum.intersectsSphere(mesh.boundingSphere)){
      for(let i=0;i<bounds.length;i++){
        const sphere=bounds[i]
        if(sphere.distanceToPoint(eye)>reach || !frustum.intersectsSphere(sphere))continue
        if(selected[count]!==i){
          selected[count]=i
          mesh.instanceMatrix.copyAt(count,transforms,i)
          mesh.instanceColor.copyAt(count,colours,i)
          changed=true
        }
        count++
      }
    }
    mesh.count=count
    if(changed){
      for(const field of [mesh.instanceMatrix,mesh.instanceColor]){
        field.clearUpdateRanges()
        field.addUpdateRange(0,count*field.itemSize)
        field.needsUpdate=true
      }
    }
  }
}

function meshFor(part,buffer,material,world){
  const {name,count,indices,wide,origin,scale,offsets}=part
  const g=new T.BufferGeometry()
  const [p,n,c,u,i]=offsets
  const coordinates=part.instances?new Float32Array(buffer,p,3*count):new Uint16Array(buffer,p,3*count)
  g.setAttribute('position',new T.BufferAttribute(coordinates,3,!part.instances))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,n,3*count),3,true))
  g.setAttribute('color',new T.BufferAttribute(new Uint8Array(buffer,c,3*count),3,true))
  if(part.lighting!=null){
    const channels=part.lightingChannels??2
    const exposure=new Uint8Array(buffer,part.lighting,channels*count)
    g.setAttribute('exposureData',new T.BufferAttribute(exposure,channels,true))
  }
  if(u!=null){
    const uv=part.halfUV?new T.Float16BufferAttribute(new Uint16Array(buffer,u,2*count),2):
      new T.BufferAttribute(new Float32Array(buffer,u,2*count),2)
    g.setAttribute('uv',uv)
  }
  if(part.flex!=null)g.setAttribute('plantFlex',new T.BufferAttribute(new Uint8Array(buffer,part.flex,count),1))
  if(part.openFlowers){
    const sockets=new T.BufferAttribute(new Float32Array(count*4),4)
    // Only the five blades detach. Keep the stalk, sepals and stamens.
    for(const [x,y,z,,blades] of part.openFlowers){
      blades.forEach(([first,end],i)=>{
        for(let k=first;k<end;k++)sockets.setXYZW(k,x,y,z,i+1)
      })
    }
    g.setAttribute('calyx',sockets)
  }
  const pivots=part.instances?.pivots || part.pivots
  if(pivots){
    // The instanced sprays use local metres. The close branch is stored
    // relative to its own bounding box, just like its vertex positions.
    const roots=part.instances?coordinates.slice():new Float32Array(3*count)
    for(const [start,end,x,y,z] of pivots){
      const [a,b,c]=part.instances?[x,y,z]:[(x-origin[0])/scale,(y-origin[1])/scale,(z-origin[2])/scale]
      for(let k=start;k<end;k++){
        roots[3*k]=a
        roots[3*k+1]=b
        roots[3*k+2]=c
      }
    }
    g.setAttribute('umbelRoot',new T.BufferAttribute(roots,3))
  }
  const length=part.drawIndices||indices
  const faces=wide?new Uint32Array(buffer,i,length):new Uint16Array(buffer,i,length)
  if(part.delta){
    // Modular addition in the source integer width also restores negative jumps.
    for(let k=1;k<length;k++)faces[k]+=faces[k-1]
  }
  g.setIndex(new T.BufferAttribute(faces.subarray(0,indices),1))
  let mesh
  if(part.instances){
    const batch=part.instances
    mesh=new T.InstancedMesh(g,material,0)
    mesh.count=batch.count
    mesh.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(buffer,batch.matrices,16*mesh.count),16)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(buffer,batch.tints,3*mesh.count),3)
    const sphere=new T.Sphere(new T.Vector3().fromArray(part.bounds),part.bounds[3])
    const box=part.box && new T.Box3(new T.Vector3().fromArray(part.box),new T.Vector3().fromArray(part.box,3)).expandByScalar(.05)
    g.setDrawRange(0,batch.core??indices)
    mesh.boundingSphere=sphere
    // Both blossom sprays and reed beds use distance to the nearest side
    // of each group. Fine stalks disappear sooner in a rippled reflection.
    mesh.onBeforeRender=(_renderer,_scene,camera)=>{
      if(box && !frustumFor(camera).intersectsBox(box))return g.setDrawRange(0,0)
      const nearest=Math.max(sphere.distanceToPoint(camera.position),box?box.distanceToPoint(camera.position):0)
      const distance=nearest/world.profile.detail
      const reflection=camera.position.y<0
      if(reflection && distance>132)return g.setDrawRange(0,0)
      if(name==='reed'){
        if(distance>174)return g.setDrawRange(0,0)
        if(reflection || distance>32)return g.setDrawRange(batch.full,batch.outline)
        return g.setDrawRange(0,distance<6.5?batch.full:batch.core)
      }
      if(batch.distant && distance>(reflection?47:110)){
        g.setDrawRange(batch.distant,indices-batch.distant)
      }else if(reflection || distance>16){
        const fine=distance<(reflection?6:23)
        g.setDrawRange(batch.full,fine?(batch.distant??indices)-batch.full:batch.outline)
      }else{
        g.setDrawRange(0,distance<8.5?batch.full:batch.core)
      }
    }
    mesh.onBeforeShadow=()=>name==='reed'?g.setDrawRange(batch.full,batch.outline):g.setDrawRange(0,batch.core)
  }else{
    g.boundingSphere=part.bounds ? new T.Sphere(new T.Vector3().fromArray(part.bounds),part.bounds[3]) :
      new T.Sphere(new T.Vector3(.5,.5,.5),.867)
    mesh=new T.Mesh(g,material)
    mesh.position.fromArray(origin)
    mesh.scale.setScalar(scale)
    // Small corollas sit inside the instanced sprays. Their individual
    // stamens disappear before the silhouette, especially in the water.
    if(name==='pink'){
      mesh.onBeforeRender=(_renderer,_scene,camera)=>{
        const inside=camera.position.z<16 && camera.position.y>0
        g.setDrawRange(0,inside?indices:0)
      }
      mesh.onBeforeShadow=()=>g.setDrawRange(0,indices)
    }
  }
  mesh.name=name
  if(part.openFlowers)mesh.userData.openFlowers=part.openFlowers
  if(part.crags)mesh.userData.crags=true
  // Let solid walls and banks populate depth before the cutout blossoms
  // and the far ridges. This also saves shading behind the gate in Water.
  if(part.crags || name==='granite')mesh.renderOrder=-1
  else if(name==='islands')mesh.renderOrder=5
  else if(part.instances)mesh.renderOrder=3
  if(part.zones)cutToView(mesh,part,world)
  mesh.userData.inlet=part.inlet
  mesh.updateMatrix()
  mesh.matrixAutoUpdate=false
  mesh.receiveShadow=!['litter','pine','pine2','wick','islands'].includes(name)
  mesh.castShadow=mesh.receiveShadow && !['snowWalk','dryGrass','granite','grove'].includes(name)
  return mesh
}

function lighting(scene,lake){
  scene.fog=new T.FogExp2(lake?0xbfc1d1:0xe8b6a3,lake?.007:.005)
  const sun=new T.DirectionalLight(lake?0xffdbb5:0xffbe7f,lake?3.51:4.98)
  if(lake){
    sun.position.set(9,15.2,-32)
    sun.target.position.set(-7,1,18)
  }else{
    sun.position.set(-51,35,-16)
    sun.target.position.set(0,16,9)
  }
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(profiles.high.shadow)
  sun.shadow.normalBias=.011
  sun.shadow.bias=-.00012
  const reach=lake?28:24
  Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.3,far:103})
  sun.shadow.camera.updateProjectionMatrix()
  const skyLight=new T.HemisphereLight(lake?0xd7eaff:0xd4e6ff,lake?0x899bb1:0xbda99c,lake?1.86:1.96)
  const fill=new T.DirectionalLight(lake?0xffecd8:0xffe3c7,lake?.48:1.023)
  fill.position.set(7,11,16)
  scene.add(skyLight,sun,sun.target,fill)
  return {sun,skyLight,fill}
}

export function tuneWorld(world,profile){
  if(world.profile===profile)return
  world.profile=profile
  const shadow=world.sun.shadow
  shadow.map?.dispose()
  shadow.map=null
  shadow.mapSize.setScalar(profile.shadow)
  world.resizeMirror?.(profile.mirror)
}

export async function loadWorld(id,assets,renderer,signal,preview=false){
  const scene=new T.Scene()
  const lake=id==='taihu'
  scene.environment=assets.dome
  scene.environmentIntensity=lake?.87:.57
  const {sun,skyLight,fill}=lighting(scene,lake)
  const world={id,scene,lake,sun,skyLight,fill,profile:profiles.high,mirrorGlide:0,
    owned:new Set(),occluders:[],time:{value:0},assets:{...assets,daylight:skyUniforms()}}
  try{
    const pack=await sourceFor(id,signal)
    signal?.throwIfAborted()
    const entries=Object.entries(pack.images)
    const results=await Promise.allSettled([unpack(pack,signal),...entries.map(([,data])=>decodeSurface(data))])
    let sliceStart=performance.now()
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
      if(key==='powder'||key==='crystals'||key==='rind')tex.colorSpace=T.NoColorSpace
      world.assets[key]=tex
    }
    signal?.throwIfAborted()
    if(preview){
      const foliage=sheet(lake?cherrySpray:pineSpray)
      world.assets[lake?'blossom':'needles']=foliage
      world.owned.add(foliage)
    }
    function registerBed(name,{offset,width,height}){
      const survey=new Uint8Array(buffer,offset,2*width*height)
      const bed=new T.DataTexture(survey,width,height,T.RGFormat)
      bed.minFilter=bed.magFilter=T.LinearFilter
      bed.needsUpdate=true
      world.owned.add(bed)
      world.assets[name]=bed
    }
    if(pack.settings.cliffBed)registerBed('cliffBed',pack.settings.cliffBed)
    world.assets.localLight=courtyardLights(pack.settings)
    if(lake){
      installTransfer(world,pack.settings)
      world.assets.tracks=createSnowTracks(world.owned)
      world.assets.winterLoad=winterLoad(world)
      world.assets.airstream=branchFlow(world)
      world.assets.flowerLoss=flowerLoss(world)
      world.assets.flowerReach={value:0}
      world.assets.flowerSight={value:new T.Vector4(0,0,0,0)}
      world.assets.reedWake={value:new T.Vector3(0,60,0)}
      world.assets.birdPass={value:0}
      world.assets.fishingLine={value:new T.Vector4()}
    }
    const flowers=[]
    const banded=[]
    const instancedMaterials=new Map()
    for(const part of pack.surfaces){
      const key=part.instances?.pivots ? part.name+'-spray' : part.name
      const shared=part.instances && instancedMaterials.get(key)
      const material=shared || materialFor(part,world.assets,lake,world.time,Boolean(pack.settings.site))
      if(part.instances)instancedMaterials.set(key,material)
      const mesh=meshFor(part,buffer,material,world)
      scene.add(mesh)
      if(part.instances?.pivots && part.name==='sakura')flowers.push(nearbyFlowers(mesh))
      if(part.bands)banded.push({part,mesh})
    }
    if(flowers.length)world.updateForest=camera=>{
      const reach=6.2*world.profile.detail
      world.assets.flowerReach.value=reach
      const frustum=frustumFor(camera)
      for(const update of flowers)update(camera.position,frustum,reach+.1)
    }
    if(pack.settings.manor)world.steam=teaService(world)
    const snowFields=scene.children.filter(mesh=>mesh.name==='drift')
      .map(mesh=>({mesh,origin:mesh.position.toArray(),scale:mesh.scale.x}))
    for(let i=0;i<entries.length;i++){
      signal?.throwIfAborted()
      renderer.initTexture(world.assets[entries[i][0]])
      if(!preview)prepareSight(world,i,entries.length)
      for(const {mesh,origin,scale} of snowFields){
        settleSnow(mesh.geometry,origin,scale,i,entries.length)
        if(!preview && !mesh.userData.inlet && i+1===entries.length)prepareSnowSight(world,mesh)
      }
      // On transfers keep short texture uploads within one frame budget.
      // Yield before assembling the remaining scene and checking clearance.
      if(!signal || i+1===entries.length || performance.now()-sliceStart>=5){
        await restFrame()
        sliceStart=performance.now()
      }
    }
    signal?.throwIfAborted()
    for(const {part,mesh} of banded)installBands(world,part,mesh)
    Object.assign(world,pack.settings)
    if(world.site){
      const {xs,zs,offset}=world.terrain
      const heights=new Uint16Array(buffer,offset,xs.length*zs.length)
      Object.assign(world,measuredSurface(world,heights))
      mountains(world,heights)
      scene.fog.density=.00036
      const [x,z]=world.spawn,y=world.height(x,z)
      sun.target.position.set(x,y,z)
      sun.position.set(x-51,y+25,z-25)
    }else Object.assign(world,surface(pack.settings))
    if(world.clearanceOffset!=null){
      function obstacles(grid,offset){
        const {x:west,z:north,width,height,base=0}=grid
        const samples=new Uint16Array(buffer,offset,width*height)
        return (x,z)=>{
          const u=Math.floor(2*(x-west)),v=Math.floor(2*(z-north))
          if(u<0 || v<0 || u>=width-1 || v>=height-1)return 0
          const i=u+width*v
          const value=Math.max(samples[i],samples[i+1],samples[i+width],samples[i+width+1])
          return value?base+value*.01:0
        }
      }
      const radius=world.gridRadius||70
      const local=obstacles(world.clearanceGrid||{x:-radius,z:-radius,width:radius*4+1,height:radius*4+1},world.clearanceOffset)
      const crest=world.crestGrid && obstacles(world.crestGrid,world.crestGrid.offset)
      world.flightFloor=world.site?
        (x,z)=>Math.max(local(x,z),crest(x,z),world.land(x,z),world.height(x,z),world.passRoof(x,z)):local
      if(world.manor){
        world.flightFloor=(x,z)=>{
          const ground=local(x,z)
          if(Math.abs(x-teaTable.x)>.72 || Math.abs(z-teaTable.z)>1.13)return ground
          return Math.max(ground,teaTable.top+.495)
        }
      }
    }
    if(world.shoreIce){
      const {offset,width,height}=world.shoreIce
      const coast=new T.DataTexture(new Uint8Array(buffer,offset,width*height),width,height,T.RedFormat)
      coast.magFilter=coast.minFilter=T.LinearFilter
      coast.needsUpdate=true
      world.owned.add(coast)
      world.assets.coast=coast
      if(world.shoreIce.bed!==undefined)registerBed('bed',{offset:world.shoreIce.bed,width,height})
    }
    const [x,z]=world.spawn
    if(!world.canWalk(x,z)||!Number.isFinite(world.height(x,z)))throw Error('落脚处不可通行')
    world.focus=lake?[0,1.7,0]:[-37,4.3,-42.3]
    if(world.plaques)mountainTablets(world)
    if(world.expanded){
      world.passage=passage(world)
      world.sails=outerSails(world)
    }
    skyAndWater(world)
    if(!preview && !world.site)portal(world)
    if(world.expanded)moonShimmer(world)
    if(world.manor)manorPlaque(world)
    weather(world)
    if(world.expanded)world.story=lakeStories(world)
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
  world.occluders.length=0
  // Keep one decoded allocation for reuse only after detaching the geometry.
  // The compressed packages have their own, smaller memory budget.
  if(world.buffer?.byteLength<=32*1024*1024)spareBuffer=world.buffer
  world.buffer=null
}
