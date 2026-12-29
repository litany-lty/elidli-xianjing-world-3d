// Match each world-space sample to the closest measured coordinate.
// Sample density changes between the paths and the far ridges.
function shifted(axis,offset){
  let next=0
  return Uint32Array.from(axis,value=>{
    const target=value+offset
    while(next+1<axis.length && axis[next]+axis[next+1]<2*target)next++
    return next
  })
}

// Bake shelter from the surrounding land and visibility of the west sun.
// Two bytes per height sample, independent of camera or shadow-map size.
export function terrainLight({xs,zs},heights,woodland){
  const cols=xs.length,rows=zs.length
  const result=new Uint8Array(2*heights.length)
  const horizon=new Float32Array(heights.length)
  const shelter=new Float32Array(heights.length)
  const bearings=8
  for(let ray=0;ray<bearings;ray++){
    const angle=Math.atan2(-25,-51)+ray*Math.PI/4
    horizon.fill(0)
    for(const distance of [3,7,16,36,82,185,425,975,2240]){
      const sx=shifted(xs,distance*Math.cos(angle))
      const sz=shifted(zs,distance*Math.sin(angle))
      const dx2=xs.map((x,i)=>(xs[sx[i]]-x)**2)
      for(let j=0;j<rows;j++){
        const dz2=(zs[sz[j]]-zs[j])**2
        const row=j*cols,other=sz[j]*cols
        for(let i=0;i<cols;i++){
          const k=row+i
          const height=(heights[other+sx[i]]-heights[k])*.05-.34
          if(height<=0)continue
          const slope=height/Math.sqrt(.01+dx2[i]+dz2)
          horizon[k]=Math.max(slope,horizon[k])
        }
      }
    }
    for(let i=0;i<horizon.length;i++){
      const angle=horizon[i]
      shelter[i]+=angle/Math.sqrt(1+angle*angle)
      if(!ray){
        const lit=Math.min(1,Math.max(0,(.58-angle)/.27))
        result[2*i+1]=Math.round(255*lit*lit*(3-2*lit))
      }
    }
  }
  for(let i=0;i<shelter.length;i++){
    result[2*i]=Math.round(255*(1-shelter[i]/bearings))
  }
  if(woodland)shadeGroves(xs,zs,woodland,result)
  return result
}

// Project the crown along the same west light as the rocks. Preserve
// their horizon in both channels, even where several stands intersect.
function shadeGroves(xs,zs,woodland,light){
  function begin(axis,v){
    let lo=0,hi=axis.length
    while(lo<hi){
      const m=(lo+hi)>>1
      if(axis[m]<v)lo=m+1
      else hi=m
    }
    return lo
  }
  const shade=new Float32Array(light.length/2)
  for(let k=0;k<woodland.length;k+=4){
    const x=(woodland[k]-32768)*.5,z=(woodland[k+2]-32768)*.5
    const size=(woodland[k+3]&255)*.1
    const west=begin(xs,x-size)
    for(let j=begin(zs,z-size);j<zs.length && zs[j]<z+size;j++){
      for(let i=west;i<xs.length && xs[i]<x+1.38*size;i++){
        const u=(xs[i]-x)/size,v=(zs[j]-z)/size
        const along=.898*u+.44*v,across=.898*v-.44*u
        const edge=1-(along-.29)**2-2.31*across**2
        if(edge<=0)continue
        const p=j*xs.length+i
        shade[p]=Math.max(shade[p],edge*edge)
      }
    }
  }
  for(let k=0;k<shade.length;k++){
    light[2*k]=Math.round(light[2*k]*(1-.43*shade[k]))
    light[2*k+1]=Math.round(light[2*k+1]*(1-.88*shade[k]))
  }
}

// A build-time visibility bake. Each bit is a 16 cm cell. Only static solids
// enter this field; moving foliage and individual flakes retain their own lighting.
const solids=new Set(['timber','plaster','roof','slate','steps','bridge','stones','granite','snowWalk'])
const spacing=.16
const directions=Array.from({length:24},(_,index)=>{
  const y=(index+.5)/12-1
  const angle=index*2.39996323
  const slice=Math.sqrt(1-y*y)
  return [slice*Math.cos(angle),y,slice*Math.sin(angle)]
})

// Two lobes of first-hit diffuse transfer are retained on the winter
// lake. Keep energy in the baked field separate from the runtime sky
// and lamp intensity, so a cloud crossing the court can change the fill.
function reflectance(name,colour,a,b,c,up){
  const r=(colour[a]+colour[b]+colour[c])/3
  const g=(colour[a+1]+colour[b+1]+colour[c+1])/3
  const blue=(colour[a+2]+colour[b+2]+colour[c+2])/3
  const light=Math.min(1,.27+.73*up)
  const plaster=name==='plaster'
  const powder=name==='snowWalk'||name==='bridge'&&blue>.46||name==='roof'&&up>.69
  const pale=powder?.94:plaster?.59:Math.min(.63,.36*g+.29*blue)
  const ochre=name==='timber'?.16+1.17*r+.34*Math.max(0,r-g):Math.max(0,r-blue)*.79
  return (Math.round(15*pale*light)<<4)|Math.min(15,Math.round(15*ochre*(.66+.34*light)))
}

