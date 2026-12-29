import {CanvasTexture} from 'three'
import {seed} from './sculpt.js'
import {freshDrift} from './snow-load.js'

// A small silhouette of the west orchard for the metre-wide puddles.
// Branches are projected in metres along the bank, once at map load.
export function canopyReflection() {
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 512
  const ctx = sheet.getContext('2d')
  ctx.scale(sheet.width / 20, -sheet.height / 10)
  ctx.translate(32,-10)
  ctx.lineCap = 'round'
  const rng = seed(65911)
  function limb(x,y,angle,length,radius,levels) {
    const end = x + length * Math.sin(angle)
    const height = y + length * Math.cos(angle)
    ctx.lineWidth = radius
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo((x+end)*.5 + length*(rng()-.5)*.53, y+length*.52, end,height)
    ctx.stroke()
    if (levels === 0) {
      ctx.beginPath()
      ctx.ellipse(end,height,.089,.056,angle,0,Math.PI*2)
      ctx.fill()
      return
    }
    for (const side of [-1,1]) {
      limb(end,height,angle*.74+side*(.17+.67*rng()),length*(.57+.27*rng()),radius*.62,levels-1)
    }
  }
  for (const x of [-27.72,-24.57,-22.64,-20.18]) {
    const size = x>-21 ? 1.23 : 1.04
    limb(x,.9,.31*(rng()-.5),1.92*size,.41,5)
    for (let i=0;i<4;i++) {
      limb(x,2.4*size,1.95*(rng()-.5),1.15*size,.148,5)
    }
  }
  return new CanvasTexture(sheet)
}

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
  // Streaks build across the prevailing wind. At a distance the filtered
  // grain merges into a continuous surface, including the water's reflection.
  vec2 wind=vec2(.91*snowP.x+.42*snowP.z,.91*snowP.z-.42*snowP.x);
  float sastrugi=texture2D(flecks,wind*vec2(.48,2.65)+.21*mantle).r;
  float ripples=(sastrugi-.5)*smoothstep(.53,.94,faceN.y);
  float bankHeight=bed.r-.56+.115*ripples;
  float contact=clamp(1.+(bed.g-.55)*2.16,.65,1.042);
  float rough=clamp(bed.b*1.37-.385,.52,.94);
  float translucent=clamp(bed.a*2.-.5,0.,1.);
  float granules=texture2D(powder,field*4.7).r-.56;
  float airPockets=texture2D(flecks,field*4.+mantle*.16).r;
  // The coarser wind scallops survive at walking distance. The crystals
  // and the small pits use the existing mip chain when viewed in flight.
  float powderRelief=.008*ripples+.037*bankHeight+.0037*granules+.005*(airPockets-.5)+.013*(mantle-.5);
  vec2 facing=vec2(.575,.577);
  vec2 a1=texture2D(crystals,drift.zy).rg-facing;
  vec2 a2=texture2D(crystals,drift.xz).rg-facing;
  vec2 a3=texture2D(crystals,drift.xy).rg-facing;
  vec3 grain=vec3(0.,a1.y,a1.x)*projections.x+vec3(a2.x,0.,a2.y)*projections.y+
    vec3(a3,0.)*projections.z;
  float loose=clamp(.875+.32*bankHeight+.11*granules+.105*(airPockets-.5),.56,1.04);
  float compact=smoothstep(-.23,.142,bankHeight+.18*(mantle-.5));
  vec3 white=mix(vec3(.664,.769,.898),vec3(.995,.993,.977),compact);
  vec3 fresh=white*contact*loose*(.931+.123*mantle+.181*ripples);
