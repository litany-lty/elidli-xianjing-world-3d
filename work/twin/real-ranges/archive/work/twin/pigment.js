import {snowUniforms,snowSample,deepSnow,driftOnWalk,scatter,thawed,windblownSnow,edgeField,remnants,canopyReflection} from './snow.js'
import {winterSun} from './air.js'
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
export const pineCutout=`
  vec3 texel=texture2D(map,vMapUv).rgb;
  float coverage=1.-smoothstep(.032,.56,min(texel.r,min(texel.g,texel.b)));
  diffuseColor*=vec4(max(texel-(1.-coverage),vec3(.009)),coverage);
`
export const detail=`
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

// A metre-space relief shared by the bed, fins and broken shelves. The
// broad joints keep their direction around corners. A second fault crosses
// them at a shallow angle, cutting short ledges into the taller walls.
const gorgeRock=`
  vec3 P=groundPoint;
  vec3 axis=normalize(smoothAxis);
  vec3 W=axis*axis;
  W*=W;
  W/=max(dot(W,vec3(1.)),.001);
  float east=step(11.,P.x);
  vec2 face=vec2(P.x+mix(-.61,.58,east)*P.z+mix(-.197,.247,east)*P.y,
                 P.y+mix(-.31,.49,east)*P.x+.18*P.z);
  float fold=texture2D(flecks,face*vec2(.047,.024)+P.xz*.013).r;
  vec2 fault=face+vec2(.87,1.27)*(fold-.5);
  float split=texture2D(flecks,fault*vec2(.209,.032)).r;
  float strata=texture2D(flecks,fault*vec2(.039,.23)+.051*split).r;
  vec3 scan=P*vec3(.382,.271,.382)+.027*vec3(strata,fold,split);
  float bed=tri(heightField,scan,W).r;
  float mica=tri(mineral,scan,W).g;
  float chip=tri(heightField,scan*3.781,W).r;
  float grains=tri(flecks,P*1.27+vec3(edgeOffset,.21),W).r;
  // Deep vertical fissures disappear into cross-bedded ledges. Small
  // fractured lips receive pale rime and a dark line just below the snow.
  float seam=texture2D(flecks,fault*vec2(.524,.086)+.09*bed).r;
  float tooth=texture2D(heightField,fault*vec2(.592,.169)+.083*vec2(seam,strata)).r;
  float splitField=split+.116*seam+.134*bed-.599;
  float bedField=strata+.14*bed+.09*split-.599;
  float joint=(1.-smoothstep(.004,.079,abs(splitField)))*smoothstep(.32,.72,fold+.16*seam);
  float breakLine=1.-smoothstep(.008,.067,abs(bedField));
  float crackMask=1.-smoothstep(.035,.194,fwidth(splitField));
  float ledgeMask=1.-smoothstep(.031,.19,fwidth(bedField));
  // A vein of pale quartz runs along only part of each shear plane.
  // The pitch is measured in world space, with finer seams fading
  // together as the pass recedes in flight.
  float bedding=fault.y+.38*split+.16*seam+.29*bed;
  float grainWidth=fwidth(bedding);
  float strataPhase=bedding*5.61+5.2*strata;
  float lamina=sin(strataPhase)+.59*sin(2.14*strataPhase+1.9*fold);
  float veinMask=smoothstep(.29,.66,seam+.11*fold);
  float intact=(1.-smoothstep(.07,.27,grainWidth))*veinMask;
  float quartz=smoothstep(.97,1.48,lamina)*intact;
  float shade=clamp(.95+1.82*(bed-.69)+.88*(chip-.68)+.81*(tooth-.66)+.69*(seam-.5),.27,1.59);
  vec3 plane=mix(vec3(.022,.039,.052),vec3(.236,.197,.156),smoothstep(.29,.84,fold+.27*split-.117));
  float splash=P.y+.49*(strata-.5)+.65*(chip-.69)+.28*(grains-.5);
  float wet=1.-smoothstep(.08,.68,splash);
  vec3 rock=mix(plane,diffuseColor.rgb,.28)*shade*clamp(.43+27.*mica,.44,1.73);
  rock*=(1.-.46*breakLine*ledgeMask)*(1.-.62*joint*crackMask)*(1.-.5*wet);
  rock*=1.+.24*intact*lamina+.27*quartz;
  rock+=vec3(.037,.04,.042)*quartz*(1.-wet);
  // Slough snow from upright faces. A thin remnant clings to the
  // uphill edge of each fracture and exposes damp rock underneath.
  float up=clamp(axis.y,0.,1.);
  float drift=.41*(fold-.5)+.29*(strata-.5)+.25*(split-.5)+.173*(grains-.5)+.42*(chip-.69);
  float lee=.52*(fold-.5)+.26*(seam-.5)+.17*(grains-.5);
  float shelf=up+drift+.097*breakLine+.084*smoothstep(9.,29.,P.y)-.078*axis.x;
  shelf+=lee*(.74-.44*up)-.129*joint*(1.-smoothstep(.61,.89,up))-.041;
  float scour=(1.-smoothstep(.37,2.14,splash))*(.273+.62*(seam-.5)+.23*joint);
  float deposit=shelf-scour;
  float edge=min(.14,.41*fwidth(deposit));
  float frost=smoothstep(.435-edge,.607+edge,deposit)*(1.-wet);
  float bank=smoothstep(.55,.86,shelf);
  vec3 snow=mix(vec3(.27,.388,.527),vec3(.865,.929,.984),bank);
  snow*=clamp(.937+.154*(grains-.5)+.35*(chip-.56)+.27*(strata-.51),.65,1.14);
  diffuseColor.rgb=mix(rock*(1.-.42*smoothstep(.31,.5,shelf)),snow,frost);
  float height=.128*(bed-.69)+.029*(chip-.69)+.085*(tooth-.69)+.053*(seam-.5)-.042*joint-.036*breakLine;
  height+=.023*veinMask*lamina;
  // Keep short grooves within the broad surface normal. In bright snow
  // a subpixel pit must not flip a whole fragment into the cliff shadow.
  float powder=smoothstep(.377,.677,deposit)*(1.-wet);
  vec3 reliefNormal=roughen(normal,mix(height,.031*(bed-.69)+.009*(grains-.5),powder)+.041*bank);
  float wear=mix(.79,.43,frost)*(.53+.47*max(0.,dot(normal,reliefNormal)));
  normal=normalize(mix(normal,reliefNormal,wear));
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
    float chip=clamp((scan.r-.42)*3.37+1.08,.28,1.81);
    float ridge=clamp(.55+height*4.8+flakes*2.1-.48*furrow+.88*pits+.28*blotch,.26,1.51);
    float crevice=texture2D(flecks,cell*5.36+vec2(.13*age,.14*fold)).r;
    float cambium=smoothstep(.043,.366,scan.b-.24);
    float relief=clamp(.54+crevice*.83+flakes*1.04,.23,1.48);
    vec3 wood=diffuseColor.rgb*vec3(.59+.133*cambium,.936,.89)*chip*ridge*relief;
    float moss=smoothstep(.711,1.03,fold+.42*flakes+.25*smoothAxis.y+.23*blotch);
    wood*=clamp(.78+.51*height+.83*(crevice-.54)+.69*(scan.r-.39),.39,1.38);
    vec3 lichen=vec3(.037,.042,.013)*chip*ridge;
    diffuseColor.rgb=mix(wood,lichen,moss*.88);
    normal=roughen(normal,.046*height+.014*flakes+.006*scan.r+.016*pits-.009*furrow+.004*crevice);
  `
  if(lake && name==='timber')return `
    vec3 P=groundPoint;
    float run=texture2D(flecks,vec2(.67*P.x,.19*P.z)).r;
    vec2 plank=P.xz*vec2(3.94,.36)+vec2(.164*run,.11*P.y);
    bool deck=localUV.y>1.5 && smoothAxis.y>.54;
    if(deck)plank=vec2(localUV.x*.63,P.z*.37+.21*P.x+localUV.y*.71+.021*run);
    else if(P.z>39. || P.z< -134.)plank+=vec2(.088,.147)*P.y;
    float vein=texture2D(mineral,plank).r;
    float fleck=texture2D(flecks,plank*vec2(2.82,1.63)).r;
    float dry=smoothstep(.34,.78,run+.19*fleck);
    vec3 oak=diffuseColor.rgb*clamp(.81+1.38*vein+.55*(fleck-.5),.45,1.58);
    diffuseColor.rgb=oak*mix(vec3(.56,.61,.68),vec3(1.08,1.13,1.18),dry);
    normal=roughen(normal,.021*vein+.004*fleck);
    if(deck){
      float powder=texture2D(flecks,P.xz*.314).r;
      float grains=texture2D(heightField,P.xz*1.7).r;
      float bank=smoothstep(.12,.87,abs(localUV.x+.38*(run-.5)));
      float dust=.664*powder+.294*bank+.225*grains+.092*fleck+.102*run-.049;
      float snow=smoothstep(.46,.79,dust);
      float line=.5-abs(localUV.y-2.5);
      float pixel=min(.13,.58*fwidth(line));
      float width=.009+.011*fleck+.006*run;
      float joint=1.-smoothstep(width-pixel,width+pixel+.018,line+.016*(grains-.5));
      float fill=smoothstep(.44,.954,.50*bank+.40*powder+.24*fleck+.14*run);
      float recess=joint*(1.-fill);
      vec3 frost=vec3(.784,.886,1.)*(.716+.34*grains+.11*(run-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb*.83,frost,snow)*(1.-.46*recess);
      normal=normalize(mix(normal,roughen(normal,.004*grains+.005*powder),.38*snow));
    }else if((P.z>39. || P.z< -134.) && smoothAxis.y>.54 && localUV.y>=0.){
      float trace=texture2D(flecks,P.xz*.314).r;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.755,.84),smoothstep(.48,.84,trace));
    }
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
    vec2 lime=vec2(groundPoint.x+groundPoint.z,groundPoint.y);
    float speckle=texture2D(mineral,lime*.27).g;
    float wear=texture2D(flecks,lime*vec2(.544,.39)).r;
    float flake=texture2D(flecks,lime*4.73+.34*wear).r;
    float dirt=1.-smoothstep(.15,1.42,lime.y-.31*wear-.25*flake);
    float old=smoothstep(.52,.94,wear*.54+flake*.31+speckle*.28+.29*dirt);
    diffuseColor.rgb*=vec3(.997,1.018,1.084)*(.51+speckle*.93-.21*old-.28*dirt);
    normal=roughen(normal,speckle*.021+.009*flake);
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
    float pits=texture2D(flecks,wall*4.41+.104*vertical).r;
    float black=smoothstep(.531,.861,vertical*.41+rain*.415+.38*weather+.109*pits);
    float damp=1.-smoothstep(.17,2.74,P.y+.78*(vertical-.5));
    float lichenBed=smoothstep(.48,.76,n*.68+rain*.38+weather*.27);
    float growing=lichenBed*(.09+.65*damp)*smoothstep(.36,.77,pits+.12*rain);
    diffuseColor.rgb*=vec3(1.,.955,.908)*mix(.29,1.,tide)*(.308+.921*n);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.724,.624,.302),growing);
    diffuseColor.rgb*=clamp(.808+1.145*weather-.82*black,.21,1.64);
    diffuseColor.rgb*=clamp(.99+.76*(pits-.5)+.54*(rain-.5),.42,1.55);
    diffuseColor.rgb*=1.-.124*damp;
    float archY=P.y+${1/bridgeRise-1}*max(0.,P.y-.92);
    float vault=1.-smoothstep(4.31,4.51,length(vec2(P.x,archY)));
    diffuseColor.rgb*=1.-.68*vault*(1.-smoothstep(1.15,1.69,abs(P.z)));
    normal=roughen(normal,relief*.086+weather*.052-.016*black+.0063*pits);
  `
  if(name==='snowWalk')return `
    vec2 bedding=groundPoint.xz*vec2(.592,.685);
    // Project along the slope on the stair runs. A vertical cut should
    // reveal fresh mineral strata instead of stretching one row of pixels.
    bedding+=smoothstep(142.,153.,-groundPoint.z)*groundPoint.y*vec2(.57,-.76);
    float lamina=texture2D(flecks,bedding*.53).r;
    bedding+=vec2(.017,.034)*(lamina-.5);
    float relief=texture2D(heightField,bedding).r;
    float flakes=texture2D(heightField,bedding*3.7+vec2(.38,.17)).r;
    float mica=texture2D(mineral,bedding).g;
    float seams=texture2D(flecks,bedding*vec2(2.73,3.54)+.08*flakes).r;
    float grit=texture2D(flecks,bedding.yx*7.61+.13*relief).r;
    float split=(1.-smoothstep(.008,.041,abs(flakes-.594+.23*(seams-.51))))*smoothstep(.32,.68,lamina);
    float tone=clamp(.215+47.*mica+1.45*(relief-.69)+.36*(lamina-.51),.31,1.4);
    diffuseColor.rgb*=tone*clamp(.963+.65*(seams-.48)+.72*(grit-.52)-.42*split,.42,1.42);
    vec3 stoneDetail=roughen(normal,relief*.036+flakes*.012+.005*seams-.002*split+.002*grit);
  `
  if(['slate','steps','stones','roof'].includes(name))return `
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
  float layer=smoothstep(34.,147.,d);
  float reach=smoothstep(38.,81.,cameraPosition.z)+smoothstep(123.,167.,-cameraPosition.z);
  float mist=1.-exp(-(.000009+.000003*layer)*d*d*(1.-.68*reach));
  vec3 air=mix(vec3(.318,.452,.594),vec3(.677,.559,.475),sunward*.39);
  // The coast has cool open shadows and a low, warm rim of morning light.
  float coast=smoothstep(36.,59.,groundPoint.x);
  float dawnSide=max(0.,dot(N,vec3(.87,.37,-.31)));
  outgoingLight*=mix(vec3(1.),vec3(.779,.839,.952)+vec3(.59,.325,.119)*dawnSide*dawnSide,coast);
  float sunMist=smoothstep(.35,1.,ray.x)*smoothstep(31.,66.,cameraPosition.x);
  air+=vec3(.419,.148,.042)*sunMist;
  mist+=.32*sunMist*(1.-mist)*smoothstep(8.,57.,d);
  mist+=.247*layer*(1.-mist)*exp(-.427*max(groundPoint.y,0.));
  air=mix(air,vec3(.192,.318,.438)+vec3(.167,.087,.031)*sunward,.81*reach);
  outgoingLight=mix(outgoingLight,air,mist);
