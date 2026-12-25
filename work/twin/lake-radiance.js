import {wakeSampling} from './wake-field.js'
import {bridgeRise} from './lake-ground.js'

// Work in hull space, even for receivers fixed to the bank. The same
// cut-off from the canopy, the gunwale and the post reaches the wood,
// its reflection in the water and the moving light on the stones.
export const lanternBeam=`
  uniform vec4 skiffLight;
  uniform mat4 hullInverse;
  uniform vec3 wickCentre;

  float throughHood(vec3 p){
    vec3 path=p-wickCentre;
    float reach=length(path);
    float horizontal=length(path.xz);
    float brass=.19+.81*smoothstep(.18,.58,horizontal/max(.001,reach));
    // The post tapers between 1.398 and 1.365. Its shadow widens as
    // the silk shade moves away from the receiving surface.
    float post=1.;
    if(path.x<-.43){
      float t=(wickCentre.x-1.375)/(-path.x);
      vec3 atPost=wickCentre+t*path;
      float radius=.012+.131*max(0.,1.-t);
      float shade=1.-smoothstep(.023-radius,.048+radius,abs(atPost.z+.362));
      post-=.78*shade*smoothstep(.44,.67,-path.x)*(1.-smoothstep(1.58,1.73,atPost.y));
    }
    // Integrate visibility across the mouth of the elliptical canopy.
    if(p.x<.92){
      float t=(wickCentre.x-.92)/(-path.x);
      vec3 front=wickCentre+t*path;
      vec2 arch=vec2(front.z/.705,(front.y-.472)/1.216);
      float border=length(arch);
      float penumbra=.018+.164*max(.0,1.-t);
      float rib=1.-smoothstep(.01,.047+penumbra,abs(border-1.));
      float inner=1.-smoothstep(.52,1.91,.92-p.x);
      float pass=smoothstep(1.-penumbra,1.+penumbra,border);
      post*=mix(1.,mix(.092+.908*inner,1.,pass)*(1.-.83*rib),smoothstep(0.,.116,.92-p.x));
    }
    if(p.y<.481){
      float t=(wickCentre.y-.449)/max(.01,-path.y);
      vec2 atDeck=wickCentre.xz+t*path.xz;
      float u=min(1.,abs(atDeck.x)/2.97);
      float width=.81*(1.-.85*u*u*u);
      float edge=max(abs(atDeck.y)-width,abs(atDeck.x)-2.97);
      float spread=.018+.144*max(.0,1.-t);
      float mask=1.-smoothstep(-spread,spread,edge);
      post*=1.-.967*mask*(1.-smoothstep(.374,.483,p.y));
    }
    return brass*post;
  }
`

// Converging wave fronts send narrow moving caustics onto outward faces.
// Use the world clock of the lake. Shallow ripples lose contrast with
// height and distance, the broad swell reaches the crown of the vault.
export const lakeCaustic=`
  float waterFocus(sampler2D grainMap,vec3 p,float clock,float span){
    vec2 sheet=vec2(.69*p.x-.81*p.z,.16*p.x+.31*p.z+.88*p.y);
    vec2 scroll=vec2(.043,.108)*clock;
    float broad=texture2D(grainMap,.39*sheet+scroll).r-.5;
    float crossing=texture2D(grainMap,vec2(.81,.63)*sheet-.73*scroll+.33*broad).r-.5;
    float ripple=sin(dot(sheet,vec2(1.37,9.8))+.94*clock+7.6*broad+3.8*crossing);
    float crease=abs(crossing+.58*broad+.101*ripple);
    float ridge=1.-smoothstep(.0,.067+span,crease);
    return .11+.27*smoothstep(-.35,.23,broad)+ridge*ridge*(1.-smoothstep(.008,.116,span));
  }
`

// Project neighbouring reflected rays onto the receiving stone. A small
// Jacobian means their footprints overlap. Sample the same normal map,
// clock and pressure field as the water under the pilot.
export const waveBundle=`
  ${wakeSampling}
  uniform sampler2D surfaceSlopes;
  uniform float lakeClock;
  vec2 deflection(vec2 p){
    float t=lakeClock*.68;
    vec2 flow=texture2D(surfaceSlopes,p*.056+t*vec2(-.013,.009)).rg-.5;
    vec2 waves=texture2D(surfaceSlopes,p*vec2(.179,.442)+t*vec2(.027,.072)+.033*flow).rg-.5;
    return .18*(.27*flow+.59*waves+1.26*surfaceWake(p).xy);
  }
  float concentration(vec2 p,float y){
    vec2 a=deflection(p);
    float gain=(.68+1.44*min(2.1,y))/.119;
    vec2 dx=(deflection(p+vec2(.119,0.))-a)*gain;
    vec2 dz=(deflection(p+vec2(0.,.119))-a)*gain;
    float area=abs((1.+dx.x)*(1.+dz.y)-dx.y*dz.x);
    return 1.-smoothstep(.13,.93,area);
  }
`

