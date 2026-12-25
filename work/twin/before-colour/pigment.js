import {snowUniforms,snowSample,deepSnow,driftOnWalk,scatter,thawed,windblownSnow,edgeField,remnants} from './snow.js'
import {bridgeRise} from './lake-ground.js'
import {edgeOffset} from './drifts.js'
import * as T from 'three'

// The packed meshes share a uniform scale. Use metres in the shader so the
// same fault or vein crosses triangle boundaries, including steep faces.
const variables=`
  varying vec3 groundPoint;
  varying vec3 smoothAxis;
  varying vec2 localUV;
`
const detail=`
  uniform sampler2D mineral;
  uniform sampler2D heightField;
  uniform sampler2D flecks;
  vec3 tri(sampler2D tex,vec3 p,vec3 w){
    return texture2D(tex,p.zy).rgb*w.x+
           texture2D(tex,p.xz).rgb*w.y+
           texture2D(tex,p.xy).rgb*w.z;
  }
  // Apply the relief as a surface gradient without a mesh tangent frame.
  vec3 roughen(vec3 N, float height){
    vec3 sx=-dFdx(vViewPosition), sy=-dFdy(vViewPosition);
    vec3 a=cross(sy,N), b=cross(N,sx);
    float det=dot(sx,a);
    vec3 g=dFdx(height)*a+dFdy(height)*b;
    return normalize(N-sign(det)*g/max(abs(det),1e-9));
  }
`
const rock=`
  vec3 P=groundPoint;
  vec3 W=pow(abs(normalize(smoothAxis)),vec3(4.));
  W/=max(dot(W,vec3(1.)),.001);
  float n=texture2D(flecks,P.xz*.094+vec2(.062,.103)*P.y).r;
  vec3 coords=P*rockSize;
  float relief=tri(heightField,coords,W).r;
  float mica=tri(mineral,coords,W).g;
  float mineralTone=clamp(mica*45.+.14,.1,2.55);
  float lichen=smoothstep(.68,.83,n*.8+relief*.33+.13*W.y);
  diffuseColor.rgb*=mineralTone*(.69+.58*relief);
`

