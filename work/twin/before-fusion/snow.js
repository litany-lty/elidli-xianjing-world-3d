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
  float contact=clamp(1.+(bed.g-.55)*3.28,.49,1.055);
  float rough=clamp(bed.b*1.37-.385,.52,.94);
  float translucent=clamp(bed.a*2.-.5,0.,1.);
  float granules=texture2D(powder,field*4.7).r-.56;
  float airPockets=texture2D(flecks,field*4.+mantle*.16).r;
  float powderRelief=.041*bankHeight+.005*granules+.009*(airPockets-.5);
  vec2 facing=vec2(.575,.577);
  vec2 a1=texture2D(crystals,drift.zy).rg-facing;
  vec2 a2=texture2D(crystals,drift.xz).rg-facing;
  vec2 a3=texture2D(crystals,drift.xy).rg-facing;
  vec3 grain=vec3(0.,a1.y,a1.x)*projections.x+vec3(a2.x,0.,a2.y)*projections.y+
    vec3(a3,0.)*projections.z;
  float loose=clamp(.875+.32*bankHeight+.11*granules+.105*(airPockets-.5),.56,1.04);
  vec3 white=mix(vec3(.758,.793,.962),vec3(.992,.988,1.),smoothstep(-.27,.14,bankHeight));
  vec3 fresh=white*contact*loose;
`

// Fold the lip into the powder relief before evaluating the surface gradient.
const snowNormal='normalize(roughen(normal,powderRelief)+mat3(viewMatrix)*grain*.88)'

// The paver UVs follow the two edges of each individual slab, even on bends.
export const driftOnWalk=`
  float shoulder=abs(localUV.x);
  float joint=abs(2.*localUV.y-1.);
  float lip=smoothstep(.73,.985,joint);
  float seam=smoothstep(.835,.993,joint+.059*(airPockets-.5));
  float bankSide=1.-smoothstep(-.86,.14,localUV.x);
  float lee=smoothstep(.29,1.,shoulder+.096*sin(groundPoint.z*2.2)+.12*bankSide);
  float deposit=(.348+.43*bankSide)*lee+.159*lip+.745*bankHeight+.39*granules
    +.86*(mantle-.46)+.39*(airPockets-.5);
  float frost=smoothstep(.416,.683,deposit);
  float slush=smoothstep(.246,.637,deposit);
  float thaw=(1.-smoothstep(.79,.995,shoulder))*(1.-.92*seam)*smoothstep(.36,.91,faceN.y);
  float cover=frost*smoothstep(.39,.8,faceN.y);
  vec3 wetStone=mix(diffuseColor.rgb*vec3(1.04,1.03,1.26),vec3(.19,.192,.263),.35*slush);
  diffuseColor.rgb=mix(wetStone*(.826-.641*seam),fresh*.9,cover);
  powderRelief+=.005*frost;
  vec3 snowN=${snowNormal};
  normal=normalize(mix(normal,snowN,cover));
`
export const deepSnow=`
  float cover=smoothstep(.18,.62,diffuseColor.g);
  diffuseColor.rgb*=mix(vec3(.65,.71,.76),fresh,cover);
  normal=${snowNormal};
`

// Anchor the last millimetres of frost to the same points on the underlying
// material and the snow. Project obliquely so vertical lips get detail too.
export const edgeField=`
  uniform vec2 edgeOffset;
  vec2 crumbled(vec3 p) {
    vec2 uv=vec2(p.x+.53*p.z+.29*p.y,p.y-.73*p.z+.18*p.x);
    float shelf=texture2D(flecks,uv*1.43+edgeOffset).r;
    float ice=texture2D(flecks,uv.yx*6.18-edgeOffset).r;
    return vec2(shelf,ice);
  }
