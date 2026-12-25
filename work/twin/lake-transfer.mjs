// Static transport for the entire lake, including the outer islands.
// Keep the direct sun, live lanterns and the pilot out of the bake. The
// runtime can then relight the same geometry at any hour and in the mirror.
const size=256,levels=20,plane=size*size
const pitch=.5,side=1024,slice=side*side
const {round,floor,min,max,sqrt,ceil}=Math
const reflectance=new Map([
  ['trunk',41],['timber',67],['roof',93],['plaster',192],
  ['stones',81],['icefall',160],['bridge',138],['islands',105],
  ['snow',239],['drift',216],['snowWalk',216]
])
const rays=Array.from({length:32},(_,j)=>{
  const y=(j+.5)/16-1
  const radius=sqrt(1-y*y)
  const a=2.39996323*j
  return [radius*Math.cos(a),y,radius*Math.sin(a)]
})
function elevation(k){
  return k<=8?k*.8:6.4+(k-8)*2.8
}
function nearestLevel(y){
  return min(levels-1,max(0,round(y<=6.4?y/.8:8+(y-6.4)/2.8)))
}

// Half-metre voxels retain open arches and courtyards. Only the final
// irradiance probes (2 m apart, denser vertically near the ground) ship.
function fill(group,origin){
  const grid=new Uint8Array(slice*76)
  const tops=new Uint8Array(plane)
  group.traverse(mesh=>{
    const albedo=reflectance.get(mesh.name)
    if(!albedo||mesh.isInstancedMesh||mesh.userData.boughs)return
    const {position,uv}=mesh.geometry.attributes
    const p=position.array,index=mesh.geometry.index.array
    for(let k=0;k<index.length;k+=3){
      if(mesh.name==='islands' && uv.array[2*index[k]]>1.5)continue
      const a=index[k]*3,b=index[k+1]*3,c=index[k+2]*3
      if(max(p[a+1],p[b+1],p[c+1])<.08)continue
      const x=p[a]-origin[0],y=p[a+1],z=p[a+2]-origin[1]
      const dx=p[b]-p[a],dy=p[b+1]-y,dz=p[b+2]-p[a+2]
      const ex=p[c]-p[a],ey=p[c+1]-y,ez=p[c+2]-p[a+2]
      const across=max(1,ceil(max(Math.abs(dx),Math.abs(dy),Math.abs(dz))/pitch))
      const along=max(1,ceil(max(Math.abs(ex),Math.abs(ey),Math.abs(ez))/pitch))
      for(let i=0;i<=along;i++){
        const v=i/along,count=ceil((1-v)*across)
        for(let j=0;j<=count;j++){
          const u=count?j*(1-v)/count:0
          const col=floor((x+dx*u+ex*v)/pitch),row=floor((z+dz*u+ez*v)/pitch)
          const band=floor((y+dy*u+ey*v)/pitch)
          if(col<0||row<0||col>=side||row>=side||band<0||band>=76)continue
          const cell=band*slice+row*side+col
          grid[cell]=max(grid[cell],albedo)
          const probe=(row>>2)*size+(col>>2)
          tops[probe]=max(tops[probe],band+1)
        }
      }
    }
  })
  // Skip ray tracing in empty space a full gather radius beyond any peak.
  const reach=new Uint8Array(plane)
  for(let k=0;k<plane;k++){
    if(!tops[k])continue
    const x=k%size,z=floor(k/size)
    for(let row=max(0,z-7);row<=min(size-1,z+7);row++){
      for(let col=max(0,x-7);col<=min(size-1,x+7);col++){
        const near=row*size+col
        reach[near]=max(reach[near],tops[k]+27)
      }
    }
  }
  return {grid,reach}
}

function lampField(lamps,origin,grid){
  const light=new Float32Array(plane*levels)
  for(const [x,y,z] of lamps){
    const u=x-origin[0],v=z-origin[1]
    for(let k=0;k<levels;k++){
      const dy=elevation(k)-y
      if(Math.abs(dy)>8)continue
      for(let j=max(0,floor(v/2)-4);j<=min(size-1,floor(v/2)+4);j++){
        for(let i=max(0,floor(u/2)-4);i<=min(size-1,floor(u/2)+4);i++){
          const dx=2*i+1-u,dz=2*j+1-v
          const r2=dx*dx+dy*dy+dz*dz
          if(r2>=64)continue
          const metres=sqrt(r2)
          let energy=3.6*(1-r2/64)**2/(2.5+r2)
          for(let d=.67;d<metres-.41;d+=pitch){
            const t=d/metres
            const cell=floor((u+dx*t)*2)+side*floor((v+dz*t)*2)+slice*floor((y+dy*t)*2)
            if(grid[cell])energy*=.26
          }
          light[k*plane+j*size+i]+=energy
        }
      }
    }
  }
  return light
}

export function lakeTransfer(group,origin,lamps){
  const {grid,reach}=fill(group,origin)
  const direct=lampField(lamps,origin,grid)
  // A first hit stores reflected skylight. Revisit the same hit to gather
  // skylight and lamp energy from the surrounding surfaces a second time.
  function gather(previous){
    const out=new Uint8Array(plane*levels*4)
    for(let k=0;k<levels;k++){
      const y=elevation(k)+.06
      for(let i=0;i<plane;i++){
        const n=k*plane+i,offset=4*n
        if(reach[i]*pitch<y){
          out[offset]=255
          out[offset+3]=round(255*max(0,1-y/13))
          continue
        }
        const x=(i%size)*2+1,z=floor(i/size)*2+1
        let visible=0,bounce=0,water=0,amber=.26*direct[n]
        for(const [dx,dy,dz] of rays){
          for(let d=.68;d<13;d=d*1.21+.38){
            const h=y+dy*d
            if(h<0){
              water+=(-dy)*max(0,1-y/13)
              break
            }
            const col=floor((x+dx*d)*2),row=floor((z+dz*d)*2)
            if(col<0||row<0||col>=side||row>=side||h>=38)break
            const hit=grid[floor(2*h)*slice+row*side+col]
            if(!hit)continue
            const gain=hit/255/(1+.026*d*d)
            const index=nearestLevel(h)*plane+(row>>2)*size+(col>>2)
            const access=previous ? previous[4*index]/255 : 1
            const indirect=previous ? previous[4*index+1]/255 : 0
            bounce+=gain*(.32+.68*access+.67*indirect)
            amber+=gain*(direct[index]+(previous?previous[4*index+2]/255:0))*.06
            visible-=max(0,dy)*(.64+.36/(1+.021*d*d))
            break
          }
          visible+=max(0,dy)
        }
        out[offset]=round(255*max(0,min(1,visible/8)))
        out[offset+1]=round(255*min(1,bounce/21))
        out[offset+2]=round(255*min(1,amber))
        out[offset+3]=round(255*min(1,water/8))
      }
    }
    return out
  }
  return {size,levels,field:gather(gather(null))}
}