function stone(name,lake){
  if(lake&&name==='trunk')return `
    // The rings turn with each branch. Preserve horizontal lenticels while
    // the older, deeper fissures spiral gradually along the stem.
    vec2 grainUV=localUV*vec2(.68,1.29);
    vec2 cell=vec2(groundPoint.x+.44*groundPoint.z,groundPoint.y-.68*groundPoint.z);
    float fold=texture2D(flecks,cell*.42).r;
    float blotch=texture2D(flecks,cell*1.66+.3*fold).r;
    grainUV+=vec2(.063,.025)*(fold-.5)+vec2(.024,-.019)*(blotch-.5);
    vec3 scan=texture2D(mineral,grainUV).rgb;
    float height=(scan.g-.5)*.57;
    float flakes=texture2D(mineral,grainUV*vec2(1.72,1.93)+.317).g-.5;
    float pits=texture2D(heightField,cell*1.36).r;
    float age=texture2D(flecks,grainUV*vec2(2.28,1.28)).r;
    float furrow=smoothstep(.58,.87,age+.12*fold+.28*blotch-2.1*height);
    float chip=clamp((scan.r-.42)*5.32+1.27,.17,2.62);
    float ridge=clamp(.49+height*6.7+flakes*2.6-.57*furrow+1.16*pits+.32*blotch,.16,1.86);
    float crevice=texture2D(flecks,cell*5.36+vec2(.13*age,.14*fold)).r;
    float cambium=smoothstep(.043,.366,scan.b-.24);
    float relief=clamp(.54+crevice*.83+flakes*1.04,.23,1.48);
    vec3 wood=diffuseColor.rgb*vec3(.71+.13*cambium,.922,1.07)*chip*ridge*relief;
    float moss=smoothstep(.87,1.12,fold+.36*flakes+.19*smoothAxis.y+.21*blotch);
    vec3 lichen=vec3(.068,.072,.018)*chip*ridge;
    diffuseColor.rgb=mix(wood,lichen,moss*.914);
    normal=roughen(normal,.064*height+.022*flakes+.006*scan.r+.026*pits-.01*furrow+.006*crevice);
  `
  if(name==='trunk'||name==='timber')return `
    vec3 P=groundPoint;
    vec3 W=pow(abs(normalize(smoothAxis)),vec3(4.));
    W/=max(dot(W,vec3(1.)),.001);
    float bark=tri(mineral,P*vec3(1.34,.68,1.34),W).r;
    float pits=tri(heightField,P*vec3(2.21,1.1,2.21),W).r;
    float shade=texture2D(flecks,P.xz*.42+P.y*.21).r;
    vec3 wood=diffuseColor.rgb*clamp(.038+14.4*bark,.12,3.17)*clamp(.36+1.04*pits,.48,1.4);
    float moss=smoothstep(.7,.92,shade*.77+pits*.4);
    diffuseColor.rgb=mix(wood,vec3(.125,.106,.038)*(.18+2.*bark),moss);
    normal=roughen(normal,(bark+1.24*pits)*.088);
  `
  if(name==='plaster')return `
    float speckle=texture2D(mineral,groundPoint.xy*.27).g;
    diffuseColor.rgb*=.57+speckle*.88;
    normal=roughen(normal,speckle*.011);
  `
  if(name==='granite')return `
    vec3 rockSize=vec3(.21,.088,.21);
  `+rock+`
    vec3 joints=tri(map,coords*.48,W);
    float fault=clamp(.22+6.7*joints.r,.25,1.59);
    diffuseColor.rgb*=mix(.78,1.41,n)*fault;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.069,.071,.032)*fault,lichen*.53);
    normal=roughen(normal,(relief+1.4*joints.r)*.23);
  `
  if(name==='bridge')return `
    vec3 rockSize=vec3(.46,.56,.46);
  `+rock+`
    vec2 wall=vec2(P.x-.21*P.z,P.y);
    float vertical=texture2D(flecks,wall*vec2(.61,.13)+relief*.049).r;
    float rain=texture2D(flecks,wall*vec2(2.4,.29)+n*.22).r;
    float weather=texture2D(heightField,wall*1.92+.17*vertical).r;
    float tide=smoothstep(.01,.43,P.y+.21*n+.13*weather-.22);
    float black=smoothstep(.58,.94,vertical*.68+rain*.27+.36*weather);
    float damp=1.-smoothstep(.14,2.94,P.y+.68*(vertical-.5));
    float lichenBed=smoothstep(.48,.76,n*.68+rain*.38+weather*.27);
    float growing=lichenBed*(.106+.71*damp);
    diffuseColor.rgb*=vec3(.838,.79,.743)*mix(.26,1.,tide)*(.273+1.18*n);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.591,.248),growing);
    diffuseColor.rgb*=clamp(.752+1.032*weather-.76*black,.24,1.53);
    float archY=P.y+${1/bridgeRise-1}*max(0.,P.y-.92);
    float vault=1.-smoothstep(4.31,4.51,length(vec2(P.x,archY)));
    diffuseColor.rgb*=1.-.68*vault*(1.-smoothstep(1.15,1.69,abs(P.z)));
    normal=roughen(normal,relief*.114+weather*.041-.019*black);
  `
  if(['slate','steps','stones','snowWalk','roof'].includes(name))return `
    vec3 rockSize=vec3(.62,.72,.62);
  `+rock+`
    float fissure=tri(mineral,coords*.33,W).r;
    diffuseColor.rgb*=clamp(.53+fissure*13.+.29*n,.51,1.38);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.113,.104,.031)*mineralTone,lichen*.77);
    normal=roughen(normal,relief*.103);
  `
  return ''
}

const lakeAir=`
  float mist=1.-exp(-.000016*d*d);
  vec3 air=mix(vec3(.411,.455,.588),vec3(.718,.596,.538),sunward*.65);
  outgoingLight=mix(outgoingLight,air,mist);
`
const summitAir=`
  float sun=pow(max(dot(ray,normalize(vec3(-.663,.02,-.748))),0.),15.);
  float drift=1.-smoothstep(-13.,3.,groundPoint.y);
  float mist=1.-exp(-.000046*d*d-.91*drift);
  vec3 air=mix(vec3(.39,.343,.416),vec3(.98,.489,.244),sun*.86);
  outgoingLight=mix(outgoingLight,air,mist);
  float glow=exp(-length((groundPoint.xz-vec2(-17.5,-42.3))*vec2(.37,.16)));
  outgoingLight+=vec3(1.,.43,.112)*glow*(1.-smoothstep(4.,12.6,groundPoint.y))*.81;
`

