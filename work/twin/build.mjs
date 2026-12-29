import {build} from '../game/node_modules/esbuild/lib/main.js'
import fs from 'node:fs'
import {places} from './places.js'
import {scales} from './ember-scales.js'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {DataUtils} from '../game/node_modules/three/build/three.module.js'
import {lakeTransfer} from './lake-transfer.mjs'
import {cliffBed,lakeBed} from './lake-bed.mjs'
import {bakeLight,terrainLight} from './exposure.mjs'
import {needleAtlas} from './yue-atlas.mjs'
import {coverSouthPeak} from './hua-survey.mjs'

const here=fileURLToPath(new URL('.',import.meta.url))
const outputArg=process.argv.find(arg=>arg.startsWith('--out='))
const out=outputArg?path.resolve(outputArg.slice('--out='.length)):path.resolve(here,'../../outputs')
const library=path.resolve(here,'../game/node_modules')
// Pin one copy of Three across the game and its extensions. The offline
// distribution also carries the original license notices for each module.
const libraries=[
  ['three.quarks','0.16.0','quarks'],
  ['quarks.core','0.16.0','core'],
  ['meshline','3.3.1','line'],
  ['@pixiv/three-vrm-springbone','3.5.4','spring'],
  ['suncalc','2.1.4','sun'],
  ['@dgreenheck/ez-tree','1.1.0','tree']
]
const vendor=file=>path.join(here,'vendor',file)
const alias=Object.fromEntries(libraries.map(([name,,key])=>[name,vendor(key+(key==='tree'?'.js':'.mjs'))]))
const config={absWorkingDir:here,nodePaths:[library],alias,bundle:true,write:false,logLevel:'warning'}
const title='仙境游园'
const folder=path.join(process.argv.includes('--cards')?here:out,title,'三维地图')

// Project the mountain triangles onto a half-metre grid. In flight only the
// nearest four samples are needed, regardless of how many peaks are in view.
function flightSurface(group,{id,site,clearanceGrid,expanded}){
  const {width,height,x:west,z:north}=clearanceGrid
  const field=new Uint16Array(width*height)
  const solid=new Set(['slate','granite','roof'])
  if(id==='wuyue' || site)for(const part of ['steps','timber','plaster'])solid.add(part)
  if(expanded){
    for(const part of ['stones','timber','plaster','meadow','snowWalk','snow','icefall'])solid.add(part)
  }
  const triangle=[0,1,2]
  group.traverse(mesh=>{
    if(!solid.has(mesh.name) || (expanded && !mesh.userData.inlet))return
    const g=mesh.geometry
    const points=g.attributes.position.array
    const index=g.index.array
    for(let i=0;i<index.length;i+=3){
      const [a,b,c]=triangle.map(k=>index[i+k]*3)
      const ax=(points[a]-west)*2,az=(points[a+2]-north)*2
      const bx=(points[b]-west)*2,bz=(points[b+2]-north)*2
      const cx=(points[c]-west)*2,cz=(points[c+2]-north)*2
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
      if(Math.abs(det)<1e-6)continue
      const right=Math.min(width-1,Math.max(ax,bx,cx))
      const front=Math.min(height-1,Math.max(az,bz,cz))
      for(let z=Math.max(0,Math.ceil(Math.min(az,bz,cz)));z<=front;z++){
        for(let x=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));x<=right;x++){
          const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det
          const v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det
          if(u<0 || v<0 || u+v>1)continue
          const y=u*points[a+1]+v*points[b+1]+(1-u-v)*points[c+1]
          const n=z*width+x
          field[n]=Math.max(field[n],Math.ceil((y-(clearanceGrid.base||0))*100))
        }
      }
    }
  })
  return field
}

