import * as T from 'three'

// Keep the four closest light sources in the same order for the lake and
// its reflection. Their diffuse bounce is also baked into distant geometry.
export function courtyardLights(settings){
  const lamps=[...(settings.lamps||[]),...(settings.inletLamps||[])]
    .map(p=>({position:new T.Vector3(...p),distance:0}))
  const lights=Array.from({length:4},()=>new T.Vector4(0,0,0,0))
  const delta=new T.Vector3()
  function update(eye,actor,lantern){
    lantern.set(0,0,0,0)
    for(const lamp of lamps){
      lamp.distance=lamp.position.distanceTo(eye)
      delta.subVectors(lamp.position,actor)
      delta.y-=1.35
      const r2=delta.lengthSq()
      if(r2>=16)continue
      const power=.94*(1-r2/16)**2/(.86+r2)
      delta.normalize().multiplyScalar(power)
      lantern.x+=delta.x
      lantern.y+=delta.y
      lantern.z+=delta.z
      lantern.w+=power
    }
    lamps.sort((a,b)=>a.distance-b.distance)
    const range=Math.min(22,lamps[4]?.distance??22)
    for(let i=0;i<lights.length && i<lamps.length;i++){
      const {position,distance}=lamps[i]
      const intensity=T.MathUtils.smoothstep(range-distance,0,1.45)
      lights[i].set(position.x,position.y,position.z,intensity)
    }
  }
  return {update,lights}
}

// Read dyes before grain or patina. Uniformly painted joinery uses a
// palette, while carved pieces carry an independent metal mask.
export const joinery=inlay=>`
  vec3 pigment=diffuseColor.rgb;
  ${inlay?`
  // The relief is continuously painted. Interpolated colours can cross
  // several of the discrete brass swatches on a single triangle.
  float metal=clamp(localUV.x,0.,1.);
  float varnish=0.;
  `:`
  float redRatio=pigment.r/max(.004,pigment.g);
  float varnish=smoothstep(.048,.18,pigment.r)*smoothstep(4.01,6.33,redRatio);
  float giltA=length(pigment-vec3(.546,.279,.060));
  float giltB=length(pigment-vec3(.776,.468,.125));
  float giltC=length(pigment-vec3(.54,.288,.074));
  float giltD=length(pigment-vec3(.673,.386,.112));
  float metal=1.-smoothstep(.025,.076,min(min(giltA,giltB),min(giltC,giltD)));
  `}
  float enamel=smoothstep(.02,.09,pigment.g-pigment.r)*smoothstep(.06,.235,pigment.g);
  float shellac=1.-smoothstep(.004,.01,distance(pigment,vec3(.1384,.0409,.0242)));
  float seal=max(max(varnish,.64*shellac),max(metal,enamel*.57));
  vec3 P=groundPoint;
  vec3 W=pow(abs(normalize(smoothAxis)),vec3(4.));
  W/=max(dot(W,vec3(1.)),.001);
  float fleck=texture2D(flecks,P.xz*2.32+P.y*vec2(.43,1.73)).r;
  float tone=texture2D(flecks,P.xy*.64+P.z*vec2(.36,.21)).r;
  vec3 smoothNormal=normal;
`

export const windowWood=`
  vec2 woodUV=W.x*P.zy+W.y*P.xz+W.z*P.xy;
  float wave=texture2D(flecks,woodUV*vec2(.93,.196)).r-.5;
  woodUV.x+=.038*wave+.006*tone;
  float grain=texture2D(mineral,woodUV*vec2(.72,.55)).r;
  float ring=texture2D(flecks,woodUV*vec2(6.73,.38)).r;
  float thread=texture2D(mineral,woodUV*vec2(1.89,.42)+.05*wave).g;
  float bare=clamp(.325+5.9*grain+3.67*thread+.54*(ring-.5)+.13*wave,.51,1.45);
  diffuseColor.rgb*=mix(bare,.964+.158*(tone-.5)+.185*(fleck-.5)+1.3*(grain-.079),seal);
  normal=roughen(normal,mix(.014*grain+.011*thread+.0017*ring,.0012*fleck+.003*grain,seal));
`

