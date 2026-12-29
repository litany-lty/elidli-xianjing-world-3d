import * as T from 'three'

// Tile in the rest frame of the head, shared by every camera and both
// index ranges. Two slopes, relief and colour variation fit in one read.
export function skinGrain(){
  const size=256, mask=size-1
  const bump=new Float32Array(size*size)
  const tint=new Float32Array(size*size)
  let seed=47279
  function random(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  function patch(data,x,y,radius,amount){
    const reach=Math.ceil(2.2*radius)
    const left=Math.floor(x)-reach,top=Math.floor(y)-reach
    for(let j=top;j<=top+2*reach;j++){
      const dy=(j-y)/radius
      for(let i=left;i<=left+2*reach;i++){
        const dx=(i-x)/radius
        const falloff=Math.max(0,1-.24*(dx*dx+dy*dy))
        data[(j&mask)*size+(i&mask)]+=amount*falloff*falloff
      }
    }
  }
  for(let i=0;i<bump.length;i++)bump[i]=(random()-.5)*.26
  for(let i=0;i<3300;i++)patch(bump,random()*size,random()*size,.53+.62*random(),-.31-.62*random())
  for(let i=0;i<520;i++)patch(tint,random()*size,random()*size,1.2+6*random(),random()-.5)
  for(let i=0;i<47;i++)patch(tint,random()*size,random()*size,8+12*random(),.6*(random()-.5))
  const pixels=new Uint8ClampedArray(size*size*4)
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const i=y*size+x
      const dx=bump[y*size+((x+1)&mask)]-bump[y*size+((x-1)&mask)]
      const dy=bump[((y+1)&mask)*size+x]-bump[((y-1)&mask)*size+x]
      pixels[i*4]=128+98*dx
      pixels[i*4+1]=128+98*dy
      pixels[i*4+2]=128+112*(bump[i]+.11)
      pixels[i*4+3]=128+113*tint[i]
    }
  }
  const tile=new T.DataTexture(new Uint8Array(pixels.buffer),size,size)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.generateMipmaps=true
  tile.minFilter=T.LinearMipmapLinearFilter
  tile.magFilter=T.LinearFilter
  tile.needsUpdate=true
  return tile
}

