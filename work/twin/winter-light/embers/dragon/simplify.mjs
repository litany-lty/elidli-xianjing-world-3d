import fs from 'node:fs'
import {MeshoptSimplifier as simplify, MeshoptEncoder as encode} from '../../../../long/node_modules/meshoptimizer/index.js'
await Promise.all([simplify.ready,encode.ready])
const here=new URL('.',import.meta.url)
const read=(name,Type)=>new Type(fs.readFileSync(new URL(name,here)).buffer)
const sections=JSON.parse(fs.readFileSync(new URL('sections.json',here)))
const vertices=read('vertices.raw',Float32Array)
const indices=read('indices.raw',Uint32Array)
const source=read('sources.raw',Uint32Array)
const fixedVertices=read('locks.raw',Uint8Array)
let first=0,start=0,offset=0
const ids=[],faces=[],materials=[],counts=[]
for(const [slot,part,count,size,wanted] of sections){
  const pos=vertices.subarray(4*first,4*(first+count))
  const idx=indices.subarray(start,start+size)
  const fibre=[24,25,31].includes(slot)
  const fixed=fixedVertices.subarray(first,first+count)
  const locks=(part===6&&!fibre)||fixed.includes(1)
  let reduced=idx,error=0
  if(slot===20 && part===1){
    // Keep the longitudinal ring spacing bounded so the smooth substrate
    // bends with the spine instead of cutting through the scale islands.
    if(count!==540*56)throw Error('Unexpected native torso grid')
    const regular=[]
    for(let row=0;row<539;row+=3){
      const step=(Math.min(row+3,539)-row)*56
      for(let col=0;col<56;col+=2){
        const a=row*56+col,b=row*56+(col+2)%56
        regular.push(b,b+step,a+step,b,a+step,a)
      }
    }
    reduced=new Uint32Array(regular)
  }else if(wanted*3<size){
    if(locks){
      const growth=new Float32Array(count)
      for(let i=0;i<count;i++){
        growth[i]=pos[4*i+3]
        if(part===6 && growth[i]>.99)fixed[i]=1
      }
      ;[reduced,error]=simplify.simplifyWithAttributes(idx,pos,4,growth,1,[.06],fixed,wanted*3,.7,['Permissive'])
    }else{
      ;[reduced,error]=simplify.simplify(idx,pos,4,wanted*3,.7,['Permissive','Prune'])
    }
  }
  const [remap,n]=encode.reorderMesh(reduced,true,true)
  const members=new Uint32Array(n)
  for(let j=0;j<remap.length;j++){
    if(remap[j]<n) members[remap[j]]=source[first+j]
  }
  for(let j=0;j<reduced.length;j++)reduced[j]+=offset
  ids.push(Buffer.from(members.buffer))
  faces.push(Buffer.from(reduced.buffer,reduced.byteOffset,reduced.byteLength))
  materials.push(Buffer.alloc(n,slot))
  counts.push([slot,part,n,reduced.length/3,wanted,error])
  start+=size
  offset+=n
  first+=count
}
const write=(name,buf)=>fs.writeFileSync(new URL(name,here),buf)
write('ids.bin',Buffer.concat(ids))
write('faces.bin',Buffer.concat(faces))
write('slots.bin',Buffer.concat(materials))
write('reduction.json',JSON.stringify(counts))
console.log(offset,'vertices',counts.reduce((n,c)=>n+c[3],0),'triangles')
console.log('outliers',counts.filter(c=>c[3]>1.5*c[4]||c[3]<.64*c[4]))

