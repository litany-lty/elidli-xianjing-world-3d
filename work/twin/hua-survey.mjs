// The normal flight bake samples each grid corner. A steep rock can clip
// a cell without covering a single corner. On a triangle, the remaining
// possible maxima occur at its vertices and at its edges' grid crossings.
// Keep the correction local to the ridge. The walking disk and its chains
// already have their own survey.
export function coverSouthPeak(group,grid,field){
  const {width,height,x:west,z:north,base}=grid
  const midX=(width-1)*.5,midZ=(height-1)*.5
  function mark(x,z,y){
    if(x<0 || z<0 || x>=width-1 || z>=height-1)return
    if((x-midX)**2+(z-midZ)**2<12**2)return
    const k=Math.round(z)*width+Math.round(x)
    const level=Math.ceil(100*(y-base))
    if(field[k]>=level)return
    // At a crossing either adjacent cell may contain the exposed face.
    // Allow for the millimetre quantisation of the packed geometry.
    for(let j=Math.max(0,Math.floor(z-.003));j<=z+.003 && j<height-1;j++){
      for(let i=Math.max(0,Math.floor(x-.003));i<=x+.003 && i<width-1;i++){
        const n=j*width+i
        const covered=Math.max(field[n],field[n+1],field[n+width],field[n+width+1])
        if(covered<level-4){
          field[k]=level
          return
        }
      }
    }
  }
  function edge(points,a,b){
    const x=2*(points[a]-west),z=2*(points[a+2]-north),y=points[a+1]
    const dx=2*(points[b]-points[a]),dz=2*(points[b+2]-points[a+2]),dy=points[b+1]-y
    mark(x,z,y)
    for(let i=Math.floor(Math.min(x,x+dx))+1;i<Math.max(x,x+dx);i++){
      const t=(i-x)/dx
      mark(i,z+t*dz,y+t*dy)
    }
    for(let j=Math.floor(Math.min(z,z+dz))+1;j<Math.max(z,z+dz);j++){
      const t=(j-z)/dz
      mark(x+t*dx,j,y+t*dy)
    }
  }
  for(const mesh of group.children){
    if(mesh.name!=='granite' && mesh.name!=='timber')continue
    const {boundingBox,index,attributes}=mesh.geometry
    if(boundingBox.max.x<west || boundingBox.min.x>west+midX ||
      boundingBox.max.z<north || boundingBox.min.z>north+midZ)continue
    const p=attributes.position.array
    for(let i=0;i<index.count;i+=3){
      const a=3*index.array[i],b=3*index.array[i+1],c=3*index.array[i+2]
      edge(p,a,b)
      edge(p,b,c)
      edge(p,c,a)
    }
  }
}