export const paintedWalls=`
  vec2 lime=vec2(P.x+P.z,P.y);
  float chalk=texture2D(mineral,lime*.29).g;
  float flake=texture2D(flecks,lime*3.93+.047*tone).r;
  float foot=1.-smoothstep(.09,1.36,P.y-.28*tone-.14*flake);
  float film=clamp(.68+.64*chalk+.26*(tone-.5)+.096*(flake-.5)-.25*foot,.54,1.19);
  float knots=texture2D(flecks,vec2((P.x+P.z)*8.,.334*P.y+.003*tone)).r;
  diffuseColor.rgb*=mix(film,.941+.23*(tone-.5)+.21*(flake-.5)+.138*(knots-.5),seal);
  normal=roughen(normal,mix(.014*chalk+.003*flake,.0014*flake+.0007*knots,seal));
`

export const patina=`
  // A lacquer film darkens the pigment beneath a broad white reflection.
  diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.703,.659),varnish);
  diffuseColor.rgb*=1.-.325*metal;
  normal=normalize(mix(normal,smoothNormal,seal*.68+.31*shellac));
  diffuseColor.rgb*=mix(vec3(1.),vec3(1.16,.844,.738),shellac);
`

export const roofGlaze=`
  vec3 P=groundPoint;
  float fleck=texture2D(flecks,P.xz*1.74+.23*P.y).r;
  float clay=texture2D(heightField,P.xz*.58+.14*P.y).r;
  float gilding=smoothstep(.31,.68,diffuseColor.r)*smoothstep(.056,.23,diffuseColor.g-diffuseColor.b);
  float snowCap=smoothstep(.32,.75,diffuseColor.b);
  float weathering=texture2D(flecks,.52*P.xz+.146*P.y).r;
  diffuseColor.rgb*=(.728+.25*clay+.217*(fleck-.5)+.282*(weathering-.5))*(1.-.193*gilding);
  normal=roughen(normal,.0081*clay+.0021*fleck);
`

