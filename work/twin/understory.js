import * as T from 'three'
import {skyLight} from './firmament.js'

// Each stand keeps its world root and heading at all distances. The sparse
// mesh keeps every third spray. Fade the intervening twigs before switching.
function leafMaterial(world,air,reach) {
  return new T.ShaderMaterial({
    side:T.DoubleSide,alphaToCoverage:true,
    uniforms:{...world.assets.daylight,leaves:{value:world.assets.needles},time:world.time,reach},
    vertexShader:`
      ${skyLight}
      uniform float time,reach;
      attribute vec2 kind;
      varying vec3 lightLeaf,airTint;
      varying vec2 tile;
      varying float opacity;
      void main(){
        vec3 root=instanceMatrix[3].xyz;
        float r=distance(root,cameraPosition)/reach;
        float spray=step(0.,uv.x);
        float id=kind.x;
        float extra=step(1.5,abs(uv.x));
        tile=vec2(mod(id,2.),1.-step(2.,id))*.5+.005+.49*vec2(uv.x-2.*extra,uv.y);
        if(spray<.5)tile=vec2(-1.);
        float phase=kind.y+dot(root.xz,vec2(.117,.28));
        float swing=sin(1.43*time+phase)+.38*sin(2.62*time+phase*1.84);
        vec3 groundPoint=(instanceMatrix*vec4(position,1.)).xyz;
        groundPoint.xz+=vec2(.085,.029)*swing*position.y*(.4+spray*uv.y);
        vec3 offset=groundPoint-root;
        float d=distance(groundPoint,cameraPosition);
        vec3 ray=(groundPoint-cameraPosition)/max(.001,d);
        vec3 outgoingLight=vec3(0.);
        ${air}
        airTint=outgoingLight;
        float y=clamp(position.y,0.,1.);
        vec3 lightAxis=skyKey(normalize(vec3(-51.,25.,-25.)));
        float side=dot(normalize(offset+vec3(.01,0.,0.)),lightAxis);
        float fromBelow=max(0.,dot(lightAxis,ray));
        float sideLight=clamp(.68+.26*sin(phase)+.65*side+.33*fromBelow,.29,1.41);
        vec3 dye=id<.5?vec3(.175,.25,.105):id<1.5?vec3(.091,.183,.128):
                    id<2.5?vec3(1.11,.163,.034):vec3(1.27,.576,.081);
        lightLeaf=mix(vec3(.075,.045,.034),dye,spray)*sideLight*
          (.27+1.22*y*y)*exp(-optical)*ambientSky();
        opacity=(1.-smoothstep(86.,135.,r))*smoothstep(.45,2.2,d);
        opacity*=1.-extra*smoothstep(25.,43.,r);
        gl_Position=projectionMatrix*viewMatrix*vec4(groundPoint,1.);
      }`,
    fragmentShader:`
      uniform sampler2D leaves;
      varying vec3 lightLeaf,airTint;
      varying vec2 tile;
      varying float opacity;
      void main(){
        vec4 sampleLeaf=texture2D(leaves,tile);
        if(tile.x<0.)sampleLeaf=vec4(1.);
        float a=sampleLeaf.a*opacity;
        if(a<.135)discard;
        gl_FragColor=vec4(airTint+lightLeaf*sampleLeaf.r/max(.48,sampleLeaf.a),smoothstep(.12,.59,a));
        #include <colorspace_fragment>
      }`
  })
}

function rows(world,template,capacity,material) {
  function read(Type,[start,count]){
    return new Type(world.buffer,start,count)
  }
  const positions=new T.BufferAttribute(read(Float32Array,template.points),3)
  const uv=new T.BufferAttribute(read(Int8Array,template.uv),2)
  const lod=new T.LOD()
  // One instance stream for each active level, shared across the whole slope.
  lod.autoUpdate=false
  for(const [level,distance] of [['fine',0],['coarse',46]]){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',positions)
    geometry.setAttribute('uv',uv)
    geometry.setIndex(new T.BufferAttribute(read(Uint16Array,template[level]),1))
    geometry.setAttribute('kind',new T.InstancedBufferAttribute(new Float32Array(capacity*2),2))
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    mesh.renderOrder=2
    mesh.frustumCulled=false
    lod.addLevel(mesh,distance)
  }
  world.scene.add(lod)
  return lod
}

export function understory(world,air,reach,data){
  // Query only bins meeting the moving detail circle. Reuse the typed buffers
  // between updates, including when a different quality setting is selected.
  const cells=new Map(),width=144
  let largest=0
  const key=(x,z)=>x+z*2048
  for(let i=0;i<data.length;i+=4){
    const u=Math.floor((data[i]-32768)*.5/width)
    const v=Math.floor((data[i+2]-32768)*.5/width)
    const id=key(u,v)
    if(!cells.has(id))cells.set(id,[])
    const cell=cells.get(id)
    cell.push(i)
    largest=Math.max(largest,cell.length)
  }
  const material=leafMaterial(world,air,reach)
  const groups=world.terrain.templates.map(p=>rows(world,p,largest*9,material))
  const meshes=groups.flatMap(lod=>lod.children)
  const model=new T.Matrix4(),last=new T.Vector3(Infinity,0,0)
  const scale=new T.Vector3(),frustum=new T.Frustum(),view=new T.Matrix4()
  const sphere=new T.Sphere(),heading=new T.Quaternion()
  let previous,aspect,fov
  world.updateForest=camera=>{
    const eye=camera.position
    const quality=world.profile.detail
    if(previous===quality && last.distanceToSquared(eye)<2.25 && aspect===camera.aspect &&
      fov===camera.fov && Math.abs(heading.dot(camera.quaternion))>.9994)return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    heading.copy(camera.quaternion)
    aspect=camera.aspect
    fov=camera.fov
    previous=quality
    last.copy(eye)
    reach.value=quality
    const range=138*quality
    for(const m of meshes)m.count=0
    const u=Math.floor(eye.x/width),v=Math.floor(eye.z/width)
    for(let x=u-1;x<=u+1;x++)for(let z=v-1;z<=v+1;z++){
      const cell=cells.get(key(x,z))
      if(!cell)continue
      for(const i of cell){
        const px=(data[i]-32768)*.5,py=data[i+1]*.1,pz=(data[i+2]-32768)*.5
        const d2=(eye.x-px)**2+(eye.y-py)**2+(eye.z-pz)**2
        if(d2>range*range)continue
        const code=data[i+3],color=(code>>8)&3
        const phase=(code>>10)*Math.PI/32
        const height=(code&255)*.1
        const distance=Math.sqrt(d2)
        sphere.center.set(px,py+.46*height,pz)
        sphere.radius=height*.94+2+distance*.093
        if(!frustum.intersectsSphere(sphere))continue
        const mesh=groups[color===0?0:1].getObjectForDistance(distance/quality)
        model.makeRotationY(phase)
        const spread=height*(.96+.21*Math.sin(phase*7))
        model.scale(scale.set(spread,height,spread))
        model.setPosition(px,py-.15,pz)
        const index=mesh.count++
        mesh.setMatrixAt(index,model)
        const species=color===0?Number((code>>10)%3===0):color===1?3:2
        mesh.geometry.attributes.kind.setXY(index,species,phase)
      }
    }
    for(const mesh of meshes){
      if(!mesh.count)continue
      for(const field of [mesh.instanceMatrix,mesh.geometry.attributes.kind]){
        field.clearUpdateRanges()
        field.addUpdateRange(0,mesh.count*field.itemSize)
        field.needsUpdate=true
      }
    }
  }
}