`
const summitAir=`
  float sun=pow(max(dot(ray,normalize(vec3(-.663,.02,-.748))),0.),15.);
  float drift=1.-smoothstep(-11.,9.,groundPoint.y);
  float haze=(1.-smoothstep(6.,36.,groundPoint.y))*smoothstep(17.,76.,d);
  float mist=1.-exp(-.000062*d*d-.74*drift-.39*haze);
  vec3 air=mix(vec3(.417,.387,.49),vec3(.98,.546,.316),sun*.87);
  // Cooler layers of mist settle in the forest hollows around Zhurong.
  float south=smoothstep(54.,102.,groundPoint.z)*(1.-smoothstep(26.,74.,abs(groundPoint.x-14.)));
  float cloud=south*(1.-smoothstep(11.,31.,groundPoint.y))*smoothstep(12.,42.,d);
  air=mix(air,vec3(.337,.493,.52),south*.45);
  outgoingLight=mix(outgoingLight,air,mist);
  outgoingLight=mix(outgoingLight,vec3(.574,.589,.603),cloud*.58);
  float glow=exp(-length((groundPoint.xz-vec2(-37.,-42.3))*vec2(.37,.16)));
  outgoingLight+=vec3(1.,.43,.112)*glow*(1.-smoothstep(4.,12.6,groundPoint.y))*.81;
