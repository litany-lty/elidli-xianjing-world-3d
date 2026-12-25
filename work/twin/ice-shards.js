import * as T from 'three'
import {seed} from './sculpt.js'
import {skyLight} from './firmament.js'
import {cloudSheet} from './lake-wind.js'

// Local u runs along the ice lip. Positive d leads out into the lake.
export function frostPoint(u,d,y){
  return [-5.93+.8*d-.6*u,y,-190.14+.6*d+.8*u]
}

// Two offset fracture planes leave a broad blue core between their
// chipped edges. Corners are shared so a moving chip never splits open.
function brokenPlate(count){
  const shape=new T.BufferGeometry()
  const vertices=[],faces=[]
  const section=[[.86,-.51],[.92,.19],[.37,.81],[-.55,.84],[-.93,.12],[-.61,-.69],[.06,-.93]]
  const n=section.length
  for(const [z,width] of [[-.81,.71],[-.16,1.03],[.83,.63]]){
    for(const [x,y] of section){
      const cut=z+.173*x-.085*y
      vertices.push(width*x,width*y,cut)
    }
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    for(const base of [0,n]){
      const a=base+i,b=base+j
      faces.push(a,b,b+n,a,b+n,a+n)
    }
    if(i>0 && i<n-1)faces.push(0,j,i,2*n,2*n+i,2*n+j)
  }
  shape.setIndex(faces)
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const cleave=new T.InstancedBufferAttribute(new Float32Array(count),1)
  shape.setAttribute('cleave',cleave.setUsage(T.DynamicDrawUsage))
  return shape
}

function iceMaterial(world){
  return new T.ShaderMaterial({
    uniforms:{...world.assets.daylight,grains:{value:world.assets.noise}},
    vertexShader:`
      attribute float cleave;
      varying vec3 point,inside;
      void main(){
        vec3 p=position;
        float stepOff=dot(p,vec3(7.15,4.83,9.23));
        p.xy*=1.+.29*sin(cleave)*p.z+.117*cos(cleave*3.73+stepOff);
        p.z+=.164*sin(3.08*cleave+stepOff)+.147*cos(cleave)*p.y;
        inside=p+vec3(cleave*.74,cleave*.28,.0);
        point=(instanceMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      ${skyLight}
      ${cloudSheet}
      uniform sampler2D grains;
      varying vec3 point,inside;
      void main(){
        vec3 axis=normalize(cross(dFdx(point),dFdy(point)));
        if(point.y<.001)discard;
        vec3 eye=normalize(cameraPosition-point);
        vec3 key=skyKey(normalize(vec3(.294,.261,-.92)));
        vec3 reflected=reflect(-eye,axis);
        float shine=pow(max(.0,dot(key,reflected)),39.);
        float transmission=pow(max(.0,dot(-key,eye)),5.);
        float rim=pow(1.-clamp(dot(axis,eye),.0,1.),2.);
        vec2 bed=inside.xy+vec2(.42,-.27)*inside.z;
        float core=texture2D(grains,bed*vec2(.38,1.47)).r;
        float bubble=smoothstep(.53,.83,core);
        float fracture=texture2D(grains,vec2(1.41,2.13)*bed+.13*core).r;
        float vein=1.-smoothstep(.012,.062,abs(fracture-.59));
        float sky=smoothstep(-.76,.47,reflected.y);
        vec3 body=mix(vec3(.017,.062,.097),vec3(.211,.371,.54),sky);
        body+=vec3(.093,.167,.219)*bubble+vec3(.073,.122,.16)*rim;
        body+=vec3(.262,.306,.34)*smoothstep(.53,.93,axis.y+core-.43);
        body+=vec3(.093,.141,.171)*vein*(.37+.63*bubble);
        vec3 sun=orbit.w<0.?vec3(1.,.85,.64):beamTint;
        vec3 ice=ambientSky()*body+sun*(1.-cloudShade(grains,point))*
          (1.19*shine+.16*transmission*(.38+rim)+.11*max(.0,dot(axis,key)));
        float wet=1.-smoothstep(.0,.086,point.y);
        ice*=mix(vec3(1.),vec3(.31,.47,.53),wet);
        ice+=vec3(.078,.103,.116)*smoothstep(.6,.89,fracture)*wet;
        gl_FragColor=vec4(ice,1.);
        #include <colorspace_fragment>
      }`
  })
}

