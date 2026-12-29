import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {grounded} from './grounded.js'

// Use the build-time simplifier already installed for the character mesh.
const here=fileURLToPath(new URL('.',import.meta.url))
const library=createRequire(import.meta.url).resolve('meshoptimizer/simplifier',{
  paths:[here,path.join(here,'../game'),path.join(here,'../long')]
})
const {MeshoptSimplifier}=await import(library)
await MeshoptSimplifier.ready

// Sample the stone at quarter-metre pitch, then retain extra detail only
// where it affects a contour or a change of slope. Keep the normals from
// the dense surface. The collision survey uses the same final triangles.
export function finishRelief(mesh){
  const geometry=mesh.geometry
  const {position,normal}=geometry.attributes
  const [reduced]=MeshoptSimplifier.simplifyWithAttributes(
    geometry.index.array,position.array,3,normal.array,3,[.066,.066,.066],
    null,3*90500,.089,['ErrorAbsolute','RegularizeLight','PreserveFolds'])
  // An edge collapse can sever the last connection to a small overhang.
  compactGeometry(geometry,grounded(position.array,reduced))
}

// The ice is one transparent draw. Remove redundant rings from smooth
// stretches before packing, retaining the original normals and build
// order. Keep the tips and the exact waterline for the shoreline atlas.
export function finishIce(geometry){
  const {position,normal,color}=geometry.attributes
  const locked=new Uint8Array(position.count)
  for(let i=0;i<locked.length;i++){
    if(position.getY(i)<.32 || color.getZ(i)>.97)locked[i]=1
  }
  const [faces]=MeshoptSimplifier.simplifyWithAttributes(
    geometry.index.array,position.array,3,normal.array,3,[.019,.019,.019],
    locked,3*61000,.009,['ErrorAbsolute','PreserveFolds','LockBorder'])
  compactGeometry(geometry,faces)
}

function compactGeometry(geometry,faces){
  const [remap,count]=MeshoptSimplifier.compactMesh(faces)
  for(const attr of Object.values(geometry.attributes)){
    const n=attr.itemSize
    const data=new Float32Array(count*n)
    for(let i=0;i<remap.length;i++){
      const j=remap[i]
      if(j<count)data.set(attr.array.subarray(n*i,n*i+n),j*n)
    }
    attr.array=data
    attr.count=count
  }
  geometry.setIndex(Array.from(faces))
}

// Absolute error in metres. Keep the cliff silhouette, alpha cards, thin
// reeds and painted leaves at their original resolution at every distance.
const bank={snow:.033,drift:.015,snowWalk:.015,stones:.034,trunk:.021,sakura:.006,roof:.028,bridge:.023}
const inlet={snow:.033,stones:.052,icefall:.081,drift:.016,trunk:.03,snowWalk:.017,sakura:.009}
const summit={slate:.079,steps:.041,trunk:.055,granite:.172,timber:.059,roof:.063,plaster:.052}
const farSummit={slate:.142,steps:.098,trunk:.123,granite:.346,timber:.131,roof:.117,plaster:.135}
// A second distance band for the inhabited shores. Errors in metres.
// Neither the skyline, gorge walls nor the icefall use this band.
const acrossLake={snow:.098,stones:.114,trunk:.078,drift:.082,snowWalk:.069,roof:.075,timber:.067,bridge:.063}

