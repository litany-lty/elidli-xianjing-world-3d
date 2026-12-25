import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from '../../../../game/node_modules/esbuild/lib/main.js'

const dir=fileURLToPath(new URL('.',import.meta.url))
const config={absWorkingDir:dir,nodePaths:[path.resolve(dir,'../../../../game/node_modules')],bundle:true,write:false,logLevel:'warning'}
const web=await build({...config,entryPoints:['model.js'],format:'iife',minify:true})
fs.writeFileSync(path.join(dir,'view.html'),'<meta charset="utf-8"><style>body{margin:0}</style><body><script>'+web.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
const model=await build({...config,entryPoints:['../../../ember-mount.js'],platform:'node',format:'cjs'})
const mod={exports:{}}
new Function('module',model.outputFiles[0].text)(mod)
const start=performance.now()
const {root,update}=mod.exports.createEmberMount()
const mesh=root.children[0]
const {position,normal,joint,finish,blend}=mesh.geometry.attributes
console.log('init',performance.now()-start,'ms',position.count,mesh.geometry.index.count/3)
const transform=mesh.material.uniforms.skeleton.value.image.data
let maxError=0
const seatLo=1.1,seatHi=0
function point(i,x,y,z){
  const p=[]
  for(let j=0;j<3;j++){
    const k=12*i+4*j
    p.push(transform[k]*x+transform[k+1]*y+transform[k+2]*z+transform[k+3])
  }
  return p
}
for(const fps of [24,30,60]){
  let minHeight=10,maxHeight=-10,minReach=10,maxReach=-10
  for(let f=0;f<=9*fps;f++){
    const time=f/fps
    const speed=time<2||time>=8?0:time<3?21:15
    const turn=time>3&&time<4?1:(time>6&&time<7?-.8:0)
    const pitch=.29*Math.sin(time*1.1)
    root.rotation.y-=turn*2/fps
    const out=update({dt:1/fps,time,speed,turn,pitch,amount:Math.min(1,time,9-time)})
    if(!Object.values(out.motion).every(Number.isFinite)||!transform.every(Number.isFinite))throw new Error('NaN')
    let prev
    for(let i=0;i<=100;i++){
      const p=point(i,-.47*i,0,0)
      if(prev)maxError=Math.max(maxError,Math.abs(Math.hypot(...p.map((c,j)=>c-prev[j]))-.47*.296))
      prev=p
    }
    const seat=point(16,-7.52,0,1.37)
    minHeight=Math.min(minHeight,seat[1]);maxHeight=Math.max(maxHeight,seat[1])
    const nose=point(101,4.77,0,0)
    minReach=Math.min(minReach,-nose[2]);maxReach=Math.max(maxReach,-nose[2])
  }
  console.log({fps,minHeight,maxHeight,minReach,maxReach,maxError})
}
if(maxError>.00002)throw new Error('Segment drift')
const sensors=update({dt:0,time:0,speed:0,turn:0,pitch:0,amount:1})
fs.writeFileSync(path.join(dir,'runtime.bin'),new Uint8Array(transform.buffer))
fs.writeFileSync(path.join(dir,'roundtrip.bin'),new Uint8Array(position.array.buffer))
fs.writeFileSync(path.join(dir,'active.bin'),new Uint8Array(mesh.geometry.index.array.buffer))
console.log('gait',sensors)

