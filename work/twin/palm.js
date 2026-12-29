import * as T from 'three'

// Give each fingertip a small surface chart in the rest pose. Keeping
// these coordinates on the mesh lets a nail follow all three joints.
function nailCharts(coord,link,pivots){
  const charts=new Float32Array(coord.length)
  // Last phalanx in millimetres, from the distal joint to the end of
  // the pad, followed by half the width of the nail bed.
  const tips=[
    [-6.49,-13.3,-.27,4.05],[-8.14,-13.54,-.07,4.14],
    [-8.66,-12.37,.08,3.9],[-8.46,-9.73,.21,3.51],[-2.9,-21,-2.1,5.2]
  ]
  const p=new T.Vector3()
  for(let finger=0;finger<tips.length;finger++){
    const last=3*(finger+1)
    const thumb=finger===4
    const tip=new T.Vector3().fromArray(tips[finger])
    const axis=tip.clone().normalize()
    const top=thumb ? new T.Vector3(-.14,0,-.99) : new T.Vector3(1,0,0)
    const across=new T.Vector3().crossVectors(axis,top).normalize()
    top.crossVectors(across,axis)
    tip.addScaledVector(new T.Vector3().fromArray(pivots,3*(last-1)),1000)
    for(let i=0;i<coord.length;i+=3){
      if(link[i+1]!==last)continue
      p.fromArray(coord,i).multiplyScalar(1000).sub(tip)
      charts[i]=p.dot(across)/tips[finger][3]
      charts[i+1]=(p.dot(axis)+2.9)/(thumb?6.75:5.5)
      charts[i+2]=p.dot(top)
    }
  }
  return charts
}

// Both hands use one continuous surface. The thumb and the four fingers
// each have three pivots in wrist space, with a shared palm at index zero.
export function readPalm(data){
  const [count,length]=new Uint32Array(data,0,2)
  const pivots=new Float32Array(data,8,45)
  const start=pivots.byteOffset+pivots.byteLength
  const packed=new Int16Array(data,start,3*count)
  const normal=new Int8Array(data,start+6*count,3*count)
  const dye=new Uint8Array(data,start+9*count,3*count)
  const link=new Uint8Array(data,start+12*count,3*count)
  const faces=new Uint16Array(data,(start+15*count+1)&~1,length)
  const coord=Float32Array.from(packed,x=>x/32000)
  const colour=Float32Array.from(dye,x=>(x/255)**2.2)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(coord,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  geometry.setAttribute('color',new T.BufferAttribute(colour,3))
  geometry.setAttribute('knuckle',new T.BufferAttribute(link,3))
  geometry.setAttribute('nailChart',new T.BufferAttribute(nailCharts(coord,link,pivots),3))
  geometry.setIndex(new T.BufferAttribute(faces,1))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,-.056,0),.126)
  return {geometry,pivots}
}

const handLight=`
  #if NUM_DIR_LIGHTS > 0
    vec3 light=directionalLights[0].direction;
    vec3 key=directionalLights[0].color;
    vec3 V=normalize(vViewPosition);
    float rim=pow(1.-clamp(dot(normal,V),0.,1.),3.);
    float day=smoothstep(.12,3.1,key.r);
    float wrap=1.-smoothstep(-.58,.42,dot(normal,light));
    vec3 base=diffuseColor.rgb*vec3(.945,.953,.935);
    vec3 scatter=vec3(1.,.56,.42)*key*(.014*wrap+.024*rim);
    outgoingLight=base*(.058+.24*day+scatter)+vec3(.39,.36,.433)*totalDiffuse +(.21+.34*bed)*totalSpecular;
    float lamp=.3*lantern.w+.7*max(0.,dot(normal,mat3(viewMatrix)*lantern.xyz));
    outgoingLight+=vec3(1.04,.44,.159)*lamp*base;
    // The opening admits light gradually as the knuckles clear the
    // lining. Most of the occlusion between the digits is lateral.
    outgoingLight*=vec3(1.,.973,.964)-vec3(.86,.98,1.)*min(.85,recess);
  #endif
  #include <opaque_fragment>
`

// Angles relative to the relaxed hand. The outer two fingers fold
// towards the palm before the first pair straighten for the sword sign.
const signAngles=[
  .061,.252,.117, .095,.277,.103,
  -.346,-.833,-.36, -.35,-.725,-.334
]
// Bring the ring and little fingers home against the palm once the
// gesture is held. Leave the quicker gathering pose on take-off alone.
const closeSign=[-.235,-.354,-.189]
const gripAngles=[.18,.38,.19]
const restCurl=[.401,.451,.418,.34,.22]
// Ease the knuckles, then curl the two smaller joints around the palm.
const relaxedBend=[-.041,.253,.171]
// The webbing limits the spread at the palm. Let the fingertips
// converge farther down the hand as they curl, particularly the pinkie.
const restFan=[-.04,-.008,.029,.081, -.076,-.014,.071,.193]
const thumbAngles=[-.081,-.265,-.173]