`

// Fold the lip into the powder relief before evaluating the surface gradient.
const snowNormal='normalize(roughen(normal,powderRelief)+mat3(viewMatrix)*grain*.61)'

// The paver UVs follow the two edges of each individual slab, even on bends.
export const driftOnWalk=`
  bool pooled=localUV.y<-.5;
  float shoulder=abs(localUV.x);
  float joint=abs(2.*localUV.y-1.);
  float lip=smoothstep(.73,.985,joint);
  float seam=smoothstep(.835,.993,joint+.059*(airPockets-.5));
  float bankSide=1.-smoothstep(-.86,.14,localUV.x);
  // The clear strip wanders across the paving. A long gust crosses
  // several flagstones, with a softer compacted bed inside the track.
  float sweep=texture2D(flecks,snowP.xz*vec2(.129,.072)+.039*mantle).r;
  float tread=abs(localUV.x+.13*sin(.76*snowP.z+.63*snowP.x)+.29*(sweep-.51));
  float lee=smoothstep(.19,.92,tread+.12*bankSide+.22*(mantle-.52));
  float deposit=(.55+.1*bankSide)*lee+.098*lip+.29*bankHeight+.19*granules
    +.51*(mantle-.5)+.22*(airPockets-.5)+.27*(grit-.5)+.47*(sweep-.46);
  // Powder blows across the already worn centre in intervening tongues.
  // Keep the meandering wet seam and the deeper puddles open.
  float west=1.-smoothstep(10.,17.,abs(snowP.x+17.));
  float apron=west*smoothstep(-11.,3.,snowP.z)*(1.-smoothstep(34.,45.,snowP.z));
  float gust=texture2D(flecks,vec2(snowP.z+.37*snowP.x,snowP.x)*vec2(.174,.057)).r;
  float fill=apron*(1.-.68*lee);
  deposit+=fill*(.183+.62*(gust-.535)+.15*ripples);
  float steps=smoothstep(142.,153.,-snowP.z);
  deposit+=steps*(.062+.149*lee+.19*lip+.128*(airPockets-.5));
  ${freshDrift}
  float frost=smoothstep(.274,.479,deposit);
  float slush=smoothstep(.025,.369,deposit);
  float thaw=(1.-smoothstep(.79,.995,shoulder))*(1.-.92*seam)*smoothstep(.36,.91,faceN.y);
  float settled=smoothstep(.24-.22*steps,.78-.27*steps,faceN.y);
  float scallop=.14*(mantle-.5)+.11*(seams-.5)+.085*(grit-.51)+.074*(flakes-.61);
  float riser=steps*(1.-smoothstep(-.096,.038,localUV.y+scallop));
  settled*=1.-riser*(.86-.47*lee);
  float rime=steps*smoothstep(.44,.73,lee+scallop+.36*(sweep-.42));
  settled=max(settled,rime*smoothstep(-.16,.02,localUV.y+scallop)*.82);
  float cover=pooled?0.:frost*settled;
  vec3 wetStone=mix(diffuseColor.rgb*vec3(.963,.972,1.),vec3(.093,.097,.108),.24*slush);
  wetStone+=steps*vec3(.058,.071,.089)*clamp(.68+1.41*(seams-.45)+1.63*(flakes-.6)+.59*grit-.45*split,.18,1.7);
  vec3 packedSnow=fresh*mix(vec3(.66,.74,.84),vec3(1.),smoothstep(.32,.77,deposit));
  float infill=smoothstep(.19,.88,slush+.53*lee+.37*steps);
  float cut=seam*(.34-.23*infill)+.035*lip;
  diffuseColor.rgb=mix(wetStone*(.74-cut),packedSnow,cover);
  diffuseColor.rgb+=vec3(.072,.096,.125)*seam*infill*(1.-cover);
  powderRelief+=.005*frost;
  vec3 snowN=normalize(roughen(normal,powderRelief*.64)+mat3(viewMatrix)*grain*.53);
  vec3 worn=normalize(mix(normal,stoneDetail,.58));
  normal=normalize(mix(worn,snowN,cover));