// Group each long bank separately. Within a band the visible interval is
// usually contiguous, so each material still takes just one draw per bank.
function layout(mesh,lake){
  // A folded tree crown is only eight triangles. Use hillside sectors
  // instead of the five-metre masonry strips for distant vegetation.
  if(!lake && (mesh.name==='pine' || mesh.name==='pine2'))return {
    band:(x,y,z)=>Math.floor(z/240)*100+Math.floor(x/240),
    strip:x=>Math.floor(x/40)
  }
  // The approach and the gallery look along X. Retire branches and
  // masonry a few metres at a time as the traveller passes through.
  if(mesh.userData.manor)return {
    band:()=>0,
    strip:x=>Math.floor(x/2.5)
  }
  // Keep the clear layers in build order, from the wall to the front.
  if(mesh.name==='icefall')return {band:()=>0,strip:()=>0}
  if(mesh.name==='islands')return {
    band:x=>x<0,
    strip:(x,y,z)=>Math.floor(Math.atan2(x,z)*10)
  }
  // The flight channel separates the two complete cliffs. Avoid keeping
  // the entire east bank in view for a small part of the west headwall.
  if(mesh.userData.crags)return {
    band:x=>x<11,
    strip:(x,y,z)=>Math.floor(z/3)
  }
  // At cloud level the near gate and far ridge project into the same
  // slice. Keep separate depth bands so their detail can change independently.
  if(!lake && mesh.name!=='islands')return {
    band:(x,y,z)=>Math.floor((z+20)/42)*10+Math.round(x/99),
    strip:x=>Math.floor(x/5)
  }
  // A close-up of the main bridge also sees the causeways over 100 m
  // away. Give their snow its own range so it can simplify independently.
  if(lake && mesh.userData.inlet && mesh.name==='drift')return {
    band:(x,y,z)=>z< -10,
    strip:(x,y,z)=>z< -10?Math.floor(z/4):Math.floor(x/2)
  }
  if(!lake || mesh.name==='bridge')return {
    band:()=>0,
    strip:x=>Math.floor(x/1.25)
  }
  // A level view along the west path often sees the stones below the old
  // cherry while the densest snow and branches are already above the frame.
  if(!mesh.userData.inlet && (mesh.name==='drift' || mesh.name==='trunk')){
    const crown=(x,y,z)=>x<0 && z>17 && z<36 && y>1.9
    return {
      band:(x,y,z)=>crown(x,y,z)?2:Number(x<0),
      strip:(x,y,z)=>crown(x,y,z)?Math.floor(y*3):Math.floor(z/3)
    }
  }
  const split=mesh.name==='snow'||mesh.name==='stones'||(mesh.name==='snowWalk'&&!mesh.userData.inlet)
  const span=mesh.userData.inlet?7:3
  return {
    band:x=>split && x<0,
    strip:(x,y,z)=>Math.floor(z/span)
  }
}

function partition(faces,positions,key){
  const bins=new Map()
  for(let i=0;i<faces.length;i+=3){
    const id=3*faces[i]
    const bin=key(positions[id],positions[id+1],positions[id+2])
    if(!bins.has(bin))bins.set(bin,[])
    bins.get(bin).push(faces[i],faces[i+1],faces[i+2])
  }
  return bins
}

// Include all three corners of triangles straddling a cut. Round outwards
// to centimetres so the bounds occupy little space in the map header.
function strips(faces,positions,key,start){
  const bins=partition(faces,positions,key)
  const zones=[]
  let offset=0
  for(const bin of Array.from(bins.keys()).sort((a,b)=>a-b)){
    const run=bins.get(bin)
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    for(const id of run){
      for(let axis=0;axis<3;axis++){
        const value=positions[3*id+axis]
        lo[axis]=Math.min(lo[axis],value)
        hi[axis]=Math.max(hi[axis],value)
      }
    }
    faces.set(run,offset)
    zones.push([start+offset,run.length,...lo.map(v=>Math.floor(v*100)/100),...hi.map(v=>Math.ceil(v*100)/100)])
    offset+=run.length
  }
  return zones
}