// Reuse the flight survey to measure open sky at the walls of the gorge.
// Two half-floats per vertex replace runtime shadow queries outside the
// player's local shadow map. Ignore the ridge behind the surface normal.
function gorgeExposure(geometry,grid,field,relief){
  const {position,normal,uv}=geometry.attributes
  const directions=Array.from({length:12},(_,k)=>{
    const angle=k*Math.PI/6
    return [Math.cos(angle),Math.sin(angle)]
  })
  const radii=[.87,1.7,3.6,7.5,14.5]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)-grid.x,z=position.getZ(i)-grid.z
    const y=position.getY(i)+.23
    let weight=0,open=0,sun=0
    for(const [dx,dz] of directions){
      const facing=dx*normal.getX(i)+dz*normal.getZ(i)
      const facingSky=Math.max(.03,.24+facing+.44*normal.getY(i))
      let slope=0
      for(const radius of radii){
        const row=Math.round(2*(z+dz*radius)),col=Math.round(2*(x+dx*radius))
        if(row<0 || row>=grid.height || col<0 || col>=grid.width)continue
        slope=Math.max(slope,(field[row*grid.width+col]*.01-y)/radius)
      }
      const sky=1-slope/Math.hypot(1,slope)
      open+=sky*facingSky
      weight+=facingSky
      if(dx>.768 && dz>=0)sun+=sky*.5
    }
    const contact=relief?uv.getX(i):0
    uv.setXY(i,(open/weight)*(1-.76*contact),sun*(1-contact))
  }
}

// Trace the actual waterline of each rock and bank. Each texel covers
// a quarter metre. Arch spans, hulls and piers leave the water open.
function shoreIce(group,lamps){
  // Also cover the six wooded islands around the navigable ellipse.
  // Keep the original quarter-metre grid aligned at the inner banks.
  const width=2048,height=2048
  const origin=[-232,-300]
  const shore=new Uint8Array(width*height)
  const radius=14
  function stamp(x,z){
    const left=Math.max(0,Math.floor(x-radius))
    const right=Math.min(width-1,Math.ceil(x+radius))
    const bottom=Math.min(height-1,Math.ceil(z+radius))
    for(let j=Math.max(0,Math.floor(z-radius));j<=bottom;j++){
      for(let i=left;i<=right;i++){
        const d=(i-x)**2+(j-z)**2
        if(d>=radius*radius)continue
        const k=j*width+i
        shore[k]=Math.max(shore[k],Math.round(255*(1-Math.sqrt(d)/radius)))
      }
    }
  }
  group.traverse(mesh=>{
    const island=mesh.name==='islands' && !mesh.userData.boughs
    if(!island && mesh.name!=='snow' && mesh.name!=='stones' && mesh.name!=='icefall')return
    // Low shelves can be only a few centimetres high. Trace the actual
    // water plane for ice, keeping the snow line of the other banks.
    const waterline=mesh.name==='icefall' || island ? 0 : .09
    const layers=island && mesh.geometry.attributes.uv.array
    const vertices=mesh.geometry.attributes.position.array
    const indices=mesh.geometry.index.array
    for(let i=0;i<indices.length;i+=3){
      if(island && layers[indices[i]*2]>1.5)continue
      let first
      for(let j=0;j<3;j++){
        const a=indices[i+j]*3,b=indices[i+(j+1)%3]*3
        const low=vertices[a+1],high=vertices[b+1]
        if((low>waterline)===(high>waterline))continue
        const t=(waterline-low)/(high-low)
        const x=(vertices[a]+t*(vertices[b]-vertices[a])-origin[0])*4-.5
        const z=(vertices[a+2]+t*(vertices[b+2]-vertices[a+2])-origin[1])*4-.5
        if(!first){
          first=[x,z]
          continue
        }
        const dx=first[0]-x,dz=first[1]-z
        // Leave the short wave trains between the three moon lanterns clear.
        if(mesh.name==='stones' && lamps.some(([lx,,lz])=>Math.hypot(x/4+origin[0]-lx,z/4+origin[1]-lz)<.6))continue
        const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz)))+1
        for(let k=0;k<=steps;k++)stamp(x+dx*k/steps,z+dz*k/steps)
      }
    }
  })
  // Clamp-to-edge must see open water beyond the surveyed area.
  for(let row=0;row<height;row++){
    for(let column=0;column<width;column++){
      const edge=Math.min(row,column,height-1-row,width-1-column)
      if(edge<16)shore[row*width+column]=Math.round(shore[row*width+column]*edge/16)
    }
  }
  return {shore,width,height,origin}
}