export function articulatePalm({geometry,pivots},parent,side,lantern){
  const joints=Array.from({length:16},()=>new T.Matrix4())
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.63})
  material.onBeforeCompile=shader=>{
    shader.uniforms.fingers={value:joints}
    shader.uniforms.lantern=lantern
    shader.vertexShader='varying float recess; varying vec3 vBed; attribute vec3 nailChart; attribute vec3 knuckle; uniform mat4 fingers[16];\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vBed=nailChart;
        float w=knuckle.z/255.;
        mat4 hand=fingers[int(knuckle.x)]*(1.-w)+fingers[int(knuckle.y)]*w;
        float gap=abs(objectNormal.z)*(1.-smoothstep(.017,.027,abs(position.z)));
        gap*=smoothstep(.067,.092,-position.y);
        float cover=1.-smoothstep(.057,.105,-position.y);
        recess=.59*cover+.42*gap*gap+.17*max(0.,-objectNormal.x);
        objectNormal=mat3(hand)*objectNormal;
      `)
      .replace('#include <begin_vertex>','vec3 transformed=(hand*vec4(position,1.)).xyz;')
    shader.fragmentShader='varying float recess; varying vec3 vBed; uniform vec4 lantern;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 nail=abs(vBed.xy);
        float d=length(nail)-.094*min(nail.x,nail.y);
        float aa=clamp(.63*fwidth(d),.063,.64);
        float bed=(1.-smoothstep(.985-aa,1.+aa,d))*smoothstep(1.85,3.9,vBed.z);
        float tip=smoothstep(.62-aa*.6,.68+aa*.6,vBed.y);
        diffuseColor.rgb*=1.+bed*(vec3(.033,.012,.071)+tip*vec3(.024,.245,.252));
        roughnessFactor-=.289*bed;
      `)
      .replace('#include <opaque_fragment>',handLight)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.name=side<0?'清灵 · 垂手':'清灵 · 剑指'
  mesh.scale.set(1.092*side,1.056,1.085)
  mesh.receiveShadow=true
  parent.add(mesh)
  const move=new T.Matrix4()
  const undo=new T.Matrix4()
  const oppose=new T.Matrix4()
  return ({time,walk,run,flight,ride,gesture,pose},hanging,glide)=>{
    const sign=side>0 ? Math.max(gesture?.sign??0,glide) : 0
    // A swinging hand keeps the resting arc. The fingertips gather
    // a little more as the arm comes forward, then open on the return.
    const arm=side>0 ? pose.right : pose.left
    const forward=T.MathUtils.smoothstep(arm.swing,-.31,.37)
    const swing=walk*hanging
    const backHand=side<0 ? glide:0
    const arc=hanging-swing*(.26-.15*forward)+.5*backHand
    const grip=.117*walk+.28*run+.17*ride-.114*flight+.31*backHand+swing*(.18*run+.078*forward)
    for(let j=0;j<15;j++){
      const digit=Math.floor(j/3)
      const row=j%3
      const amount=T.MathUtils.smoothstep(sign,.03*digit,.87+.03*digit)
      const breath=.034*Math.sin(1.74*time+side*1.5-.24*digit)
      // In a hanging hand the little and ring fingers fold first. The
      // index stays looser and the thumb rests beside it.
      const close=grip+breath+side*.041+arc*restCurl[digit]
      if(digit===4){
        const fold=amount+.17*close
        move.makeRotationX(fold*thumbAngles[row])
        if(row===0)move.premultiply(oppose.makeRotationZ(.055*arc-.24*amount))
      }else{
        const gripBend=close*gripAngles[row]*(.72+.11*digit)
        const curl=gripBend+arc*relaxedBend[row]*(.87+.038*digit)
        const folded=side>0 && digit>=2 ? glide*closeSign[row] : 0
        move.makeRotationZ(T.MathUtils.lerp(-curl,signAngles[j]+folded,amount))
        if(row<2)move.premultiply(oppose.makeRotationX(restFan[row*4+digit]*arc))
      }
      const i=j*3
      const x=pivots[i],y=pivots[i+1],z=pivots[i+2]
      move.setPosition(x,y,z)
      undo.makeTranslation(-x,-y,-z)
      joints[j+1].multiplyMatrices(move,undo)
      if(row)joints[j+1].premultiply(joints[j])
    }
  }
}