export function surfaceLight(name,lake,rebound){
  const wood=name==='timber'||name==='plaster'
  const tiles=name==='roof'
  const polished=wood||tiles
  return `
    float openness=skyLightData.r;
    float ambient=mix(${name==='bridge'?'.61':'.316'},1.03,openness);
    outgoingLight*=mix(ambient,1.,.29*clamp(reflectedLight.directDiffuse.r/(.018+outgoingLight.r),0.,1.));
    vec3 candle=vec3(1.,.373,.091);
    float warm=skyLightData.g;
    ${rebound?`
      // Two measured lobes: snow and lime bounce a cool sky into the
      // soffit, lacquer and wood colour the adjacent stone and plaster.
      vec2 returnLight=skyLightData.ba*(255./126.);
      vec3 skyPower=ambientSky()${lake?'*(1.-.76*coverLoad)':''};
      vec3 skyFill=vec3(.241,.322,.42)*returnLight.x;
      vec3 woodFill=vec3(.531,.182,.058)*returnLight.y;
      vec3 indirect=(skyFill+woodFill)*skyPower;
      indirect+=candle*warm*dot(returnLight,vec2(.137,.228));
      outgoingLight+=(diffuseColor.rgb+.021)*indirect;
    `:''}
    float specLamp=0.;
    float nearby=1.-smoothstep(10.,23.,d);
    ${polished ? `
      float polished=${wood?'max(seal,.19*max(N.y,0.))':'.54*(1.-snowCap)'};
      float brass=${wood?'metal':'gilding'};
      vec3 reflected=reflect(ray,N);
      float edge=pow(clamp(1.+dot(N,ray),0.,1.),4.);
      vec3 specColour=mix(vec3(1.),vec3(1.,.61,.197),brass);
      vec3 key=skyKey(normalize(${lake?'vec3(.297,.269,-.944)':'vec3(-.84,.314,-.411)'}));
      float shape=max(0.,dot(reflected,key));
      float sunDisc=pow(shape,18.+62.*polished);
      float litFace=smoothstep(-.24,.37,dot(N,key));
      float skyBand=smoothstep(-.13,.27,reflected.y);
      // Windows of light at the open side of a covered walkway.
      float lineLight=pow(max(0.,1.-abs(reflected.y-.121)*2.63),3.);
      float glint=pow(max(0.,dot(normalize(reflected.xz+vec2(.0001)),normalize(vec2(-.476,.88)))),10.);
      float windowLight=lineLight*(.13+.87*glint);
      float reflectance=.006+.028*polished+.318*brass+(.062+.21*polished)*edge;
      float shelter=.37+.63*openness;
      vec3 env=vec3(.58,.725,.97)*skyBand*reflectance;
      env+=vec3(1.,.81,.588)*(.044+.264*polished+.61*brass)*windowLight;
      env+=(orbit.w<0.?vec3(1.,.65,.351):beamTint)*sunDisc*litFace*(.18+.46*polished+.78*brass)${lake?'*(1.-coverLoad)':''};
      env+=vec3(.87,.748,.529)*(.023+.408*brass)*smoothstep(.53,.96,abs(reflected.x));
      ${wood?`
        // A broad strip of open sky follows the curved portions of a post.
        float curvature=length(fwidth(smoothAxis))/max(.0001,length(fwidth(groundPoint)));
        float curve=smoothstep(.27,2.,curvature)*(1.-smoothstep(.077,.26,abs(smoothAxis.y)));
        float gloss=pow(max(.0,dot(reflected,normalize(vec3(.138,.059,.989)))),11.);
        float bounce=pow(max(.0,dot(reflected,normalize(vec3(-.918,.17,.37)))),6.);
        env+=curve*(vec3(.41,.296,.195)*gloss+vec3(.117,.144,.173)*bounce);
      `:''}
      outgoingLight+=specColour*env*ambientSky()*shelter*(.31+.69*polished)*(.86+.28*fleck);
    `:''}
    if(nearby>.0 && courtyard[0].w>.0){
      float lamplight=0.;
      ${rebound?'float unobstructed=0.;':''}
      for(int i=0;i<4;i++){
        vec3 towards=courtyard[i].xyz-groundPoint;
        float r2=dot(towards,towards);
        float mask=max(0.,1.-r2*.068);
        float attenuation=courtyard[i].w*mask*mask/(.343+r2);
        vec3 L=towards*inversesqrt(.0001+r2);
        float cosine=dot(N,L);
        lamplight+=attenuation*(.149+.851*max(0.,cosine));
        ${rebound?`
          float panel=(.23+.77*max(0.,cosine))*max(0.,1.-r2/28.)/(.79+r2);
          unobstructed+=panel*courtyard[i].w;
        `:''}
        ${polished ? `
          float dotR=max(0.,dot(reflected,L));
          specLamp+=attenuation*pow(dotR,9.+22.*polished)*smoothstep(-.07,.17,cosine);
        `:''}
      }
      ${rebound?`
        // Preserve the penumbra of the baked wall, including when a
        // nearby lantern replaces a distant one in the live light list.
        float exposure=clamp((warm+.006)/(unobstructed+.006),.0,1.);
        float access=smoothstep(.0,.87,exposure);
        lamplight*=.078+.922*access;
        specLamp*=access;
      `:''}
      warm=mix(warm,.33*warm+.84*lamplight,nearby*courtyard[0].w);
    }
    // Bridge paper already projects a measured pool onto the rail.
    ${name==='bridge'?'candle*=.24;':''}
    if(orbit.w>=0.)candle*=1.52-.86*orbit.w;
    outgoingLight+=candle*(diffuseColor.rgb*1.27+vec3(.056,.044,.032))*warm;
    ${polished ? `outgoingLight+=specLamp*specColour*candle*(.097+.67*polished+.48*brass);`:''}
    ${wood && rebound && !lake?`
      // Narrow bronze reflections sit over a dark, rubbed casting. The
      // broad, cooler reflection on the lacquer comes from the open gorge.
      float rubbed=smoothstep(.2,.74,fleck+.235*(tone-.5));
      float strip=pow(max(0.,dot(reflected,normalize(vec3(.47,.21,.86)))),46.);
      float skyLine=pow(max(0.,dot(reflected,normalize(vec3(-.7,.15,.694)))),17.);
      outgoingLight*=1.-brass*(.56-.21*rubbed);
      outgoingLight+=ambientSky()*shelter*(brass*vec3(1.,.57,.234)*(strip+.43*skyLine)
        +varnish*vec3(.108,.131,.154)*skyLine);
      if(abs(P.x)<16.1 && P.z>3.45 && P.z<6.1 && abs(P.y-1247.)<.08 && N.y>.68){
        float along=31.851/25.;
        float postX=(fract(P.x/along)-.5)*along;
        float outer=length(vec2(postX,P.z-5.896));
        float inner=abs(P.z-3.574);
        float column=length(vec2(abs(abs(P.x)-4.)-1.96,inner));
        column=min(column,length(vec2(abs(P.x)-3.982,inner)));
        float base=max(.0,column-.193);
        float occlusion=max(.62*exp(-base*11.),.6*exp(-outer*10.));
        outgoingLight*=1.-max(occlusion,.31*exp(-inner*2.1));
        // Polished grain on individual floorboards breaks up the
        // stretched reflection from the sky and the closest lantern.
        float wear=smoothstep(.49,.94,N.y)*(.63+.35*fleck);
        float shine=pow(max(0.,1.-abs(reflected.y-.27)*2.36),3.);
        outgoingLight+=wear*(vec3(.042,.047,.056)*shine*openness+candle*.116*warm);
      }
    `:''}
  `
}