// A uniform quantisation scale for each bounding cube preserves normals.
async function pack(group,settings,assets,lamps,heights,woodland,treeModels){
  const {packGeometry,finishRelief,finishIce}=await import('./geometry-pack.mjs')
  for(const mesh of group.children){
    // Bake carved fittings like the other painted joinery. Their UV.x
    // carries the amount of exposed metal across the relief.
    if(mesh.name==='carvings'){
      mesh.name='plaster'
      mesh.userData.inlay=true
    }
    if(mesh.userData.relief)finishRelief(mesh)
    if(mesh.name==='icefall')finishIce(mesh.geometry)
  }
  let clearance
  if(settings.site){
    settings.clearanceGrid={x:-96,z:-72,width:385,height:477,base:settings.datum-160}
    clearance=flightSurface(group,settings)
  }else if(settings.id==='wuyue'||settings.expanded){
    const radius=settings.gridRadius
    settings.clearanceGrid=settings.expanded?{x:-104,z:-210,width:457,height:641}:
      {x:-radius,z:-radius,width:radius*4+1,height:radius*4+1}
    clearance=flightSurface(group,settings)
  }
  let size=0
  const chunks=[],surfaces=[]
  // These finishes sample directly in world space. Keep UVs for snow depth,
  // bark rings, petal masks and any stone with a signed frost exclusion.
  const worldSpace=new Set(['snow','bridge','plaster','roof','timber'])
  const lighting=bakeLight(group,settings)
  function store(values){
    const data=Buffer.from(values.buffer,values.byteOffset,values.byteLength)
    const pad=(4-data.length%4)%4
    const start=size
    chunks.push(data,Buffer.alloc(pad))
    size+=data.length+pad
    return start
  }
  group.traverse(mesh=>{
    if(!mesh.isMesh)return
    const g=mesh.geometry
    if(!g.attributes.position.array.every(Number.isFinite)){
      throw new Error(mesh.name+': invalid vertex in '+settings.id)
    }
    g.computeBoundingBox()
    // Leave room on every side of the quantised cube for wind-shaped edges.
    if(mesh.name==='drift')g.boundingBox.expandByScalar(.1)
    const {min,max}=g.boundingBox
    const scale=Math.max(max.x-min.x,max.y-min.y,max.z-min.z)
    const origin=min.toArray()
    const {position,color,normal,uv}=g.attributes
    // Keep the tiny shared flower templates in their local metre space.
    // Instance matrices can then go straight from the map to the GPU.
    const positions=mesh.isInstancedMesh ? position.array :
      Uint16Array.from(position.array,(v,i)=>Math.round((v-origin[i%3])*65535/scale))
    const normals=Int8Array.from(normal.array,v=>Math.round(v*127))
    const peak=mesh.isInstancedMesh?1.6:color.array.reduce((a,b)=>Math.max(a,b),1)
    const colors=Uint8Array.from(color.array,v=>Math.round(255*Math.max(0,v)/peak))
    // Neighbouring faces share vertices. Compress the jumps, keeping the
    // source indices intact for the flight and collision survey below.
    const gorge=mesh.userData.crags || mesh.name==='icefall'
    const {index,bands,fullCount}=packGeometry(mesh,settings.id==='taihu',gorge?positions:null)
    for(let i=index.length-1;i>0;i--)index[i]-=index[i-1]
    if(gorge)gorgeExposure(g,settings.clearanceGrid,clearance,mesh.userData.relief)
    const stone=mesh.name==='stones' && !mesh.userData.crags && uv.array.every((v,i)=>i%2===0 || v>=0)
    const omitUV=!mesh.userData.deck && !mesh.userData.inlay && (stone || worldSpace.has(mesh.name) || uv.array.every(v=>v===0))
    const halfUV=!omitUV && (settings.expanded || Boolean(settings.site) || settings.id==='wuyue')
    const coords=halfUV?Uint16Array.from(uv.array,DataUtils.toHalfFloat):uv.array
    const offsets=[positions,normals,colors,omitUV?null:coords,index].map(a=>a?store(a):null)
    const part={name:mesh.name,inlet:mesh.userData.inlet,crags:mesh.userData.crags||undefined,boughs:mesh.userData.boughs,origin,scale,peak,count:position.count,offsets,indices:fullCount,
      halfUV,wide:index.BYTES_PER_ELEMENT===4,delta:true,bands,map:mesh.material.map?.name}
    if(g.attributes.flex)part.flex=store(g.attributes.flex.array)
    if(lighting.has(mesh)){
      const light=lighting.get(mesh)
      part.lighting=store(light)
      if(light.length>2*position.count)part.lightingChannels=light.length/position.count
    }
    if(mesh.userData.deck)part.deck=true
    if(mesh.userData.inlay)part.inlay=true
    if(!mesh.isInstancedMesh && mesh.userData.pivots)part.pivots=mesh.userData.pivots
    if(mesh.userData.openFlowers)part.openFlowers=mesh.userData.openFlowers
    if(index.length>part.indices)part.drawIndices=index.length
    if(mesh.isInstancedMesh){
      part.instances={
        count:mesh.count,matrices:store(mesh.instanceMatrix.array),
        tints:store(mesh.instanceColor.array),...mesh.userData
      }
      mesh.computeBoundingSphere()
      mesh.computeBoundingBox()
      part.box=[...mesh.boundingBox.min.toArray(),...mesh.boundingBox.max.toArray()]
      const bound=mesh.boundingSphere
      part.bounds=[...bound.center.toArray(),bound.radius+.05]
    }else{
      g.computeBoundingSphere()
      const bound=g.boundingSphere
      const center=bound.center.toArray().map((v,i)=>(v-origin[i])/scale)
      part.bounds=[...center,(bound.radius+.145)/scale]
    }
    surfaces.push(part)
  })
  const images={}
  for(const [key,file] of Object.entries(assets)){
    const data=fs.readFileSync(path.join(here,'../game/art',file))
    images[key]='data:image/'+(file.endsWith('webp')?'webp':'jpeg')+';base64,'+data.toString('base64')
  }
  const other=settings.id==='taihu'?'wuyue':places[settings.id].primary
  const card=path.join(here,other+'-portal.jpg')
  if(!process.argv.includes('--cards')){
    if(settings.id==='taihu'){
      images.rind='data:image/webp;base64,'+fs.readFileSync(path.join(here,'rind.webp')).toString('base64')
      images.powder='data:image/png;base64,'+fs.readFileSync(path.join(here,'powder.png')).toString('base64')
    }
    if(other==='taihu'){
      images.dawn='data:image/jpeg;base64,'+fs.readFileSync(path.join(here,'dawn.jpg')).toString('base64')
    }
    const leaves=settings.id==='taihu'?'blossom':'needles'
    const buds=leaves==='needles'?needleAtlas():fs.readFileSync(path.join(here,'blossom.png'))
    images[leaves]='data:image/png;base64,'+buds.toString('base64')
    if(settings.id==='taihu')images.horizon='data:image/jpeg;base64,'+fs.readFileSync(card).toString('base64')
  }
  if(settings.site){
    settings.terrain.templates=treeModels.map(model=>Object.fromEntries(
      Object.entries(model).map(([key,values])=>[key,[store(values),values.length]])))
    settings.terrain.offset=store(heights)
    settings.terrain.lightOffset=store(terrainLight(settings.terrain,heights,woodland))
    settings.terrain.woods={offset:store(woodland),count:woodland.length/4}
    const [,x,z,h]=settings.summit
    const grid={x:x-26,z:z-26,width:105,height:105,base:h-65}
    const crest=flightSurface(group,{...settings,clearanceGrid:grid})
    if(settings.site==='hua')coverSouthPeak(group,grid,crest)
    grid.offset=store(crest)
    settings.crestGrid=grid
  }
  if(clearance)settings.clearanceOffset=store(clearance)
  if(settings.expanded){
    const survey=shoreIce(group,lamps)
    const {shore,width,height,origin}=survey
    settings.shoreIce={offset:store(shore),width,height,origin,bed:store(lakeBed(group,survey))}
    const wall=cliffBed(group)
    settings.cliffBed={offset:store(wall.bed),width:wall.width,height:wall.height}
    const {size:side,levels,field}=lakeTransfer(group,origin,[...settings.lamps,...settings.inletLamps,...lamps])
    settings.lakeTransfer={offset:store(field),side,levels}
  }
  const data=gzipSync(Buffer.concat(chunks),{level:6})
  const payload={settings,surfaces,images,size,data:data.toString('base64')}
  const name=places[settings.id].file||places[settings.id].name
  const source='document.currentScript.accept('+JSON.stringify(payload)+')'
  fs.writeFileSync(path.join(folder,name+'.js'),source)
  console.log(name,surfaces.length,'batches',surfaces.reduce((n,g)=>n+(g.instances?g.instances.full*g.instances.count:g.indices)/3,0),'max triangles',
    (size/1048576).toFixed(2),'MiB decoded,',(Buffer.byteLength(source)/1048576).toFixed(2),'MiB package')
}

