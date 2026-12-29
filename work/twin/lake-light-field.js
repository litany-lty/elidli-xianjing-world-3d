import * as T from 'three'

// The Z coordinate of this texture is elevation. Keep probes far enough
// apart to integrate diffuse light without following the facets of a twig.
export function installTransfer(world,settings){
  const survey=settings.lakeTransfer
  const {side,levels,offset}=survey||{side:1,levels:1}
  const pixels=survey ? new Uint8Array(world.buffer,offset,4*side*side*levels) : new Uint8Array([255,0,0,0])
  const volume=new T.Data3DTexture(pixels,side,side,levels)
  volume.magFilter=volume.minFilter=T.LinearFilter
  volume.needsUpdate=true
  world.owned.add(volume)
  world.assets.daylight.irradianceField={value:volume}
  const [x,z]=settings.shoreIce.origin
  world.assets.daylight.lightGrid={value:new T.Vector4(x,z,1/(2*side),1/levels)}
  world.assets.daylight.flyLights={value:Array.from({length:5},()=>new T.Vector4(0,0,0,0))}
}

export const incidentField=`
  uniform highp sampler3D irradianceField;
  uniform vec4 lightGrid;
  vec4 incident(vec3 p){
    float level=min(p.y*1.25,8.)+max(0.,p.y-6.4)/2.8;
    vec3 uv=vec3((p.xz-lightGrid.xy)*lightGrid.z,(level+.5)*lightGrid.w);
    return texture(irradianceField,uv);
  }
  vec3 lampSpectrum(){
    float night=orbit.w<0.?.32:1.-orbit.w;
    return vec3(1.,.359,.085)*(.69+.62*night);
  }
`

// Positive intensity denotes fire along the dragon's spine. The negative
// lobe is the cold edge of the sword. Both follow actual animated positions.
export const flyingLight=`
  uniform vec4 flyLights[5];
  vec3 pilotRadiance(vec3 p,vec3 N,vec3 eyeRay,vec3 albedo,float polish){
    float power=flyLights[0].w;
    if(abs(power)<.001)return vec3(0.);
    vec3 reach=flyLights[0].xyz-p;
    bool mount=power>.0;
    if(dot(reach,reach)>(mount?961.:25.))return vec3(0.);
    vec3 colour=mount?vec3(1.12,.261,.044):vec3(.193,.827,.791);
    float sum=0.;
    vec3 reflected=reflect(eyeRay,N);
    for(int i=0;i<5;i++){
      if(!mount && i>0)break;
      vec3 delta=flyLights[i].xyz-p;
      float r2=dot(delta,delta);
      float limit=mount?72.:13.;
      if(r2>=limit)continue;
      vec3 L=delta*inversesqrt(.001+r2);
      float incidence=clamp(dot(L,N),.0,1.);
      float peak=pow(clamp(dot(reflected,L),.0,1.),mix(13.,56.,polish));
      float body=(.089+.911*incidence)+polish*peak*2.18;
      float cutoff=1.-r2/limit;
      sum+=abs(flyLights[i].w)*body*cutoff*cutoff/((mount?1.69:.39)+r2);
    }
    return colour*sum*(albedo+.076+.091*polish)*(mount?1.36:1.);
  }
  float flightShade(vec3 p,float sky){
    float power=flyLights[0].w;
    if(abs(power)<.001)return 0.;
    bool dragon=power>0.;
    vec3 first=flyLights[0].xyz-p;
    if(dot(first,first)>(dragon?1156.:27.))return 0.;
    vec3 key=skyKey(vec3(.294,.261,-.92));
    vec3 from=first;
    float shade=0.;
    // Project the articulated body perpendicular to the active light.
    // The wider penumbra high above the water fades before full cruise.
    for(int i=0;i<5;i++){
      vec3 to=flyLights[i].xyz-p;
      vec3 a=from-key*dot(from,key);
      vec3 b=to-key*dot(to,key)-a;
      float t=clamp(-dot(a,b)/(.0001+dot(b,b)),0.,1.);
      vec3 delta=mix(from,to,t);
      float along=dot(key,delta);
      float penumbra=(dragon?1.07-.121*float(i):.41)+.102*max(.0,along);
      float blocked=1.-smoothstep(.086,penumbra,length(a+t*b));
      float altitude=smoothstep(-.07,.46,delta.y)*(1.-smoothstep(4.,12.,along));
      shade=max(shade,min(1.,abs(flyLights[i].w))*blocked*altitude);
      if(!dragon)break;
      from=to;
    }
    return shade*sky*(dragon?.32:.19);
  }
`

