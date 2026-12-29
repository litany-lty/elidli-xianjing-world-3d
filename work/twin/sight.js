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
function prepare(mesh,selection){
  const {geometry,scale}=mesh
  const position=geometry.attributes.position
  const vertices=position.array
  const unit=scale.x/(position.normalized?65535:1)
  const index=selection||geometry.index.array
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
  return {vertices,index,tree,leaves,origin:mesh.position,unit,name:mesh.name}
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
    const trunk=mesh.name==='trunk' && !mesh.userData.inlet
    const layer=prepare(mesh,trunk?trunkIndex(mesh.geometry,mesh.scale.x):null)
    if(layer.leaves)world.occluders.push(layer)
  }
}

// Build against the settled winter surface. Fine dust on twigs should
// not push the camera, but the overhang on a heavy branch can hide a face.
export function prepareSnowSight(world,mesh){
  const {index,attributes}=mesh.geometry
  const keep=new Uint8Array(attributes.uv.count)
  for(let i=0;i<keep.length;i++)keep[i]=attributes.uv.getX(i)>.055
  const source=index.array
  const selected=new source.constructor(source.length)
  let n=0
  for(let i=0;i<source.length;i+=3){
    if(!keep[source[i]] && !keep[source[i+1]] && !keep[source[i+2]])continue
    selected[n++]=source[i]
    selected[n++]=source[i+1]
    selected[n++]=source[i+2]
  }
  if(n)world.occluders.push(prepare(mesh,selected.subarray(0,n)))
}

// Read the actual tread below the sole, including the stone edges under
// the snow. Reuse the map's near triangles and the short camera-ray tree.
const sole=new T.Vector3()
// Samples of the two fitted shoes in bind space, in heel-to-toe order.
// Each row stores x, z and the rise above the tread. The lasts differ.
const leftSole=[
  [.0221,.062,.0044],[.023,.0586,.001],[-.0022,.0585,.001],[.0351,.0407,.0012],
  [-.018,.039,.0011],[-.0033,.0351,-.0001],[-.0285,.0063,.001],[.0096,-.0163,.0001],
  [.0238,-.0596,.0002],[-.0345,-.0616,.0001],[-.0397,-.1114,.0027],[.0357,-.1251,.0003],
  [-.024,-.1333,.0001],[.0442,-.1406,.003],[-.0289,-.1502,.0029],[.0154,-.1647,.0003],
  [-.0139,-.1756,.0047],[.0326,-.1807,.0046],[.005,-.1887,.0061],[.0203,-.1947,.0141]
]
const rightSole=[
  [-.0194,.0692,.0031],[-.0058,.0661,.0034],[-.0333,.0644,.003],[.0074,.0513,.0014],
  [-.026,.0436,.0002],[-.0426,.0324,.0008],[.0226,.0177,.0016],[-.0076,-.0135,.0004],
  [-.0287,-.0672,.0012],[.0399,-.0685,.0007],[.0459,-.0942,.0014],[.0302,-.1154,.0005],
  [-.028,-.1194,.001],[.0422,-.1317,.0017],[-.0286,-.1584,.0032],[.0284,-.1667,.0034],
  [-.0067,-.1683,.0009],[-.0152,-.1817,.0068],[.0103,-.1821,.005],[.0048,-.1907,.0133]
]
// Query the same collision mesh for the body and the rotated shoe.
// The outer bank contains snow-covered boulders above the navigation strip.
function treadDistance(world,point,best){
  ray.direction.set(0,-1,0)
  for(const layer of world.occluders){
    if(layer.name!=='snow' && layer.name!=='snowWalk' && layer.name!=='stones' && layer.name!=='drift')continue
    const {origin,unit}=layer
    ray.origin.subVectors(point,origin).divideScalar(unit)
    path.max.copy(ray.origin)
    path.min.copy(ray.origin)
    path.min.y-=best/unit
    const reach=best/unit
    const distance=trace(layer,1,reach)
    if(distance<reach)best=distance*unit
  }
  return best
}

export function bankHeight(world,x,z,floor){
  // The bed can fall almost a metre beneath a toe on the outer lip.
  const reach=.96
  sole.set(x,floor+reach,z)
  return floor+reach-treadDistance(world,sole,reach)
}

export function shoeOffset(world,shoe,lift=0){
  shoe.updateWorldMatrix(true,false)
  const above=.306
  const limit=above+.367
  const solePoints=shoe.userData.footSide<0?leftSole:rightSole
  let best=limit
  for(const [x,z,rise] of solePoints){
    // Start vertically above the rotated sole. A ray raised in the shoe
    // frame can start below the snow when the toe points down a bank.
    sole.set(x,rise,z).applyMatrix4(shoe.matrixWorld)
    sole.y+=above-lift
    best=treadDistance(world,sole,best)
  }
  // A short probe used to lose the snow when the toe rolled over a
  // stone edge, snapping the shoe back up to the navigation surface.
  const offset=above-best
  const reach=1-T.MathUtils.smoothstep(-offset,.218,.367)
  return T.MathUtils.clamp(offset,-.19,.252)*reach
}

export function clearDistance(world,target,ideal){
  const full=target.distanceTo(ideal)
  if(!full)return 0
  const dir=ray.direction.subVectors(ideal,target).normalize()
  const gap=.13
  let best=full+gap
  if(world.passage)best=world.passage.cameraLimit(target,dir,best)
  if(world.sails)best=world.sails.cameraLimit(target,dir,best)
  if(world.site){
    for(let distance=.25;distance<full+.25;distance+=.24){
      const y=world.land(target.x+dir.x*distance,target.z+dir.z*distance)
      if(y+.14>target.y+dir.y*distance){best=Math.max(.24,distance-.22);break}
    }
  }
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
