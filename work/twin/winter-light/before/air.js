import * as T from 'three'
import {random} from '../game/materials.js'

// Tangent coordinates about the break in the cloud deck, shared by the
// sky and the mist in front of the wooded islands.
export const winterSun=`
  // The west-facing court looks through a low bank of peach-coloured
  // haze. Match its falloff on open water, the ridges, and the clouds.
  float westHaze(vec3 dir){
    float slope=dir.y-.061;
    return smoothstep(.865,.995,-dir.x)*exp(-46.*slope*slope);
  }
  float eastHaze(vec3 dir){
    float slope=dir.y-.078;
    return smoothstep(31.,68.,cameraPosition.x)*smoothstep(.64,.99,dir.x)*exp(-32.*slope*slope);
  }
  vec2 solarPlane(vec3 dir){
    return vec2(dot(dir,vec3(.954,0.,.3)),dot(dir,vec3(-.044,.989,.14)));
  }
  vec3 shafts(vec3 dir,vec2 point,sampler2D noiseField,float clock){
    // Trace a fan of shafts back to the same moving gaps above the ridge.
    float y=point.y;
    float u=(point.x-.82*y)/(1.+max(-y,0.)*5.4);
    float rays=texture2D(noiseField,vec2(4.16*u+.0027*clock,.337+.036*y)).r;
    float light=smoothstep(.51,.82,rays);
    float air=exp(-91.*u*u-53.*y*y)*smoothstep(-.03,.118,dir.y);
    return vec3(.265,.182,.111)*air*(.066+.934*light)*(1.-smoothstep(-.026,.042,y));
  }
`

// One small periodic density field, prepared once for all visits. Use
// smoothed interpolation on the lattice rather than layering 2D fog planes.
export function cloudNoise(){
  const size=64
  const count=size**3
  const field=new Float32Array(count)
  const rng=random(1729)
  const mix=(a,b,t)=>a+t*(b-a)
  for(let period=4;period<=size;period*=2){
    const grid=Float32Array.from({length:period**3},()=>rng()-.5)
    const indices=[]
    const weight=.65*Math.pow(4/period,.83)
    for(let i=0;i<size;i++){
      const x=i*period/size,a=Math.floor(x),f=x-a
      indices.push([a,(a+1)%period,f*f*(3-2*f)])
    }
    let index=0
    for(const [z0,z1,tz] of indices){
      for(const [y0,y1,ty] of indices){
        const a=(z0*period+y0)*period,b=(z0*period+y1)*period
        const c=(z1*period+y0)*period,d=(z1*period+y1)*period
        for(const [x0,x1,tx] of indices){
          const top=mix(mix(grid[a+x0],grid[a+x1],tx),mix(grid[b+x0],grid[b+x1],tx),ty)
          const bottom=mix(mix(grid[c+x0],grid[c+x1],tx),mix(grid[d+x0],grid[d+x1],tx),ty)
          field[index++]+=mix(top,bottom,tz)*weight
        }
      }
    }
  }
  const data=Uint8Array.from(field,v=>Math.round(T.MathUtils.clamp(.5+v,0,1)*255))
  const volume=new T.Data3DTexture(data,size,size,size)
  volume.format=T.RedFormat
  volume.minFilter=volume.magFilter=T.LinearFilter
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping
  volume.unpackAlignment=1
  volume.needsUpdate=true
  return volume
}

export const cloudFragment=`
  precision highp sampler3D;
  varying vec2 st;
  uniform sampler3D density;
  uniform sampler2D zMap;
  uniform float clock;
  uniform vec3 eye;
  uniform mat4 unproject;
  uniform mat3 axes;
  float turbulence(vec3 u){
    return texture(density,u).r+.36*(texture(density,u.yzx*3.8).r-.5);
  }
  float body(vec3 point){
    vec3 p=point+vec3(clock*.23,0.,clock*.12);
    float f=turbulence(p*vec3(.017,.028,.017));
    float cover=mix(-8.81,-2.3,smoothstep(18.,59.,length(point.xz-vec2(0.,17.))));
    return cover-point.y+17.2*(f-.48);
  }
  void main(){
    float z=texture2D(zMap,st).r;
    vec4 v=unproject*vec4(st*2.-1.,2.*z-1.,1.);
    vec3 sight=axes*(v.xyz/v.w);
    vec3 dir=normalize(sight);
    float slope=max(-dir.y,.001);
    float nearT=max(.1,(eye.y-5.)/slope);
    float farT=min(length(sight),min(221.,(eye.y+16.)/slope));
    if(nearT>=farT || dir.y>=.0){
      gl_FragColor=vec4(0.);
      return;
    }
    float d=(farT-nearT)/30.;
    float xi=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float sun=pow(max(dot(dir,normalize(vec3(-.661,.023,-.75))),0.),9.);
    float warmth=.26+.74*sun;
    vec3 dim=vec3(.194,.166,.218);
    vec3 lit=mix(vec3(.684,.521,.51),vec3(1.76,.783,.289),warmth);
    vec3 gold=vec3(1.02,.452,.139);
    vec3 colour=vec3(0.);
    float transmit=1.;
    for(int i=0;i<30;i++){
      float t=nearT+(float(i)+xi)*d;
      vec3 P=eye+t*dir;
      float air=body(P);
      if(air< -1.9)continue;
      float densityHere=smoothstep(-1.9,5.9,air)*.41;
      float amount=1.-exp(-densityHere*d);
      float key=body(P+vec3(-2.67,.91,-2.68));
      float edge=clamp(.53+.151*(air-key)-.093*air,0.,1.);
      float shoulder=1.-smoothstep(-2.,6.,air);
      float silver=.78*max(0.,edge-.43)*shoulder;
      vec3 local=mix(dim,lit,edge*.79)+gold*silver*(.36+sun*1.49);
      float gate=exp(-length((P.xz-vec2(-19.,-53.))*vec2(.102,.053)));
      local+=vec3(1.,.421,.135)*(gate*1.14+sun*.18);
      local=mix(local,vec3(.63,.44,.444)+sun*gold*.59,smoothstep(86.,206.,t)*.72);
      colour+=transmit*local*amount;
      transmit*=1.-amount;
      if(transmit<.025)break;
    }
    gl_FragColor=vec4(colour,1.-transmit);
  }`
