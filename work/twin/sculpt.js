import * as T from 'three'
import {clamp} from './ground.js'

const {sin, cos, PI}=Math
export const tau=PI*2
export const vec=(x,y,z)=>new T.Vector3(x,y,z)
export const rgb=hex=>new T.Color(hex)
export function seed(n) {
  return ()=> {
    n=(Math.imul(1664525,n)+1013904223)>>>0
    return n/4294967296
  }
}

// A pine can span bark, needles, and several separate snow surfaces.
// Encode the same bend in metres for each layer. Zero is untagged, one
// is an anchored root. The packed byte covers up to half a metre.
export function plantFlex(surfaces,base,height,reach){
  const offsets=surfaces.map(surface=>surface.positions.length)
  return ()=>surfaces.forEach((surface,index)=>{
    const weights=surface.flex??=[]
    for(let j=offsets[index];j<surface.positions.length;j+=3){
      const f=clamp((surface.positions[j+1]-base)/height,0,1)
      weights[j/3]=1+Math.round(508*reach*f*f*(3-2*f))
    }
  })
}

// One indexed buffer per surface. All random detail is made at build time.
export class Surface {
  constructor(name){
    this.name=name
    this.positions=[]
    this.uv=[]
    this.colors=[]
    this.indices=[]
  }
  point(x,y,z,c,u=0,v=0){
    this.positions.push(x,y,z)
    this.colors.push(c.r,c.g,c.b)
    this.uv.push(u,v)
    return this.positions.length/3-1
  }
  quad(a,b,c,d){
    this.indices.push(a,b,c,a,c,d)
  }
  face(points,c,u=1,v=1){
    const a=this.point(...points[0],c,0,0)
    this.point(...points[1],c,u,0)
    this.point(...points[2],c,u,v)
    this.point(...points[3],c,0,v)
    this.quad(a,a+1,a+2,a+3)
  }
  box(x,y,z,w,h,d,color,yaw=0){
    const pt=(a,b,c)=>[x+(a*w*cos(yaw)+c*d*sin(yaw))*.5,y+b*h*.5,z+(c*d*cos(yaw)-a*w*sin(yaw))*.5]
    const a=pt(-1,1,1),b=pt(1,1,1),c=pt(1,1,-1),e=pt(-1,1,-1)
    const f=pt(-1,-1,1),g=pt(1,-1,1),i=pt(1,-1,-1),j=pt(-1,-1,-1)
    this.face([a,b,c,e],color,w,d)
    this.face([f,g,b,a],color,w,h)
    this.face([g,i,c,b],color,d,h)
    this.face([i,j,e,c],color,w,h)
    this.face([j,f,a,e],color,d,h)
    this.face([j,i,g,f],color,w,d)
  }
  // A card rotates in all three axes, so foliage still has volume from above.
  card(p,w,h,yaw,tilt,roll,c){
    const flat=vec(cos(yaw),0,-sin(yaw))
    const up=vec(sin(yaw)*sin(tilt),cos(tilt),cos(yaw)*sin(tilt))
    const across=flat.clone().multiplyScalar(cos(roll)).addScaledVector(up,sin(roll)).multiplyScalar(w*.5)
    const vertical=up.multiplyScalar(cos(roll)).addScaledVector(flat,-sin(roll)).multiplyScalar(h*.5)
    const corner=(i,j)=>p.clone().addScaledVector(across,i).addScaledVector(vertical,j).toArray()
    this.face([corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)],c)
  }
  tube(path,radii,c,sides=7,snow=false){
    let side=vec(0,0,1),length=0,prev
    for(let i=0;i<path.length;i++){
      const p=path[i]
      const along=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      if(Math.abs(along.dot(side))>.998)side=vec(1,0,0)
      const up=along.clone().cross(side).normalize()
      side=up.clone().cross(along).normalize()
      if(i)length+=p.distanceTo(path[i-1])
      const start=this.positions.length/3
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau
        const n=side.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a))
        const r=radii[i]*(1+.083*sin(3*a+.7*i)+.055*sin(5*a))
        const tint=snow && n.y>.52 ? rgb(0xe8edfa) : c.clone().multiplyScalar(.78+.18*sin(j*3.84)+.1*n.y)
        const index=this.point(p.x+n.x*r,p.y+n.y*r,p.z+n.z*r,tint,j/sides*.9,length*.42)
        if(i && j)this.quad(prev+j-1,prev+j,index,index-1)
      }
      prev=start
    }
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    if(this.flex){
      const flex=new Uint8Array(this.positions.length/3)
      flex.set(this.flex)
      g.setAttribute('flex',new T.BufferAttribute(flex,1))
    }
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
  mesh(group,instances=0){
    if(!this.indices.length)return
    const g=this.geometry()
    const material=new T.MeshLambertMaterial({vertexColors:true})
    const mesh=instances?new T.InstancedMesh(g,material,instances):new T.Mesh(g,material)
    mesh.name=this.name
    group.add(mesh)
    return mesh
  }
}