`

// All points touching the same branch sample the same breeze, including
// the snow on its upper face. Only the last centimetres of a tip move.
function breeze(name){
  if(name==='reed')return `
    float wave=windTime*1.21+groundPoint.z*.44+groundPoint.x*.31;
    float tip=max(position.y,0.);
    vec2 gust=vec2(.036+.032*sin(wave)+.012*sin(2.74*wave),.021*sin(.866*wave));
    mat3 basis=mat3(instanceMatrix);
    transformed+=tip*tip*(vec3(gust.x,0.,gust.y)*basis)/vec3(dot(basis[0],basis[0]),1.,dot(basis[2],basis[2]));
  `
  if(name==='leaf'||name==='pink')return `
    float phase=windTime*1.54+localUV.y+groundPoint.z*.67+groundPoint.x*.42;
    vec3 bend=vec3(.128*sin(phase)+.047*cos(2.17*phase),.015*sin(phase*1.7),.065*sin(phase-.71));
    transformed+=bend*localUV.x/modelMatrix[0][0];
  `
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
    #ifdef USE_INSTANCING
      // The branch and its flowers sample the wind in the same space.
      // Express the displacement in the scaled local axes of this spray.
      mat3 axes=mat3(instanceMatrix);
      vec3 lengths=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
      transformed+=sway*(bend*axes)/lengths;
    #else
      transformed+=sway*bend/modelMatrix[0][0];
    #endif
  `
}