// A silk panel stretched between two ribs. Filtering the printed lines by
// their screen footprint prevents the floral pattern sparkling in motion.
export const lampPaper=`
  vec3 dye=diffuse*vColor.rgb;
  bool panel=distance(dye,vec3(1.,.3663,.0887))<.019;
  bool cabin=distance(dye,vec3(1.,.474,.1413))<.018;
  bool lattice=distance(dye,vec3(.807,.319,.0844))<.018;
  if(cabin || lattice){
    vec2 paperUV=localUV-vec2(.5,.43);
    vec2 coord=vec2(groundPoint.x+.57*groundPoint.z,groundPoint.y);
    float cotton=texture2D(flecks,coord*6.47).r;
    float stains=texture2D(flecks,coord*1.38).r;
    float through=exp(-dot(paperUV*paperUV,vec2(1.68,6.87)));
    float shadow=smoothstep(.0,.076,min(.5-abs(paperUV.x),.5-abs(localUV.y-.5)));
    vec3 core=cabin?vec3(1.69,.769,.216):vec3(.799,.316,.106);
    vec3 border=cabin?vec3(.392,.093,.031):vec3(.183,.057,.03);
    float flame=.73+.22*stains+.179*cotton;
    outgoingLight=mix(border,core,through)*flame*(.56+.44*shadow);
  }
  if(panel){
    vec2 q=localUV-vec2(.5,.497);
    vec2 h=q*vec2(1.,2.12);
    float r=length(h);
    float phi=atan(h.y,h.x);
    float width=max(.011,fwidth(r));
    float petals=.176+.059*cos(6.*phi);
    float rings=min(abs(r-.301),abs(r-petals));
    rings=min(rings,min(abs(r-.059),abs(r-.271)));
    float ink=1.-smoothstep(.009,.009+width,rings);
    float trim=abs(abs(q.y)-.346);
    ink=max(ink,1.-smoothstep(.004,.004+width*.53,trim));
    ink*=1.-smoothstep(.05,.16,width);
    float silk=texture2D(flecks,localUV*vec2(2.07,4.37)).r;
    float flame=exp(-dot(q*q,vec2(2.3,8.3)));
    float seam=smoothstep(.33,.5,abs(q.x));
    float weave=sin(q.y*295.)*(1.-smoothstep(.007,.02,fwidth(q.y)));
    float tint=.969+.245*(silk-.5)+.033*weave;
    vec3 glow=mix(vec3(.477,.051,.013),vec3(2.4,.86,.265),flame);
    outgoingLight=glow*tint*(1.-.26*seam)*(1.-.69*ink);
  }
`