async function landscapes(){
  const result=await build({...config,platform:'node',format:'cjs',
    stdin:{resolveDir:here,contents:`
      export {Group} from 'three'
      export {treeKit} from './tree-kit.js'
      export {horizons} from './distance.js'
      export {lakeMap} from './taihu.js'
      export {moonLamps} from './lake-lights.js'
      export {yueMap} from './wuyue.js'
      export {measuredMap} from './measured.js'
      export {weatherRange,woodland} from './woodland.js'
    `}})
  const mod={exports:{}}
  new Function('module',result.outputFiles[0].text)(mod)
  const {Group,lakeMap,yueMap,horizons,moonLamps}=mod.exports
  fs.mkdirSync(folder,{recursive:true})
  const sitesOnly=process.argv.includes('--sites')
  if(!sitesOnly && !process.argv.includes('--wuyue')){
    const lake=new Group()
    horizons(lake,true)
    await pack(lake,lakeMap(lake),{
      pine:'pine.webp',chalk:'plastered_wall_diff_1k.jpg',crystals:'snow_02_nor_gl_1k.jpg'
    },moonLamps)
  }
  const assets={pine:'pine.webp',pine2:'pine2.webp',cliff:'cliff.webp',cloud:'vapour.webp',chalk:'plastered_wall_diff_1k.jpg'}
  if(!sitesOnly){
    const ridge=new Group()
    horizons(ridge,false)
    await pack(ridge,yueMap(ridge),assets)
  }
  if(!process.argv.includes('--cards')){
    const treeModels=mod.exports.treeKit()
    for(const site of ['song','tai','hua','zhu','heng']){
      const data=path.join(here,'real-ranges',site)
      const settings=JSON.parse(fs.readFileSync(data+'.json','utf8'))
      const buffer=fs.readFileSync(data+'.u16')
      const samples=new Uint16Array(buffer.buffer,buffer.byteOffset,buffer.length/2)
      const group=new Group()
      const heights=mod.exports.weatherRange(settings,samples)
      const map=mod.exports.measuredMap(group,settings,heights,samples)
      const woodland=mod.exports.woodland(settings,heights)
      await pack(group,map,{...assets,copse:'grove.webp'},undefined,heights,woodland,treeModels)
    }
  }
}
async function engine(){
  fs.mkdirSync(out,{recursive:true})
  const result=await build({...config,entryPoints:['main.js'],format:'iife',minify:true,
    loader:{'.jpg':'dataurl','.webp':'dataurl','.mp3':'dataurl'}})
  const notices=libraries.map(([name,version,key])=>
    name+' '+version+'\n'+fs.readFileSync(vendor(key+'.LICENSE'),'utf8'))
  const license=[fs.readFileSync(path.join(library,'three/LICENSE'),'utf8'),...notices].join('\n')
  // Keep optional media out of the executable bundle. The inert data blocks
  // travel with the offline page, without making the JS parser retain copies.
  const sounds=['crossing','dragon-theme','canal','wind','bell','touch','sweep']
  const player=['chelan','qingling','groom','palm'].map(name=>[name,gzipSync(fs.readFileSync(path.join(here,name+'.bin')),{level:9}).toString('base64')])
  const media=[['scales',scales],...player,...sounds.map(name=>[
    name,fs.readFileSync(path.join(here,'../game/audio',name+'.mp3'),'base64')
  ])]
  const blocks=media.map(([name,data])=>
    '<script type="application/octet-stream" id="asset-'+name+'">'+data+'</script>').join('')
  const template=fs.readFileSync(path.join(here,'index.html'),'utf8')
    .replace('<script>/* APP */',()=>blocks+'<script>/* APP */')
  const html=template.replace('/* APP */',()=>'/*\n'+license+'\n*/\n'+result.outputFiles[0].text.replaceAll('</script','<\\/script'))
  const shortcuts=[
    ['清灵','#qingling','近看清灵'],
    ['清灵回眸','#huimou','清灵回眸'],
    ['五岳','#wuyue','进入五岳'],
    ['灯舟过桥','?hour=dusk#lanternboat','看灯舟驶过长春桥'],
    ['西湖','','进入太湖'],
    ['桃花岛','#taohua','从东堤出发'],
    ['梅庄','#meizhuang','从西堤出发'],
    ['芦雪汀','#reeds','从南堤出发'],
    ['云门雪峡','#gorge','从夕照山西麓出发']
  ]
  // Keep the original file URL available for saved cameras, snow seeds and bookmarks.
  for(const [prefix,game] of [[title,title+'.html'],['烟柳','烟柳·太湖与黄山.html']]){
    fs.writeFileSync(path.join(out,game),html)
    for(const [name,hash,action] of shortcuts){
      if(prefix!==title && (name==='清灵' || name==='清灵回眸' || name==='五岳' || name==='灯舟过桥'))continue
      const target=game+hash
      const entry='<!doctype html><html lang="zh-CN"><meta charset="utf-8">'+
        '<title>'+title+' · '+name+'</title><meta http-equiv="refresh" content="0;url='+target+'">'+
        '<a href="'+target+'">'+action+'</a></html>'
      fs.writeFileSync(path.join(out,prefix+'·'+name+'.html'),entry)
    }
  }
  // The in-game atlas links to the field guide, including its offline photographs.
  const guide=path.join(here,'real-ranges','offline',title)
  const guideOut=path.join(out,title)
  fs.mkdirSync(guideOut,{recursive:true})
  const page='五岳·山形考据.html'
  fs.copyFileSync(path.join(guide,page),path.join(guideOut,page))
  const records='五岳实录'
  fs.mkdirSync(path.join(guideOut,records),{recursive:true})
  for(const entry of fs.readdirSync(path.join(guide,records),{withFileTypes:true})){
    if(!entry.isFile() || !/^[^.]+\.(jpg|json|geojson|md)$/.test(entry.name))continue
    fs.copyFileSync(path.join(guide,records,entry.name),path.join(guideOut,records,entry.name))
  }
  console.log('Game',(Buffer.byteLength(html)/1048576).toFixed(2),'MiB')
}
async function studio(){
  const result=await build({...config,format:'iife',minify:true,loader:{'.jpg':'dataurl','.webp':'dataurl','.png':'dataurl'},
    stdin:{resolveDir:here,contents:`
      import * as T from 'three'
      import {common,loadWorld,release} from './landscape.js'
      import {createFinish} from './finish.js'
      import sunset from './art/黄山·云瀑回天.png'
      import barkColour from '../game/art/sakura_bark_diff_1k.jpg'
      import barkHeight from '../game/art/sakura_bark_disp_1k.jpg'
      import height from '../game/art/snow_02_disp_1k.jpg'
      import occlusion from '../game/art/snow_02_arm_1k.jpg'
      import roughness from '../game/art/snow_02_rough_1k.jpg'
      import scattering from '../game/art/snow_02_translucent_1k.jpg'

      // Rob Tuytel, Snow 02 (CC0), https://polyhaven.com/a/snow_02
      // Pack values, not colours. Keep the high-frequency normals at 1K.
      async function packSnow(){
        const sheet=document.createElement('canvas')
        const width=sheet.width=sheet.height=512
        const ctx=sheet.getContext('2d',{willReadFrequently:true})
        const packed=ctx.createImageData(width,width)
        for(const [channel,source] of [height,occlusion,roughness,scattering].entries()){
          const channelMap=new Image()
          channelMap.src=source
          await channelMap.decode()
          ctx.drawImage(channelMap,0,0,width,width)
          const values=ctx.getImageData(0,0,width,width).data
          for(let i=0;i<values.length;i+=4)packed.data[i+channel]=values[i]
        }
        ctx.putImageData(packed,0,0)
        return sheet
      }

      // Charlotte Baglioni, Sakura Bark (CC0), https://polyhaven.com/a/sakura_bark
      // Keep the fine relief in luminance and the slower albedo changes in chroma.
      async function packBark(){
        const sheet=document.createElement('canvas')
        const size=sheet.width=sheet.height=1024
        const ctx=sheet.getContext('2d',{willReadFrequently:true})
        async function pixels(src){
          const picture=new Image()
          picture.src=src
          await picture.decode()
          ctx.drawImage(picture,0,0)
          return ctx.getImageData(0,0,size,size)
        }
        const colour=await pixels(barkColour)
        const height=await pixels(barkHeight)
        const data=colour.data
        for(let i=0;i<data.length;i+=4){
          const tone=data[i]*.27+data[i+1]*.61+data[i+2]*.12
          data[i+2]=104+data[i]-data[i+1]
          data[i]=tone
          data[i+1]=128+(height.data[i]-120)*1.75
        }
        ctx.putImageData(colour,0,0)
        return sheet
      }

      async function paint(){
        const renderer=new T.WebGLRenderer({antialias:true})
        renderer.shadowMap.enabled=true
        renderer.shadowMap.type=T.PCFSoftShadowMap
        renderer.setSize(512,512)
        const assets=await common()
        const finish=createFinish(renderer,assets.noise)
        // Only the cloud colour in the clear upper-left sky of the art
        // is sampled for the sunset. The terrain, mist and trees are meshes.
        const sample=new Image()
        sample.src=sunset
        await sample.decode()
        const tile=document.createElement('canvas')
        tile.width=640
        tile.height=320
        tile.getContext('2d').drawImage(sample,0,0,640,320,0,0,640,320)
        assets.dawn=new T.CanvasTexture(tile)
        assets.dawn.colorSpace=T.SRGBColorSpace
        const snow=await packSnow()
        assets.powder=new T.CanvasTexture(snow)
        assets.powder.wrapS=assets.powder.wrapT=T.RepeatWrapping
        const rind=await packBark()
        assets.rind=new T.CanvasTexture(rind)
        assets.rind.wrapS=assets.rind.wrapT=T.RepeatWrapping
        const stills={
          rind:rind.toDataURL('image/webp',.93).split(',')[1],
          dawn:tile.toDataURL('image/jpeg',.97).split(',')[1],
          powder:snow.toDataURL('image/png').split(',')[1]
        }
        for(const id of ['taihu','wuyue']){
          const world=await loadWorld(id,assets,renderer,null,true)
          const lake=world.lake
          const camera=new T.PerspectiveCamera(lake?43:45,1,.08,450)
          if(lake){
            camera.position.set(-3.2,3.45,21.9)
            camera.lookAt(0,1.89,0)
          }else{
            camera.position.set(-113,33.2,22)
            camera.lookAt(-117,36,-7)
            camera.fov=60
            camera.updateProjectionMatrix()
            world.sun.position.set(-164,48,-14)
            world.sun.target.position.set(-113,32,11)
          }
          finish.render(world,camera)
          stills[id]=renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]
          const leaves=lake?'blossom':'needles'
          stills[leaves]=world.assets[leaves].image.toDataURL('image/png').split(',')[1]
          release(world)
        }
        return stills
      }
      window.stills=paint()
    `}})
  fs.writeFileSync(path.join(here,'studio.html'),'<meta charset="utf-8"><script>'+result.outputFiles[0].text+'</script>')
}
if(!process.argv.includes('--game'))await landscapes()
if(process.argv.includes('--cards'))await studio()
else if(!process.argv.includes('--maps'))await engine()
