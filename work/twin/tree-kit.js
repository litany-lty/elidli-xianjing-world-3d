import {Tree} from '@dgreenheck/ez-tree'

// Build each branching pattern only once. Both distances retain the same tips,
// so the edge of a crown stays in place while the camera rises past it.
function prototype(pine) {
  const rings=8,sides=6
  const tree=new Tree({
    seed:pine?15901:31067,
    type:pine?'evergreen':'deciduous',
    branch:{
      levels:1,
      angle:[0,pine?87:62],
      children:[pine?19:13],
      force:{direction:{x:0,y:1,z:0},strength:pine?.003:.009},
      gnarliness:[pine?.054:.119,.071],
      length:pine?[9,5.5]:[6.4,3.35],
      radius:[.31,.44],
      sections:[rings,3],segments:[sides,3],start:[0,pine?.25:.41],
      taper:[.73,.55],twist:[.05,.19]
    },
    leaves:{billboard:'single',count:pine?7:10,start:.39,angle:pine?37:53,
      size:pine?2.8:3.1,sizeVariance:.29}
  })
  tree.generate()
  const {branches,leaves}=tree
  const scale=1/Math.max(...leaves.verts.filter((_,i)=>i%3===1))
  const positions=branches.verts.concat(leaves.verts).map(n=>n*scale)
  const uv=branches.uvs.map(()=>-1).concat(leaves.uvs)
  // Tag secondary branches and sprays in the unused part of the U range.
  // Their opacity fades out before the coarse index buffer takes over.
  const trunkVertices=(rings+1)*(sides+1)
  for(let i=trunkVertices;i<branches.verts.length/3;i++)uv[i*2]=-3
  const fine=branches.indices.slice()
  const coarse=fine.slice(0,6*rings*sides)
  const offset=branches.verts.length/3
  for(let i=0;i<leaves.indices.length;i+=6){
    const card=leaves.indices.slice(i,i+6).map(n=>n+offset)
    fine.push(...card)
    if(i%18===0)coarse.push(...card)
    else for(let j=0;j<4;j++)uv[2*(card[0]+j)]+=2
  }
  if(!positions.every(Number.isFinite))throw Error('Invalid canopy vertices')
  return {points:new Float32Array(positions),uv:new Int8Array(uv),
    fine:new Uint16Array(fine),coarse:new Uint16Array(coarse)}
}
export function treeKit(){
  return [prototype(true),prototype(false)]
}