// Single scattering in the first section of the view ray. Read the
// directional shadow map drawn for this view and stop at the actual
// foreground depth. The lamp on the boat moves independently of the bake.
export const lakeAirLight=`
  #include <packing>
  varying vec2 st;
  varying vec3 worldRay;
  uniform vec3 eye;
  uniform sampler2D zMap,lightDepth,fibre;
  uniform mat4 lightProjection,unproject;
  uniform vec4 wick;
  void main(){
    float raw=texture2D(zMap,st).r;
    vec4 point=unproject*vec4(st*2.-1.,2.*raw-1.,1.);
    float reach=min(37.,length(point.xyz)/max(.0001,point.w));
    vec3 view=normalize(worldRay);
    vec3 key=skyKey(vec3(.294,.261,-.92));
    float angle=clamp(dot(view,key),.0,1.);
    float phase=.045+.34*pow(angle,7.)+.57*pow(angle,34.);
    vec3 sun=orbit.w<0.?vec3(.958,.546,.242):beamTint;
    vec3 mid=eye+view*(reach*.49);
    float veil=cloudShade(fibre,mid);
    vec3 beam=phase*sun*(1.-veil);
    vec3 sky=vec3(.12,.23,.35)*ambientSky();
    vec3 lamp=lampSpectrum();
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float stride=reach/12.;
    vec3 origin=(lightProjection*vec4(eye,1.)).xyz;
    vec3 slope=(lightProjection*vec4(view,0.)).xyz;
    vec3 sum=vec3(0.);
    for(int i=0;i<12;i++){
      float t=(float(i)+jitter)*stride;
      vec3 p=eye+t*view;
      if(p.y<-.11 || p.y>39.)continue;
      vec3 q=origin+t*slope;
      vec2 border=min(q.xy,1.-q.xy);
      float valid=smoothstep(.006,.108,min(border.x,border.y));
      float caster=unpackRGBAToDepth(texture2D(lightDepth,q.xy));
      float light=step(q.z-.00038,caster);
      vec4 flux=incident(p);
      float visible=mix(flux.r,light,valid);
      // Wind breaks open corridors of sunlight in the snow. The field
      // darkens over the water and below a roof, where the sky is cut off.
      float altitude=1.-smoothstep(21.,39.,p.y);
      float scatter=(.63+.37*weatherFront.w)*altitude*smoothstep(.0,8.,t);
      vec3 ray=beam*visible*(.27+.73*flux.r)+sky*(.13*flux.r+.11*flux.a);
      vec3 delta=p-wick.xyz;
      float lantern=.71*wick.w/(1.+1.64*dot(delta,delta));
      vec3 glow=lamp*(.44*flux.b+lantern);
      sum+=scatter*(.00237*ray+.0074*glow);
    }
    gl_FragColor=vec4(sum*stride,reach/37.);
  }
`

export const receiverLight=`
  {
    vec4 probe=incident(groundPoint+.51*N);
    vec3 sky=ambientSky();
    float shade=1.-probe.x;
    vec3 sun=skyKey(vec3(.294,.261,-.92));
    float facing=clamp(dot(N,sun),0.,1.);
    float turn=(1.-facing)*(1.-coverLoad);
    float backLight=clamp(.49-.51*dot(N,sun),.0,1.);
    // Colour returned by a lit snow bank reaches the unlit side of the
    // next object. The direct shadow remains sharp under the eaves.
    vec3 beam=orbit.w<0.?vec3(1.,.664,.372):beamTint;
    vec3 snowFill=sky*vec3(.134,.202,.296)+beam*turn*(.09+.32*probe.r);
    vec3 groundBounce=snowFill*probe.g*(.54+.73*backLight);
    // A nearby emissive panel may share a probe with the cap above it.
    // Reject light approaching through the back of the receiving face.
    float access=.62;
    if(probe.b>.009){
      float behind=incident(groundPoint-.41*N).b;
      access=.14+.76*smoothstep(-.09,.09,probe.b-behind);
      access=mix(.62,access,smoothstep(.009,.038,probe.b));
      if(abs(groundPoint.x+4.)<3.4 && abs(groundPoint.z+22.36)<3.1){
        float lid=smoothstep(.54,.79,groundPoint.y);
        access*=.36-.327*lid;
      }
    }
    vec3 lamp=lampSpectrum()*probe.b*access;
    vec3 water=vec3(.037,.109,.131)*probe.a*(.42+.68*backLight)*(1.-.73*max(.0,N.y));
    vec3 returnLight=groundBounce+lamp+water*sky*(1.-coverLoad);
    outgoingLight*=1.-vec3(.47,.389,.32)*shade*(1.-.58*facing);
    outgoingLight*=1.-flightShade(groundPoint,(1.-coverLoad)*facing);
    outgoingLight+=(.042+diffuseColor.rgb)*returnLight;
    outgoingLight+=pilotRadiance(groundPoint,N,ray,diffuseColor.rgb,.16+.45*probe.a);
  }
`