// All points touching the same branch sample the same breeze, including
// the snow on its upper face. Only the last centimetres of a tip move.
function breeze(name){
  if(name==='litter')return `
    if(groundPoint.y<.15){
      float t=windTime*.43+localUV.x*.77+localUV.y*.51;
      vec2 drift=vec2(.074*sin(t)+.046*sin(.37*t),.032*cos(t*1.51));
      transformed.xz+=drift/modelMatrix[0][0];
      transformed.y+=.0012*sin(2.7*t)/modelMatrix[1][1];
    }
  `
  if(!['blossom','sakura','trunk','drift'].includes(name))return ''
  return `
    float sway=smoothstep(2.2,6.45,groundPoint.y);
    float gust=windTime*1.27+dot(groundPoint.xz,vec2(.533,.34));
    float flutter=sin(gust*1.79+groundPoint.y*2.31);
    vec3 bend=vec3(.019*sin(gust)+.006*flutter,.004*flutter,.007*cos(.86*gust));
    transformed+=sway*bend/modelMatrix[0][0];
  `
}

export function materialFor(part,assets,lake,time){
  const {name,peak}=part
  if(name==='islands')return distantLand(assets,lake)
  const motion=lake?breeze(name):''
  const drift=name==='drift'
  const dusted=lake&&(name==='stones'||name==='trunk')
  const isSnow=drift||name==='snow'||(name==='bridge'&&!part.map)
  const flower=name==='blossom'||name==='sakura'
  const distant=name==='pine'||name==='pine2'
  const bush=distant||name==='needles'
  const material=new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,color:new T.Color(peak,peak,peak),fog:false
  })
  if(name==='wick')material.emissive.setRGB(3.8,1.47,.341)
  if(name==='litter')material.emissive.setRGB(.055,.009,.014)
  if(name==='granite')material.map=assets.cliff
  if(bush||name==='blossom'){
    material.map=assets[name]
    material.alphaTest=distant?.345:.305
    material.alphaToCoverage=true
    material.shadowSide=T.DoubleSide
  }
  const path=name==='snowWalk'
  const frosted=isSnow||path
  let finish=stone(name,lake)
  if(isSnow)finish=snowSample+(drift?windblownSnow:deepSnow)
  if(path)finish+=snowSample+driftOnWalk
  if(lake&&name==='stones')finish+=`
    float pits=tri(heightField,coords*5.8,W).r;
    float seep=1.-smoothstep(.04,.41,P.y+.15*relief+.047*pits);
    diffuseColor.rgb*=clamp(.29+1.7*pits,.38,1.49)*(1.-.49*seep);
    normal=roughen(normal,.036*pits);
  `
  if(dusted)finish+=remnants
  const grain=lake&&name==='trunk'?assets.rind:name==='trunk'||name==='timber'?assets.wood:name==='plaster'?assets.chalk:assets.stone
  const glint=name==='steps'||name==='stones'||(!lake&&name==='trunk')
  material.customProgramCacheKey=()=>[name,isSnow,lake].join('-')
  material.onBeforeCompile=shader=>{
    const uniforms=shader.uniforms
    if(motion)uniforms.windTime=time
    uniforms.mineral={value:grain}
    uniforms.heightField={value:assets.grain}
    uniforms.flecks={value:assets.noise}
    if(drift||dusted)uniforms.edgeOffset={value:edgeOffset}
    if(frosted){
      uniforms.crystals={value:assets.crystals}
      uniforms.powder={value:assets.powder}
    }
    shader.vertexShader=variables+'uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      groundPoint=(modelMatrix*vec4(position,1.)).xyz;
      smoothAxis=normal;
      localUV=uv;
      ${motion}
    `)
    if(distant)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 texel=texture2D(map,vMapUv).rgb;
      float coverage=1.-smoothstep(.032,.56,min(texel.r,min(texel.g,texel.b)));
      diffuseColor*=vec4(max(texel-(1.-coverage),vec3(.009)),coverage);
    `)
    if(name==='granite')shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','')
    shader.fragmentShader=variables+(frosted?snowUniforms:'')+
      shader.fragmentShader.replace('void main() {',detail+(drift||dusted?edgeField:'')+'void main() {')
      .replace('#include <normal_fragment_maps>',finish)
      .replace('#include <opaque_fragment>',`
        vec3 ray=normalize(groundPoint-cameraPosition);
        float d=length(vViewPosition);
        float sunward=pow(max(dot(ray,normalize(vec3(.49,.18,-.856))),0.),16.);
        vec3 N=normalize(normal*mat3(viewMatrix));
        ${frosted?scatter:''}
        ${path?thawed:''}
        ${glint?`
          vec3 L=normalize(${lake?'vec3(.49,.28,-.856)':'vec3(-.84,.28,-.462)'});
          float shininess=49.;
          float sheen=pow(max(0.,dot(N,normalize(L-ray))),shininess);
          outgoingLight+=${lake?'vec3(1.,.86,.77)':'vec3(1.,.52,.21)'}*sheen*.14;
        `:''}
        ${flower?`
          vec3 lightDir=normalize(vec3(.49,.18,-.856));
          float forwardLight=pow(max(0.,dot(ray,lightDir)),4.);
          float facing=abs(dot(N,lightDir));
          float grazing=1.-abs(dot(N,ray));
          float opening=smoothstep(.03,.37,diffuseColor.g);
          float backlit=forwardLight*(.33+.56*facing+.42*grazing);
          float transmission=.063+.319*backlit;
          outgoingLight*=vec3(.86,.92,.96);
          outgoingLight+=diffuseColor.rgb*vec3(1.14,.94,.85)*transmission;
          outgoingLight+=opening*backlit*vec3(.141,.095,.075);
        `:''}
        ${name==='sakura'?`
          float tip=smoothstep(.68,.98,localUV.x);
          float calyx=1.-smoothstep(.08,.48,localUV.x);
          float blade=step(.001,localUV.x);
          float rib=sin(33.*atan(localUV.y-.5,max(localUV.x,.03))+localUV.x*3.);
          float vein=pow(max(0.,rib),6.)*smoothstep(.3,.7,localUV.x);
          outgoingLight*=1.-blade*(.13*vein+.18*calyx);
          outgoingLight.gb*=1.-.16*calyx*blade;
          outgoingLight.r+=.054*calyx*blade;
          outgoingLight+=vec3(.135,.092,.083)*(tip*tip+.38*grazing)*opening;
          outgoingLight+=vec3(.213,.073,.06)*smoothstep(.77,1.,-localUV.x);
        `:''}
        ${lake&&name==='trunk'?`
          float sideLight=max(0.,dot(N,normalize(vec3(.84,.38,-.16))));
          float grazing=pow(clamp(1.+dot(N,ray),0.,1.),3.);
          outgoingLight+=diffuseColor.rgb*vec3(1.,.767,.53)*(.27*sideLight+.52*grazing);
        `:''}
        ${bush?`
          float gold=pow(max(0.,dot(ray,normalize(vec3(-.777,.313,-.55)))),3.);
          outgoingLight=outgoingLight*vec3(.74,.58,.43)+gold*vec3(.13,.061,.014)*diffuseColor.g;
        `:''}
        ${lake?lakeAir:summitAir}
        #include <opaque_fragment>
      `)
  }
  return material
}