// Intersect a refracted eye ray with the submerged part of each sliver.
// Both passes read the same moving basis, including roll, buoyancy and
// the shrinking end of its life. Overlapping fragments share one draw.
function submergedIce(world,shards){
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{...world.assets.daylight,clock:world.time,waves:{value:world.assets.ripples}},
    vertexShader:`
      varying vec3 local,through;
      varying vec2 water;
      varying float clarity;
      void main(){
        gl_Position=vec4(2.,2.,2.,1.);
        vec3 centre=instanceMatrix[3].xyz;
        mat3 basis=mat3(instanceMatrix);
        vec3 extent=vec3(length(basis[0]),length(basis[1]),length(basis[2]));
        float radius=extent.z;
        float range=distance(cameraPosition,centre);
        if(radius<.012 || cameraPosition.y<0. || abs(centre.y)>1.21*radius || range>44.)return;
        water=centre.xz+radius*1.91*vec2(position.x,-position.y);
        vec3 p=vec3(water.x,.004,water.y);
        vec3 ray=refract(normalize(p-cameraPosition),vec3(0.,1.,0.),1./1.334);
        vec3 inverseScale=1./max(vec3(.000001),extent*extent);
        local=((p-centre)*basis)*inverseScale;
        through=normalize((ray*basis)*inverseScale);
        clarity=(1.-smoothstep(21.,44.,range))*smoothstep(.012,.04,radius);
        clarity*=1.-smoothstep(.63,1.21,abs(centre.y)/radius);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${skyLight}
      uniform float clock;
      uniform sampler2D waves;
      varying vec3 local,through;
      varying vec2 water;
      varying float clarity;
      void main(){
        vec2 shift=texture2D(waves,water*1.48+clock*vec2(-.063,.114)).rg-.5;
        vec3 offset=local+vec3(shift.x,0.,shift.y)*.49;
        float t=max(0.,-dot(offset,through));
        vec3 hit=offset+t*through;
        float d=length(hit);
        float edge=length(local)-.845;
        float blur=.62*min(.47,fwidth(d));
        float rim=exp(-abs(edge)*6.9);
        float depth=exp(-.44*t);
        float body=(1.-smoothstep(.63,.94+blur,d))*depth;
        float shade=1.-smoothstep(.81,1.81+blur,d);
        float glint=smoothstep(.04,.38,shift.x+shift.y+.16);
        vec3 hue=mix(vec3(.001,.017,.027),vec3(.106,.368,.442),body);
        hue+=vec3(.497,.652,.674)*rim*glint;
        float alpha=.324*shade+.32*body+.23*rim;
        gl_FragColor=vec4(hue*ambientSky(),alpha*clarity);
        #include <colorspace_fragment>
      }`
  })
  const plane=new T.InstancedMesh(new T.PlaneGeometry(2,2),shader,shards.count)
  plane.instanceMatrix=shards.instanceMatrix
  plane.frustumCulled=false
  plane.visible=false
  world.scene.add(plane)
  return plane
}

