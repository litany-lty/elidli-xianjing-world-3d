// The mirror camera has its near plane *on the lake*. A standard perspective
// depth conversion gives the wrong distance, particularly above the islands.
export const lakeMirror=`
  uniform mat4 mirrorInverse;
  uniform sampler2D mirrorDepth;
  // Fraction of the optical path after the bounce. A trunk rooted at the
  // waterline stays attached, even as its crown sweeps across several ripples.
  float reflectedPath(vec2 uv){
    vec2 size=vec2(textureSize(mirrorDepth,0))*mirrorScale;
    vec2 pixel=floor(clamp(uv,.002,.998)*size);
    float z=texelFetch(mirrorDepth,ivec2(pixel),0).x;
    if(z>=.999999)return 1.;
    vec2 ndc=(pixel+.5)*2./size-1.;
    vec4 point=mirrorInverse*vec4(ndc,z*2.-1.,1.);
    float h=max(0.,point.y/max(.00001,point.w));
    return h/(h+max(.001,eye.y));
  }
  // Reproject from the current eye through the last mirror, including frames
  // where the camera moved laterally but the reflection was retained.
  vec2 projectLake(vec2 uv,float range,float path,vec3 beam){
    vec4 q=(1.-path)*mirrorCoord/range+path*(textureMatrix*vec4(beam,0.));
    vec2 inset=min(uv,1.-uv);
    float edge=smoothstep(.0,.022,min(inset.x,inset.y));
    return uv+edge*clamp(q.xy/max(.001,q.w)-uv,vec2(-.019,-.038),vec2(.019,.038));
  }
  vec3 mirrored(vec2 uv){
    return texture2D(mirrorSampler,mirrorScale*clamp(uv,.002,.998)).rgb;
  }
  vec3 longReflection(vec2 uv,vec3 view,float range,vec2 slope,float path){
    vec3 flatRay=vec3(-view.x,view.y,-view.z);
    vec3 facet=normalize(vec3(.026*slope.x,1.,.026*slope.y));
    vec2 centre=projectLake(uv,range,path,flatRay);
    vec2 crest=projectLake(uv,range,path,reflect(-view,facet));
    vec2 spread=crest-centre;
    // Integrate across the crest, not across the shoreline. Resolve the
    // opaque lee of an island before sampling the moving sky behind it.
    float next=reflectedPath(crest);
    float cut=smoothstep(.19,.73,path-next)*(1.-smoothstep(.04,.42,next));
    vec2 streak=spread*(1.-.83*cut);
    vec3 colour=mirrored(centre+streak);
    vec3 split=mirrored(centre+streak*.41);
    return mix(colour,split,.18+.21*smoothstep(.002,.013,abs(streak.y)));
  }
`

// Draw the submerged face of the cliff through its glaze in the same
// world coordinates used by gorgeRock. No screen-space offset or extra
// camera is needed, even when the rock is just outside the viewport.
export const cliffOptics=`
  uniform sampler2D cliffBed;

  vec4 behindGlaze(vec3 entry,vec3 beam){
    // entry=(u,height,d) in the axes of frozenFall, in metres.
    vec3 dir=vec3(dot(beam.xz,vec2(-.6,.8)),beam.y,dot(beam.xz,vec2(.8,.6)));
    vec2 base=(entry.xy+vec2(6.,0.))/vec2(12.,30.);
    vec2 stride=dir.xy/vec2(12.,30.);
    float gap=entry.z-16.+14.*texture2D(cliffBed,base).r;
    if(gap<=.0 || dir.z>-.08)return vec4(0.);
    float t=0.;
    for(int i=0;i<9;i++){
      float stepLength=.073+float(i)*.041;
      float end=t+stepLength;
      float next=entry.z+end*dir.z-16.+14.*texture2D(cliffBed,base+stride*end).r;
      if(next<=0.){
        t+=stepLength*gap/(gap-next);
        vec2 uv=base+t*stride;
        vec2 border=min(uv,1.-uv);
        float coverage=smoothstep(.002,.029,min(border.x,border.y));
        vec3 hit=entry+t*dir;
        vec3 rock=vec3(-5.93-.6*hit.x+.8*hit.z,hit.y,-190.14+.8*hit.x+.6*hit.z);
        return vec4(rock,t*coverage);
      }
      gap=next;
      t=end;
    }
    return vec4(0.);
  }
`

