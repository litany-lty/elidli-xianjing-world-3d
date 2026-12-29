import * as T from 'three'
import {snowDepthAt} from './lake-wind.js'

// Each 3.6 m plot retains the two latest releases overhead and the two
// latest deposits below. History belongs to the visit, not the loaded
// mesh. The texture can be disposed and recreated on a trip to the peaks.
const pitch=3.6,cols=64,rows=96
const offsetX=32,offsetZ=60
const plane=cols*rows*4

export function snowHistory(){
  return {plots:new Float32Array(4*plane),shelf:null,lastFront:-1}
}

export function winterLoad(world){
  const history=world.assets.snowHistory.plots
  const texture=new T.DataTexture(history,cols,rows*4,T.RGBAFormat,T.FloatType)
  texture.needsUpdate=true
  world.owned.add(texture)
  const depth={value:0}
  let dirty=false
  function stamp(x,z,t,strength,bed){
    const i=Math.floor(x/pitch)+offsetX,j=Math.floor(z/pitch)+offsetZ
    if(i<0||i>=cols||j<0||j>=rows)return
    const k=(bed?2*plane:0)+4*(j*cols+i)
    const when=snowDepthAt(t)
    // Several tips can shed into one plot during the same shower. Do not
    // move a visible mark to the next tip or replay it after a portal.
    if(history[k+3]>0){
      const elapsed=when-history[k+2]
      if(elapsed<0 || (elapsed<=1.7 && history[k+3]>=strength))return
    }
    history.copyWithin(k+plane,k,k+4)
    history[k]=x
    history[k+1]=z
    history[k+2]=when
    history[k+3]=strength
    dirty=true
  }
  function update(t){
    depth.value=snowDepthAt(t)
    if(dirty)texture.needsUpdate=true
    dirty=false
  }
  return {stamp,update,uniforms:{snowEvents:{value:texture},newSnow:depth}}
}

// Four neighbouring centres cover a disk of radius half a plot, including
// points either side of a plot boundary. Snowfall, not wall time, buries it.
export const snowRecord=`
  uniform highp sampler2D snowEvents;
  uniform float newSnow;
  float snowImprint(vec3 p,bool ground){
    vec3 delta=p-cameraPosition;
    float near=1.-smoothstep(324.,1024.,dot(delta,delta));
    if(near<=0.)return .0;
    vec2 cell=p.xz/${pitch}+vec2(${offsetX}.,${offsetZ}.)-.5;
    ivec2 lower=ivec2(floor(cell));
    if(lower.x<0 || lower.y<0 || lower.x>=${cols-1} || lower.y>=${rows-1})return .0;
    float amount=0.;
    for(int iy=0;iy<2;iy++)for(int ix=0;ix<2;ix++){
      ivec2 at=lower+ivec2(ix,iy+(ground?${2*rows}:0));
      for(int slot=0;slot<2;slot++){
        vec4 mark=texelFetch(snowEvents,at+ivec2(0,${rows}*slot),0);
        if(mark.w<=0.)continue;
        float age=newSnow-mark.z;
        vec2 axis=p.xz-mark.xy;
        if(ground)axis=vec2(.97*axis.x+.25*axis.y,1.68*axis.y-.43*axis.x);
        float spread=ground?1.09:2.94;
        float place=1.-smoothstep(.042,spread,dot(axis,axis));
        float arrival=smoothstep(.0,ground?.38:.53,age);
        float refill=1.-smoothstep(1.3,ground?21.:43.,age);
        amount=max(amount,mark.w*place*arrival*refill);
      }
    }
    return near*amount;
  }
`

export const shedCap=`
  if(localUV.y>.0001 && localUV.x>0. && groundPoint.y>1.59){
    float lost=snowImprint(groundPoint,false);
    // Leave a bonded layer on the bark. Bring the real surface down,
    // then use the remaining signed thickness to reopen its torn lip.
    float flake=sin(7.1*groundPoint.x+5.6*groundPoint.z)+.57*cos(13.7*groundPoint.y);
    float exposed=clamp(.86+.21*flake,.48,1.);
    float depth=min(.82*localUV.x,.116)*lost*exposed;
    vec3 shift=vec3(normal.x*.69,max(.29,normal.y),normal.z*.69)*depth;
    transformed-=shift/modelMatrix[0][0];
    groundPoint-=shift;
    localUV.x-=depth+lost*.028*exposed;
  }
`

export const freshDrift=`
  if(!pooled){
    float settlement=snowImprint(snowP,true)*smoothstep(.59,.88,faceN.y);
    float mound=settlement*smoothstep(.11,.571,settlement+.47*granules+.18*(mantle-.52));
    deposit+=mound*(.46+.29*(airPockets-.5));
    powderRelief+=.019*mound;
  }
`