`
export const deepSnow=`
  float cover=smoothstep(.18,.62,diffuseColor.g);
  diffuseColor.rgb*=mix(vec3(.65,.71,.76),fresh,cover);
  // Leave exposed gravel under the overhanging bank. The line of ice
  // follows the real water height even on the steep side facing the reeds.
  float eroded=(1.-smoothstep(.51,.83,faceN.y))*(1.-smoothstep(.46,.96,snowP.y+.21*ripples));
  float shelf=smoothstep(.335,.71,bankHeight+.61*airPockets+.46*faceN.y);
  vec3 shale=mix(vec3(.045,.052,.061),vec3(.217,.225,.242),mantle);
  shale*=.69+.72*bankHeight+.36*airPockets+.34*granules;
  vec3 ledge=mix(shale,vec3(.524,.61,.691)*contact,shelf*shelf);
  ledge*=.44+.56*smoothstep(.015,.38,snowP.y+.15*granules);
  diffuseColor.rgb=mix(diffuseColor.rgb,ledge,eroded);
  cover*=1.-eroded*(1.-shelf);
  if(snowP.x>87. && abs(snowP.z+29.)<16. && snowP.y<1.15){
    // Rippled wet sand merges into wind-blown snow above the tide line.
    float bay=smoothstep(87.,93.,snowP.x)*(1.-smoothstep(10.,16.,abs(snowP.z+29.)));
    float sandLine=snowP.y+.21*(mantle-.57)+.126*bankHeight+.054*(airPockets-.54);
    float lip=smoothstep(.28,.56,sandLine+.12*granules+.14*sin(.82*snowP.z));
    float dry=smoothstep(.012,.286,sandLine+.058*sin(snowP.z*1.23));
    vec3 sand=mix(vec3(.124,.088,.066),vec3(.566,.355,.167),dry);
    float rake=sin(37.*snowP.x+6.*snowP.z+13.*mantle+1.24*airPockets);
    sand*=.87+.14*airPockets+.031*rake+.38*granules;
    float foam=1.-smoothstep(.008,.062,abs(snowP.y+.055*(airPockets-.62)));
    sand=mix(sand,vec3(.591,.709,.748),foam*smoothstep(.23,.75,airPockets));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(sand,.94*fresh,lip),bay);
    cover=mix(cover,lip,bay);
  }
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
  float bite=.002-.046*crust.x-.019*crust.y-.012*granules-.016*bankHeight-.026*(mantle-.5);
  float margin=localUV.x-lipScale*clamp(bite,0.,.033);
  float rounding=smoothstep(-.004*lipScale,.031*lipScale,margin);
  powderRelief+=lipScale*(.0048*rounding+.005*crust.x+.0012*crust.y);
  normal=${snowNormal};
  float transition=.021*lipScale+min(.009,.75*fwidth(margin));
  float cover=smoothstep(0.,transition,margin);
  if(margin<=0.)discard;
  vec3 wetIce=vec3(.204,.281,.375)*(.86+.36*airPockets);
  float lipShade=1.-smoothstep(.027,.093,margin/lipScale);
  vec3 lipTint=mix(vec3(1.),vec3(.742,.869,.967),lipShade);
  diffuseColor.rgb*=fresh*mix(wetIce,lipTint,cover);
`

export const remnants=`
  float up=clamp(smoothAxis.y,0.,1.);
  vec2 crust=crumbled(groundPoint);
  // Both wood and rock already sample the local pits. Let ice collect in
  // those hollows while leaving the negative-v bark fissures exposed.
  float ledge=step(0.,localUV.y)*smoothstep(.055,.59,up)*smoothstep(.14,.34,groundPoint.y);
  float ice=dot(crust,vec2(.55,.45))+.102*(up-.58)+.13*(.68-pits);
  float damp=ledge*smoothstep(.39,.82,crust.x+.15*(.68-pits));
  // Snow settles on ledges, including those too small to carry a mesh.
  // Bias hollows to the lee side of the rock, leaving the wall below wet.
  float slope=ice+.321*up-.084*smoothAxis.x+.108*(relief-.53);
  float frost=ledge*smoothstep(.637,.812,slope)*smoothstep(.277,.74,up);
  vec3 chalk=vec3(.83,.907,.99)*(.74+.31*crust.y+.083*crust.x);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.673,.786),damp);
  diffuseColor.rgb=mix(diffuseColor.rgb,chalk,frost);
