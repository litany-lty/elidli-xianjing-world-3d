import * as T from 'three'

// Stable world-space sockets survive the reordering of the near-flower
// instance buffer. Store the exact point as well as the hash: unrelated
// blossoms sharing a texel must never lose their petals together.
const side=256
const recovery=81
export function flowerLoss(world){
  const history=world.assets.snowHistory
  const records=history.flowers??=new Float32Array(side*side*4)
  const atlas=new T.DataTexture(records,side,side,T.RGBAFormat,T.FloatType)
  atlas.needsUpdate=true
  world.owned.add(atlas)
  function release(x,y,z,t){
    const a=Math.floor(x*32+.5),b=Math.floor(y*32+.5),c=Math.floor(z*32+.5)
    const column=(a+13*b+37*c)&255
    const row=(c-19*b-8*a)&255
    const k=4*(column+row*side)
    const when=t+100
    if(records[k+3] && when-records[k+3]<recovery)return false
    records[k]=x
    records[k+1]=y
    records[k+2]=z
    records[k+3]=when
    atlas.needsUpdate=true
    return true
  }
  return {release,uniform:{value:atlas}}
}

export const retainedPetals=`
  uniform highp sampler2D spentFlowers;
  float retained(vec3 node,float t){
    vec3 toEye=node-cameraPosition;
    if(dot(toEye,toEye)>1369.)return 1.;
    ivec3 q=ivec3(floor(node*32.+.5));
    ivec2 key=ivec2(q.x+13*q.y+37*q.z,q.z-19*q.y-8*q.x)&ivec2(255);
    vec4 hit=texelFetch(spentFlowers,key,0);
    vec3 gap=hit.xyz-node;
    if(hit.w==0. || dot(gap,gap)>.000001)return 1.;
    float age=t+100.-hit.w;
    float fade=1.-smoothstep(.0,.117,age);
    float recover=smoothstep(51.,${recovery}.,age);
    return mix(max(fade,recover),1.,smoothstep(27.,37.,length(toEye)));
  }
`
