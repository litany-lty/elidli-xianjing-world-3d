import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {cos,sin,PI}=Math
const silk=0x235860,deep=0x103d46,jade=0x839e94,brass=0xb49759

// Millimetres in the bind pose for the knot. On the drops, distance down
// the centre line is -Y. Batch the braided loops, jade and fringe in one draw.
function ornaments(){
  const parts=[]
  function add(shape,path,dye,finish=0){
    const color=new T.Color(dye)
    const pos=shape.attributes.position
    const dyes=new Float32Array(pos.count*3)
    const tags=new Float32Array(pos.count*2)
    for(let i=0;i<pos.count;i++){
      color.toArray(dyes,3*i)
      tags[2*i]=path
      tags[2*i+1]=finish
    }
    shape.setAttribute('color',new T.BufferAttribute(dyes,3))
    shape.setAttribute('trim',new T.BufferAttribute(tags,2))
    parts.push(shape)
  }
  function line(points,r,path,dye,segments=0,edges=7,finish=0){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const tube=new T.TubeGeometry(curve,segments||points.length*3,r,edges)
    add(tube,path,dye,finish)
  }
  function bead(path,h,r,dye,height=r,finish=1){
    const shape=new T.SphereGeometry(1,12,8)
    shape.scale(r,height,r)
    shape.translate(0,-h,0)
    add(shape,path,dye,finish)
  }
  function wrap(path,h,r,height,dye,finish){
    const shape=new T.CylinderGeometry(.94*r,r,height,12,2)
    shape.translate(0,-h,0)
    add(shape,path,dye,finish)
  }

  // The two bows turn back beneath the tie. On the outside loop the
  // cord follows the cinched waist, with a small gap at its rounded fold.
  for(const side of [-1,1]){
    const loop=[[6,0,0],[17,15,-1],[24,52,-2],[37,96,2],[36,114,2],
                [27,122+2*side,0],[17,118,2],[15,97,1],[14,52,0],[12,21,2],[4,4,3]]
    const curve=loop.map(([x,y,z])=>[
      -55+side*x*.92,1085-y,-139.5-.117*y-.35*side*x*.92+z])
    line(curve,3.56,0,side===1?0x29606a:silk,41)
    // Bury both ends in the belt at the crossing of the woven bands.
    line([[-55+side*14,1089,-110-side*5.5],[-55+side*12,1088,-131.5-side*5.5],
          [-55+side*8.3,1090,-140.5],
          [-55+side*4.6,1085,-144.5],[-55-side*7.4,1079,-137.5]],3.9,0,silk)
  }
  line([[-61,1091,-138.5],[-53,1093,-141.5],[-51,1084,-146.5],[-56,1076,-144.5],[-62,1085,-140.5]],3.6,0,0x2a6268)
  line([[-54,1090,-137.5],[-60,1083,-147.5],[-55,1077,-142.5]],3.3,0,deep)
  for(const path of [1,2]){
    const long=path===1
    const centre=long?323:189
    const neck=long?375:260
    const end=long?560:452
    const main=new T.CylinderGeometry(3.25,3.29,centre-9,9,Math.ceil(centre/12),true)
    main.translate(0,-(centre-9)/2,0)
    add(main,path,silk)
    wrap(path,centre-21,4,5.7,deep,0)

    // Leave the eye of the stone open. A short thread crosses the rim
    // and returns through that opening on each side.
    const r=long?7.4:11.2
    const ring=new T.TorusGeometry(r,long?3.9:4.88,8,24)
    ring.scale(1,long?1.3:1,.83)
    ring.translate(0,-centre,0)
    add(ring,path,jade,1)
    for(const sign of [-1,1]){
      line([[0,-centre+sign*20,0],[-.4,-centre+sign*15,-4.6],
         [1,-centre+sign*8,-4.8],[1.2,-centre+sign*6,0],
         [0,-centre+sign*12,4.7],[0,-centre+sign*20,.8]],1.72,path,deep)
    }
    wrap(path,centre+23,2.63,13,silk,0)
    bead(path,centre+22,3.64,brass,2.5,2)
    bead(path,centre+31,6.63,0x9aaa8e,6.9)
    bead(path,centre+39,2.54,brass,1.88,2)
    if(!long)bead(path,centre+48,6.95,0x93ac97)
    wrap(path,neck-12,3.46,15,deep,0)
    bead(path,neck-10,6.3,silk,6,0)
    wrap(path,neck,8.35,16.6,deep,0)
    for(const h of [-7,-4,6])wrap(path,neck+h,8.62,1.42,0x56878a,0)

    const tassel=new T.CylinderGeometry(7.2,13.3,end-neck-19,17,13,true)
    tassel.translate(0,-(end+neck-5)/2,0)
    add(tassel,path,deep,3)
    // Bundles flare and finish at staggered lengths, with fine open ends.
    for(let i=0;i<31;i++){
      const a=2*PI*i/31
      const length=end-neck-10+6.2*sin(i*17.31+path)+1.86*cos(i*7.57)
      const strand=[]
      for(let j=0;j<=6;j++){
        const t=j/6
        const width=7.84+6.19*t+(.92+3.06*sin(i*2.28))*t*t*t
        const angle=a+.15*sin(3*t+3*a)+.08*t*cos(i*13.)
        strand.push([width*cos(angle)+t*t*sin(i*.46)*1.71,-neck-7-t*length,width*sin(angle)])
      }
      const color=[0x2f6269,0x174651,0x3c7174,0x1c535b,0x0d3942][i%5]
      line(strand,i%4===0 ? .43 : .94,path,color,10,4,3)
    }
  }
  const geometry=mergeGeometries(parts)
  geometry.scale(.001,.001,.001)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(-.055,.839,-.178),.65)
  return geometry
}

