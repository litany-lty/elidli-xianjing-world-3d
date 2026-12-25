// A submerged height field, registered to the same texel centres as the ice.
// Red is the distance below the lake (0..4 m). Green is diffuse return
// from the actual material. Beyond the last triangles, continue the bank
// as a sloping gravel bed. Keep the clear water off the atlas borders.
const substrate=new Set(['snow','stones','islands','icefall','bridge','timber'])

export function lakeBed(group,{shore,width,height,origin}){
  const bed=new Uint8Array(width*height*2)
  for(let i=0;i<shore.length;i++){
    if(!shore[i]){
      bed[2*i]=255
      continue
    }
    const d=3.5*(1-shore[i]/255)
    bed[2*i]=Math.round(255*Math.min(1,(.21+.49*d+.17*d*d)/4))
    bed[2*i+1]=117
  }
  group.traverse(mesh=>{
    if(!substrate.has(mesh.name)||mesh.userData.boughs||mesh.isInstancedMesh)return
    const p=mesh.geometry.attributes.position.array
    rasterize(mesh,p,bed,width,height,origin,4,4,shore)
  })
  return bed
}

// Project the finished gorge triangles onto the two local axes of frozenFall.
// Here depth is measured in from d=16, perpendicular to the exposed face.
export function cliffBed(group){
  const width=384,height=960
  const bed=new Uint8Array(width*height*2)
  for(let i=0;i<bed.length;i+=2)bed[i]=255
  group.traverse(mesh=>{
    if(!mesh.userData.crags)return
    const p=mesh.geometry.attributes.position.array
    const face=new Float32Array(p.length)
    for(let i=0;i<p.length;i+=3){
      const x=p[i]+5.93,z=p[i+2]+190.14
      face[i]=-.6*x+.8*z
      face[i+1]=.8*x+.6*z-16
      face[i+2]=p[i+1]
    }
    rasterize(mesh,face,bed,width,height,[-6,0],32,14)
  })
  return {bed,width,height}
}

function rasterize(mesh,p,bed,width,height,origin,scale,range,shore){
  const {uv,color}=mesh.geometry.attributes
  const c=color.array
  const indices=mesh.geometry.index.array
  for(let k=0;k<indices.length;k+=3){
    if(mesh.name==='islands' && uv.array[2*indices[k]]>1.5)continue
    const a=3*indices[k],b=3*indices[k+1],f=3*indices[k+2]
    if(Math.min(p[a+1],p[b+1],p[f+1])>=0 || Math.max(p[a+1],p[b+1],p[f+1])<=-range)continue
    const x=(p[a]-origin[0])*scale-.5,z=(p[a+2]-origin[1])*scale-.5
    const u=(p[b]-p[a])*scale,v=(p[b+2]-p[a+2])*scale
    const r=(p[f]-p[a])*scale,s=(p[f+2]-p[a+2])*scale
    const det=u*s-v*r
    if(Math.abs(det)<1e-7)continue
    const left=Math.max(0,Math.ceil(x+Math.min(0,u,r)))
    const right=Math.min(width-1,Math.floor(x+Math.max(0,u,r)))
    const top=Math.max(0,Math.ceil(z+Math.min(0,v,s)))
    const bottom=Math.min(height-1,Math.floor(z+Math.max(0,v,s)))
    for(let j=top;j<=bottom;j++){
      for(let i=left;i<=right;i++){
        const cell=j*width+i
        if(shore && !shore[cell])continue
        const l=((i-x)*s-(j-z)*r)/det
        const m=((j-z)*u-(i-x)*v)/det
        const n=1-l-m
        if(Math.min(l,m,n)<-1e-6)continue
        const depth=-(n*p[a+1]+l*p[b+1]+m*p[f+1])
        if(depth<0 || depth*255>=range*bed[2*cell])continue
        bed[2*cell]=Math.round(depth*255/range)
        const value=n*c[a+1]+l*c[b+1]+m*c[f+1]
        bed[2*cell+1]=Math.round(255*Math.min(1,Math.sqrt(Math.max(0,value))))
      }
    }
  }
}