// Surface relief in the ear's rest frame. Each rail follows one fold,
// with knots in millimetres (back, down, half-width, signed height).
// Keep the two ears independent: the fork, bowl and rim are asymmetric.
const towardRight=[
  // Outer roll and the narrow groove inside it.
  [[10,1,2,.04],[20,0,2.4,.48],[26,4,2.7,.36],[27,12,2.4,.06],
   [26,19,2.2,.08],[22,27,2.1,.45],[15,32,2.6,.35],[8,36,3,.09]],
  [[12,3,1.6,-.24],[19,2.3,1.26,-.19],[22.7,5.6,1.47,-.22],
   [24.1,13,1.2,-.4],[23.7,18,1.45,-.45],[21,25.6,1.45,-.36],[14,30,2,-.16],[10,31,2,0]],
  // The upper fork, antihelix, and return over the fleshy lobe.
  [[8,6,1,.01],[13,5.6,1.8,.26],[18.8,6.85,2.05,.46],[21.1,12.8,1.72,.92],
   [21.,18,1.76,.93],[19.,22.5,1.84,.84],[15.9,25.9,1.6,.74],[10.8,27,1.54,.96],
   [8.7,28.6,1.8,.72],[6,31,1.8,.28],[3,31.4,2,.02]],
  [[20,16,2,.08],[17.8,13.9,1.48,.38],[15.,11,1.2,.27],[14.,8,1,0]],
  [[8.5,5,1.4,0],[9.4,8.2,1.74,-.8],[12.4,10.4,1.62,-.94],[14.7,12.3,1.45,-.76],
   [16.,14.6,1.31,-.58],[17.,18.,1,0]],
  // The root crosses the concha, short of the canal.
  [[4.4,11.9,2,.03],[7.6,12.6,1.4,.51],[11.2,14.8,1.25,.68],[15.9,17.4,1.43,.42],[17.7,19,1,.01]],
  [[9,16,1.7,-.12],[11.3,18.7,3.5,-.09],[13.2,21,3.9,-.11],[11,24.5,2.5,-.12],[10,25,2,-.05]],
  [[.2,14,2,.02],[3.1,16.3,2.2,.38],[2.9,19.5,1.9,.34],[1.5,23.9,2.5,.1]],
  [[4.8,14.4,1,.01],[5.4,17.4,1.4,-.37],[5.,19.6,1.04,-.52],[4.,21.2,1.25,-.19],[3.,22.,1.,0]],
  [[1.,26.,1.,0],[4.4,27.6,1.2,-.33],[8.,26.,.84,-.2],[10.,25.7,1.,0]]
]
const towardLeft=[
  [[10,0,2,.05],[16,.2,2.75,.54],[20,4,2.7,.92],[22,9,2.65,.95],
   [22.9,16,2.3,.68],[21.4,23.8,2.2,.58],[17.7,30,2.4,.44],[11,35,2.6,.34],[6,37,3,.05]],
  [[7,2,3,-.46],[13.7,2,2.5,-.58],[17,5.4,2.1,-.76],[18.7,9,1.75,-.82],
   [20,15.2,1.15,-.72],[19.9,21,1.12,-.55],[16.8,27.5,1.33,-.47],[11,32,2.3,-.11],[7,33,2,0]],
  [[8,4,1,.02],[12,6,2.1,.05],[15.7,10.8,2.2,.14],[17.2,15,2.1,.58],
   [17.65,20,1.7,.84],[16.8,24.6,1.54,.61],[13.2,27.9,1.58,.53],[10,28.6,1.62,.61],[6,31.7,1.9,.17],[4,33,2,0]],
  [[2,5,1,0],[5.8,7.7,1.38,-.91],[8.2,10.5,1.53,-1.16],[11.4,12.1,1.62,-1.24],
   [13.6,14.3,1.83,-.92],[14.9,16.7,1.41,-.61],[14,20,1.5,0]],
  [[5,16,1.4,.02],[8,14.3,1.55,.34],[10.9,15.6,1.55,.42],[13,17.4,1.35,.21],[14,19,1,.01]],
  [[7.2,17.7,1.7,-.18],[10.1,18.9,3.35,-.65],[13.6,20.7,3.68,-.87],
   [14,24,3.05,-.85],[13.7,26.3,1.94,-.91],[11,26.7,1.4,-.05]],
  [[-1,15,2,.02],[1.7,17,2,.34],[2.1,20,2.15,.56],[1,23,2,.25],[0,26,2,0]],
  [[3.2,17.6,.86,-.15],[4.8,18.2,1.03,-.37],[7.8,18,1.,-.24],[10.1,18.8,.95,.0]]
]

