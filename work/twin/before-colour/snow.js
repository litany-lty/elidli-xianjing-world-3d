// Snow 02, Rob Tuytel / Poly Haven (CC0). A tile spans two metres.
// The baked texture packs height, occlusion, roughness and transmission.
// Colour is supplied by the sky, nearby blossom and the underlying material.
export const snowUniforms=`
  uniform sampler2D powder;
  uniform sampler2D crystals;
`
export const snowSample=`
  vec3 snowP=groundPoint;
  vec3 faceN=normalize(normal*mat3(viewMatrix));
  vec3 projections=pow(abs(faceN),vec3(4.));
  projections/=max(dot(projections,vec3(1.)),.0001);
  // World-space projection also covers near-vertical sides of the snow caps.
  vec2 field=snowP.xz*.5+vec2(.23,.69)*snowP.y;
  float mantle=texture2D(flecks,field*.48).r;
  vec3 drift=snowP*.5+vec3(.051,.025,.042)*(mantle-.5);
  vec4 bed=texture2D(powder,drift.xz)*projections.y+
           texture2D(powder,drift.zy)*projections.x+
           texture2D(powder,drift.xy)*projections.z;
  float bankHeight=bed.r-.56;
  float contact=clamp(1.+(bed.g-.55)*4.2,.44,1.075);
  float rough=clamp(bed.b*1.37-.385,.52,.94);
  float translucent=clamp(bed.a*2.-.5,0.,1.);
  float granules=texture2D(powder,field*4.7).r-.56;
  float airPockets=texture2D(flecks,field*4.+mantle*.16).r;
  float powderRelief=.059*bankHeight+.009*granules+.017*(airPockets-.5);
  vec2 facing=vec2(.575,.577);
  vec2 a1=texture2D(crystals,drift.zy).rg-facing;
  vec2 a2=texture2D(crystals,drift.xz).rg-facing;
  vec2 a3=texture2D(crystals,drift.xy).rg-facing;
  vec3 grain=vec3(0.,a1.y,a1.x)*projections.x+vec3(a2.x,0.,a2.y)*projections.y+
    vec3(a3,0.)*projections.z;
  vec3 snowN=normalize(roughen(normal,powderRelief)+mat3(viewMatrix)*grain*1.26);
  float loose=clamp(.87+.39*bankHeight+.16*granules+.135*(airPockets-.5),.53,1.09);
  vec3 white=mix(vec3(.747,.817,.951),vec3(1.,.99,1.),smoothstep(-.27,.14,bankHeight));
  vec3 fresh=white*contact*loose;
`

// The paver UVs follow the two edges of each individual slab, even on bends.
export const driftOnWalk=`
  float shoulder=abs(localUV.x);
  float joint=abs(2.*localUV.y-1.);
  float lip=smoothstep(.73,.985,joint);
  float bankSide=1.-smoothstep(-.86,.14,localUV.x);
  float lee=smoothstep(.29,1.,shoulder+.096*sin(groundPoint.z*2.2)+.12*bankSide);
  float deposit=(.48+.28*bankSide)*lee+.214*lip+.745*bankHeight+.39*granules
    +.86*(mantle-.46)+.39*(airPockets-.5);
  float frost=smoothstep(.416,.659,deposit);
  float slush=smoothstep(.246,.637,deposit);
  float thaw=1.-smoothstep(.76,.996,shoulder);
  float cover=frost*smoothstep(.39,.8,faceN.y);
  vec3 wetStone=mix(diffuseColor.rgb*vec3(1.1,1.09,1.29),vec3(.341,.363,.414),.54*slush);
  diffuseColor.rgb=mix(wetStone,fresh*.95,cover);
  normal=normalize(mix(normal,snowN,cover));
`
export const deepSnow=`
  float cover=smoothstep(.18,.62,diffuseColor.g);
  diffuseColor.rgb*=mix(vec3(.65,.71,.76),fresh,cover);
  normal=snowN;
`

// Anchor the last millimetres of frost to the same points on the underlying
// material and the snow. Project obliquely so vertical lips get detail too.
export const edgeField=`
  uniform vec2 edgeOffset;
  float crumbled(vec3 p) {
    vec2 uv=vec2(p.x+.53*p.z+.29*p.y,p.y-.73*p.z+.18*p.x);
    float shelf=texture2D(flecks,uv*1.67+edgeOffset).r;
    float ice=texture2D(flecks,uv*7.12-edgeOffset).r;
    return .62*shelf+.38*ice;
  }
`
export const windblownSnow=`
  float crumbs=crumbled(groundPoint);
  float scale=clamp(localUV.y*58.,.28,1.);
  float margin=localUV.x+scale*(.089*(crumbs-.558)+.032*granules+.029*bankHeight);
  float cover=smoothstep(0.,.034*scale,margin);
  if(margin<0.)discard;
  vec3 blueIce=vec3(.567,.637,.757);
  diffuseColor.rgb*=fresh*mix(blueIce,vec3(1.),.21+.79*cover);
  normal=snowN;
`

export const remnants=`
  float up=clamp(smoothAxis.y,0.,1.);
  float ice=crumbled(groundPoint)+.18*up+.15*(texture2D(flecks,groundPoint.xz*.42+groundPoint.y*.43).r-.5);
  // Negative v marks vertical splits in the old bark.
  float fleck=step(0.,localUV.y)*smoothstep(.729,.822,ice)
    *smoothstep(.07,.62,up)*smoothstep(.14,.34,groundPoint.y);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.704,.744,.841),fleck*.89);
`

export const scatter=`
  vec3 sunRay=normalize(vec3(.49,.28,-.856));
  vec3 H=normalize(sunRay-ray);
  float along=max(0.,dot(N,H));
  float topLight=clamp(.52+.48*dot(N,sunRay),0.,1.);
  float scatter=pow(max(.0,dot(ray,sunRay)),3.);
  float rim=pow(1.-max(0.,dot(-ray,N)),3.);
  float wing=(.15+.65*rim)*(.19+.81*scatter);
  float shadow=smoothstep(.08,.72,dot(outgoingLight,vec3(.2,.7,.1)));
  vec3 ink=mix(vec3(.781,.815,.963),vec3(1.054,1.023,1.015),shadow);
  outgoingLight*=mix(vec3(1.),ink,cover);
  // Approximate soft transmission on thin edges, retain the cool core.
  outgoingLight+=cover*translucent*(.051*topLight*vec3(.68,.78,1.)
                 +wing*vec3(.36,.254,.217));
  float reflection=pow(along,mix(137.,21.,rough));
  float flake=dot(grain,vec3(.73,-.87,1.55));
  float crystalsLit=smoothstep(.121,.21,flake)*pow(along,43.);
  float closeRange=1.-smoothstep(3.4,13.,d);
  outgoingLight+=vec3(1.,.941,.846)*cover*(reflection*.046+
    crystalsLit*.42*closeRange)*(.27+.73*shadow);
`
export const thawed=`
  vec3 skyRay=reflect(ray,N);
  float gleam=pow(max(.0,dot(skyRay,normalize(vec3(.46,.26,-.852)))),29.);
  float gloss=(.031+.37*gleam)*thaw*(1.-cover);
  outgoingLight+=gloss*vec3(.96,.773,.738);
`