function distantLand(assets,lake){
  return new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,
    uniforms:{noise:{value:assets.noise},winter:{value:Number(lake)}},
    vertexShader:`
      varying vec3 place,shade;
      void main(){
        place=(modelMatrix*vec4(position,1.)).xyz;
        shade=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
      }`,
    fragmentShader:`
      varying vec3 place,shade;
      uniform float winter;
      uniform sampler2D noise;
      void main(){
        vec3 ray=normalize(place-cameraPosition);
        float air=1.-smoothstep(-.052,.112,ray.y);
        float n=texture2D(noise,place.xz*.032).r;
        float sun=pow(max(0.,dot(ray,normalize(vec3(-.665,.02,-.748)))),11.);
        vec3 mist=vec3(.655,.494,.494)+vec3(.67,.182,.012)*sun;
        vec3 col=mix(shade*(.72+.42*n),mist,.42+air*.16);
        if(winter>.5) {
          vec2 slope=vec2(place.x-.44*place.z,place.y-.19*place.z);
          float trees=texture2D(noise,slope*.134).r;
          float thicket=texture2D(noise,slope*.51).r;
          float glade=texture2D(noise,slope*vec2(.018,.092)).r;
          float haze=smoothstep(83.,262.,length(place.xz));
          float hollow=place.y+1.52*(n-.5)+2.81*(glade-.5);
          float veil=1.-smoothstep(3.7+4.1*haze,9.1+9.6*haze,hollow);
          float canopy=.52+.31*trees+.41*thicket+.254*glade;
          vec3 wooded=shade*canopy;
          vec3 winterMist=vec3(.505,.531,.637)+.073*(glade-.5)*smoothstep(.2,4.7,place.y);
          col=mix(wooded,winterMist,mix(.147+.137*haze,1.,veil));
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
}