export const throughIce=`
  uniform sampler2D lakeBed,bedrock;
  // Front-to-back intersection. Bracket the first ledge, including rays
  // that turn back towards the shore, then refine inside that interval.
  // The scan is bounded by the extinction distance of the winter lake.
  float bedPath(vec2 entry,float depth,vec3 ray){
    vec2 start=(entry-shore.xy)*shore.zw;
    vec2 stepUV=ray.xz*shore.zw;
    float low=0.,high=0.;
    float outside=4.*texture2D(lakeBed,start).r-depth;
    if(outside<=0.)return 0.;
    float inside=outside;
    for(int i=0;i<10;i++){
      low=high;
      outside=inside;
      high+=.112+.063*float(i);
      inside=4.*texture2D(lakeBed,start+stepUV*high).r-depth+ray.y*high;
      if(inside<=0.)break;
    }
    if(inside>0.)return high;
    // Regula falsi resolves a plane in one step. Guard convex banks where
    // both samples might otherwise land against the same end of the span.
    for(int i=0;i<2;i++){
      float u=clamp(outside/(outside-inside),.09,.91);
      float mid=mix(low,high,u);
      float gap=4.*texture2D(lakeBed,start+stepUV*mid).r-depth+ray.y*mid;
      if(gap>0.){low=mid;outside=gap;}
      else{high=mid;inside=gap;}
    }
    return mix(low,high,outside/(outside-inside));
  }
  // Worn shale sitting on the sampled bed. Resolve only the four possible
  // neighbours. The same stone is seen through each side of a fracture.
  vec3 scree(vec3 gravel,vec2 p,vec3 key,float grit,float relief,float span){
    vec2 grid=mat2(6.87,3.16,-3.16,6.87)*p;
    grid+=.39*vec2(grit,relief);
    vec2 corner=floor(grid-.5);
    vec2 local=grid-corner;
    vec3 tone=gravel;
    for(int j=0;j<2;j++){
      for(int i=0;i<2;i++){
        vec2 stepCell=vec2(i,j);
        vec3 h=fract((corner+stepCell).xyx*vec3(.1031,.11369,.13787));
        h+=dot(h,h.zxy+31.39);
        h=fract((h.xxy+h.yzz)*h.zyx);
        vec2 rock=local-stepCell-.21-.58*h.xy;
        float radius=.136+.336*h.z;
        float turn=4.1*h.y+1.23*h.x;
        vec2 a=vec2(cos(turn),sin(turn));
        vec2 b=vec2(-a.y,a.x);
        vec2 slope=(a*dot(a,rock)+b*dot(b,rock)*(.82+.93*h.x))/radius;
        float r=length(slope);
        float width=.028+min(.29,span*5./radius);
        float edge=1.-smoothstep(.88-width,1.+width,r);
        float lid=sqrt(max(.0,1.-dot(slope,slope)));
        float diffuse=max(0.,dot(key,vec3(slope.x,lid,slope.y)));
        float mica=1.-smoothstep(.005,.07,abs(.73*rock.x+.41*rock.y+.33*(relief-.59)));
        vec3 shale=mix(vec3(.024,.036,.036),vec3(.247,.219,.174),h.x*h.x);
        shale+=vec3(.068,.097,.079)*mica;
        shale*=(.21+.94*lid+.74*diffuse)*(.39+.96*grit);
        tone*=.69+.31*smoothstep(.84,1.43,r);
        tone=mix(tone,shale,edge);
      }
    }
    return tone;
  }
  vec3 lakeFloor(vec2 p,vec3 ray,float depth,float span,float shade){
    float travel=bedPath(p,depth,ray);
    vec2 hit=p+ray.xz*travel;
    vec2 chart=(hit-shore.xy)*shore.zw;
    vec2 bed=texture2D(lakeBed,chart).rg;
    vec3 light=-refract(-sunDirection,vec3(0.,1.,0.),1./1.333);
    vec2 probe=chart+.32*light.xz*shore.zw;
    float lee=4.*(texture2D(lakeBed,probe).r-bed.r)+.32*light.y;
    float direct=smoothstep(.0,.26,lee)*(1.-shade);
    vec2 xy=mat2(.61,-.43,.41,.78)*hit;
    float lod=clamp(log2(680.*max(.001,span)),0.,7.);
    float relief=textureLod(bedrock,xy,lod).r;
    float fault=textureLod(veil,hit*.71,lod-1.5).r;
    float grit=textureLod(veil,hit*4.91+.084*fault,lod+.71).r;
    float sand=smoothstep(.38,.79,.48*grit+.52*fault);
    float ridge=smoothstep(.51,.93,relief+.19*(grit-.59));
    vec3 chips=mix(vec3(.026,.05,.058),vec3(.21,.248,.209),ridge);
    chips*=.38+1.26*bed.g+.45*(grit-.5);
    chips=mix(chips,vec3(.09,.121,.12)*(.52+grit),.49*sand);
    float detail=(1.-smoothstep(.49,1.45,travel))*(1.-smoothstep(.006,.039,span));
    if(detail>.001){
      vec3 loose=scree(chips,hit,light,grit,relief,span);
      chips=mix(chips,loose,detail);
    }
    chips*=vec3(.62,.98,1.18)+vec3(.94,.83,.56)*direct;
    // Two optical lengths, one from the surface to the bed along the
    // refracted sky ray, one back out along the player's ray.
    float distanceInLake=travel+max(0.,4.*bed.r-depth)/max(.58,light.y);
    vec3 transmission=exp(-vec3(1.29,.74,.54)*distanceInLake);
    vec3 scattering=mix(vec3(.016,.084,.112),vec3(.011,.05,.078),smoothstep(.43,3.,travel));
    return mix(scattering,chips,transmission);
  }
  vec3 plateOptics(vec2 p,vec3 view,vec2 uv,float range,vec3 facet,vec3 inIce,
                   float depth,vec2 shift,float span,float shade,float cloud){
    float iceLength=depth/max(.12,-inIce.y);
    vec3 underside=normalize(vec3(shift.x,1.,shift.y));
    vec3 inWater=refract(inIce,underside,1.31/1.333);
    vec2 below=p+iceLength*inIce.xz;
    vec3 mineral=lakeFloor(below,inWater,depth,span,shade);
    vec3 pass=exp(-iceLength*(vec3(4.61,2.41,1.68)+3.73*cloud));
    vec3 scattered=vec3(.149,.322,.399)*(.73+.48*cloud);
    vec3 deep=mix(scattered,mineral,pass);
    float cosine=clamp(dot(view,facet),.0,1.);
    float gloss=.018+.982*pow(1.-cosine,5.);
    vec3 ray=reflect(-view,facet);
    vec2 point=projectLake(uv,range,reflectedPath(uv),ray);
    vec3 sky=mirrored(point);
    // A rough skin scatters the highlight over the bright winter sky.
    vec3 sheen=sky*(.039+.086*cloud)*(1.-gloss);
    float glint=pow(clamp(dot(ray,sunDirection),.0,1.),931.);
    vec3 sun=orbit.w<0.?vec3(1.,.801,.591):beamTint;
    return mix(deep,sky,gloss)+sheen+sun*(1.-shade)*glint*.81;
  }
`
