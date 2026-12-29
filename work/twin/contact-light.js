import * as T from 'three'
import {sheltered} from './mei-ground.js'

// Evaluate a local soft shadow on the surface seen in the scene's depth
// buffer. A sloping bridge, a step and uneven snow need different heights.
// Positions are camera relative so that the real mountain altitudes do not
// cost us the millimetres of precision needed around a sole.
export const contactLight=`
  uniform vec4 anchor;
  uniform vec3 castAxis;
  uniform vec3 footprint[4];
  uniform vec2 slope;
  float soleShade(vec3 at,vec3 heel,vec3 front){
    vec2 span=front.xz-heel.xz;
    float t=clamp(dot(at.xz-heel.xz,span)/max(.001,dot(span,span)),0.,1.);
    vec3 gap=mix(heel,front,t)-at;
    float width=.055+.021*t+.26*clamp(gap.y,0.,.18);
    float pressure=(1.-smoothstep(.044,.193,gap.y))*smoothstep(-.062,.012,gap.y);
    return pressure*exp(-dot(gap.xz,gap.xz)/(width*width));
  }
  vec3 groundResponse(vec3 at){
    float r2=dot(at.xz,at.xz);
    float h=at.y-dot(slope,at.xz);
    if(r2>10.24 || abs(h)>.48)return vec3(1.);
    float range=sqrt(r2);
    float ground=1.-smoothstep(.056+.058*range,.143+.125*range,abs(h));
    float sole=0.;
    if(r2<1.25){
      sole=max(soleShade(at,footprint[0],footprint[1]),
               soleShade(at,footprint[2],footprint[3]));
    }
    // Soft ambient occlusion under the wide folded hem, then a directional
    // penumbra cast away from the current key light. Weight nearby receivers
    // most to avoid projecting the shadow onto a cliff below a walkway.
    float drape=.37*exp(-5.94*r2);
    float along=clamp(dot(at.xz,castAxis.xy)/max(.006,dot(castAxis.xy,castAxis.xy)),.025,1.53);
    vec2 edge=at.xz-along*castAxis.xy;
    float width=.26+.119*along+.091*range;
    float direct=.31*castAxis.z*exp(-dot(edge,edge)/(width*width));
    direct*=1.-smoothstep(1.13,3.2,range);
    float depth=1.-(1.-drape)*(1.-.67*sole)*(1.-direct);
    return 1.-vec3(1.,.946,.836)*depth*ground*anchor.w;
  }
`

export function shoeLight(avatar){
  const legs=avatar.root.getObjectsByProperty('name','云头履')
  const footprint=Array.from({length:4},()=>new T.Vector3())
  const anchor=new T.Vector4(),castAxis=new T.Vector3(),slope=new T.Vector2()
  const key=new T.Vector3()
  const uniforms={anchor:{value:anchor},castAxis:{value:castAxis},footprint:{value:footprint},slope:{value:slope}}
  function update(world,camera){
    const p=avatar.root.position
    const ground=world.height(p.x,p.z)
    const height=world.manor && sheltered(p.x,p.z) ? world.footHeight : world.height
    // In the archway the walkable deck is several metres above the rider.
    const gap=p.y-ground
    const visibility=T.MathUtils.smoothstep(gap,-.5,-.16)*(1-T.MathUtils.smoothstep(gap,.082,.5))
    anchor.set(camera.position.x-p.x,camera.position.y-ground,camera.position.z-p.z,
      avatar.root.visible && legs.length===2 ? visibility:0)
    if(anchor.w===0)return
    slope.set((height(p.x+.26,p.z)-height(p.x-.26,p.z))/.52,
      (height(p.x,p.z+.26)-height(p.x,p.z-.26))/.52).clampLength(0,1)
    const {sun}=world
    key.subVectors(sun.position,sun.target.position).normalize()
    const lightSlope=Math.max(.13,key.y-key.x*slope.x-key.z*slope.y)
    castAxis.set(-key.x/lightSlope,-key.z/lightSlope,T.MathUtils.smoothstep(sun.intensity*sun.color.r,.45,3.4))
    for(let j=0;j<4;j++){
      const shoe=legs[j>>1].matrixWorld
      const point=footprint[j]
      point.set(0,.002,j%2?-.137:.038).applyMatrix4(shoe).sub(p)
      point.y+=p.y-ground
    }
  }
  return {uniforms,update}
}
