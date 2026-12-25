// All time-dependent materials read the same world-space light. Negative
// orbit.w keeps the original painted light and mist at the authored stops.
export const skyLight=`
  uniform vec4 orbit,lunarRay;
  uniform vec3 solarRay,horizonTint,beamTint;
  vec3 skyKey(vec3 painted){
    return orbit.w<0.?painted:orbit.xyz;
  }
  vec3 aerial(vec3 ray){
    float facing=max(0.,dot(ray,orbit.xyz));
    return horizonTint+beamTint*pow(facing,13.)*vec3(.61,.309,.112);
  }
  vec3 ambientSky(){
    return orbit.w<0.?vec3(1.):mix(vec3(.051,.115,.242),vec3(1.),orbit.w);
  }
`

export const firmament=`
  uniform float morningLight;

  // A lattice on a sphere avoids both the equirectangular seam and
  // stretching points into lines when looking straight up.
  float stars(vec3 ray){
    vec3 p=ray*132.;
    vec3 cell=floor(p);
    vec3 seed=fract(cell*vec3(.1031,.103,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    vec3 h=fract((seed.xxy+seed.yzz)*seed.zyx);
    vec3 r=fract(p)-.5-.58*(h-.5);
    float power=smoothstep(.853,.999,h.x);
    float twinkle=.83+.17*sin(clock*(.64+h.y)+129.*h.z);
    return power*twinkle*exp(-38.*dot(r,r));
  }

  vec3 changingSky(vec3 dir){
    float day=orbit.w;
    float noon=smoothstep(.022,.49,solarRay.y);
    float peach=day*(1.-noon);
    peach-=.47*morningLight;
    float h=max(.0,dir.y);
    float toward=max(0.,dot(dir,solarRay));
    float moonward=max(0.,dot(dir,lunarRay.xyz));
    float moonUp=smoothstep(-.018,.084,lunarRay.y);
    float low=exp(-h*5.1);
    vec3 zenith=mix(vec3(.003,.008,.033),vec3(.061,.221,.45),day);
    zenith+=peach*vec3(.057,-.13,-.22);
    vec3 skyColour=mix(zenith,horizonTint,low);
    vec3 gold=mix(vec3(1.52,.478,.125),vec3(.9,.97,1.),noon);
    gold+=vec3(-.48,.136,.212)*morningLight;
    float evening=smoothstep(-.205,.008,solarRay.y);
    float glow=pow(toward,17.);
    float halo=pow(moonward,98.)+.35*pow(moonward,15.);
    skyColour+=gold*evening*(.21*glow+.44*pow(toward,211.)+.77*pow(toward,1375.));
    skyColour+=peach*vec3(.51,.112,.015)*pow(toward,4.)*exp(-36.*(h-.11)*(h-.11));
    vec3 opal=vec3(.241,.431,.625)*lunarRay.w*moonUp;
    skyColour+=opal*halo*.426;
    if(day<.87 && dir.y>.018){
      float field=stars(dir)+.29*stars(dir.zxy*1.368);
      skyColour+=vec3(.79,.93,1.)*field*(1.-smoothstep(.01,.87,day))*smoothstep(.018,.27,h);
    }
    // Drift cirrus over the broken lower deck, letting the illuminated
    // underside show through gaps. Both layers wrap around the horizon.
    vec2 q=dir.xz/(.213+h);
    vec2 wind=vec2(.0027,-.00055)*clock;
    float folds=texture2D(veil,.29*q+wind).r-.5;
    float tear=texture2D(veil,1.24*q-.74*wind+.107*folds).r-.5;
    float curl=texture2D(veil,4.92*q+1.74*wind+.21*tear).r-.5;
    float sheet=texture2D(cloudSheet,.29*q+.44+.068*folds+.41*wind).g;
    float density=.88*folds+.55*tear+.29*curl+.434*sqrt(sheet);
    float cover=smoothstep(.092,.419,density)*smoothstep(-.02,.111,dir.y);
    float filament=1.-smoothstep(.0,.126,abs(density-.202));
    float sunGap=1.-smoothstep(.941,.9997,toward);
    cover*=mix(.47+.45*sunGap,1.,.5+.46*noon);
    cover*=1.-.73*pow(moonward,209.)*moonUp;
    float crest=clamp(.18+.83*sheet+.91*tear+.36*folds+.12*filament,.0,1.);
    vec3 dark=mix(vec3(.012,.028,.076),vec3(.247,.334,.497),day);
    dark+=vec3(.091,-.147,-.254)*peach;
    vec3 pearl=mix(vec3(.067,.093,.173),vec3(1.01,.97,.91),day);
    pearl+=vec3(.146,-.49,-.593)*peach;
    vec3 clouds=mix(dark,pearl,crest);
    clouds+=gold*(.082+.59*glow)*evening*(.24+filament+.64*glow);
    clouds+=opal*(.091+halo)*(.098+.27*filament);
    skyColour=mix(skyColour,clouds,cover*(.95-.36*low));

    float radius=length(dir-solarRay);
    float feather=max(.00072,fwidth(radius));
    float disc=1.-smoothstep(.012-feather,.012+feather,radius);
    skyColour+=vec3(4.,2.97,1.56)*disc*evening*(1.-cover*.74);
    float angle=length(dir-lunarRay.xyz);
    float edge=max(.00061,fwidth(angle));
    if(angle<.04 && moonUp>0.){
      vec3 face=(dir-lunarRay.xyz)/.021;
      vec3 n=normalize(face-lunarRay.xyz*sqrt(max(0.,1.-dot(face,face))));
      float phase=smoothstep(-.089,.09,dot(n,solarRay));
      vec2 surface=vec2(face.x+.44*face.z,face.y);
      float mare=texture2D(veil,surface*.37).r+.26*texture2D(veil,surface*1.33).r;
      float crater=smoothstep(.39,.79,mare);
      float brightness=.374+.681*crater+.25*(1.-smoothstep(.18,1.,length(face)));
      vec3 discColour=vec3(.053,.069,.125)+vec3(1.265,1.141,.886)*phase*brightness;
      float moon=1.-smoothstep(.021-edge,.021+edge,angle);
      skyColour=mix(skyColour,discColour,moon*moonUp*(1.-cover*.83)*(1.-.93*day));
    }
    return mix(aerial(dir),skyColour,smoothstep(-.072,.018,dir.y));
  }
`
