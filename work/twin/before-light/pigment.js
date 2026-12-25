import {snowUniforms,snowSample,deepSnow,driftOnWalk,scatter,thawed,windblownSnow,edgeField,remnants} from './snow.js'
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

function stone(name){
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
    float line=smoothstep(.075,.56,P.y+n*.31-.27);
    float stained=smoothstep(.48,.77,n+mica*3.2)*(.33+.63*(1.-smoothstep(.4,3.,P.y)));
    diffuseColor.rgb*=vec3(.768,.699,.651)*mix(.19,1.,line)*(.27+1.08*n);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.55,.225),stained);
    float vault=1.-smoothstep(4.31,4.51,length(vec2(P.x,P.y)));
    diffuseColor.rgb*=1.-.66*vault*(1.-smoothstep(1.15,1.69,abs(P.z)));
    normal=roughen(normal,relief*.139);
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
  float mist=1.-exp(-.000027*d*d);
  vec3 air=mix(vec3(.44,.49,.59),vec3(.72,.60,.58),sunward*.57);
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

export function materialFor(part,assets,lake){
  const {name,peak}=part
  if(name==='islands')return distantLand(assets,lake)
  const drift=name==='drift'
  const dusted=lake&&(name==='stones'||name==='trunk')
  const isSnow=drift||name==='snow'||(name==='bridge'&&!part.map)
  const flower=name==='blossom'||name==='sakura'
  const distant=name==='pine'||name==='pine2'
  const bush=distant||name==='needles'
  const material=new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,color:new T.Color(peak,peak,peak),fog:false
  })
  if(name==='wick')material.emissive.setRGB(3.8,1.69,.49)
  if(name==='litter')material.emissive.setRGB(.095,.014,.025)
  if(name==='granite')material.map=assets.cliff
  if(bush||name==='blossom'){
    material.map=assets[name]
    material.alphaTest=distant?.345:.305
    material.alphaToCoverage=true
    material.shadowSide=T.DoubleSide
  }
  const path=name==='snowWalk'
  const frosted=isSnow||path
  let finish=stone(name)
  if(isSnow)finish=snowSample+(drift?windblownSnow:deepSnow)
  if(path)finish+=snowSample+driftOnWalk
  if(lake&&name==='stones')finish+=`
    float pits=tri(heightField,coords*5.8,W).r;
    float seep=1.-smoothstep(.04,.41,P.y+.15*relief+.047*pits);
    diffuseColor.rgb*=clamp(.29+1.7*pits,.38,1.49)*(1.-.49*seep);
    normal=roughen(normal,.036*pits);
  `
  if(dusted)finish+=remnants
  const grain=name==='trunk'||name==='timber'?assets.wood:name==='plaster'?assets.chalk:assets.stone
  const glint=name==='steps'||name==='stones'||name==='trunk'
  material.customProgramCacheKey=()=>[name,isSnow,lake].join('-')
  material.onBeforeCompile=shader=>{
    const uniforms=shader.uniforms
    uniforms.mineral={value:grain}
    uniforms.heightField={value:assets.grain}
    uniforms.flecks={value:assets.noise}
    if(drift||dusted)uniforms.edgeOffset={value:edgeOffset}
    if(frosted){
      uniforms.crystals={value:assets.crystals}
      uniforms.powder={value:assets.powder}
    }
    shader.vertexShader=variables+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      groundPoint=(modelMatrix*vec4(position,1.)).xyz;
      smoothAxis=normal;
      localUV=uv;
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
        float sunward=pow(max(dot(ray,normalize(vec3(.52,.19,-.835))),0.),16.);
        vec3 N=normalize(normal*mat3(viewMatrix));
        ${frosted?scatter:''}
        ${path?thawed:''}
        ${glint?`
          vec3 L=normalize(${lake?'vec3(.54,.39,-.77)':'vec3(-.84,.28,-.462)'});
          float shininess=49.;
          float sheen=pow(max(0.,dot(N,normalize(L-ray))),shininess);
          outgoingLight+=${lake?'vec3(1.,.86,.77)':'vec3(1.,.52,.21)'}*sheen*.14;
        `:''}
        ${flower?`
          float petalGlow=sunward*.19+.112;
          outgoingLight=outgoingLight*vec3(.897,.912,.96)+diffuseColor.rgb*vec3(1.,.79,.74)*petalGlow;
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
          float trees=texture2D(noise,place.xz*.21).r;
          float veil=1.-smoothstep(.025,.074,ray.y+(.015*n-.009));
          vec3 ground=shade*(.72+.4*trees+.35*n);
          col=mix(ground,vec3(.533,.555,.662),.16+veil*.74);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
}
