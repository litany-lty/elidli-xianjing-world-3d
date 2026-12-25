import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const pendantSway=`
  float pendantShift(float height,float swing){
    return .29*swing*(1.-smoothstep(1.148,1.274,height));
  }
`

// Relief on the scanned fastener. Dimensions here are millimetres in the
// same standing torso frame as the upper robe. Batch all the wire into one draw.
export function flowerClasp(upper,response,lantern){
  const pieces=[]
  const bronze=0x6e4936,edge=0xb08e73,bead=0xe4c69d
  function add(shape,dye){
    const rgb=new T.Color(dye)
    const color=new Float32Array(shape.attributes.position.count*3)
    for(let i=0;i<color.length;i+=3)rgb.toArray(color,i)
    shape.setAttribute('color',new T.BufferAttribute(color,3))
    pieces.push(shape)
  }
  function wire(points,width,dye,loop=false){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),loop)
    add(new T.TubeGeometry(path,points.length*2,width,6,loop),dye)
  }
  function seed(x,y,z,radius,dye,height=radius){
    const shape=new T.SphereGeometry(1,10,7)
    shape.scale(radius,height,radius)
    shape.translate(x,y,z)
    add(shape,dye)
  }
  function ring(x,y,z,w,h,width,dye){
    const shape=new T.TorusGeometry(w,width,6,16)
    shape.scale(1,h/w,1)
    shape.translate(x,y,z)
    add(shape,dye)
  }

  // Two interlaced wires around each petal of the six-lobed clasp.
  for(let petal=0;petal<6;petal++){
    const angle=petal*Math.PI/3+.21
    const c=Math.cos(angle),s=Math.sin(angle)
    function petalPoint([r,t,d]){
      const x=r*c-t*s,y=r*s+t*c
      return [16+x,1303+y,-120.6+.294*y-.047*x-d]
    }
    const arch=[[4,-.7,0],[15,-7.4,0],[22,-10,.5],[28,-5,1],[28,4,1],[23,9.6,0],[14,7.8,0],[4,.7,0]]
    wire(arch.map(petalPoint),1.69,bronze)
    wire(arch.map(([r,t])=>petalPoint([r*.925,t*.8,1.12])),.88,edge)
    wire([[3,0,1],[13,3.5,1],[19,1.6,1.2],[17,-2.8,1.3],[11,-1,1.5]].map(petalPoint),1.19,edge)
    seed(...petalPoint([11,-1,1.7]),1.49,bead)
    const tip=petalPoint([24,11.5,1])
    ring(...tip,3.45,3.45,.98,edge)
  }
  // A short shank and two folded pins carry the rosette into the robe.
  // Leave the pendant free below the fastening.
  wire([[16,1303,-121],[16,1303,-118],[16,1303,-113]],3.35,bronze)
  wire([[16,1314,-111],[16,1311,-117],[16,1303,-120],[16,1294,-123],[16,1291,-117]],1.45,bronze)
  ring(16,1303,-122,5.6,5.6,1.25,edge)
  seed(16,1303,-122.5,4.75,bronze)
  seed(16,1303,-125.6,2.56,bead)

  for(let i=0;i<5;i++){
    ring(14-i,1274-9.1*i,-130.2-2.13*i,i%2 ? 2.15:3.44,5.84,1.11,edge)
  }
  wire([[-1,1209,-146],[-1,1221,-143],[1,1230,-141],[10,1234,-140],
    [17,1230,-141],[19,1221,-143],[19,1209,-146]],1.72,edge)
  const box=new T.BoxGeometry(26,24,9.5)
  box.translate(9,1197,-146)
  add(box,0x583425)
  for(const y of [1185,1188,1206,1209]){
    wire([[-4,y,-143],[-3,y,-151],[10,y,-152],[21,y,-151],[22,y,-143]],1.22,edge)
  }
  for(const x of [-3,21])wire([[x,1185,-151],[x,1197,-152],[x,1209,-151]],1.42,edge)
  for(const x of [5,13]){
    ring(x,1197,-152,6.2,6.4,1.28,edge)
    seed(x,1197,-153,2.1,bead)
  }
  wire([[10,1185,-148],[10,1173,-149],[11,1163,-152]],1.23,bronze)
  for(const y of [1179,1172,1166])seed(11,y,-150,2.38,edge)
  seed(11,1153,-154,8.6,0x90b1a4,12.35)
  seed(11,1140,-154,2.85,edge)

  const geometry=mergeGeometries(pieces)
  geometry.scale(.001,.001,.001)
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.48})
  material.onBeforeCompile=shader=>{
    shader.uniforms.response={value:response}
    shader.uniforms.lantern=lantern
    shader.vertexShader=pendantSway+'uniform vec4 response;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.x+=pendantShift(position.y,response.w);
      `)
    shader.fragmentShader='uniform vec4 lantern;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 key=directionalLights[0].color;
          vec3 V=normalize(vViewPosition);
          vec3 R=reflect(-V,normal);
          float sky=dot(R,mat3(viewMatrix)*vec3(0.,1.,0.));
          float day=smoothstep(.11,2.8,key.r);
          float horizon=exp2(-68.*(sky-.38)*(sky-.38));
          float skyLight=smoothstep(.12,.89,sky);
          vec3 dye=diffuseColor.rgb;
          float jade=step(dye.r,dye.b);
          float border=1.-max(0.,dot(normal,V));
          vec3 glow=mix(dye,vec3(.83,.84,.80),.40)*horizon;
          vec3 brass=.55*totalDiffuse+.56*totalSpecular+dye*(.079+.49*day*skyLight);
          brass+=glow*(.032+.63*day);
          vec3 stone=totalDiffuse+.45*totalSpecular+dye*(.08+day*(.18+.39*border));
          outgoingLight=mix(brass,stone,jade);
          outgoingLight+=vec3(1.,.44,.159)*lantern.w*diffuseColor.rgb;
        #endif
        #include <opaque_fragment>
      `)
  }
  const clasp=new T.Mesh(geometry,material)
  clasp.name='清灵 · 花丝扣与青玉坠'
  clasp.receiveShadow=true
  upper.model.add(clasp)
  return geometry
}