// Bright slivers break off the ledge in two groups. They have a fixed
// impact point in the water and a separate damped roll once afloat.
export function iceShards(world,touch){
  const random=seed(87162),pieces=[]
  for(const [u,at,count] of [[1.55,5.1,31],[-1.32,17.3,13]]){
    for(let i=0;i<count;i++){
      const start=at+random()*.87
      const span=.58+.57*random()
      const across=random()*2-1
      const width=1.62*across*span
      const height=1.68+1.41*random()
      const size=.026+.131*random()**2
      const length=1.11+1.53*random()
      const joint=u+.81*(random()-.5)
      const impact=frostPoint(joint+width,14.73+span*2.47,0)
      pieces.push({root:frostPoint(joint,13.06+random()*.63,.49+random()*.53),impact,
        lip:frostPoint(joint-.23,10.67+random()*.63,12.61+random()*.79),
        start,span,across,height,size,length,spin:random()*6.28,life:5.77+random()*6.4})
    }
  }
  const plate=brokenPlate(pieces.length)
  const mesh=new T.InstancedMesh(plate,iceMaterial(world),pieces.length)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.visible=false
  world.scene.add(mesh)
  const pool=submergedIce(world,mesh)
  const centre=new T.Vector3(...frostPoint(0,14,0))
  const node=new T.Object3D()
  let previous=0
  return (t,camera,cornice)=>{
    let count=0,wet=false
    const now=cornice.x
    if(now<previous)previous=0
    if(now>=3.28 && now<=32 && centre.distanceToSquared(camera.position)<83*83){
      for(const bit of pieces){
        const {start,span,across,height,impact,root,lip,size,length,spin,life}=bit
        const before=start-now
        const flight=T.MathUtils.clamp(-before/span,0,1)
        const rest=Math.max(0,now-start-span)
        if(before>1.61 || rest>=life)continue
        if(rest<1.4 && flight===1 && previous<start+span && size>.106){
          touch(impact[0],impact[2],t-rest,.24+size*1.47,impact[0]-root[0],impact[2]-root[2])
        }
        const fall=1-flight
        const travel=1-Math.exp(-.54*rest)
        const x=fall*root[0]+flight*impact[0]+travel*(.96-.89*across)+rest*.062
        const z=fall*root[2]+flight*impact[2]+travel*(.67+1.17*across)+rest*.047
        const sink=Math.exp(-rest*3.76)*Math.sin(rest*12.3)
        const y=root[1]*fall+height*flight*fall+
          size*(-.097+.124*Math.sin(spin+2.4*rest)-1.68*sink-.79*T.MathUtils.smoothstep(rest,life-.9,life))
        if(before>0){
          const f=1-before/1.61
          node.position.set(
            lip[0]+f*(root[0]-lip[0]),lip[1]+f*f*(root[1]-lip[1]),
            lip[2]+f*(root[2]-lip[2]))
        }else node.position.set(x,y,z)
        const rate=spin+flight*(3.26+spin)+1.29*travel-3.7*Math.max(0,before)
        // Buoyancy turns the long axis parallel to the water. Settle
        // towards the closest flat orientation, retaining a slight roll.
        const flat=Math.PI*Math.round((2*spin+3.26+1.29)/Math.PI)
        const bob=.094*Math.sin(spin+3.1*rest)
        const pitch=rate+(flat+bob-rate)*(1-Math.exp(-2.38*rest))
        node.rotation.set(pitch,spin+.89*travel+.047*rest,rate*.96+across*flight+.77*bob,'YXZ')
        const emergence=1-T.MathUtils.smoothstep(before,1.29,1.61)
        const scale=size*emergence*(.61+.39*cornice.z)*(1-T.MathUtils.smoothstep(rest,life-1.39,life))
        node.scale.set(scale,scale*(.48+.15*across),scale*length)
        node.updateMatrix()
        if(Math.abs(node.position.y)<1.21*node.scale.z)wet=true
        plate.attributes.cleave.setX(count,spin)
        mesh.setMatrixAt(count++,node.matrix)
      }
    }
    previous=now
    pool.visible=wet
    pool.count=count
    mesh.count=count
    mesh.visible=count>0
    if(count){
      mesh.instanceMatrix.needsUpdate=true
      plate.attributes.cleave.needsUpdate=true
    }
  }
}