// Sweep each rail independently. Envelopes keep the height independent
// of knot density. Bake once and prefilter slopes and visibility together.
export function auricleRelief(){
  const density=3, width=96*density, height=64*density
  const relief=new Float32Array(width*height)
  const envelope=new Float32Array(width*height)
  function sweep(knots,offset){
    envelope.fill(0)
    const path=new T.CatmullRomCurve3(knots.map(([x,y,w])=>new T.Vector3(x,y,w)),false,'catmullrom')
    const profile=new T.CatmullRomCurve3(knots.map(k=>new T.Vector3(k[3],0,0)),false,'catmullrom')
    const steps=Math.ceil(path.getLength()*density*2)
    const centre=new T.Vector3(),sampleHeight=new T.Vector3()
    for(let i=0;i<=steps;i++){
      const {x,y,z}=path.getPoint(i/steps,centre)
      const elevation=profile.getPoint(i/steps,sampleHeight).x
      const cx=(x+offset+9)*density-.5,cy=(y+12)*density-.5
      const reach=z*2*density
      const inv=1/(reach*reach)
      const left=Math.max(offset*density,Math.ceil(cx-reach))
      const right=Math.min((offset+48)*density-1,Math.floor(cx+reach))
      const bottom=Math.min(height-1,Math.floor(cy+reach))
      for(let row=Math.max(0,Math.ceil(cy-reach));row<=bottom;row++){
        const dy=row-cy
        for(let column=left;column<=right;column++){
          const dx=column-cx
          const weight=Math.max(0,1-(dx*dx+dy*dy)*inv)
          const sample=elevation*weight*weight*weight
          const p=row*width+column
          if(Math.abs(envelope[p])<Math.abs(sample))envelope[p]=sample
        }
      }
    }
    for(let i=0;i<relief.length;i++)relief[i]+=envelope[i]
  }
  for(const rail of towardRight)sweep(rail,0)
  for(const rail of towardLeft)sweep(rail,48)
  const rgba=new Uint8ClampedArray(width*height*4)
  for(let i=0;i<relief.length;i++){
    const dx=(relief[i+1]||0)-(relief[i-1]||0)
    const dy=(relief[i+width]||0)-(relief[i-width]||0)
    rgba[4*i]=128+100*density*dx
    rgba[4*i+1]=128+100*density*dy
    rgba[4*i+2]=208*relief[i]
    rgba[4*i+3]=-195*relief[i]
  }
  const field=new T.DataTexture(new Uint8Array(rgba.buffer),width,height)
  field.generateMipmaps=true
  field.minFilter=T.LinearMipmapLinearFilter
  field.magFilter=T.LinearFilter
  field.needsUpdate=true
  return field
}

// Reconstruct the direction change of the eyelid, retaining the authored
// normals at rest. Indices for near and far share some vertices. Use the
// denser surface for those, and keep the separate lash and tear bindings.
export function closedLidNormals(geometry,unit){
  const {position,detail,normal}=geometry.attributes
  const index=geometry.index.array
  const before=new Float32Array(position.count*3)
  const after=new Float32Array(position.count*3)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  function sumTriangle(i,j,k,out,lid){
    a.fromBufferAttribute(position,i)
    b.fromBufferAttribute(position,j)
    c.fromBufferAttribute(position,k)
    if(lid){
      a.y+=unit*detail.getX(i)
      b.y+=unit*detail.getX(j)
      c.y+=unit*detail.getX(k)
      a.z-=unit*detail.getY(i)
      b.z-=unit*detail.getY(j)
      c.z-=unit*detail.getY(k)
    }
    b.sub(a).cross(c.sub(a))
    for(const v of [i,j,k]){
      out[3*v]+=b.x
      out[3*v+1]+=b.y
      out[3*v+2]+=b.z
    }
  }
  for(let f=0;f<index.length;f+=3){
    const i=index[f],j=index[f+1],k=index[f+2]
    if(detail.getZ(i)>=1 || detail.getZ(j)>=1 || detail.getZ(k)>=1)continue
    if(!detail.getX(i) && !detail.getX(j) && !detail.getX(k))continue
    sumTriangle(i,j,k,before,false)
    sumTriangle(i,j,k,after,true)
  }
  const closed=normal.clone()
  for(let i=0;i<normal.count;i++){
    if(!detail.getX(i) || detail.getZ(i)>=1)continue
    a.fromArray(before,3*i).normalize()
    b.fromArray(after,3*i).normalize()
    c.fromBufferAttribute(normal,i)
    // Ignore opposing faces inside the fold and limit heavily compressed edges.
    const weight=T.MathUtils.smoothstep(a.dot(c),.25,.88)*T.MathUtils.smoothstep(a.dot(b),.01,.64)
    c.addScaledVector(b.sub(a),weight).normalize()
    closed.setXYZ(i,c.x,c.y,c.z)
  }
  return closed
}
