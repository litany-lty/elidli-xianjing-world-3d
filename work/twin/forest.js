import * as T from 'three'
import {skyLight} from './firmament.js'
import {understory} from './understory.js'
import {autumnLeaves} from './autumn.js'

// Two bowed fans meet at the heart of a stand. A low oblique crown spans
// the gap seen from above. All three turn with the tree, never the camera.
function crownGeometry(stems){
  const g=new T.InstancedBufferGeometry()
  const points=[],coords=[],indices=[]
  for(const turn of [0,1.62]){
    const c=Math.cos(turn),s=Math.sin(turn)
    const a=points.length/3
    for(let i=-1;i<=1;i++){
      const x=i*.59,z=i===0?.116:-.09
      for(const j of [0,1]){
        const rise=j*(1.05-.095*i*i)-.17
        points.push(c*x+s*z,rise,c*z-s*x)
        coords.push(.5+.5*i,j)
      }
    }
    indices.push(a,a+2,a+1,a+1,a+2,a+3,a+2,a+4,a+3,a+3,a+4,a+5)
  }
  points.push(-.46,.36,.47, .47,.28,.47, .47,.69,-.47, -.46,.59,-.47)
  coords.push(0,0,1,0,1,1,0,1)
  indices.push(12,13,14,12,14,15)
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  g.computeVertexNormals()
  g.setAttribute('stand',new T.InstancedBufferAttribute(new Uint16Array(stems),4))
  g.instanceCount=stems.length/4
  return g
}

export function copses(world,air){
  autumnLeaves(world)
  const woods=world.terrain.woods
  if(!woods || !woods.count)return
  const data=new Uint16Array(world.buffer,woods.offset,woods.count*4)
  const reach={value:0}
  if(world.terrain.templates)understory(world,air,reach,data)
  const material=new T.ShaderMaterial({
    uniforms:{...world.assets.daylight,foliage:{value:world.assets.copse},reach},
    side:T.DoubleSide,alphaToCoverage:true,
    vertexShader:`
      ${skyLight}
      uniform float reach;
      attribute vec4 stand;
      varying vec3 groundPoint,leaf,wash;
      varying vec2 crown;
      varying float coverage;
      void main(){
        vec3 root=(stand.xyz-vec3(32768.,0.,32768.))*vec3(.5,.1,.5);
        float height=mod(stand.w,256.);
        float species=mod(floor(stand.w/256.),4.);
        float angle=floor(stand.w/1024.)*.09817477;
        float a=sin(angle),b=cos(angle);
        vec3 offset=position;
        offset.xz=mat2(b,a,-a,b)*offset.xz;
        offset.y*=.88+.185*sin(angle*7.);
        offset.x+=.123*a*offset.y;
        groundPoint=root+offset*height*.1;
        vec3 tint=species<.5?vec3(.74,.874,.88):species<1.5?vec3(1.55,.901,.417):vec3(3.01,.641,.274);
        float facing=dot(offset.xz,vec2(-.75,-.39));
        leaf=tint*(.49+.13*cos(9.*angle)+.38*facing+.54*position.y);
        // Haze and backlight change slowly across a distant crown.
        // Interpolate them instead of recomputing for every overlapping leaf.
        float d=distance(groundPoint,cameraPosition);
        vec3 ray=(groundPoint-cameraPosition)/max(.01,d);
        vec3 axis=normal;
        axis.xz=mat2(b,a,-a,b)*axis.xz;
        coverage=mix(smoothstep(.035,.49,abs(dot(axis,ray))),1.,smoothstep(78.,168.,d));
        vec3 outgoingLight=vec3(.007,.011,.012);
        ${air}
        wash=outgoingLight;
        float back=max(0.,dot(ray,skyKey(vec3(-.743,.31,-.597))));
        leaf*=(1.+.57*back*back)*exp(-optical)*ambientSky();
        if(reach>0.)coverage*=smoothstep(81.,129.,distance(root,cameraPosition)/reach);
        crown=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(groundPoint,1.);
      }`,
    fragmentShader:`
      uniform sampler2D foliage;
      varying vec3 groundPoint,leaf,wash;
      varying vec2 crown;
      varying float coverage;
      void main(){
        float d=distance(groundPoint,cameraPosition);
        vec3 texel=texture2D(foliage,crown).rgb;
        float key=min(texel.r,min(texel.g,texel.b));
        float mask=1.-smoothstep(.061,.57,key);
        float cover=mask*coverage*smoothstep(1.7,6.5,d);
        if(cover<.23)discard;
        vec3 leaves=max(vec3(.007),texel-(1.-mask));
        gl_FragColor=vec4(leaves*leaf+wash,smoothstep(.23,.64,cover));
        #include <colorspace_fragment>
      }`
  })
  // Cover each slope separately so that a view into a wall can cull all
  // the groves behind it. The compact instance record stays packed on GPU.
  const sectors=new Map()
  for(let i=0;i<data.length;i+=4){
    const x=(data[i]-32768)*.5,y=data[i+1]*.1,z=(data[i+2]-32768)*.5
    const id=Math.floor(x/600)+128*Math.floor(z/600)
    let sector=sectors.get(id)
    if(!sector){
      sector={bounds:new T.Box3(),stems:[]}
      sectors.set(id,sector)
    }
    sector.bounds.expandByPoint({x,y,z})
    sector.stems.push(data[i],data[i+1],data[i+2],data[i+3])
  }
  for(const {bounds,stems} of sectors.values()){
    const geometry=crownGeometry(stems)
    geometry.boundingBox=bounds.expandByScalar(22)
    geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new T.Sphere())
    const trees=new T.Mesh(geometry,material)
    trees.name='woodland'
    trees.renderOrder=2
    world.scene.add(trees)
  }
}
