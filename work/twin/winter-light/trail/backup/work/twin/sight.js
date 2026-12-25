import * as T from 'three'

const solids=new Set(['meadow','snowWalk','snow','stones','bridge','plaster','timber','roof','granite','slate','steps','trunk','icefall'])
const block=32*3 // indices per leaf
const ray=new T.Ray()
const bounds=new T.Box3(),path=new T.Box3()
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3()
const side=new T.Vector3(),up=new T.Vector3()
const probes=Array.from({length:5},()=>new T.Vector3())

// Both tree generators emit a row of UVs per bark ring. Keep the leaning
// trunks and heavy forks, skipping twigs and the old cherry's bark decals.
function trunkIndex(geometry,scale){
  const {position,uv}=geometry.attributes
  const keep=new Uint8Array(position.count)
  for(let start=0,end;start<uv.count;start=end){
    end=start+1
    while(end<uv.count && uv.getY(end)===uv.getY(start))end++
    if(end-start<9 || uv.getY(start)<0)continue
    a.fromBufferAttribute(position,start)
    b.fromBufferAttribute(position,Math.floor((start+end)/2))
    if(a.distanceTo(b)*scale>.21)keep.fill(1,start,end)
  }
  // The first vertex of each triangle belongs to the lower ring.
  const index=geometry.index.array
  let count=0
  for(let i=0;i<index.length;i+=3)if(keep[index[i]])count+=3
  const solid=new index.constructor(count)
  let write=0
  for(let i=0;i<index.length;i+=3){
    if(!keep[index[i]])continue
    solid[write++]=index[i]
    solid[write++]=index[i+1]
    solid[write++]=index[i+2]
  }
  return solid
}

// The map batches already place adjacent triangles together. Build a compact
// binary tree of boxes over consecutive blocks, reusing the packed vertices.
function prepare(mesh){
  const {geometry,scale}=mesh
  const position=geometry.attributes.position
  const vertices=position.array
  const unit=scale.x/(position.normalized?65535:1)
  const index=mesh.name==='trunk' && !mesh.userData.inlet?trunkIndex(geometry,scale.x):geometry.index.array
  const leaves=Math.ceil(index.length/block)
  const tree=new Float32Array(12*leaves)
  for(let node=2*leaves-1;node>=1;node--){
    if(node>=leaves){
      bounds.makeEmpty()
      const start=(node-leaves)*block
      const end=Math.min(index.length,start+block)
      for(let i=start;i<end;i++)bounds.expandByPoint(a.fromArray(vertices,3*index[i]))
    }else{
      const child=12*node
      bounds.min.fromArray(tree,child).min(a.fromArray(tree,child+6))
      bounds.max.fromArray(tree,child+3).max(a.fromArray(tree,child+9))
    }
    bounds.min.toArray(tree,6*node)
    bounds.max.toArray(tree,6*node+3)
  }
  return {vertices,index,tree,leaves,origin:mesh.position,unit}
}

function trace(layer,node,distance){
  const {tree,leaves,index,vertices}=layer
  bounds.min.fromArray(tree,6*node)
  bounds.max.fromArray(tree,6*node+3)
  if(!path.intersectsBox(bounds)||!ray.intersectsBox(bounds))return distance
  if(node<leaves){
    distance=trace(layer,2*node,distance)
    return trace(layer,2*node+1,distance)
  }
  const start=(node-leaves)*block
  const end=Math.min(index.length,start+block)
  for(let i=start;i<end;i+=3){
    a.fromArray(vertices,3*index[i])
    b.fromArray(vertices,3*index[i+1])
    c.fromArray(vertices,3*index[i+2])
    if(ray.intersectTriangle(a,b,c,false,hit))distance=Math.min(distance,hit.distanceTo(ray.origin))
  }
  return distance
}

// Share the existing upload frames with the map loader. Keep these views
// owned by the map so releasing it can return the underlying buffer.
export function prepareSight(world,pass,passes){
  const meshes=world.scene.children
  for(let i=pass;i<meshes.length;i+=passes){
    const mesh=meshes[i]
    if(!solids.has(mesh.name))continue
    const layer=prepare(mesh)
    if(layer.leaves)world.occluders.push(layer)
  }
}

export function clearDistance(world,target,ideal){
  const full=target.distanceTo(ideal)
  if(!full)return 0
  const dir=ray.direction.subVectors(ideal,target).normalize()
  const gap=.13
  let best=full+gap
  if(world.lake && dir.y<0)best=Math.min(best,(target.y-.07)/-dir.y)

  // Trace the centre and four corners of a small near-plane footprint.
  side.set(dir.z,0,-dir.x)
  if(side.lengthSq()===0)side.set(1,0,0)
  side.setLength(.064)
  up.crossVectors(dir,side)
  probes[1].copy(side).add(up)
  probes[2].copy(side).sub(up)
  probes[3].copy(probes[1]).negate()
  probes[4].copy(probes[2]).negate()
  for(const offset of probes){
    for(const layer of world.occluders){
      const {origin,unit}=layer
      const limit=best/unit
      ray.origin.subVectors(target,origin).add(offset).divideScalar(unit)
      a.copy(ray.origin).addScaledVector(dir,limit)
      path.min.copy(ray.origin).min(a)
      path.max.copy(ray.origin).max(a)
      const distance=trace(layer,1,limit)
      if(distance<limit)best=distance*unit
    }
  }
  return best<full+gap?Math.max(0,best-gap):full
}
