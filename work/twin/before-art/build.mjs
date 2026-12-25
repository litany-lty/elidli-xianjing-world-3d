import {build} from '../game/node_modules/esbuild/lib/main.js'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {gzipSync} from 'node:zlib'

const here=fileURLToPath(new URL('.',import.meta.url))
const out=path.resolve(here,'../../outputs')
const library=path.resolve(here,'../game/node_modules')
const config={absWorkingDir:here, nodePaths:[library], bundle:true,write:false,logLevel:'warning'}
const folder=path.join(process.argv.includes('--cards')?here:out,'烟柳·山河入梦','三维地图')

// Project the mountain triangles onto a half-metre grid. In flight only the
// nearest four samples are needed, regardless of how many peaks are in view.
function flightSurface(group){
  const size=281
  const field=new Uint16Array(size*size)
  const triangle=[0,1,2]
  group.traverse(mesh=>{
    if(!['slate','granite','roof'].includes(mesh.name))return
    const g=mesh.geometry
    const points=g.attributes.position.array
    const index=g.index.array
    for(let i=0;i<index.length;i+=3){
      const [a,b,c]=triangle.map(k=>index[i+k]*3)
      const ax=points[a]*2+140,az=points[a+2]*2+140
      const bx=points[b]*2+140,bz=points[b+2]*2+140
      const cx=points[c]*2+140,cz=points[c+2]*2+140
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
      if(Math.abs(det)<1e-6)continue
      const right=Math.min(280,Math.max(ax,bx,cx))
      const front=Math.min(280,Math.max(az,bz,cz))
      for(let z=Math.max(0,Math.ceil(Math.min(az,bz,cz)));z<=front;z++){
        for(let x=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));x<=right;x++){
          const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det
          const v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det
          if(u<0 || v<0 || u+v>1)continue
          const y=u*points[a+1]+v*points[b+1]+(1-u-v)*points[c+1]
          const n=z*size+x
          field[n]=Math.max(field[n],Math.ceil(y*100))
        }
      }
    }
  })
  return field
}

// Positions are stored relative to each batch's bounding cube. The one
// uniform scale preserves normals, even on the sides of very tall cliffs.
function pack(group,settings,assets){
  let size=0
  const chunks=[],surfaces=[]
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
    g.computeBoundingBox()
    const {min,max}=g.boundingBox
    const scale=Math.max(max.x-min.x,max.y-min.y,max.z-min.z)
    const origin=min.toArray()
    const {position,color,normal,uv}=g.attributes
    const positions=Uint16Array.from(position.array,(v,i)=>Math.round((v-origin[i%3])*65535/scale))
    const normals=Int8Array.from(normal.array,v=>Math.round(v*127))
    const peak=color.array.reduce((a,b)=>Math.max(a,b),1)
    const colors=Uint8Array.from(color.array,v=>Math.round(255*Math.max(0,v)/peak))
    const index=g.index.array
    const offsets=[positions,normals,colors,uv.array,index].map(store)
    surfaces.push({name:mesh.name,origin,scale,peak,count:position.count,offsets,indices:index.length,
      wide:index.BYTES_PER_ELEMENT===4,map:mesh.material.map?.name})
  })
  const images={}
  for(const [key,file] of Object.entries(assets)){
    const data=fs.readFileSync(path.join(here,'../game/art',file))
    images[key]='data:image/'+(file.endsWith('webp')?'webp':'jpeg')+';base64,'+data.toString('base64')
  }
  const other=settings.id==='taihu'?'huangshan':'taihu'
  const card=path.join(here,other+'-portal.jpg')
  if(!process.argv.includes('--cards')){
    const leaves=settings.id==='taihu'?'blossom':'needles'
    images[leaves]='data:image/png;base64,'+fs.readFileSync(path.join(here,leaves+'.png')).toString('base64')
    images.horizon='data:image/jpeg;base64,'+fs.readFileSync(card).toString('base64')
  }
  if(settings.id==='huangshan')settings.clearanceOffset=store(flightSurface(group))
  const data=gzipSync(Buffer.concat(chunks),{level:6})
  const payload={settings,surfaces,images,size,data:data.toString('base64')}
  const name=settings.id==='taihu'?'太湖':'黄山'
  const source='document.currentScript.accept('+JSON.stringify(payload)+')'
  fs.writeFileSync(path.join(folder,name+'.js'),source)
  console.log(name,surfaces.length,'batches',surfaces.reduce((n,g)=>n+g.indices/3,0),'triangles',
    (size/1048576).toFixed(2),'MiB decoded,',(Buffer.byteLength(source)/1048576).toFixed(2),'MiB package')
}

async function landscapes(){
  const result=await build({...config,platform:'node',format:'cjs',
    stdin:{resolveDir:here,contents:`
      export {Group} from 'three'
      export {lakeMap} from './taihu.js'
      export {summitMap} from './huangshan.js'
    `}})
  const mod={exports:{}}
  new Function('module',result.outputFiles[0].text)(mod)
  const {Group,lakeMap,summitMap}=mod.exports
  fs.mkdirSync(folder,{recursive:true})
  const lake=new Group()
  pack(lake,lakeMap(lake),{chalk:'plastered_wall_diff_1k.jpg'})
  const cliff=new Group()
  pack(cliff,summitMap(cliff),{pine:'pine.webp',pine2:'pine2.webp',cliff:'cliff.webp',cloud:'vapour.webp'})
}
async function engine(){
  const result=await build({...config,entryPoints:['main.js'],format:'iife',minify:true,
    loader:{'.jpg':'dataurl','.webp':'dataurl','.mp3':'dataurl'}})
  const license=fs.readFileSync(path.join(library,'three/LICENSE'),'utf8')
  const template=fs.readFileSync(path.join(here,'index.html'),'utf8')
  const html=template.replace('/* APP */',()=>'/*\n'+license+'\n*/\n'+result.outputFiles[0].text.replaceAll('</script','<\\/script'))
  fs.writeFileSync(path.join(out,'烟柳·太湖与黄山.html'),html)
  console.log('Game',(Buffer.byteLength(html)/1048576).toFixed(2),'MiB')
}
async function studio(){
  const result=await build({...config,format:'iife',minify:true,loader:{'.jpg':'dataurl','.webp':'dataurl'},
    stdin:{resolveDir:here,contents:`
      import * as T from 'three'
      import {common,loadWorld,release} from './landscape.js'
      async function paint(){
        const renderer=new T.WebGLRenderer({antialias:true})
        renderer.shadowMap.enabled=true
        renderer.shadowMap.type=T.PCFSoftShadowMap
        renderer.setSize(512,512)
        const assets=await common()
        const stills={}
        for(const id of ['taihu','huangshan']){
          const world=await loadWorld(id,assets,renderer,null,true)
          const lake=world.lake
          const camera=new T.PerspectiveCamera(lake?59:46,1,.08,450)
          if(lake){
            camera.position.set(-3.2,3.45,21.9)
            camera.lookAt(0,1.89,0)
          }else{
            camera.position.set(2,11.41,.82)
            camera.lookAt(-1,15,-39)
          }
          renderer.render(world.scene,camera)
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