`

export const scatter=`
  vec3 sunRay=skyKey(normalize(vec3(.297,.269,-.944)));
  vec3 H=normalize(sunRay-ray);
  float along=max(0.,dot(N,H));
  // Estimate sun exposure independently of the snow or stone albedo.
  float directShare=reflectedLight.directDiffuse.g/max(outgoingLight.g,.001);
  float exposure=smoothstep(.12,.44,directShare);
  float topLight=clamp(.52+.48*dot(faceN,sunRay),0.,1.);
  float forwardLight=pow(max(.0,dot(ray,sunRay)),3.);
  float rim=pow(clamp(1.+dot(ray,faceN),0.,1.),3.);
  float wing=rim*(.14+.86*forwardLight)*(.32+.68*exposure);
  vec3 ink=mix(vec3(.773,.899,1.057),vec3(1.148,1.051,.942),exposure);
  outgoingLight*=mix(vec3(1.),ink,cover);
  // Broad transmission follows the snowbank, fine glints follow the grains.
  outgoingLight+=cover*translucent*(.078*topLight*vec3(.75,.8,1.)
                 +wing*vec3(.341,.193,.107));
  float reflection=pow(along,mix(137.,21.,rough));
  float flake=dot(grain,vec3(.73,-.87,1.55));
  float crystalsLit=smoothstep(.161,.267,flake)*pow(along,33.);
  float closeRange=1.-smoothstep(3.4,13.,d);
  // A few oriented grains flash at grazing angles. Fade below the size
  // of a pixel instead of using screen-space noise when the player moves.
  float grainScale=max(length(dFdx(snowP)),length(dFdy(snowP)));
  float broadside=smoothstep(.56,.93,dot(faceN,H)+.79*flake);
  float facet=smoothstep(.657,.829,airPockets-.23*bankHeight)*broadside;
  float sparks=facet*(1.-smoothstep(.005,.019,grainScale));
  vec3 flash=orbit.w<0.?vec3(1.,.867,.679):mix(vec3(.52,.72,1.),vec3(1.,.94,.78),orbit.w);
  outgoingLight+=flash*cover*(reflection*.041+
    (crystalsLit*.43+sparks*.73)*closeRange)*(.14+.86*exposure);
`
export const thawed=`
  // Melt collects in the grain and smooths the reflection across its pits.
  vec2 runnels=vec2(snowP.x+.24*snowP.z,snowP.z-.16*snowP.x);
  float water=texture2D(flecks,runnels*vec2(.84,2.27)+.11*mantle).r;
  float film=smoothstep(.29,.76,water+.38*(.65-relief)+.1*slush);
  float openSide=smoothstep(-.27,.76,localUV.x+.54*(mantle-.5));
  vec3 filmN=normalize(mix(faceN,vec3(0.,1.,0.),.26+.38*film));
  float grazing=clamp(1.+dot(ray,filmN),0.,1.);
  float skyAim=max(0.,dot(reflect(ray,filmN),sunRay));
  float cloudLight=.078*pow(skyAim,3.3)+.128*pow(skyAim,16.);
  vec3 skySheen=vec3(.874,.892,1.)*(.011+.047*grazing*grazing);
  vec3 roseSheen=vec3(1.,.832,.737)*cloudLight*(.45+.55*exposure);
  float gloss=thaw*(1.-cover)*(.141+.56*film)*(.53+.62*openSide);
  outgoingLight+=gloss*(skySheen+roseSheen);
  if(pooled){
    // A ray from the wet bed meets the row of trees beyond the west verge.
    // The water stays level as the view turns and the broken stone edges
    // form the actual shore of each pool, including in side views.
    vec3 r=reflect(ray,normalize(vec3(.012*(water-.5),1.,.015*(mantle-.5)+.006*granules)));
    float groveZ=16.8-5.7*(1.-smoothstep(19.,23.,snowP.z));
    float reach=max(0.,snowP.z-groveZ)/max(.085,-r.z);
    vec2 silhouette=(snowP.xy+reach*r.xy+vec2(32.,0.))/vec2(20.,10.);
    float branches=texture2D(wetCanopy,silhouette).a*smoothstep(.11,.31,-r.z);
    float vapour=texture2D(flecks,r.xz*1.93).r;
    vec3 winterSky=vec3(.415,.479,.613)*(.74+.45*vapour);
    winterSky+=vec3(.226,.151,.093)*pow(max(0.,dot(r,sunRay)),8.);
    float reflectance=.16+.54*pow(1.-clamp(r.y,0.,1.),2.);
    vec3 mirror=mix(winterSky,vec3(.064,.063,.073),branches);
    float rimWet=smoothstep(-1.61,-1.27,localUV.x+.11*(seams-.5));
    float rim=abs(localUV.y+1.5)*2.+.32*(airPockets-.56);
    float ice=smoothstep(.64,1.12,rim+.41*(mantle-.5)+.23*(grit-.53));
    ice=max(ice,.84*(1.-rimWet));
    vec3 gravel=vec3(.047,.058,.069)*(.52+.64*water+.34*grit);
    vec3 slushIce=vec3(.267,.333,.412)*(.66+.43*airPockets+.24*grit);
    outgoingLight=mix(gravel+mirror*reflectance,slushIce,ice);
  }
`