// Rotate each cross-section with the tangent of its own chain. Both axes
// stay perpendicular, so the stone keeps its thickness as the skirt turns.
const deform=`
  attribute vec2 trim;
  uniform mat4 upper;
  uniform vec3 cords[48];
  varying vec3 vWeave;
  vec3 bindCord(vec3 p,inout vec3 n){
    vWeave=vec3(uv,trim.y);
    if(trim.x<.5){
      float weight=smoothstep(.966,1.158,p.y);
      vec3 fixedPoint=mix(p,(upper*vec4(p,1.)).xyz,weight);
      n=normalize(mix(n,mat3(upper)*n,weight));
      float loose=1.-smoothstep(.971,1.079,p.y);
      vec3 lead=.5*(cords[5]+cords[29]);
      // Carry the return of the loop with the knot as the torso turns.
      // Only the free portion takes the lateral swing of the pendants.
      float root=.5*(cords[0].x+cords[24].x);
      float tension=smoothstep(.173,.218,-lead.z);
      fixedPoint.x+=loose*(root+.055+.37*(lead.x-root)+.008*tension);
      fixedPoint.z-=loose*max(0.,-lead.z-.1455)*.88;
      return fixedPoint;
    }
    int start=trim.x<1.5?0:24;
    float u=clamp(-p.y/.025,0.,22.9999);
    int j=start+int(u);
    float t=fract(u);
    vec3 centre=mix(cords[j],cords[j+1],t);
    vec3 before=cords[max(start,j-1)]-cords[j+1];
    vec3 after=cords[j]-cords[min(start+23,j+2)];
    vec3 up=normalize(mix(before,after,t));
    vec3 right=normalize(vec3(up.y,-up.x,0.));
    vec3 back=cross(right,up);
    n=mat3(right,up,back)*n;
    return centre+p.x*right+p.z*back;
  }
`

export function attachSash(parent,upper,cords,lantern){
  const geometry=ornaments()
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.51})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{upper:{value:upper},cords:{value:cords},lantern})
    shader.vertexShader=deform+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 knotted=bindCord(position,objectNormal);')
      .replace('#include <begin_vertex>','vec3 transformed=knotted;')
    shader.fragmentShader='varying vec3 vWeave; uniform vec4 lantern;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float jade=1.-step(.5,abs(vWeave.z-1.));
        float gilded=1.-step(.5,abs(vWeave.z-2.));
        float fringe=step(2.5,vWeave.z);
        roughnessFactor+=.083*fringe-.192*jade-.205*gilded;
        float twist=6.2831853*(vWeave.x*3.+vWeave.y*53.);
        float ridges=(1.-smoothstep(.68,3.46,fwidth(twist)))*sin(twist);
        float crossing=6.2831853*(vWeave.x*2.-vWeave.y*51.);
        ridges+=.62*sin(crossing)*(1.-smoothstep(.81,3.2,fwidth(crossing)));
        diffuseColor.rgb*=1.+.34*ridges*(1.-step(.5,vWeave.z));
      `)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=.55*gilded;')
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 L=directionalLights[0].direction;
          vec3 V=normalize(vViewPosition);
          float day=smoothstep(.11,2.8,directionalLights[0].color.r);
          float scatter=(.24+.76*day)*(.44+.56*max(0.,dot(normal,L)));
          float tip=pow(max(0.,1.-abs(dot(V,normal))),3.);
          float top=dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.));
          vec3 bounce=diffuseColor.rgb*(.21+.31*scatter+.10*tip);
          outgoingLight=.57*totalDiffuse+(.18+.24*jade+.29*gilded)*totalSpecular+bounce;
          float fibre=1.-max(gilded,jade);
          outgoingLight*=.78+.18*top+.095*fibre-.22*tip;
          outgoingLight+=jade*vec3(.028,.053,.054)*(.37+tip)*scatter;
          vec3 halfVector=normalize(V+L);
          float flash=pow(max(0.,dot(normal,halfVector)),46.);
          outgoingLight+=(.19*jade+.093*gilded)*flash*day;
          float glint=exp2(-52.*pow(abs(top-.61),2.));
          outgoingLight+=(.067*jade+.019*fibre)*glint*(.39+.61*day)*vec3(.93,.97,.98);
          outgoingLight+=vec3(1.,.44,.159)*lantern.w*diffuseColor.rgb;
        #endif
        #include <opaque_fragment>
      `)
  }
  const sash=new T.Mesh(geometry,material)
  sash.name='清灵 · 双结青绦与玉环'
  sash.receiveShadow=true
  parent.add(sash)
}