export function materialFor(part,assets,lake,time){
  const {name,peak}=part
  if(name==='islands')return distantLand(assets,lake)
  const drift=name==='drift'
  const motion=lake && !(drift && part.inlet && !part.boughs)?breeze(name):''
  const dusted=lake&&!part.crags&&(name==='stones'||name==='trunk')
  const isSnow=drift||name==='snow'||(name==='bridge'&&!part.map)
  const flower=name==='blossom'||name==='sakura'
  const distant=name==='pine'||name==='pine2'||name==='grove'
  const bush=distant||name==='needles'
  const material=new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,color:new T.Color(peak,peak,peak),fog:false
  })
  if(name==='wick')material.emissive.setRGB(2.87,.889,.148)
  if(name==='litter')material.emissive.setRGB(.017,.009,.006)
  if(name==='granite'){
    material.map=assets.cliff
    material.side=T.FrontSide
  }
  const nearFoliage=lake && (flower||name==='pink'||name==='leaf')
  if(bush||nearFoliage){
    material.alphaTest=distant?.345:.305
    material.alphaToCoverage=true
  }
  if(bush||name==='blossom'){
    material.map=assets[name==='grove'?'pine':name]
    material.shadowSide=T.DoubleSide
  }
  const path=name==='snowWalk'
  const canopy=path&&!part.inlet?canopyReflection():null
  if(canopy)material.addEventListener('dispose',()=>canopy.dispose())
  const frosted=isSnow||path
  let finish=part.crags?gorgeRock:stone(name,lake)
  if(isSnow)finish=snowSample+(drift?windblownSnow:deepSnow)
  if(path)finish+=snowSample+driftOnWalk
  if(name==='bridge'&&isSnow)finish+=`
    // The thin rail caps have sky on both sides of their ridge.
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.56,1.53,1.348),smoothstep(1.45,1.65,abs(groundPoint.z)));
  `
  if(dusted && name==='stones')finish+=`
    float pits=tri(heightField,coords*5.8,W).r;
    float seep=1.-smoothstep(.04,.41,P.y+.15*relief+.047*pits);
    diffuseColor.rgb*=clamp(.31+1.83*pits,.41,1.61)*(1.-.47*seep);
    normal=roughen(normal,.036*pits);
    if(P.x>55.){
      // Dark fluting follows the slant of the exposed offshore stacks.
      vec2 wall=vec2(.86*P.z+.43*P.x+.108*P.y,P.y-.31*P.x);
      float seam=texture2D(flecks,wall*vec2(.87,.111)+.056*relief).r;
      float split=texture2D(heightField,wall*vec2(1.68,.297)+.12*seam).r;
      float ledge=smoothstep(.46,.88,split+.19*seam);
      float face=1.-smoothstep(.32,.87,smoothAxis.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.63,.685,.79)*(.36+.69*seam+.81*ledge),face);
      normal=roughen(normal,.094*split*face);
    }
  `
  if(dusted)finish+=remnants
  if(name==='reed')finish+=`
    if(abs(localUV.x)>.001){
      float u=abs(localUV.x);
      float feather=localUV.y-.146*u;
      float fibre=texture2D(flecks,vec2(.28*u,feather*3.97)).r;
      float shape=pow(max(.0,sin(3.14159*localUV.y)),.53);
      float plume=.5+.5*sin(119.*feather+9.*fibre+4.*localUV.x);
      if(u>shape*(.08+.49*fibre+.42*plume))discard;
      float glint=smoothstep(.14,.91,localUV.y+.25*u+.32*(plume-.5));
      diffuseColor.rgb*=.48+.71*fibre+.32*plume+.19*localUV.y;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.75,.57),.39*glint);
    }
  `
  if(name==='icefall'){
    // Let the actual rock show through clear sections. In a single draw
    // composite the backing glaze, hanging icicles and broken pool ice.
    material.transparent=true
    material.forceSinglePass=true
    material.depthWrite=true
    finish+=`
      vec3 P=groundPoint;
      float thick=diffuseColor.r;
      float trapped=diffuseColor.g;
      float hanging=step(.54,diffuseColor.b);
      float tip=saturate((diffuseColor.b-.58)/.42);
      float rim=mix(2.04*diffuseColor.b,.44+.51*tip,hanging);
      // Follow the two horizontal axes of the cliff. As the glaze rolls
      // onto a shelf its grain opens up and follows the top of the ice.
      vec2 local=P.xz-vec2(-5.93,-190.14);
      vec2 bed=vec2(dot(local,vec2(-.6,.8)),dot(local,vec2(.8,.6)));
      float shoulder=smoothstep(.08,.84,smoothAxis.y);
      float wash=1.-smoothstep(.04,2.34,P.y);
      float inset=bed.y+.131*P.y-12.;
      vec2 flow=vec2(bed.x+.46*inset,P.y+.15*bed.x+.61*inset);
      // Turn along the bed at the toe. Keep both axes continuous on the
      // side walls and on the wet, nearly horizontal face of a floe.
      flow.y-=wash*(.84*P.y+.29*bed.x-.57*inset);
      float pool=texture2D(flecks,flow*vec2(.092,.044)+bed.y*.026).r;
      float surge=texture2D(flecks,flow*vec2(.142,.197)+.16*pool).r;
      vec2 ice=flow+vec2(.37*(pool-.5)+.082*(surge-.5),.37*pool+.31*surge);
      float conduit=texture2D(flecks,ice*vec2(.371,.085)+.062*surge).r;
      float vein=texture2D(heightField,ice*vec2(.663,.249)+.097*conduit).r;
      vec2 streak=vec2(1.05*ice.x,.169*ice.y+.086*inset);
      float threads=texture2D(flecks,streak+.079*vein+.08*pool+.55*wash*vec2(-inset,bed.y-13.)).r;
      float pores=texture2D(flecks,ice*vec2(3.21,1.62)+.31*vein).r;
      float flake=texture2D(heightField,bed*vec2(.49,.37)+vec2(.127,.32)*P.y+.21*surge).r;
      // The whitest bubbles collect where the flow stretches round a
      // ledge. Keep undisturbed blue windows between the frozen veins.
      float fault=surge+.29*pool+.051*pores-.649;
      float span=max(.009,fwidth(fault));
      float split=(1.-smoothstep(.0,span,abs(fault)))*(.009/span)*smoothstep(.41,.66,conduit);
      float bubbles=smoothstep(.68,.865,pores+.123*surge);
      float foam=.72*trapped+.26*conduit+.16*threads+.31*surge+.106*bubbles+.42*shoulder;
      foam+=.39*pool-.07+.36*(flake-.69)+.085*(thick-.42)-wash*(.17+.17*shoulder);
      float frost=smoothstep(.673,1.24,foam);
      frost=mix(frost,.73*(1.-smoothstep(.0,.36,tip))+.12*bubbles+.09*surge,hanging);
      float density=max(.033,thick*(.59+.56*pool+.23*vein)+.081*threads);
      vec3 body=mix(vec3(.005,.029,.048),vec3(.115,.301,.322),smoothstep(.29,.78,conduit));
      diffuseColor.rgb=mix(body,vec3(.75,.859,.909),frost)*(.72+.25*vein+.17*threads);
      // Leave broad, glassy windows between frost flowers. Keep the
      // same surface normal on both sides of a hairline fracture.
      float polish=.011*vein+.006*threads+.035*conduit+.021*surge+.001*pores+.008*flake;
      vec3 micro=roughen(normal,polish);
      normal=normalize(mix(normal,micro,(.29-.17*frost)*(1.-.43*hanging)));
    `
  }
  if(part.inlet && (name==='roof'||name==='meadow'))finish+=`
    vec2 slope=groundPoint.xz;
    float coat=texture2D(flecks,slope*.47).r;
    float frost=texture2D(heightField,slope*1.4).r;
    float facing=dot(inverseTransformDirection(normal,viewMatrix),vec3(0.,1.,0.));
    float pockets=smoothstep(.36,.73,coat*.66+frost*.36+.08*abs(sin(groundPoint.y*2.3)));
    float blanket=smoothstep(.28,.79,facing)*(.31+.69*pockets);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.735,.81,.877)*(.7+.57*frost),blanket);
  `
  const grain=lake&&name==='trunk'?assets.rind:name==='trunk'||name==='timber'?assets.wood:name==='plaster'?assets.chalk:assets.stone
  const glint=name==='steps'||name==='stones'||(!lake&&name==='trunk')
  const hasUV=part.offsets[3]!=null
  material.customProgramCacheKey=()=>[name,isSnow,lake,hasUV,Boolean(part.crags),Boolean(part.inlet && (drift && !part.boughs||name==='roof'||name==='meadow'))].join('-')
  material.onBeforeCompile=shader=>{
    const uniforms=shader.uniforms
    if(motion)uniforms.windTime=time
    uniforms.mineral={value:grain}
    uniforms.heightField={value:assets.grain}
    uniforms.flecks={value:assets.noise}
    if(name==='icefall')uniforms.iceClouds={value:assets.overcast}
    if(path)uniforms.wetCanopy={value:canopy||assets.noise}
    if(drift||dusted||part.crags)uniforms.edgeOffset={value:edgeOffset}
    if(frosted){
      uniforms.crystals={value:assets.crystals}
      uniforms.powder={value:assets.powder}
    }
    shader.vertexShader=variables+'uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        groundPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #else
        groundPoint=(modelMatrix*vec4(position,1.)).xyz;
      #endif
      smoothAxis=normal;
      localUV=${hasUV?'uv':'vec2(0.)'};
      ${motion}
    `)
    if(distant){
      const cutout=name==='grove'?pineCutout.replace('texture2D(map,vMapUv)', 'texture2D(map,needles)') : pineCutout
      const crown=name==='grove'?`
        bool spray=vMapUv.x>1.5;
        vec2 leaf=vMapUv-vec2(2.,0.);
        vec2 needles=spray ? vec2(.33,.708)+leaf*vec2(.31,.27) : vMapUv;
        ${cutout}
        if(spray){
          vec2 edge=abs(leaf-.5);
          float mask=1.-smoothstep(.261,.522,length(edge));
          diffuseColor.a*=mask;
        }
      `:cutout
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',crown)
    }
    // A turning camera can brush a shoot. Fade both the textured flowers
    // and the individual buds before they fill the frame on narrow screens.
    if(nearFoliage || (!lake && bush))shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      diffuseColor.a*=smoothstep(.44,1.12,length(vViewPosition));
      #include <alphatest_fragment>
    `)
    if(name==='blossom')shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      // Recover the light petal rim lost to transparent pixels in the
      // mip chain, preserving dark stems and the wine-coloured centres.
      vec4 spray=texture2D(map,vMapUv);
      spray.rgb/=max(.53,spray.a);
      float silk=smoothstep(.18,.75,spray.r);
      spray.rgb=mix(spray.rgb,vec3(spray.r),.34*silk);
      diffuseColor*=spray;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.947,1.087,1.075),silk);
    `)
    if(name==='granite')shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','')
    const iceSky=name==='icefall'?winterSun+'uniform sampler2D iceClouds;\n':''
    shader.fragmentShader=variables+iceSky+(frosted?snowUniforms:'')+(path?'uniform sampler2D wetCanopy;\n':'')+
      shader.fragmentShader.replace('void main() {',detail+(drift||dusted||part.crags?edgeField:'')+'void main() {')
      .replace('#include <normal_fragment_maps>',finish)
      .replace('#include <opaque_fragment>',`
        vec3 ray=normalize(groundPoint-cameraPosition);
        float d=length(vViewPosition);
        float sunward=pow(max(dot(ray,normalize(vec3(.297,.146,-.944))),0.),16.);
        vec3 N=normalize(normal*mat3(viewMatrix));
        ${frosted?scatter:''}
        ${path?thawed:''}
        ${name==='reed'?`
          float head=step(.001,abs(localUV.x));
          float halo=.24+.58*max(.0,-ray.z);
          outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(1.16,1.02,.931),.32+.19*head);
          outgoingLight+=vec3(.139,.084,.042)*halo*head*(.13+.87*localUV.y);
        `:''}
        ${name==='icefall'?`
          // Refract the trapped striations at the back of the glaze.
          // The path length follows both thickness and viewing angle.
          float facing=clamp(abs(dot(ray,N)),0.,1.);
          float fresnel=.019+.981*pow(1.-facing,4.7);
          vec3 through=refract(ray,N,1./1.31);
          float pathLength=density/max(.56,abs(dot(through,N)));
          vec3 inside=through*pathLength;
          vec2 layers=vec2(flow.x-.6*inside.x+.8*inside.z-.87*inset,
                           flow.y+inside.y+.23*inside.z);
          float veinBack=texture2D(flecks,layers*vec2(.657,.137)+.13*pool+.062*surge).r;
          float sheet=texture2D(flecks,layers*vec2(.219,.313)+.082*veinBack+.071*conduit).r;
          float fracture=sheet+.18*veinBack+.126*pool-.643;
          float fringe=max(.013,fwidth(fracture));
          float glimmer=(1.-smoothstep(.0,fringe,abs(fracture)))*(.013/fringe);
          float cloud=smoothstep(.33,.84,sheet+.22*pores);
          vec3 transmission=exp(-pathLength*vec3(2.41,.843,.596));
          vec3 inner=vec3(.051,.153,.175)*transmission*(.09+1.21*veinBack);
          inner+=vec3(.163,.453,.421)*max(0.,transmission.g-transmission.r)*cloud;
          // Reflect the winter sky in the polished ridges. Reuse the cloud
          // deck and its angular coordinates, with a dim lake below it.
          vec3 reflected=reflect(ray,N);
          vec2 vault=vec2(.502-.56*solarPlane(reflected).x,.521+.606*reflected.y);
          float overcast=texture2D(iceClouds,vault,1.35).g;
          float skyView=smoothstep(-.18,.31,reflected.y);
          vec3 sky=mix(vec3(.048,.129,.168),vec3(.283,.426,.614)+.65*overcast,skyView);
          float sunGlint=pow(max(0.,dot(N,normalize(vec3(.83,.51,.17)-ray))),124.);
          float skyGlint=pow(max(0.,dot(N,normalize(vec3(-.22,.49,.68)-ray))),72.);
          float top=smoothstep(9.,28.,P.y);
          float clear=1.-.73*frost;
          float reflection=(.076+.53*fresnel+.022*rim)*clear;
          float rime=smoothstep(.43,.89,pores+.31*(flake-.55));
          float seam=(.13+.31*wash)*split+(.17+.33*wash)*glimmer*cloud;
          float scattering=seam*(.48+.63*rime)+(.031+.059*wash)*bubbles;
          outgoingLight=outgoingLight*vec3(.836,.897,.915)+inner*clear+sky*reflection;
          outgoingLight+=vec3(.71,.971,1.12)*scattering;
          outgoingLight+=vec3(1.33,1.13,.935)*sunGlint*(.39+.74*top)*clear;
          outgoingLight+=vec3(.538,.699,.808)*skyGlint*(.07+.54*clear);
          // A frosted lip is milky even where it tapers to a clear tooth.
          float extinction=.087+.69*(1.-transmission.g)+.114*cloud+.21*(flake-.69);
          float limit=.145+.602*smoothstep(.041,.96,thick+.14*veinBack);
          float film=mix(clamp(extinction,.106,limit),.867,.91*frost);
          float gloss=reflection+.62*scattering+clear*(.57*sunGlint+.35*skyGlint);
          diffuseColor.a=min(.968,film+gloss*(1.-film));
          float wet=1.-smoothstep(.0,.163,P.y+.068*(surge-.57));
          outgoingLight*=1.-wash*(1.-frost)*vec3(.49,.19,.21);
          outgoingLight=mix(outgoingLight,vec3(.025,.134,.157),.52*wet);
          // Taper the folded margins into the stone. Keep a thin line
          // of trapped air on the upward side of broken ice at the lake.
          float edge=smoothstep(.32,.87,rim)*(1.-smoothstep(.041,.17,thick));
          diffuseColor.a*=(1.-.84*edge)*(1.-.54*wet);
          outgoingLight+=vec3(.3,.49,.56)*wash*shoulder*(.21+.16*rime+.54*threads)*(1.-.72*wet);
          outgoingLight+=vec3(.17,.29,.35)*wash*wet*(1.-wet)*rime;
          // A curved tooth collects a narrow sliver of sky at one edge.
          // Light from the lake is focused on the opposite edge.
          if(hanging>.5){
            float azimuth=dot(N,normalize(cross(vec3(.0,1.,.0),ray)));
            float strip=abs(azimuth-.43-.19*veinBack+.21*(pool-.5)+.09*tip);
            float opening=smoothstep(.33,.73,.59*sheet+.41*surge+.14*(threads-.5));
            float silver=(1.-smoothstep(.022,.32,strip))*(.12+.76*opening);
            float caustic=1.-smoothstep(.0,.34,abs(azimuth+.59+.09*pool));
            float base=1.-smoothstep(.0,.24,tip);
            vec3 core=vec3(.007,.039,.052)+vec3(.093,.291,.316)*caustic;
            vec3 needle=mix(core,vec3(.62,.83,.927),min(1.,.89*base+.66*fresnel));
            outgoingLight=mix(outgoingLight,needle,.54);
            outgoingLight+=vec3(.897,1.031,1.115)*silver*(.44+.43*top+.13*pores);
            diffuseColor.a=min(.951,.28+.37*silver+.29*base+.25*fresnel+.11*caustic+.12*thick);
          }
        `:''}
        ${lake && (name==='stones'||name==='snow'||name==='icefall')?`
          if(groundPoint.z< -148.){
            float crown=smoothstep(7.,29.,groundPoint.y);
            float rimLight=pow(max(0.,dot(N,vec3(.922,.325,.187))),1.62);
            float sun=crown*(.016+1.32*rimLight);
            ${name==='icefall'?'sun*=.42;':''}
            ${part.crags||name==='icefall'?`
              // Horizon visibility was baked from the same grid used in flight.
              float sky=smoothstep(.11,.98,localUV.x);
              outgoingLight*=mix(vec3(.379,.475,.597),vec3(1.068),sky);
              sun*=.19+.86*localUV.y;
            `:''}
            outgoingLight=outgoingLight*vec3(.696,.788,.911)+vec3(.004,.011,.021);
            outgoingLight+=vec3(1.,.564,.246)*sun*(diffuseColor.g+.105);
          }
        `:''}
        ${name==='bridge'&&!isSnow?`
          // A sliver of bright sky on every upward-facing chamfer makes
          // the openings in the balustrade readable against the hills.
          // Low sun washes through the opening beside the old cherry.
          vec2 patchPoint=(groundPoint.xy-vec2(-6.8,2.6))*vec2(.179,.339);
          float westLight=exp(-dot(patchPoint,patchPoint))*max(0.,N.z+.26*N.y);
          outgoingLight+=westLight*vec3(.142,.067,.044)*(.32+diffuseColor.g);
          float lipLight=smoothstep(.18,.76,N.y)*smoothstep(1.76,1.844,abs(groundPoint.z));
          outgoingLight*=mix(vec3(.993,.981,.957),vec3(1.32),lipLight);
          outgoingLight+=vec3(.047,.044,.041)*lipLight;
        `:''}
        ${glint?`
          vec3 L=normalize(${lake?'vec3(.297,.269,-.944)':'vec3(-.84,.28,-.462)'});
          float shininess=49.;
          float sheen=pow(max(0.,dot(N,normalize(L-ray))),shininess);
          ${part.crags?'sheen*=smoothstep(-.14,.22,axis.y)*(.34+.66*wet);':''}
          outgoingLight+=${lake?'vec3(1.,.86,.77)':'vec3(1.,.52,.21)'}*sheen*.14;
        `:''}
        ${flower?`
          vec3 lightDir=normalize(vec3(.297,.146,-.944));
          float forwardLight=pow(max(0.,dot(ray,lightDir)),4.);
          float facing=abs(dot(N,lightDir));
          float grazing=1.-abs(dot(N,ray));
          float opening=smoothstep(.055,.397,diffuseColor.g);
          float backlit=forwardLight*(.33+.56*facing+.42*grazing);
          float shade=smoothstep(.055,.38,reflectedLight.directDiffuse.r/max(.01,outgoingLight.r));
          float transmission=.044+.352*backlit*(.56+.44*shade);
          outgoingLight*=vec3(.94,.845,.868)*mix(.77,1.206,shade);
          outgoingLight+=diffuseColor.rgb*vec3(1.24,.95,.812)*transmission;
          outgoingLight+=opening*backlit*vec3(.262,.166,.118)*(.34+.66*shade);
          if(groundPoint.x>50.){
            float glow=pow(max(0.,dot(ray,normalize(vec3(.91,.18,-.21)))),3.);
            outgoingLight+=vec3(.491,.271,.154)*opening*(.27+.82*glow)*(.4+.6*grazing);
          }
        `:''}
        ${name==='sakura'?`
          float tip=smoothstep(.68,.98,localUV.x);
          float calyx=1.-smoothstep(.08,.48,localUV.x);
          float blade=step(.001,localUV.x);
          float rib=sin(33.*atan(localUV.y-.5,max(localUV.x,.03))+localUV.x*3.);
          float vein=pow(max(0.,rib),6.)*smoothstep(.18,.61,localUV.x);
          float throat=1.-smoothstep(.16,.72,localUV.x);
          float edgeLight=smoothstep(.187,.41,abs(localUV.y-.5))*smoothstep(.18,.62,localUV.x);
          outgoingLight.gb*=1.-.186*throat*blade;
          outgoingLight+=vec3(.059,.043,.032)*edgeLight*blade;
          outgoingLight*=1.-blade*(.084*vein+.17*calyx);
          outgoingLight+=vec3(.173,.15,.137)*(tip*tip+.51*grazing)*opening;
          outgoingLight+=vec3(.084,.049,.04)*smoothstep(.77,1.,-localUV.x);
        `:''}
        ${lake&&name==='trunk'?`
          float sideLight=max(0.,dot(N,normalize(vec3(.84,.38,-.16))));
          float grazing=pow(clamp(1.+dot(N,ray),0.,1.),3.);
          outgoingLight+=diffuseColor.rgb*vec3(.919,.835,.651)*(.34*sideLight+.62*grazing);
          float polish=smoothstep(.51,.9,crevice)*sideLight;
          outgoingLight+=vec3(.033,.033,.021)*polish*(.35+.65*grazing);
        `:''}
        ${name==='pink'||name==='leaf'?`
          float translucency=1.-abs(dot(N,ray));
          outgoingLight+=diffuseColor.rgb*(.082+.32*translucency+.25*sunward)*vec3(1.,.87,.62);
          ${name==='pink'?`
            float cup=smoothstep(.028,.037,localUV.x);
            outgoingLight*=.73+.35*cup;
            outgoingLight+=vec3(.74,.42,.16)*(1.-smoothstep(.026,.145,abs(cup-.174)))*(1.-smoothstep(3.,12.,d));
          `:`
            float ice=smoothstep(.078,.193,diffuseColor.g)*smoothstep(.26,.71,abs(N.y)+.35*localUV.x);
            outgoingLight=mix(outgoingLight*vec3(.63,.78,.91)+vec3(.031,.043,.054),vec3(.548,.641,.699),ice);
          `}
        `:''}
        ${name==='grove'?`
          // Read the actual needle clusters of the cutout. Exposed sprays
          // have bright upper faces, the space under each tier stays dark.
          float needle=texel.g;
          vec2 crown=vec2(groundPoint.x+.71*groundPoint.z,groundPoint.y);
          float drift=texture2D(flecks,crown*vec2(.42,1.21)).r;
          float cap=smoothstep(.38,.91,localUV.y+.31*(drift-.55));
          float rime=smoothstep(.609,.951,drift*.56+min(.51,needle*3.25)+.21*cap);
          vec3 spruce=outgoingLight*vec3(.69,.82,.97)+vec3(.013,.027,.038);
          outgoingLight=mix(spruce,vec3(.577,.699,.804)*(.74+.36*drift),cap*rime);
          if(spray) outgoingLight*=vec3(.52,.611,.659);
        `:bush?`
          float gold=pow(max(0.,dot(ray,normalize(vec3(-.777,.313,-.55)))),3.);
          outgoingLight=outgoingLight*vec3(.74,.58,.43)+gold*vec3(.13,.061,.014)*diffuseColor.g;
        `:''}
        ${name==='timber' && hasUV && part.inlet?`
          if(localUV.y<-.5)outgoingLight+=localUV.x*vec3(.336,.112,.034);
        `:''}
        ${name==='wick' && hasUV && part.inlet?`
          vec2 panel=localUV;
          float grain=texture2D(flecks,groundPoint.xy*vec2(4.7,1.72)+groundPoint.z*vec2(5.2,.32)).r;
          float side=abs(panel.x-.5)*2.;
          float edge=smoothstep(.71,1.,side);
          float height=panel.y-.455+.022*(grain-.5);
          float light=exp(-9.75*height*height-.23*side*side);
          float ring=panel.y*13.+.039*(grain-.5);
          float bind=1.-smoothstep(.008,.081+.44*fwidth(ring),abs(fract(ring+.5)-.5));
          bind*=1.-smoothstep(.23,.63,fwidth(ring));
          float fibres=.962+.139*(grain-.5)-.128*bind;
          vec3 glow=mix(vec3(.49,.136,.054),vec3(1.32,.762,.359),light);
          vec3 lining=vec3(.397,.097,.036);
          outgoingLight=mix(glow,lining,.46*edge)*fibres;
        `:name==='wick'?`
          float room=smoothstep(8.,13.,-groundPoint.z)*smoothstep(3.,7.,groundPoint.y);
          outgoingLight*=mix(vec3(1.,.935,.85),vec3(.331,.332,.285),room);
          if(groundPoint.x>38.){
            float silk=.91+.083*sin(groundPoint.y*104.);
            outgoingLight=vec3(1.63,.391,.049)*silk;
          }
          if(groundPoint.x< -56.){
            float centre=abs(groundPoint.y-4.81);
            float silk=.77+.19*sin(groundPoint.y*96.)+.04*sin(groundPoint.z*168.);
            float window=smoothstep(.0,.66,2.13-abs(groundPoint.y-2.13));
            vec3 paper=vec3(.194,.111,.062)+window*vec3(.62,.269,.079);
            float light=exp(-8.*centre*centre);
            outgoingLight=mix(paper,vec3(1.88,.506,.054)*(.73+.65*light),step(-66.,groundPoint.x))*silk;
          }
        `:''}
        ${lake && ['timber','plaster','stones','snowWalk','snow'].includes(name)?`
          if(groundPoint.x>38.){
            vec3 lantern=groundPoint-vec3(87.8,3.1,-9.84);
            vec3 ferryLamp=groundPoint-vec3(44.5,2.46,-45.5);
            vec3 pierLamp=groundPoint-vec3(56.25,2.18,-47.02);
            float radius=min(length(lantern),min(length(ferryLamp),length(pierLamp)));
            outgoingLight+=vec3(.68,.219,.031)*exp(-1.74*radius)*(.23+diffuseColor.r);
          }
          if(groundPoint.x< -56.){
            vec3 lamp=vec3(groundPoint.x+60.23,groundPoint.y-4.81,abs(groundPoint.z+44.)-1.93);
            float bounce=exp(-1.78*length(lamp));
            outgoingLight+=vec3(.97,.32,.063)*bounce*(.72+diffuseColor.r);
            float room=max(abs(groundPoint.x+74.9)-3.7,0.)+abs(groundPoint.z+49.48);
            outgoingLight+=vec3(.27,.116,.031)*exp(-.83*room-.36*abs(groundPoint.y-2.45));
          }
        `:''}
        ${lake && name==='plaster'?`
          if(groundPoint.x< -56.){
            float arc=length(groundPoint.zy-vec2(-44.,3.));
            float reveal=smoothstep(2.38,2.62,arc);
            float aperture=exp(-abs(groundPoint.x+79.0)*2.1-.52*abs(arc-2.4));
            float footing=mix(.78,2.68,smoothstep(-65.,-61.,groundPoint.x));
            float high=smoothstep(.0,1.87,groundPoint.y-footing);
            float shade=.424+.34*high+.07*reveal;
            outgoingLight*=vec3(.885,.919,.998)*shade;
            outgoingLight+=vec3(.148,.074,.027)*aperture;
          }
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
    uniforms:{noise:{value:assets.noise},rock:{value:assets.grain},winter:{value:Number(lake)}},
    vertexShader:`
      varying vec3 place,shade;
      varying float sunSlope;
      varying vec2 rangeUV;
      void main(){
        vec3 facing=normal*sign(normal.y);
        sunSlope=dot(facing,vec3(.835,.492,-.243));
        place=(modelMatrix*vec4(position,1.)).xyz;
        shade=color;
        rangeUV=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
      }`,
    fragmentShader:`
      ${winterSun}
      varying vec3 place,shade;
      varying float sunSlope;
      varying vec2 rangeUV;
      uniform float winter;
      uniform sampler2D noise,rock;
      void main(){
        vec3 ray=normalize(place-cameraPosition);
        float air=1.-smoothstep(-.052,.112,ray.y);
        // On the steep sunset ridges, sample across the slope instead of
        // stretching the plan view down the long triangles below the skyline.
        vec2 surface=winter>.5?place.xz*.032:
          vec2(rangeUV.x*3.819719+place.y*.011,place.y*.039);
        float n=texture2D(noise,surface).r;
        float sun=pow(max(0.,dot(ray,normalize(vec3(-.665,.02,-.748)))),11.);
        vec3 mist=vec3(.655,.494,.494)+vec3(.67,.182,.012)*sun;
        vec3 col=mix(shade*(.803+.254*n),mist,.42+air*.16);
        if(winter>.5) {
          // Sample the slopes in metres. Vary the waterline and the tree
          // line independently, so the two ends of a headland recede differently.
          vec2 radial=place.xz-vec2(23.,-48.);
          // Project across the contours. Projecting down from above
          // stretches every clump into a stripe on the steeper north face.
          float along=atan(radial.x,radial.y)*162.97466;
          // Distort each scale with the next broader one. A coherent
          // long shadow breaks the repetition across a whole hillside.
          vec2 contour=vec2(along+.16*place.y,place.y);
          float glade=texture2D(noise,contour*vec2(.00683594,.013)+.0012*place.xz).r;
          vec2 slope=contour+vec2(2.4,-3.8)*glade+vec2(1.3,1.85)*n;
          float trees=texture2D(noise,slope*vec2(.05859375,.076)).r;
          float thicket=texture2D(noise,slope*.203125+.135*trees).r;
          float depth=distance(cameraPosition,place);
          float haze=smoothstep(65.,542.,depth);
          float range=rangeUV.x;
          float back=smoothstep(1.,3.,range);
          float upper=rangeUV.y;
          float towards=pow(max(0.,dot(ray.xz,vec2(.3,-.954))),7.);
          float hollow=place.y+2.35*(n-.5)+4.6*(glade-.5);
          float horizontal=texture2D(noise,vec2(.0078125*along,.062*place.y)+.19*glade).r;
          float facet=texture2D(rock,slope*vec2(.055,.023)+.051*n).r-.695;
          // Follow the smoothed ridge in the morning light. Let the
          // finer granite grain break up the edge of the snow line.
          float lift=smoothstep(.052,.922,sunSlope+.25*(glade-.5)+.91*facet);
          float canopy=.42+.38*trees+.27*thicket+.47*glade;
          vec3 wooded=shade*canopy;
          // Bare rock in the gullies; the sun-facing planes gather
          // streaks of snow. Keep dark pines on the two nearer skylines.
          float spur=texture2D(noise,slope*vec2(.113,.024)+.11*n).r;
          vec2 seam=vec2(along+.31*place.y+2.7*glade,place.y+.19*along+3.4*n);
          float line=texture2D(rock,seam*vec2(.117,.046875)+.071*trees).r-.69;
          float crag=smoothstep(.403,.692,spur+.78*line+.45*facet);
          lift=mix(lift,crag,.29*back);
          float shelf=.23*glade+.18*trees+.21*thicket+.27*spur+.105*n;
          float snowline=smoothstep(8.,39.,hollow+6.*(spur-.53)+7.*(trees-.51));
          float dust=smoothstep(.56,.826,shelf+.127*upper+.119*lift+.54*facet+.076*snowline+.17*(crag-.5));
          dust*=.042+.149*back+.582*snowline+.117*upper;
          float sun=lift*lift*smoothstep(.45,.94,upper);
          vec3 shadeSnow=vec3(.215,.303,.42)*(.78+.42*trees+.79*facet);
          vec3 sunSnow=vec3(1.294,.886,.604)*(.46+.69*thicket);
          wooded=mix(wooded,mix(shadeSnow,sunSnow,sun),dust);
          wooded*=clamp(.97+1.51*facet,.57,1.26);
          wooded*=1.+back*clamp(.9*line+.19*(crag-.5),-.33,.41);
          float cornice=smoothstep(.843,1.09,upper+.13*line+.098*trees)*snowline;
          wooded+=vec3(.39,.271,.173)*cornice*lift;
          wooded+=vec3(.228,.141,.083)*sun*(.23+back)*smoothstep(.31,.72,spur);
          float veil=1.-smoothstep(-3.,5.+14.*back+4.*haze,hollow);
          // Mist hangs at a common elevation across neighbouring ridges,
          // with the dark headlands emerging in front of lighter valleys.
          float terrace=(place.y-5.-6.*back+.96*n-3.7*glade-4.1*horizontal)*.166;
          float vapour=exp(-1.7*terrace*terrace)*(.116+.68*horizontal);
          float scatter=.022+.101*range+.19*haze;
          scatter+=((.46+.28*horizontal)*veil+.91*vapour*back)*(1.-scatter);
          vec3 winterMist=mix(vec3(.285,.41,.567),vec3(.763,.591,.523),
                              towards*(.09+.34*back+.21*veil));
          col=mix(wooded,winterMist,min(.955,scatter));
          col+=vec3(.137,.109,.086)*vapour*back;
          col+=vec3(.12,.137,.139)*veil*(.37+.73*horizontal);
          col+=vec3(.359,.151,.034)*westHaze(ray)*(.55+.46*haze);
          col+=vec3(.416,.142,.041)*eastHaze(ray)*(.39+.61*haze);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
}
