import * as T from 'three'
import {seed} from './sculpt.js'

// One small instanced fan. The vertex shader folds the two outer lobes
// around the midrib and rolls the whole leaf as it drifts away from its twig.
export function autumnLeaves(world){
  if(!world.leafTips?.length)return
  const rng=seed(1709)
  const geometry=new T.InstancedBufferGeometry()
  const leaf=[0,0,0,-.93,.38,0,-.49,.47,0,-.68,.94,0,-.19,.71,0,0,1.3,0,
    .19,.71,0,.68,.94,0,.49,.47,0,.93,.38,0]
  geometry.setAttribute('position',new T.Float32BufferAttribute(leaf,3))
  geometry.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7,0,7,8,0,8,9])
  const origin=[],travel=[]
  for(const [x,y,z,red] of world.leafTips){
    const dx=(x<0?1:-1)*(.55+2.4*rng()),dz=2.45*rng()-1.21
    const ground=world.height(x+dx,z+dz)
    if(y-ground<.7 || y-ground>12)continue
    origin.push(x,y,z,red)
    travel.push(dx,ground+.05-y,dz,rng())
  }
  geometry.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(origin),4))
  geometry.setAttribute('travel',new T.InstancedBufferAttribute(new Float32Array(travel),4))
  geometry.instanceCount=origin.length/4
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{clock:world.time,orbit:world.assets.daylight.orbit},
    vertexShader:`
      attribute vec4 origin,travel;
      uniform float clock;
      uniform vec4 orbit;
      varying vec3 colorLeaf;
      void main(){
        float p=travel.w;
        float t=fract(clock*(.067+.048*p)+p);
        float angle=6.283*(p+2.*t);
        float swirl=sin(3.14159*t);
        vec3 root=origin.xyz+t*travel.xyz;
        root+=vec3(cos(angle)*.53,.16*sin(angle),sin(angle)*.41)*swirl;
        float reach=distance(root,cameraPosition);
        float scale=.091*(.64+.65*p)*smoothstep(.0,.08,t)*(1.-smoothstep(.82,1.,t));
        scale*=smoothstep(.45,1.45,reach)*(1.-smoothstep(17.,36.,reach));
        vec3 q=position;
        if(origin.w<.5){
          q.y=.65*q.y+.45*step(.01,q.y)-.38*step(abs(q.x),.02);
          q.x=sign(q.x)*sqrt(abs(q.x));
        }
        float phi=angle*2.1+.6*sin(3.*angle);
        q.z=abs(q.x)*.31;
        q.y-=.58;
        q.yz=mat2(cos(phi),-sin(phi),sin(phi),cos(phi))*q.yz;
        q.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*q.xz;
        vec3 dye=mix(vec3(1.,.51,.064),vec3(.96,.143,.037),origin.w);
        if(orbit.w>=0.)dye*=mix(vec3(.19,.258,.43),vec3(1.),orbit.w);
        colorLeaf=dye*(.49+.23*sin(phi)+.19*position.x+.26*position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(root+scale*q,1.);
      }`,
    fragmentShader:`
      varying vec3 colorLeaf;
      void main(){
        gl_FragColor=vec4(colorLeaf,1.);
        #include <colorspace_fragment>
      }`
  })
  const leaves=new T.Mesh(geometry,material)
  leaves.frustumCulled=false
  world.scene.add(leaves)
}