// Procedurally built boats use the same local vertex data on every visit.
// Keep the template off the scene. Only the per-visit copy acquires GPU
// resources, draw ranges and disposal listeners.
export function geometryTemplate(make){
  let template
  return ()=>{
    template??=make()
    return template.clone()
  }
}

export function grid(batch,nx,nz,x0,x1,z0,z1,height,color,tile){
  for(let k=0;k<=nz;k++){
    for(let j=0;j<=nx;j++){
      const x=x0+(x1-x0)*j/nx,z=z0+(z1-z0)*k/nz
      const y=height(x,z)
      const p=batch.point(x,y,z,color(x,y,z),x/tile,z/tile)
      if(j && k)batch.quad(p-nx-2,p-1,p,p-nx-1)
    }
  }
}

export function rock(batch,rng,x,y,z,w,h,d,base,snow=false,detail=8){
  const shift=rng()*.85-.425
  const offset=rng()*tau
  const levels=detail>8 ? 7 : 4
  const flutes=Array.from({length:detail},()=>.85+rng()*.27)
  for(let k=0;k<=levels;k++){
    const b=(k/levels-.5)*PI
    for(let j=0;j<=detail;j++){
      const a=j/detail*tau
      const f=flutes[j%detail]*(1+.07*sin(7*a+3*b+offset))
      const r=f*Math.pow(Math.max(0,cos(b)),.61)
      const px=r*cos(a)+shift*sin(b)
      const pz=r*sin(a)
      const py=Math.sign(b)*Math.pow(Math.abs(sin(b)),.65)+.16*px+.06*pz
      const c=snow && py>.52+.13*sin(a*2+offset) ? rgb(0xe1ecfc) : base.clone().multiplyScalar(clamp(.78+.33*py+.11*sin(a*3),.23,1.32))
      const p=batch.point(x+px*w,y+py*h,z+pz*d,c,(j/detail)*w*2.5,(py+1)*h*.52)
      if(k && j)batch.quad(p-detail-2,p-1,p,p-detail-1)
    }
  }
}

// A raised tile roof, eight swept eaves, a painted inner frame and a bead finial.
export function pavilion(stone,timber,roof,at,scale,snow){
  const {x,y,z}=at
  const leg=rgb(0x76281f),gold=rgb(0xc29258),slate=rgb(0x343b42)
  const n=8
  const p=(j,r,h)=>vec(x+cos(j*tau/n)*r*scale,y+h*scale,z+sin(j*tau/n)*r*scale)
  for(let j=0;j<n;j++){
    const beam=(a,b,r,c)=>timber.tube([a,b],[r*scale,r*scale],c,8)
    beam(p(j,1.74,0),p(j,1.74,2.86),.105,leg)
    beam(p(j,1.74,.04),p(j,1.74,.37),.154,slate)
    for(const h of [.84,2.51,2.81])if(h>2||j%2===0)beam(p(j,1.74,h),p(j+1,1.74,h),.088,h>2?leg:gold)
    for(let k=0;k<=9;k++){
      const t=k/9
      const line=[]
      for(let m=0;m<=6;m++){
        const f=m/6
        const lift=.54*Math.pow(Math.abs(2*t-1),3)*f**3
        const r=.018+f*2.72
        const height=2.92+1.82*(1-f)**2.7+lift
        const pt=p(j,r,height).lerp(p(j+1,r,height),t)
        line.push(pt)
        const c=snow?rgb(0xc0cdda):slate
        const id=roof.point(pt.x,pt.y,pt.z,c.clone().multiplyScalar(k%2?.77:1.07),t,f)
        if(k && m)roof.quad(id-8,id-1,id,id-7)
      }
      roof.tube(line,[.021,.035,.039,.05,.06,.067,.071].map(r=>scale*r*(k===0?1.65:.47)),slate,5)
    }
    const u=p(j,2.59,3.28),v=p(j,2.59,2.93)
    beam(u,v,.023,gold)
    beam(v,p(j,2.59,2.65),.085,leg)
  }
  stone.box(x,y+.033*scale,z,4.25*scale,.29*scale,4.25*scale,rgb(0x999fa5))
  timber.tube([p(0,0,4.64),p(0,0,4.87),p(0,0,5.15)],[.12*scale,.17*scale,.01*scale],gold,12)
}
