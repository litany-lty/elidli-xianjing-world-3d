// Distance travelled by the squall line in seconds at nominal wind speed.
// Only the moving front changes pace. Petals and ice fall in elapsed seconds.
export const interval=21.24
const crossing=.257,angle=.259,lead=1.14,station=6.7
export const gustTime=(x,z)=>lead+(x+station+z*angle)*crossing

export function windClock(t){
  const u=Math.max(0,t-7)
  // Positive derivative (>= .29) keeps the front moving in one direction.
  return t-5.1*(1-Math.cos(.092*u))+1.42*(1-Math.cos(.165*u))
}

// Integral of .22 + the current precipitation. A sheltered branch
// recovers slowly during a lull and fills faster in a dense shower.
export function snowDepthAt(t){
  const first=.34*(Math.cos(-1.42)-Math.cos(.137*t-1.42))/.137
  const second=.16*(Math.cos(.2)-Math.cos(.053*t+.2))/.053
  return .72*t+first+second
}

function snowfall(t){
  return .5+.34*Math.sin(.137*t-1.42)+.16*Math.sin(.053*t+.2)
}

export function gustPower(t,sheets=snowfall(t)){
  return .89+.31*Math.sin(.235*t+.22)+.19*Math.sin(.624*t)+.12*sheets
}

export function updateWind(front,t){
  const flow=windClock(t)
  const sheets=snowfall(t)
  const strength=gustPower(t,sheets)
  // Separate transport speeds at branch and cloud height.
  front.set(flow,strength,.76*t+.24*flow,sheets)
}

// Find a real release time from the phase at which the front hit a branch.
// This runs on the frame an event is born, including after a camera cut.
export function releaseTime(phase){
  if(phase<=7)return phase
  let lo=phase-2.84,hi=phase+10.2
  for(let i=0;i<16;i++){
    const mid=(lo+hi)*.5
    if(windClock(mid)<phase)lo=mid
    else hi=mid
  }
  return (lo+hi)*.5
}

export const windMath=`
  float windAge(vec2 p,float lag){
    return mod(weatherFront.x-lag-${lead}-(p.x+${station}+p.y*${angle})*${crossing}+.64,${interval});
  }
  float snowWind(vec2 p,float lag){
    float s=windAge(p,lag);
    float blow=smoothstep(.0,.6,s)*(1.-smoothstep(.62,1.46,s));
    return weatherFront.y*(blow-.31*smoothstep(.99,1.54,s)*(1.-smoothstep(1.54,2.38,s)));
  }
`

export const windField='uniform vec4 weatherFront;\n'+windMath

// Project the same moving cloud onto the actual receiving surface, the
// sky dome and the water reflection. Use a low sheet where the peaks
// catch light. The local light of a paper lantern is independent of it.
export const cloudSheet=`
  uniform vec4 weatherFront;
  float cloudCover(sampler2D field,vec2 base){
    vec2 drift=weatherFront.z*vec2(3.51,.904);
    vec2 uv=(base-drift)*vec2(.0041,.00327)+vec2(.324,.718);
    float broad=texture2D(field,uv).r;
    float scud=texture2D(field,uv*2.37+vec2(.083* broad,.0018*weatherFront.z)).r;
    float density=.72*broad+.28*scud+.19*(weatherFront.w-.5);
    return smoothstep(.323,.695,density);
  }
  vec2 shadowBase(vec3 p){
    vec3 sun=skyKey(vec3(.294,.261,-.92));
    return p.xz-p.y*sun.xz/max(.145,sun.y);
  }
  float cloudShade(sampler2D field,vec3 p){
    float body=cloudCover(field,shadowBase(p));
    return body*(.26+.49*weatherFront.w);
  }
`