`
export const windblownSnow=`
  vec2 crust=crumbled(groundPoint)-.65;
  float lipScale=clamp(localUV.y*52.,.25,1.);
  // Only cut into the signed depth. A sheltered clump can keep the full
  // overhang, but it cannot bring a buried triangle back above the rock.
  float bite=.001-.061*crust.x-.024*crust.y-.018*granules-.015*bankHeight;
  float margin=localUV.x-lipScale*clamp(bite,0.,.034);
  float rounding=smoothstep(-.006*lipScale,.043*lipScale,margin);
  powderRelief+=lipScale*(.006*rounding+.009*crust.x+.0016*crust.y);
  normal=${snowNormal};
  float transition=.032*lipScale+min(.014,.75*fwidth(margin));
  float cover=smoothstep(0.,transition,margin);
  if(margin<=0.)discard;
  vec3 wetIce=vec3(.289,.326,.413);
  diffuseColor.rgb*=fresh*mix(wetIce,vec3(1.),cover);
`

export const remnants=`
  float up=clamp(smoothAxis.y,0.,1.);
  vec2 crust=crumbled(groundPoint);
  // Both wood and rock already sample the local pits. Let ice collect in
  // those hollows while leaving the negative-v bark fissures exposed.
  float ledge=step(0.,localUV.y)*smoothstep(.055,.59,up)*smoothstep(.14,.34,groundPoint.y);
  float ice=dot(crust,vec2(.55,.45))+.102*(up-.58)+.13*(.68-pits);
  float damp=ledge*smoothstep(.39,.82,crust.x+.15*(.68-pits));
  float fleck=ledge*smoothstep(.749,.906,ice);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.759,.799,.849),damp);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.623,.676,.792),fleck*.73);
`

export const scatter=`
  vec3 sunRay=normalize(vec3(.49,.28,-.856));
  vec3 H=normalize(sunRay-ray);
  float along=max(0.,dot(N,H));
  // Estimate sun exposure independently of the snow or stone albedo.
  float directShare=reflectedLight.directDiffuse.g/max(outgoingLight.g,.001);
  float exposure=smoothstep(.12,.44,directShare);
  float topLight=clamp(.52+.48*dot(faceN,sunRay),0.,1.);
  float forwardLight=pow(max(.0,dot(ray,sunRay)),3.);
  float rim=pow(clamp(1.+dot(ray,faceN),0.,1.),3.);
  float wing=rim*(.14+.86*forwardLight)*(.32+.68*exposure);
  vec3 ink=mix(vec3(.948,.965,1.045),vec3(1.016,1.,1.009),exposure);
  outgoingLight*=mix(vec3(1.),ink,cover);
  // Broad transmission follows the snowbank, fine glints follow the grains.
  outgoingLight+=cover*translucent*(.046*topLight*vec3(.75,.8,1.)
                 +wing*vec3(.259,.159,.102));
  float reflection=pow(along,mix(137.,21.,rough));
  float flake=dot(grain,vec3(.73,-.87,1.55));
  float crystalsLit=smoothstep(.143,.25,flake)*pow(along,43.);
  float closeRange=1.-smoothstep(3.4,13.,d);
  outgoingLight+=vec3(1.,.915,.834)*cover*(reflection*.027+
    crystalsLit*.146*closeRange)*(.12+.88*exposure);
`
export const thawed=`
  // Melt collects in the grain and smooths the reflection across its pits.
  vec2 runnels=vec2(snowP.x+.24*snowP.z,snowP.z-.16*snowP.x);
  float water=texture2D(flecks,runnels*vec2(.84,2.27)+.11*mantle).r;
  float film=smoothstep(.25,.73,water+.55*(.7-relief)+.1*slush);
  float openSide=smoothstep(-.27,.76,localUV.x+.54*(mantle-.5));
  vec3 filmN=normalize(mix(faceN,vec3(0.,1.,0.),.26+.38*film));
  float grazing=clamp(1.+dot(ray,filmN),0.,1.);
  float skyAim=max(0.,dot(reflect(ray,filmN),sunRay));
  float cloudLight=.24*pow(skyAim,3.3)+.29*pow(skyAim,16.);
  vec3 skySheen=vec3(.874,.84,1.)*(.021+.076*grazing*grazing);
  vec3 roseSheen=vec3(1.,.832,.737)*cloudLight*(.42+.58*exposure);
  float gloss=thaw*(1.-cover)*(.138+.556*film)*(.47+.91*openSide);
  outgoingLight+=gloss*(skySheen+roseSheen);
`