export const waterBounce=`
  {
    vec3 receiving=groundPoint;
    float height=receiving.y;
    float nearWater=(1.-smoothstep(1.15,4.5,height))*(1.-smoothstep(17.,38.,d));
    float incidence=1.-smoothstep(.07,.79,N.y);
    if(height>.0 && nearWater*incidence>.001){
      vec2 facing=N.xz/(.046+length(N.xz));
      vec2 foot=receiving.xz+facing*(.39+.64*height);
      vec4 pool=incident(vec3(foot.x,.12,foot.y));
      float convergence=concentration(foot,height);
      float wet=smoothstep(.0,.16,height)*nearWater*incidence*pool.a;
      vec3 daylight=ambientSky()*vec3(.16,.43,.56)*(1.-coverLoad)*(.28+.72*pool.r);
      vec3 sunlight=orbit.w<0.?vec3(.68,.46,.29):beamTint;
      vec3 bounce=daylight+pool.r*sunlight*(.86-.51*coverLoad)+lampSpectrum()*pool.b;
      vec3 spread=bounce*(.016+.274*convergence*convergence)*wet;
      outgoingLight+=spread*(vec3(.043,.069,.084)+diffuseColor.rgb);
    }
  }
`

export const bankRadiance=`
  {
    vec3 p=groundPoint;
    vec3 toWick=skiffLight.xyz-p;
    float r2=dot(toWick,toWick);
    float upper=1.-smoothstep(.73,1.64,p.y);
    float proximity=1.-smoothstep(15.,36.,d);
    float span=length(fwidth(p));
    float archRadius=length(vec2(p.x,p.y+max(0.,p.y-.92)*${1/bridgeRise-1}));
    float barrel=(1.-smoothstep(4.31,4.46,archRadius))*(1.-smoothstep(1.75,1.86,abs(p.z)));
    float wet=max(upper,barrel);
    float focus=0.;
    if(wet*proximity>0.){
      focus=waterFocus(flecks,p,lakeClock*.68,span)*proximity;
      float forward=1.-smoothstep(.12,.82,N.y);
      float rim=pow(1.-clamp(dot(N,-ray),0.,1.),3.);
      float cool=focus*forward*wet*(.18+.82*smoothstep(-.02,.27,p.y));
      vec3 iceLight=vec3(.087,.173,.203)*ambientSky()*(1.-.71*coverLoad);
      outgoingLight+=iceLight*(diffuseColor.rgb+.066+.116*rim)*cool;
    }
    if(r2<46.24 && p.y<4.25){
      vec3 hullPoint=(hullInverse*vec4(p,1.)).xyz;
      vec3 L=toWick*inversesqrt(max(.001,r2));
      float cosine=dot(N,L);
      float beam=throughHood(hullPoint);
      float outside=smoothstep(1.62,1.82,abs(p.z))*smoothstep(1.66,2.31,skiffLight.z*sign(p.z));
      float visibility=max(barrel,outside);
      float falloff=skiffLight.w*(1.-smoothstep(12.,46.24,r2))/(.86+r2);
      float strength=falloff*visibility;
      vec3 halfRay=normalize(L-ray);
      float gloss=pow(max(0.,dot(N,halfRay)),mix(17.,61.,wet));
      float incidence=.064+.936*max(0.,cosine);
      vec3 stone=(diffuseColor.rgb+.051)*incidence;
      vec3 direct=stone+gloss*(.017+.29*wet)*smoothstep(.0,.56,cosine);
      // The mirror image below the water is a second, weaker source.
      // Its point of incidence must still have a clear path to the lamp.
      vec3 under=vec3(toWick.x,-skiffLight.y-p.y,toWick.z);
      vec3 foot=p+under*(max(.0,p.y)/max(.01,p.y+skiffLight.y));
      float openWater=throughHood((hullInverse*vec4(foot,1.)).xyz);
      float indirect=openWater*max(.0,dot(N,normalize(under)))*(.17+1.62*focus);
      vec3 returnGlow=(.078+diffuseColor.rgb)*indirect;
      outgoingLight+=vec3(1.,.385,.095)*strength*(4.29*beam*direct+1.72*returnGlow);
    }
  }
`