function reduce(mesh,faces,error,split,horizon=false,mountain=false){
  const {position,color,normal,uv}=mesh.geometry.attributes
  const flags=['ErrorAbsolute','Sparse']
  if(split)flags.push('LockBorder')
  let attributes=color.array
  let weights=[.018,.018,.018]
  if(horizon || mountain){
    flags.push('Permissive','Prune')
  }else if(mesh.name==='drift'){
    // Preserve the signed snow depth and its response to each winter's wind.
    attributes=uv.array
    weights=[.55,.25]
  }else if(mesh.name==='bridge' || (mesh.userData.inlet && mesh.name==='stones')){
    // The masonry has separate vertices for each facet. Include both
    // colour and normal in the cost of crossing one of these seams.
    flags.push('Permissive')
    attributes=new Float32Array(position.count*6)
    for(let i=0;i<color.array.length;i++){
      const offset=3*Math.floor(i/3)+i
      attributes[offset]=color.array[i]
      attributes[offset+3]=normal.array[i]
    }
    weights=[.018,.018,.018,.008,.008,.008]
  }
  const target=3*Math.floor(faces.length/(horizon?78:21))
  const [result]=MeshoptSimplifier.simplifyWithAttributes(faces,position.array,3,
    attributes,weights.length,weights,null,target,error,flags)
  // The six spans and all their joints are now one stone batch. Their
  // split normals limit the reduction, but even a third saves both passes.
  const keep=mountain?.83:horizon?.63:mesh.userData.inlet?.73:.52
  if(result.length && result.length<faces.length*keep)return result
}

// At the ends of icicles and in very narrow fissures the last two
// samples can fall on the same quantised point. Test integer area before
// assigning draw ranges, retaining the order of transparent surfaces.
function nonFlat(faces,p){
  const result=new faces.constructor(faces.length)
  let write=0
  for(let i=0;i<faces.length;i+=3){
    const a=3*faces[i],b=3*faces[i+1],c=3*faces[i+2]
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
    if(x*v===y*u && y*w===z*v && z*u===x*w)continue
    result[write++]=faces[i]
    result[write++]=faces[i+1]
    result[write++]=faces[i+2]
  }
  return result.subarray(0,write)
}

// All full-resolution triangles come first. The flight survey, camera rays
// and random snow normals only see this prefix. The GPU sees all levels,
// with the original vertex data shared by all draws.
export function packGeometry(mesh,lake,packed){
  const positions=mesh.geometry.attributes.position.array
  // Simplification can cut the last connection of a narrow spur.
  // Validate the distant cliff independently of the walkable one.
  function clean(faces){
    if(!packed || !faces)return faces
    const visible=nonFlat(faces,packed)
    return mesh.userData.relief?grounded(positions,visible):visible
  }
  const original=mesh.geometry.index.array
  const source=clean(original)
  const fullCount=source.length
  const horizon=lake?(!mesh.userData.crags && acrossLake[mesh.name]):farSummit[mesh.name]
  const small=lake && mesh.name==='litter'
  if(mesh.isInstancedMesh || (!small && fullCount<(horizon?12000:30000)))return {index:source.slice(),fullCount}
  const {band,strip}=layout(mesh,lake)
  const bins=partition(source,positions,band)
  // The two high ridges are visible from more than 300 m away. Keep
  // their close surfaces to 105 m, then allow a decimetre of deviation.
  const error=mesh.userData.crags?.095:(lake?(mesh.userData.inlet?inlet:bank):summit)[mesh.name]
  const bands=[],extra=[]
  const full=new source.constructor(source.length)
  let start=0,total=source.length
  for(const run of bins.values()){
    const faces=full.subarray(start,start+run.length)
    faces.set(run)
    const reduced=error && run.length>(lake?18000:9000) && reduce(mesh,faces,error,bins.size>1,false,!lake)
    const low=clean(reduced)
    const region={zones:strips(faces,positions,strip,start)}
    if(low?.length){
      region.far=strips(low,positions,strip,total)
      // Keep the opening shot's arch, stone joints and reflection intact.
      region.distance=!lake?(mesh.name==='granite'?84:58):mesh.name==='bridge'?48:Math.max(12,Math.ceil(error*1100))
      extra.push(low)
      total+=low.length
    }
    if(horizon && run.length>12000){
      const coarse=reduce(mesh,faces,horizon,bins.size>1,true,!lake)
      if(coarse && coarse.length<(low||faces).length*.71){
        region.horizon=strips(coarse,positions,strip,total)
        extra.push(coarse)
        total+=coarse.length
      }
    }
    bands.push(region)
    start+=run.length
  }
  if(!extra.length)return {index:full,bands,fullCount}
  const index=new source.constructor(total)
  index.set(full)
  for(const low of extra){
    index.set(low,start)
    start+=low.length
  }
  return {index,bands,fullCount}
}