function indexSolids(parts,transfer,lamps,site){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(const {geometry} of parts){
    geometry.computeBoundingBox()
    const box=geometry.boundingBox
    for(let i=0;i<3;i++){
      min[i]=Math.min(min[i],box.min.getComponent(i))
      max[i]=Math.max(max[i],box.max.getComponent(i))
    }
  }
  // Keep Huashan's original 16 cm lattice anchored when an outlying
  // summit rock is replaced. Re-snapping it shifts shade at distant gates.
  if(site==='hua')min[0]=Math.min(min[0],-461.8016357421875)
  const [width,height,depth]=max.map((v,i)=>Math.ceil((v-min[i])/spacing)+2)
  // A peak and its foothills can be ten kilometres apart. Allocate only
  // the 32³ bricks touched by architecture, rocks or steps.
  const cols=Math.ceil(width/32),rows=Math.ceil(depth/32)
  const field=new Map()
  function key(x,y,z){
    return ((y>>>5)*rows+(z>>>5))*cols+(x>>>5)
  }
  let pigment=0
  function stamp(x,y,z){
    const id=key(x,y,z)
    let tile=field.get(id)
    if(!tile){
      tile=new Uint32Array(1024)
      if(transfer)tile.energy=new Uint8Array(32*32*32)
      field.set(id,tile)
    }
    const row=(z&31)*32+(x&31)
    tile[row]|=1<<(y&31)
    if(transfer){
      const offset=32*row+(y&31),previous=tile.energy[offset]
      tile.energy[offset]=Math.max(previous&240,pigment&240)|Math.max(previous&15,pigment&15)
    }
  }
  // Scan along each side and across the interior. This also marks the thin
  // fascia boards and overhanging roof tiles above otherwise open galleries.
  for(const {name,geometry} of parts){
    const p=geometry.attributes.position.array
    const colour=geometry.attributes.color.array
    const index=geometry.index.array
    for(let i=0;i<index.length;i+=3){
      const a=3*index[i],b=3*index[i+1],c=3*index[i+2]
      const x=(p[a]-min[0])/spacing,y=(p[a+1]-min[1])/spacing,z=(p[a+2]-min[2])/spacing
      const dx=(p[b]-p[a])/spacing,dy=(p[b+1]-p[a+1])/spacing,dz=(p[b+2]-p[a+2])/spacing
      const ex=(p[c]-p[a])/spacing,ey=(p[c+1]-p[a+1])/spacing,ez=(p[c+2]-p[a+2])/spacing
      if(transfer){
        const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex
        const up=Math.abs(ny)/Math.max(.0001,Math.sqrt(nx*nx+ny*ny+nz*nz))
        pigment=reflectance(name,colour,a,b,c,up)
      }
      const across=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))))
      const along=Math.max(1,Math.ceil(Math.max(Math.abs(ex),Math.abs(ey),Math.abs(ez))))
      for(let j=0;j<=along;j++){
        const v=j/along,span=Math.ceil(across*(1-v))
        for(let k=0;k<=span;k++){
          const u=span?(1-v)*k/span:0
          stamp(Math.round(x+dx*u+ex*v),Math.round(y+dy*u+ey*v),Math.round(z+dz*u+ez*v))
        }
      }
    }
  }
  function occupied(x,y,z){
    if(x<0||x>=width||z<0||z>=depth||y<0||y>=height)return false
    const tile=field.get(key(x,y,z))
    const row=(z&31)*32+(x&31)
    if(!tile || !(tile[row] & (1<<(y&31))))return 0
    if(!transfer)return 256
    const cell=32*row+(y&31)
    return 256+tile.energy[cell]+((tile.lit?.[cell]??0)<<9)
  }
  // Project a lantern at three points across the paper. Ignore the
  // emitter's own frame and begin beyond the receiver's 16 cm voxel.
  function lampAccess(x,y,z,lamp){
    const dx=lamp[0]-x,dy=lamp[1]-y,dz=lamp[2]-z
    const range=Math.hypot(dx,dy,dz)
    if(range<4.3)return 1
    const horizontal=Math.hypot(dx,dz)||1
    const steps=Math.ceil(range)
    let light=0
    for(let i=-1;i<=1;i++){
      const u=(dx-i*1.31*dz/horizontal)/steps
      const v=(dy+(i===0?1.25:-.68))/steps
      const w=(dz+i*1.31*dx/horizontal)/steps
      let open=true
      for(let k=1.61;k<steps-2.92;k+=.86){
        if(occupied(Math.round(x+u*k),Math.round(y+v*k),Math.round(z+w*k))){
          open=false
          break
        }
      }
      if(open)light++
    }
    return light/3
  }

  // Store the incident power only where the lantern can reach solid
  // material. The same first-hit rays used for the sky can now gather
  // reflected light from wood, snow and stone even on a shadowed wall.
  const emitters=transfer?lamps.map(p=>p.map((v,i)=>(v-min[i])/spacing)):[]
  for(const point of emitters){
    const [cx,cy,cz]=point
    const radius=Math.ceil(5.3/spacing)
    for(let z=Math.max(0,Math.floor(cz)-radius);z<=Math.min(depth-1,cz+radius);z++){
      for(let x=Math.max(0,Math.floor(cx)-radius);x<=Math.min(width-1,cx+radius);x++){
        const planar=(x-cx)**2+(z-cz)**2
        if(planar>=radius*radius)continue
        const span=Math.sqrt(radius*radius-planar)
        for(let y=Math.max(0,Math.ceil(cy-span));y<=Math.min(height-1,cy+span);y++){
          if(!occupied(x,y,z))continue
          const r2=spacing*spacing*(planar+(y-cy)**2)
          if(r2>=28)continue
          const irradiance=(1-r2/28)*lampAccess(x,y,z,point)/(.79+r2)
          if(irradiance<.002)continue
          const tile=field.get(key(x,y,z))
          tile.lit??=new Uint8Array(32**3)
          const at=((z&31)*32+(x&31))*32+(y&31)
          tile.lit[at]=Math.min(255,tile.lit[at]+Math.round(255*irradiance))
        }
      }
    }
  }

  return function visibility(x,y,z,nx,ny,nz,light,offset){
    const px=(x-min[0])/spacing+nx*.93
    const py=(y-min[1])/spacing+ny*.93
    const pz=(z-min[2])/spacing+nz*.93
    let exposure=0,total=0,sky=0,wood=0,returnGlow=0
    for(let j=0;j<directions.length;j++){
      const [dx,dy,dz]=directions[j]
      const facing=dx*nx+dy*ny+dz*nz
      if(facing<=.02)continue
      const weight=(1+.59*dy)*facing
      total+=weight
      let transmission=1
      for(let d=1.2;d<20;d+=1.04){
        const hit=occupied(Math.round(px+dx*d),Math.round(py+dy*d),Math.round(pz+dz*d))
        if(hit){
          transmission=.028*d
          if(transfer){
            const indirect=facing/(1+.008*d*d)
            sky+=indirect*((hit>>4)&15)
            wood+=indirect*(hit&15)
            if(hit>=512){
              const reflect=.082+.034*((hit>>4)&15)+.029*(hit&15)
              returnGlow+=indirect*reflect*(hit>>9)/(6*255)
            }
          }
          break
        }
      }
      exposure+=weight*transmission
    }
    if(transfer){
      // Equal-area directions integrate to six cosine-weighted samples.
      // Store seven bits of transfer and allow runs of similar voxels.
      light[offset+2]=Math.min(126,Math.round(126*sky/90))
      light[offset+3]=Math.min(126,Math.round(126*wood/90))
    }
    let bounce=returnGlow
    for(let j=0;j<lamps.length;j++){
      const point=lamps[j],dx=point[0]-x,dy=point[1]-y,dz=point[2]-z
      const r2=dx*dx+dy*dy+dz*dz
      if(r2>28)continue
      const facing=(dx*nx+dy*ny+dz*nz)/Math.sqrt(.04+r2)
      const direct=(.23+.77*Math.max(0,facing))*(1-r2/28)/(.79+r2)
      bounce+=transfer?direct*(.052+.948*lampAccess(px,py,pz,emitters[j])):direct
    }
    light[offset]=Math.round(255*(total?exposure/total:1))
    light[offset+1]=Math.round(255*Math.min(1,bounce))
  }
}

export function bakeLight(group,settings){
  const transfer=Boolean(settings.expanded || settings.site==='heng')
  const parts=[]
  // The two rails, the stone barrel and its snow are nested in the
  // bridge's group. These use the same world coordinates as the banks.
  group.traverse(mesh=>{
    if(!transfer && mesh.parent!==group)return
    if(mesh.isMesh && solids.has(mesh.name) && !mesh.isInstancedMesh && !mesh.userData.crags)parts.push(mesh)
  })
  const stride=transfer?4:2
  const lamps=[...(settings.lamps||[]),...(settings.inletLamps||[])]
  const visibility=indexSolids(parts,transfer,lamps,settings.site)
  const maps=new Map()
  for(const mesh of parts){
    const {position,normal}=mesh.geometry.attributes
    const light=new Uint8Array(stride*position.count)
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i)
      visibility(x,y,z,nx,ny,nz,light,i*stride)
    }
    maps.set(mesh,light)
  }
  return maps
}
