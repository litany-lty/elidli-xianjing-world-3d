import * as T from 'three'
import {incidentField,flyingLight} from './lake-light-field.js'
import {lakeMirror,throughIce} from './lake-optics.js'
import {wakeSampling,lakeSurface,surfaceVertex} from './wake-field.js'
import {winterSun} from './air.js'
import {cloudSheet,windMath} from './lake-wind.js'
import {skyLight,firmament} from './firmament.js'
import {lakeSnow} from './lake-snow.js'
import {lanternBeam} from './lake-radiance.js'
import {bridgeRise} from './lake-ground.js'
import {moonLamps,lanternScale} from './lake-lights.js'
import {bridgeLamp} from './bridge.js'
import {Water} from 'three/addons/objects/Water.js'
import {random} from '../game/materials.js'

const {PI,cos,sin}=Math
const transparent={transparent:true,depthWrite:false}
const glow={...transparent,blending:T.AdditiveBlending}
export function weather(world){
  if(world.lake)return lakeSnow(world)
  const count=360
  const coords=Float32Array.from({length:3*count},random(27318))
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(coords,3))
  const motes=new T.Points(geometry,new T.ShaderMaterial({
    ...transparent,
    uniforms:{...world.assets.daylight,clock:world.time},
    vertexShader:`
      uniform float clock;
      varying float fade;
      void main(){
        vec3 p=position;
        float t=clock*(.42+.58*p.y);
        p.x+=.027*sin(t+position.z*42.)+.017*t;
        p.y+=.086*t;
        p.z+=.01*cos(t*1.2+p.x*86.);
        vec3 field=vec3(34.,17.,34.);
        p=(fract(p-cameraPosition/field)-.5)*field+cameraPosition;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float reach=max(.2,-view.z);
        gl_PointSize=clamp((22.+37.*position.x)/reach,1.,36.);
        fade=smoothstep(.2,2.4,reach)*(1.-smoothstep(8.,17.,reach))*(.41+.59*position.y);
      }`,
    fragmentShader:`
      uniform vec4 orbit;
      varying float fade;
      void main(){
        float alpha=1.-smoothstep(.096,.48,length(gl_PointCoord-.5));
        vec3 tint=vec3(1.,.66,.23);
        if(orbit.w>=0.)tint*=mix(vec3(.257,.487,.716),vec3(1.),orbit.w);
        gl_FragColor=vec4(tint,alpha*fade);
        #include <colorspace_fragment>
      }`
  }))
  motes.onBeforeRender=()=>geometry.setDrawRange(0,Math.floor(count*world.profile.weather))
  motes.frustumCulled=false
  motes.renderOrder=6
  world.scene.add(motes)
}

export function skyAndWater(world){
  const {lake,scene,assets,time}=world
  const sky=new T.Mesh(new T.SphereGeometry(335,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{
      ...assets.daylight,measured:{value:world.site?1:0},veil:{value:assets.noise},sky:{value:assets.dome},lightBreak:{value:lake?assets.overcast:assets.dawn},
      cloudSheet:{value:assets.overcast},winter:{value:Number(lake)},clock:time
    },
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      ${winterSun}
      uniform sampler2D sky,lightBreak,veil,cloudSheet;
      uniform float winter,clock,measured;
      ${skyLight}
      ${firmament}
      ${lake?cloudSheet:''}
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        vec3 colour;
        if(orbit.w>=0.)colour=changingSky(dir);
        else if(winter>.5){
          vec2 front=dir.xz/(.35+max(0.,dir.y));
          float cirrus=texture2D(veil,front*.87+vec2(.0013*clock,0.)).r;
          float billow=texture2D(veil,front*3.25+vec2(-.003*clock,.04*cirrus)).r;
          float lace=texture2D(veil,front*11.5+.14*billow).r;
          float roll=(cirrus-.56)*.104+(billow-.58)*.072+(lace-.55)*.038;
          // A high sheet of cirrus crosses the broken deck below. Keep
          // vertical angular resolution above the cliffs, including when
          // the camera tilts up underneath the edge of a cloud.
          vec2 p=solarPlane(dir);
          vec2 wind=vec2(.0064*sin(.042*clock),.096*roll);
          vec2 vault=vec2(.502-.56*p.x,.521+.606*dir.y)+wind;
          float cover=texture2D(lightBreak,vault).g;
          float cloudLight=smoothstep(.036,.36,cover+.31*roll);
          float high=smoothstep(.087,.61,dir.y);
          vec3 shade=mix(vec3(.264,.369,.499),vec3(.093,.201,.337),high);
          colour=shade+vec3(.36,.328,.285)*cloudLight+.49*roll;
          float facing=dot(dir,normalize(vec3(.297,.146,-.944)));
          float sunset=exp(-197.*(dir.y-.089)*(dir.y-.089));
          colour+=vec3(.237,.12,.052)*sunset*(.29+.76*cloudLight);
          if(facing>.764){
            // Both openings belong to the same cloud texture. The higher
            // one is visible between the peaks when the sun is behind rock.
            vec2 uv=vec2(.083-.722*p.x,.853+1.137*p.y+.342*p.x);
            uv+=wind+vec2(.003*(billow-.53),.009*(lace-.51));
            vec3 cloud=texture2D(lightBreak,clamp(uv,vec2(.002,.413),vec2(.793,.996))).rgb;
            float density=dot(cloud,vec3(.36,.54,.10));
            float edge=smoothstep(.037,.561,density+.14*roll);
            float glow=exp(-37.*p.x*p.x-78.*p.y*p.y);
            float silver=smoothstep(.47,.96,density);
            vec3 grey=vec3(.074,.129,.207)+vec3(.466,.402,.336)*sqrt(density);
            vec3 rim=mix(grey,cloud*vec3(1.56,1.24,1.14)+vec3(.106,.126,.149),edge);
            rim+=vec3(.78,.475,.231)*silver+.082*roll;
            rim=mix(rim,grey+.23*vec3(.78,.497,.318),.35*smoothstep(.147,.291,uv.x));
            float boundary=smoothstep(.002,.091,min(uv.x,1.-uv.y));
            float blend=boundary*smoothstep(.765,.918,facing)*smoothstep(.414,.697,uv.y);
            colour=mix(colour,rim,blend);
            float disc=1.-smoothstep(.008,.017,length(p));
            colour+=vec3(3.6,2.18,1.04)*disc*(.54+.46*edge);
            colour+=vec3(.29,.126,.053)*glow;
          }
          float low=1.-smoothstep(.012,.119,dir.y);
          vec3 horizon=vec3(.429,.536,.636)+vec3(.313,.138,.046)*max(0.,facing);
          colour=mix(colour,horizon,low);
          colour+=westHaze(dir)*vec3(.355,.155,.061)*(.71+.37*cloudLight);
          colour+=eastHaze(dir)*vec3(.467,.19,.059)*(.79+.32*cloudLight);
        }else{
          float h=asin(dir.y);
          float a=atan(dir.x,-dir.z);
          vec2 uv=vec2(.56+a*.31831+.004*sin(.023*clock),min(.985,.338+.92*max(h,0.)));
          // Blend an uninterrupted section of the same sky across each
          // mirrored edge, with a different cut for the higher vapour.
          float join=fract(uv.x+.5)-.5;
          float swirl=texture2D(veil,vec2(3.21*dir.x+dir.z,3.8*h)).r-.5;
          float skyJoin=measured*(1.-smoothstep(.006,.121+.15*swirl,abs(join)));
          vec3 high=texture2D(sky,uv).rgb;
          if(skyJoin>0.)high=mix(high,texture2D(sky,vec2(.216+join+.19*h,uv.y+.041*swirl)).rgb,skyJoin);
          vec3 source=normalize(vec3(-.663,.022,-.748));
          float sunward=max(0.,dot(dir,source));
          float halo=pow(sunward,14.);
          float horizon=1.-smoothstep(.001,.223,h);
          vec3 rose=mix(vec3(.076,.151,.274),vec3(.584,.382,.367),horizon);
          float sunset=smoothstep(.19,.89,sunward);
          float heat=dot(high,vec3(.54,.35,.11));
          vec3 cloudTint=vec3(.073,.141,.236)+high*vec3(.38,.365,.534);
          vec3 rim=vec3(.916,.638,.371)*smoothstep(.282,.86,heat)*(.29+.57*sunset);
          float heightMask=smoothstep(.038,.349,h)*(1.-smoothstep(.533,.739,h));
          colour=mix(rose,cloudTint+rim,heightMask);
          colour+=vec3(.362,.135,.047)*halo;
          // Wispy high clouds share a horizontal plane with the sunset.
          // Use one continuous projection as the player turns through north.
          vec2 cloudUV=dir.xz/(max(h,0.)+.158)*.073+clock*vec2(.00049,.00007);
          float body=texture2D(veil,cloudUV).r;
          float streak=texture2D(veil,cloudUV*vec2(1.46,2.42)+.092*body).r;
          float lace=texture2D(veil,cloudUV*4.1+.082*streak).r;
          float density=smoothstep(.364,.68,.47*body+.32*streak+.21*lace);
          float cover=smoothstep(.033,.26,h)*(1.-smoothstep(.7,.97,h));
          colour+=cover*(density-.26)*mix(vec3(.131,.107,.093),vec3(.336,.167,.092),sunward);
          // A second, cooler layer behind the high warm cloud. Keep the
          // source below the zenith and the painted ridges below the frame.
          vec2 bankUV=vec2(.566+.31831*a,.393+.644*max(h,0.)+.034*dir.x);
          bankUV+=vec2(.007*sin(clock*.037),.045*(streak-.5));
          vec3 cloud=texture2D(cloudSheet,bankUV).rgb;
          if(skyJoin>0.)cloud=mix(cloud,texture2D(cloudSheet,vec2(.73+join-.1*h,bankUV.y)).rgb,skyJoin);
          float breaks=smoothstep(.02,.306,cloud.g+.029*(lace-.5));
          vec3 shade=mix(vec3(.053,.121,.224),vec3(.322,.348,.387),breaks);
          shade+=min(cloud,vec3(.613))*vec3(.72,.573,.438)+vec3(.48,.186,.078)*breaks*sunset;
          float bank=smoothstep(.029,.269,h)*(1.-smoothstep(.793,.925,h));
          colour=mix(colour,shade,.46*bank);
          vec2 upper=vec2(uv.x,.417+.895*h+.044*(body-.5));
          vec3 vapour=texture2D(lightBreak,upper).rgb;
          if(skyJoin>0.)vapour=mix(vapour,texture2D(lightBreak,vec2(.79+join+.04*body,upper.y)).rgb,skyJoin);
          float upperBand=smoothstep(.106,.231,h)*(1.-smoothstep(.469,.642,h));
          float fringe=smoothstep(.179,.676,vapour.r+.036*(lace-.5));
          colour=mix(colour,vec3(.118,.136,.168)+vapour*vec3(.99,.887,.681),upperBand*fringe*(.55+.44*sunset));
          colour+=vec3(.129,.049,.016)*halo*cover;
          if(sunward>.90 && h>-.04 && h<.39){
            // Carry the cloud colours around the sun in angular coordinates.
            // This wider band samples clear sky above the disc and west of the birds.
            float side=dot(dir,vec3(.748,0.,-.663));
            float wisp=texture2D(veil,vec2(1.83*side,4.26*h)).r-.5;
            float lift=3.2*h/(1.+2.*max(0.,h));
            vec2 band=vec2(.41-.77*side,.241+lift+.075*wisp*smoothstep(.02,.15,h));
            float reach=smoothstep(.916,.991,sunward)*smoothstep(-.012,.023,h);
            reach*=1.-smoothstep(.157,.372,h);
            colour=mix(colour,texture2D(lightBreak,band).rgb,.86*reach);

            // Preserve the painted sun and flock at their original bearings.
            // Fade within the atlas so no edge texel is stretched across the sky.
            vec3 F=vec3(-.22524,-.15438,-.96199);
            vec3 R=vec3(.973666,0.,-.227978);
            vec3 U=cross(R,F);
            vec2 point=vec2(.5)+vec2(dot(dir,R),dot(dir,U))/dot(dir,F)*vec2(.6965,1.23756);
            vec2 tile=(point-vec2(0.,1.))*vec2(1672.,941.)/vec2(640.,320.)+vec2(0.,1.);
            vec2 rise=smoothstep(vec2(.006),vec2(.21+.18*wisp,.163),tile);
            vec2 fall=1.-smoothstep(vec2(.806+.11*wisp,.646+.26*wisp),vec2(.994),tile);
            colour=mix(colour,texture2D(lightBreak,tile).rgb,rise.x*rise.y*fall.x*fall.y);
          }
          colour+=vec3(.38,.166,.043)*pow(sunward,968.);
          colour=mix(vec3(.585,.388,.387),colour,smoothstep(-.158,-.008,h));
          if(measured>.5){
            vec3 horizonMist=mix(vec3(.585,.388,.387),vec3(.956,.52,.33),pow(sunward,12.)*.83);
            colour=mix(horizonMist,colour,smoothstep(-.066,.009,h));
          }
        }
        ${lake?`
          // The dome and the mirror see the same scud from different
          // heights. Let it thin before the horizon and above the ceiling.
          if(dir.y>.015 && cameraPosition.y<74.){
            float layer=74.-cameraPosition.y;
            vec3 at=cameraPosition+dir*layer/max(.079,dir.y);
            float body=cloudCover(veil,shadowBase(at));
            float film=smoothstep(.027,.196,dir.y)*smoothstep(0.,22.,layer);
            float rim=4.*body*(1.-body);
            float glow=pow(max(0.,dot(dir,skyKey(vec3(.297,.146,-.944)))),18.);
            colour*=1.-body*film*vec3(.28,.242,.16)*(.56+.63*weatherFront.w);
            colour+=vec3(.17,.105,.046)*rim*glow*film*ambientSky();
          }
        `:''}
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=500
  scene.add(sky)
  if(lake)reflection(world)
  else if(!world.site)cloudBank(world)
  if(world.reaches)gorgeMist(world)
}


// Several thin veils follow the cliffs. The sprites face each eye, including
// the water camera. Fade the one the rider enters instead of clipping it.
function gorgeMist({scene,time,assets}){
  const banks=[
    [4.9,-180,.74,13,4.1,.37],[1.8,-181,1.16,9,4.3,.19],[5.9,-183,.52,6.8,2.2,.34],
    [1,-186,12.4,6.8,3.6,.21],[-4,-188,20.8,8.9,2.7,.145],
    [-17,-185,16.7,31,5.1,.42],[-30,-191,17.4,28,6.3,.29],[3,-189,19.1,22,5,.33],
    [8,-192,15.6,26.4,12,.52],[19,-191,18.22,18.3,9.2,.54],
    [12,-208,11.2,38,9.3,.42],[15,-184,19.4,24,7.3,.44],[5,-173,14.2,16,3.8,.23],
    [32,-189,16,24.1,4.6,.24],[46,-180,14.3,26.1,5.3,.39],
    [25,-166,1.3,26.4,3.5,.28],[-12,-158,2.4,34,4.6,.27]
  ]
  const mist=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    depthWrite:false,transparent:true,uniforms:{...assets.daylight,veil:{value:assets.noise},clock:time},
    vertexShader:`
      varying vec2 st;
      varying vec3 param;
      varying float aboveLake;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        vec4 eye=viewMatrix*vec4(center,1.);
        vec2 offset=vec2(instanceMatrix[0][0],instanceMatrix[1][1])*position.xy;
        eye.xy+=offset;
        // Project the billboard corners back onto world up in both eyes.
        aboveLake=center.y+dot(viewMatrix[1].xy,offset);
        st=uv;
        param=vec3(instanceMatrix[2][2]*smoothstep(1.4,7.4,-eye.z),center.y,center.x);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 param;
      varying float aboveLake;
      uniform vec4 orbit;
      uniform sampler2D veil;
      uniform float clock;
      void main(){
        vec2 uv=(st-.5)*2.;
        float mask=1.-smoothstep(.12,.95,dot(uv,uv));
        float foot=1.-smoothstep(1.6,4.,param.y);
        vec2 q=uv*vec2(.234,.135)+.11*param.z-vec2(.009,.028*foot)*clock;
        float rolls=texture2D(veil,q).r;
        float detail=texture2D(veil,q*2.91+.04*rolls-.016*clock).r;
        float strand=smoothstep(.415,.909,.74*rolls+.47*detail);
        mask*=smoothstep(.0,.34+.49*detail,aboveLake);
        float sun=smoothstep(12.,22.,param.y+3.8*uv.y)*(.26+.68*rolls);
        vec3 color=mix(vec3(.408,.551,.709),vec3(1.33,.832,.5),sun)+foot*vec3(.19,.228,.203);
        if(orbit.w>=0.)color*=mix(vec3(.058,.164,.369),vec3(1.),orbit.w);
        gl_FragColor=vec4(color,mask*param.x*strand);
        #include <colorspace_fragment>
      }`
  }),banks.length)
  const matrix=new T.Matrix4()
  for(const [i,[x,z,y,w,h,density]] of banks.entries()){
    matrix.makeScale(w,h,density)
    matrix.setPosition(x,y,z)
    mist.setMatrixAt(i,matrix)
  }
  mist.renderOrder=3
  scene.add(mist)
}
function reflection(world){
  const {scene,assets,owned,time}=world
  const surface=world.expanded?lakeSurface():new T.PlaneGeometry(1600,1600)
  const lakePlane=new Water(surface,{
    textureWidth:world.profile.mirror,textureHeight:world.profile.mirror*9/16,waterNormals:assets.ripples,
    sunDirection:new T.Vector3(.297,.146,-.944).normalize(),
    sunColor:0xffeed9,waterColor:0x2c4554,fog:false
  })
  const mat=lakePlane.material
  if(world.expanded)mat.vertexShader=surfaceVertex
  Object.assign(mat.uniforms,assets.daylight)
  world.waterLight=mat.uniforms
  const mirror=mat.uniforms.mirrorSampler.value.renderTarget
  owned.add(mirror)
  mirror.scissorTest=true
  const inverse=new T.Matrix4()
  mirror.depthTexture=new T.DepthTexture(mirror.width,mirror.height,T.UnsignedIntType)
  mat.uniforms.mirrorInverse={value:inverse}
  mat.uniforms.mirrorDepth={value:mirror.depthTexture}
  const mirrorScale=new T.Vector2(1,1)
  mat.uniforms.mirrorScale={value:mirrorScale}
  mat.uniforms.veil={value:assets.noise}
  // The moored lamps and the swinging lantern travel in the same mirror.
  // Keep their projections paired with the mirror, even on reused frames.
  const boatLamps=world.inletLamps?.filter(([,y])=>y<1.5)??[]
  if(world.passage){
    boatLamps.push(world.passage.flame)
    mat.uniforms.ferry={value:world.passage.pose}
    mat.uniforms.skiffLight=assets.skiffLight
    mat.uniforms.hullInverse=assets.hullInverse
    mat.uniforms.wickCentre=assets.wickCentre
    mat.uniforms.scull={value:world.passage.blade}
    mat.uniforms.hullMotion={value:world.passage.motion}
    mat.uniforms.merchant={value:world.sails.marks}
    mat.uniforms.beams={value:world.sails.sizes}
  }
  const glints=boatLamps.map(()=>new T.Vector4())
  mat.defines.BOAT_LIGHTS=glints.length
  mat.uniforms.glints={value:glints}
  const {width,height,origin}=world.shoreIce
  mat.uniforms.iceMap={value:assets.coast}
  mat.uniforms.lakeBed={value:assets.bed}
  mat.uniforms.bedrock={value:assets.grain}
  if(assets.bed)mat.defines.LAKE_BED=1
  mat.uniforms.iceSlide={value:new T.Vector3(-1,0,0)}
  mat.uniforms.shore={value:new T.Vector4(origin[0],origin[1],4/width,4/height)}
  // Derive the distortion from travelling waves in world space. The
  // reflection texture is still rendered from the live scene by Water.
  mat.fragmentShader=`
    ${winterSun}
    ${skyLight}
    ${cloudSheet}
    ${windMath}
    uniform sampler2D normalSampler,mirrorSampler,veil,iceMap;
    ${world.expanded?wakeSampling:''}
    uniform vec4 shore;
    uniform vec4 ferry,hullMotion;
    ${world.expanded?lanternBeam:''}
    uniform vec3 scull,iceSlide;
    uniform vec4 merchant[3];
    uniform float beams[3];
    uniform vec2 mirrorScale;
    uniform vec3 eye,waterColor,sunColor,sunDirection;
    uniform mat4 textureMatrix;
    uniform float time;
    #if BOAT_LIGHTS > 0
      uniform vec4 glints[BOAT_LIGHTS];
    #endif
    varying vec4 mirrorCoord,worldPosition;
    ${lakeMirror}
    ${incidentField}
    ${flyingLight}
    #ifdef LAKE_BED
      ${throughIce}
    #endif
    vec2 ripple(vec2 uv){
      return texture2D(normalSampler,uv).rg-.5;
    }
    float lantern(vec3 colour){
      return smoothstep(.69,.99,colour.r)*(1.-smoothstep(.251,.549,colour.b));
    }
    // The dark edges of the silk and the lit paper between two mullions
    // often share a mirror texel. Keep the amber half-tones as well.
    float lamplight(vec3 c){
      return smoothstep(.42,1.06,c.r)*smoothstep(.22,.55,c.r-c.b)*(1.-smoothstep(.26,.53,c.b));
    }
    // Blend the offsets when the bow lamps cross in a turn. Selecting
    // one image at their midpoint would snap the reflected strokes.
    vec3 silkReflection(vec2 uv){
      vec3 result=vec3(0.);
      float sum=0.;
      #if BOAT_LIGHTS > 0
        for(int i=0;i<BOAT_LIGHTS;i++){
          vec4 source=glints[i];
          vec2 gap=uv-source.xy;
          vec2 offset=abs(gap)*source.zw;
          float strength=(1.-smoothstep(.1,.39,offset.x))*(1.-smoothstep(.26,.82,offset.y));
          float weight=strength*strength;
          result.xy+=gap*weight;
          result.z=max(result.z,strength);
          sum+=weight;
        }
      #endif
      result.xy/=max(.0001,sum);
      return result;
    }
    // The baked boats have no scene nodes. Use the frames in snow-boats,
    // snow-reaches and taohua with the half-length and half-beam at y=0.
    // Only one hull can fall within twenty metres of a given water pixel.
    float hullGap(vec2 p,out float lightPool){
      vec2 centre=vec2(6.78,5.92);
      vec2 bow=vec2(-.98776,-.15595);
      vec2 size=vec2(3.008,.665);
      float lampHeight=1.17;
      if(p.y>39.){
        centre=vec2(-8.,72.);
        bow=vec2(.94924,-.31457);
        size=vec2(2.527,.607);
        lampHeight=.917;
      }else if(p.x>29.){
        centre=vec2(52.7,-39.78);
        bow=vec2(.58979,.80756);
        size=vec2(2.668,.641);
        lampHeight=.968;
      }else if(p.y< -33.){
        centre=vec2(-34.72,-71.4);
        bow=vec2(-.34497,-.93861);
        size=vec2(3.14,.754);
        lampHeight=1.14;
      }
      vec2 delta=p-centre;
      float r2=dot(delta,delta);
      lightPool=0.;
      if(r2>=400.)return 5.;
      // Intersect the eye-to-mirrored-lamp ray with the lake. At a low
      // viewpoint the reflection can lie many metres in front of the hull.
      vec2 glint=delta-(eye.xz-centre)*lampHeight/(max(eye.y,0.)+lampHeight);
      lightPool=(1.-smoothstep(9.,50.,dot(glint,glint)))*(1.-smoothstep(196.,400.,r2));
      if(r2>=27.)return 5.;
      float along=dot(delta,bow);
      float across=abs(dot(delta,vec2(-bow.y,bow.x)));
      // The prow rises clear of the water before the square stern does.
      float end=size.x*(along>0. ? .929 : 1.);
      float t=min(1.,abs(along)/end);
      float taper=along>0. ? .27+.58*t : .73;
      float beam=size.y*(1.-taper*t*t*t);
      return length(max(vec2(abs(along)-end,across-beam),0.));
    }
    // Each patch has a different impact moment and centre. Circles expire
    // inside their cells, and fade before they become sub-pixel in the distance.
    vec2 impact(vec2 at,out float sparkle){
      vec2 tile=floor(at);
      vec3 seed=fract(vec3(tile.xyx)*vec3(.1031,.103,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      vec3 random=fract((seed.xxy+seed.yzz)*seed.zyx);
      float age=fract(time*.81+random.z);
      vec2 offset=fract(at)-.5+.42*(random.xy-.5);
      float r=length(offset);
      float front=r-.275*age;
      float ridge=sin(181.*front)*exp(-abs(front)*56.);
      float fade=smoothstep(0.,.12,age)*(1.-smoothstep(.16,.83,age));
      sparkle=fade*ridge;
      return offset*inversesqrt(max(.0001,dot(offset,offset)))*sparkle;
    }
    // Flattened air inclusions trapped in two freeze layers. Each lens
    // has a light-catching arc and a darker crescent below that arc.
    float airLens(vec2 p,float footprint,vec2 lightAxis){
      vec3 key=fract(floor(p).xyx*vec3(.1031,.11369,.13787));
      key+=dot(key,key.yzx+31.71);
      vec3 seed=fract((key.xxy+key.yzz)*key.zyx);
      vec2 local=fract(p)-.24-.52*seed.xy;
      local.x+=.27*(seed.x-.5)*local.y;
      local.y*=.92+.42*seed.y;
      float r=length(local);
      float size=.031+.143*seed.z*seed.z;
      float width=.008+.057*size;
      float rim=1.-smoothstep(.0,width+footprint,abs(r-size));
      float side=dot(local,lightAxis)/max(.005,r);
      float core=1.-smoothstep(size*.34,size+footprint,r);
      float spark=1.-smoothstep(.0,.23*size+footprint,length(local-.65*size*lightAxis));
      float resolve=width/(width+.75*footprint);
      float silver=rim*(.31+.384*side)+spark*.936+core*.133;
      return resolve*silver*(.54+.61*seed.x);
    }
    // Ridges are frozen to the shore, so time affects the light coming
    // through a plate but never its outline. The gap between the nearest
    // two ice nuclei measures distance to their common fracture.
    vec4 iceFloes(vec2 p){
      vec2 cell=floor(p),local=fract(p);
      vec2 nearest=vec2(8.);
      vec2 first=vec2(0.),second=vec2(0.);
      float thickness=0.;
      for(int j=-1;j<=1;j++){
        for(int i=-1;i<=1;i++){
          vec2 offset=vec2(i,j);
          vec3 s=fract((cell+offset).xyx*vec3(.1031,.11369,.13787));
          s+=dot(s,s.yzx+31.71);
          vec2 centre=fract((s.xx+s.yz)*s.zy);
          vec2 delta=offset+.1+.8*centre-local;
          float d2=dot(delta,delta);
          if(d2<nearest.x){
            nearest=vec2(d2,nearest.x);
            thickness=centre.x;
            second=first;
            first=delta;
          }else if(d2<nearest.y){
            nearest.y=d2;
            second=delta;
          }
        }
      }
      // The gradient of squared distance difference is exact within a
      // cell, so the ray can reach the underside without a second search.
      return vec4(nearest.y-nearest.x,thickness,2.*(first-second));
    }
    void main(){
      vec2 p=worldPosition.xz;
      vec3 toEye=eye-worldPosition.xyz;
      float distance=length(toEye);
      vec3 view=toEye/distance;
      float rim=clamp(1.-view.y,0.,1.);
      float pixelSpan=length(fwidth(p));
      // Thin streaks only stretch across the sheltered reaches. Distance
      // to the eye controls haze, so flying across a bank reveals open water.
      float sunward=pow(max(0.,dot(-view.xz,sunDirection.xz)),8.);
      vec3 vapour=mix(vec3(.298,.423,.535),vec3(.597,.519,.465),.59*sunward);
      vapour+=vec3(.29,.107,.004)*westHaze(-view);
      vapour+=vec3(.35,.115,.021)*eastHaze(-view);
      if(orbit.w>=0.)vapour=aerial(-view);
      vec2 across=orbit.w<0.?vec2(.954,.3):normalize(vec2(-sunDirection.z,sunDirection.x));
      vec3 sparkleColour=orbit.w<0.?vec3(1.,.62,.344):beamTint;
      float deep=smoothstep(34.,106.,distance);
      vec2 swell=p*vec2(.0027,.0067)+vec2(-.0027*time,.0);
      float shoal=texture2D(veil,swell).r;
      float sheet=texture2D(veil,swell*vec2(1.84,3.6)+.074*shoal).r;
      float wisps=smoothstep(.53,.87,shoal*.73+sheet*.40);
      float edge=length((p-vec2(23.,-48.))/vec2(200.,184.));
      float distanceFade=1.-smoothstep(.91,1.35,edge);
      float reaches=(smoothstep(38.,81.,eye.z)+smoothstep(118.,166.,-eye.z))*distanceFade;
      float haze=smoothstep(36.,257.+83.*reaches,distance);
      float air=haze*(.52+.32*haze)+deep*(.043+.229*wisps)*(1.-haze);
      air*=1.-reaches*.391;
      // The outer banks sit beyond the flight ellipse but only a few
      // metres from the pilot. Haze follows optical depth to the shore.
      float shelf=smoothstep(.935,1.083,edge)*(1.-smoothstep(83.,176.,distance));
      air=mix(air,.83,(1.-distanceFade)*(1.-.91*shelf));
      vapour*=mix(vec3(1.),vec3(.588,.678,.832),reaches);
      vec2 uv=mirrorCoord.xy/mirrorCoord.w;
      vec4 illumination=incident(worldPosition.xyz);
      float path=distance>24.?reflectedPath(uv):0.;
      // Resolve the long wave train at the island scale and a second
      // oblique swell that survives grazing views below the far pines.
      vec4 farColour=vec4(0.);
      if(distance>58.){
        vec2 rippleSlope=ripple(p*vec2(.038,.127)+time*vec2(-.008,.017));
        vec2 crossSea=ripple(mat2(.022,-.035,.011,.071)*p+vec2(.004,-.011)*time);
        vec2 grain=ripple(p*vec2(.121,.267)+time*vec2(.014,.033));
        vec2 front=rippleSlope+.59*crossSea+.41*grain;
        vec2 waves=(mat3(viewMatrix)*vec3(front.x,0.,front.y)).xz;
        vec3 peer=longReflection(uv,view,distance,front,path);
        float fresnel=.205+.716*(1.-smoothstep(.016,.54,view.y));
        fresnel+=shelf*(1.-fresnel)*(.47-.39*smoothstep(.24,.68,view.y));
        vec3 deepLake=vec3(.034,.088,.112)*(.92+.18*shoal);
        vec3 surface=mix(deepLake,peer*vec3(.872,.931,.972),fresnel);
        float bay=1.-smoothstep(7.,19.,length((p-vec2(101.,-29.))*vec2(.82,1.)));
        // Light returning from the bed crosses the jade water. The
        // reflected cloud break stays on the air side of the interface.
        // Keep its colour even where the east bay meets the outer lake.
        float cloud=smoothstep(.24,.81,peer.r)*smoothstep(.12,.65,sunward)*smoothstep(.24,.86,path);
        vec3 bayFilter=mix(vec3(.55,.85,.95),vec3(.813,.798,.804),cloud);
        surface*=mix(vec3(1.),bayFilter,smoothstep(75.,118.,p.x));
        surface+=vec3(.004,.22,.157)*bay*(1.-fresnel);
        surface*=.921+.11*shoal+.12*waves.y;
        float trail=dot(view.xz,across);
        float flecks=smoothstep(.046,.238,waves.y+.088*sheet);
        if(orbit.w>=0.)surface=mix(surface*ambientSky(),surface,fresnel);
        surface+=(orbit.w<0.?vec3(.693,.387,.176):beamTint)*sunward*exp(-1054.*trail*trail)*flecks;
        vec3 reachFilter=mix(vec3(.633,.817,.917),vec3(.824,.806,.824),cloud);
        surface*=mix(vec3(1.),reachFilter,reaches);
        // Resolve short facets only inside the reflected break. The same
        // slopes carry the solar streak and the highlights along its edge.
        float facet=flecks*smoothstep(-.12,.24,.78*grain.x+.44*crossSea.y);
        surface*=1.+cloud*reaches*(.38*facet-.154);
        if(shelf>0.){
          float foot=texture2D(iceMap,(p-shore.xy)*shore.zw).r;
          float bank=smoothstep(.29,.91,foot);
          float glint=smoothstep(.35,.79,shoal+.38*waves.y);
          vec3 frost=vec3(.187,.262,.304)*ambientSky();
          surface=mix(surface,frost,bank*glint*.46*shelf);
          surface*=1.-.35*shelf*smoothstep(.75,.98,foot);
        }
        // The reflected sky and mountain have already travelled through
        // the atmosphere. Add only the mist lying over the visible water.
        float fog=air*(1.-.66*fresnel*(1.-smoothstep(.88,1.31,edge)));
        surface*=.74+.26*illumination.r;
        surface+=.076*lampSpectrum()*illumination.b*(1.-fresnel*.69);
        vec3 distant=mix(surface,vapour,fog);
        float fade=smoothstep(58.,87.,distance);
        if(fade>=1.){
          gl_FragColor=vec4(distant,1.);
          return;
        }
        farColour=vec4(distant,fade);
      }
      vec2 current=ripple(p*.056+time*vec2(-.013,.009));
      vec2 wind=ripple(p*vec2(.179,.442)+time*vec2(.027,.072)+.033*current);
      vec2 eddy=ripple(mat2(.49,-.36,.36,.73)*p+time*vec2(-.061,.037));
      vec2 fine=ripple(p*vec2(.94,1.4)+time*vec2(.014,-.119));
      float sparkle=0.;
      float visible=1.-smoothstep(9.,31.,distance);
      vec2 drop=vec2(0.);
      if(visible>0.)drop=impact(p*.97,sparkle)*visible;
      // A gust raises capillary waves before the longer wake settles.
      // Break the leading edge at the scale of the eddies, in metres.
      float age=windAge(p,.39+.17*eddy.y+.19*current.x);
      float gust=smoothstep(.06,.86,age)*(1.-smoothstep(.91,3.41,age));
      float ruffle=gust*weatherFront.y*(.79+.49*wind.x+.32*current.y);
      vec2 wave=.27*current+.59*wind+.4*eddy+.21*fine+.09*drop;
      wave+=ruffle*(.36*wind+.51*fine+vec2(.091,.023));
      vec4 wake=${world.expanded?'surfaceWake(p+.087*current+.037*eddy+.018*fine)':'vec4(0.)'};
      wave+=1.26*wake.xy+wake.w*(.63*eddy+.74*fine);
      vec2 slope=(mat3(viewMatrix)*vec3(wave.x,0.,wave.y)).xz;
      // Oblique ripples split the long reflected edges into short strokes.
      float chop=smoothstep(.043,.294,view.y);
      vec2 aberration=slope*vec2(.012,.022)*(.44+.86*chop);
      aberration+=vec2(.0013,.009)*fine*(.33+.71*chop);
      // The walls shelter the plum pool. Let the lower arc of the window
      // carry into the water, with fine silver ice just against the bank.
      vec2 inset=abs(p-vec2(-75.,-44.))-vec2(3.9,5.36);
      float pond=1.-smoothstep(.0,.23,max(inset.x,inset.y));
      aberration*=1.-.84*pond;
      // Match the footing courses of the two piers in bridge.js, the
      // mooring peg and the planking. The shore atlas excludes all three.
      vec2 footing=abs(vec2(abs(p.x)-8.13,p.y))-vec2(3.87,1.8);
      float clearance=length(max(footing,0.));
      float lightPool=0.,pressure=0.,brokenEdge=0.;
      float wakePower=min(1.,dot(wake.xy,wake.xy)+wake.w);
      aberration+=wakePower*slope*vec2(.029,.068);
      ${world.expanded?`
      clearance=min(clearance,hullGap(p,lightPool));
      if(abs(p.x+4.25)<4.5 && abs(p.y+22.41)<4.31){
        ${moonLamps.map(([x,,z])=>'clearance=min(clearance,max(0.,length(p-vec2('+x+','+z+'))-'+(.5*lanternScale)+'));').join('\n        ')}
      }
      if(abs(p.x)>31.){
        for(int i=0;i<3;i++){
          vec2 d=p-merchant[i].xy;
          if(dot(d,d)>196.)continue;
          vec2 ahead=merchant[i].zw;
          float along=abs(dot(d,ahead));
          float side=abs(dot(d,vec2(-ahead.y,ahead.x)));
          float reach=5.06*beams[i];
          float taper=min(1.,along/reach);
          float width=1.17*beams[i]*(1.-.81*taper*taper*taper);
          float edge=length(max(vec2(along-reach,side-width),0.));
          clearance=min(clearance,edge);
          lightPool=max(lightPool,1.-smoothstep(2.1,9.8,edge));
        }
      }
      vec2 delta=p-ferry.xy;
      if(dot(delta,delta)<441.){
        vec2 bow=ferry.zw;
        float along=dot(delta,bow);
        float across=abs(dot(delta,vec2(-bow.y,bow.x)));
        float taper=min(1.,abs(along)/2.53);
        float width=.639*(1.-.84*taper*taper*taper);
        float edge=length(max(vec2(abs(along)-2.45,across-width),0.));
        clearance=min(clearance,edge);
        vec2 reflected=delta-(eye.xz-ferry.xy)*1.29/(max(eye.y,0.)+1.29);
        lightPool=max(lightPool,1.-smoothstep(8.,39.,dot(reflected,reflected)));
        if(dot(delta,delta)<49.){
          // The outside of a turn loads up first. Keep the pressure ridge
          // on the wet side of the hull and leave the wake free to decay.
          vec2 crossBow=vec2(-bow.y,bow.x);
          float bank=dot(delta,crossBow);
          float side=bank*inversesqrt(.014+bank*bank);
          float heel=1.+.44*side*hullMotion.y;
          float shoulder=(1.-smoothstep(.0,.85,edge))*smoothstep(-.37,2.17,along);
          float bowLoad=heel*hullMotion.x*shoulder;
          float keel=hullMotion.w*(1.-smoothstep(.0,.71,edge))*(1.-smoothstep(-1.74,.1,along));
          float pulse=17.*edge+.88*along-3.9*time+.83*wind.y;
          vec2 trail=p-scull.xz;
          float radius=length(trail);
          float cut=hullMotion.z*(1.-smoothstep(.0,.86,radius));
          float cusp=sin(25.*radius-8.*time+.93*wind.x);
          float split=1.-smoothstep(.051,.183,pixelSpan);
          pressure=split*(.71*bowLoad*sin(pulse)+cut*cusp+.36*keel*wind.y);
          vec2 lateral=crossBow*(side*pressure)+vec2(-trail.y,trail.x)*cut*cusp;
          vec2 push=(mat3(viewMatrix)*vec3(lateral.x,0.,lateral.y)).xz;
          aberration+=vec2(.009,.024)*(push+(.67*bowLoad+.41*keel+.8*cut)*(wind+fine));
          brokenEdge=split*(.77*bowLoad+.42*keel+.73*cut);
        }
      }
      clearance=min(clearance,max(0.,length(p-vec2(11.51,7.06))-.098));`:''}
      float contact=1.-smoothstep(.0,.61,clearance);
      float wash=1.-smoothstep(.36,1.85,clearance);
      float resolved=1.-smoothstep(.14,.34,fwidth(clearance));
      float curl=0.;
      if(wash>0.){
        float phase=11.4*clearance-2.64*time+.43*p.x-.67*p.y+4.3*current.x+2.7*wind.y;
        curl=sin(phase)*wash*resolved*smoothstep(.025,.15,clearance);
        aberration.y+=.0033*curl;
        aberration*=1.-.73*contact;
      }
      // Keep the long waves visible where the finer normals have already
      // mipmapped away. Leave the reflected arch and the plum pool quiet.
      float axis=abs(p.x*view.z-p.y*view.x);
      float arch=(1.-smoothstep(3.6,6.,axis))*(1.-smoothstep(13.,24.,abs(p.y)));
      float breeze=(1.-pond)*(1.-.88*arch)*(1.-contact)*(1.-smoothstep(.24,.57,view.y));
      vec2 folds=(mat3(viewMatrix)*vec3(current.x,0.,current.y)).xz+.67*slope;
      aberration+=breeze*folds*vec2(.004,.017);
      float coast=texture2D(iceMap,(p-shore.xy)*shore.zw).r*(1.-.39*pond);
      // Long reflected trunks break up in the exposed current. The thin
      // skin of ice at the cliff foot damps the shortest waves first.
      aberration+=shelf*(1.-coast)*folds*vec2(.002,.012);
      aberration*=1.-.66*shelf*coast;
      float mooring=lightPool*(1.-smoothstep(.32,.69,view.y))*(1.-smoothstep(.23,.54,coast));
      float boat=mooring*smoothstep(.09,.58,clearance);
      float bridgeLight=0.;
      // The moving mirror ray meets the lake below each silk lantern.
      // Restrict breakup to its glint, away from the circular arch.
      if(p.y>0. && abs(p.x)<16.){
        float reach=${bridgeLamp.y}/(max(eye.y,0.)+${bridgeLamp.y});
        vec2 offset=p-mix(vec2(0.,${bridgeLamp.z}),eye.xz,reach);
        offset.x=abs(offset.x)-${bridgeLamp.x}*(1.-reach);
        float spread=dot(offset,offset);
        bridgeLight=(1.-smoothstep(.31,8.4,spread))*(1.-arch)*(1.-smoothstep(.32,.71,view.y));
      }
      lightPool=max(bridgeLight,lightPool*(1.-smoothstep(.32,.71,view.y)));
      aberration+=lightPool*folds*vec2(.006,.027);
      if(distance>24.){
        float amount=smoothstep(24.,49.,distance)*(1.-boat)*(1.-arch);
        vec2 mark=projectLake(uv,distance,path,vec3(-view.x,view.y,-view.z));
        uv=mix(uv,mark,amount);
        aberration*=mix(1.,.073+.94*path,amount);
      }
      if(boat>0.){
        // A cached mirror maps the surface itself correctly. On a lateral
        // pass, reproject the reflected ray at lantern height as well.
        vec4 beam=textureMatrix*vec4(-view.x,view.y,-view.z,0.);
        vec4 projected=mirrorCoord*max(.001,view.y)+1.19*beam;
        vec2 border=min(uv,1.-uv);
        boat*=smoothstep(.0,.024,min(border.x,border.y));
        uv=mix(uv,projected.xy/max(.001,projected.w),boat);
      }
      vec3 reflection=texture2D(mirrorSampler,mirrorScale*clamp(uv+aberration,.002,.998)).rgb;
      float lamp=lantern(reflection);
      if(bridgeLight>0.){
        vec2 slant=clamp(folds*vec2(.013,.084)+wind*vec2(.008,.06),-.032,.032);
        vec3 brokenLight=texture2D(mirrorSampler,mirrorScale*clamp(uv+aberration-slant,.002,.998)).rgb;
        float glow=lantern(brokenLight);
        float facet=smoothstep(-.12,.11,wind.y+.64*current.x-.42*slope.y);
        float share=bridgeLight*max(lamp,glow)*(.14+.78*facet);
        reflection=mix(reflection,brokenLight,share);
        lamp=mix(lamp,glow,share);
      }
      float flame=0.,silk=0.;
      if(boat>0.){
        vec3 source=silkReflection(uv);
        silk=source.z;
        // Two trains of ripples travel across the moorings. The shortest
        // crests fade before the pixel footprint can span half a wave.
        float roll=texture2D(veil,p*vec2(.074,.29)+time*vec2(.016,.043)).r-.5;
        float bend=texture2D(veil,p*vec2(.186,.68)+time*vec2(-.017,-.103)).r-.5;
        float longWave=sin(dot(p,vec2(.831,6.04))+1.41*time+5.6*roll);
        float shortWave=sin(dot(p,vec2(-1.73,15.6))-3.29*time+7.7*bend+3.2*roll);
        longWave*=1.-smoothstep(.16,.41,pixelSpan);
        shortWave*=1.-smoothstep(.058,.171,pixelSpan);
        float pitch=.28*longWave+.29*shortWave+.76*roll+.46*bend+.41*wind.y+.49*pressure;
        float reach=1.17/(max(eye.y,0.)+1.17);
        vec2 tilt=vec2(.038*(roll+.79*bend+.28*slope.x),.132*pitch)*reach;
        vec2 trough=vec2(.024*(wind.x-.78*roll),-.085*(pitch-.44*shortWave))*reach;
        vec2 column=source.xy*silk;
        // Sample the actual reflected boat, so a lamp behind the cabin
        // cannot leak through the hull or cast a second image on the ice.
        vec2 bright=uv-column*vec2(.12,.43)+tilt+.56*aberration;
        vec2 dim=uv-column*vec2(.28,.67)+trough+.71*aberration;
        vec3 a=texture2D(mirrorSampler,mirrorScale*clamp(bright,.002,.998)).rgb;
        vec3 b=texture2D(mirrorSampler,mirrorScale*clamp(dim,.002,.998)).rgb;
        float base=lamplight(reflection);
        float hot=lamplight(a),warm=lamplight(b);
        float side=smoothstep(-.26,.32,roll+.43*shortWave-.38*bend+.6*wind.x);
        float weight=.23+.58*side;
        float mixLight=boat*max(base,max(hot,warm))*(.69+.31*silk);
        flame=max(.34*base,mix(base,mix(warm,hot,weight),.83));
        reflection=mix(reflection,mix(b,a,weight),.83*mixLight);
        lamp=mix(lamp,smoothstep(.014,.64,flame),mixLight);
      }
      float light=dot(reflection,vec3(.25,.65,.10));
      // A wind-ruffled reflection of the cloud break retains its amber
      // highlights but leaves the lanterns and the bridge portal clear.
      float glare=smoothstep(.49,1.14,light)*smoothstep(13.,37.,distance);
      float gleam=min(1.05,.44+.39*light);
      reflection=mix(reflection,vec3(1.03,.91,.82)*gleam,glare*.93*smoothstep(.25,.68,reflection.b));
      float openSky=smoothstep(.16,.59,light);
      vec3 jade=waterColor*(.78+.45*current.x)+vec3(.007,.023,.016);
      jade+=vec3(.006,.026,.031)*shoal;
      // Preserve luminous cloud and lantern reflections at grazing angles.
      // Looking down into the nearby lake lets the deeper jade show through.
      float shallows=1.-smoothstep(.061,.347,view.y);
      float fresnel=.071+(.739+.112*openSky)*shallows;
      fresnel+=shelf*(1.-fresnel)*(.59-.54*smoothstep(.24,.65,view.y));
      // The hull shades the shallows. Retain its reflected planks above
      // the contact seam when the pilot looks down during a low pass.
      float planks=mooring*(1.-smoothstep(.51,3.8,clearance))*(1.-smoothstep(.12,.41,light));
      fresnel=mix(fresnel,max(fresnel,.369),planks);
      fresnel=mix(fresnel,.83,pond);
      jade*=1.-.71*pond;
      fresnel=mix(fresnel,.917,lamp);
      fresnel+=wakePower*(clamp(fresnel+.15-.28*slope.y,.042,.97)-fresnel);
      vec3 reflected=reflection*vec3(.873,.949,1.036);
      reflected*=1.-.152*smoothstep(.42,1.04,light)*(1.-lamp);
      float blossom=smoothstep(.028,.18,reflection.r-reflection.g)*smoothstep(.0,.057,reflection.b-reflection.g);
      reflected+=blossom*vec3(.024,.009,.016);
      vec3 gold=vec3(1.27,.628,.21)*(.48+.59*reflection.g);
      if(boat>0.){
        vec3 heat=mix(vec3(1.36,.555,.14),vec3(1.67,.596,.253),silk);
        vec3 wick=mix(vec3(.39,.079,.019),heat,smoothstep(.03,.95,flame));
        if(orbit.w>=0.)wick*=1.056-.083*orbit.w-.172*smoothstep(.09,.55,solarRay.y);
        gold=mix(gold,wick,boat);
      }
      reflected=mix(reflected,gold,lamp);
      vec3 lake=mix(jade*ambientSky(),reflected,fresnel);
      lake*=mix(vec3(1.),vec3(.451,.728,.843),reaches*(1.-lamp)*(1.-.58*smoothstep(23.,67.,distance)));
      // A steep viewing angle sees deeper water. Resolve the short crests
      // even in the smooth blue part of the sky reflection.
      float crest=dot(wave,vec2(.344,.916));
      float broken=dot(eddy+fine,vec2(.44,.68));
      float skyWeight=.29+.71*shallows;
      lake*=1.+crest*(.205+.18*visible);
      lake+=skyWeight*max(0.,broken-.099)*vec3(.062,.072,.083);
      vec3 normal=normalize(vec3(wave.x*.18,1.,wave.y*.18));
      // The reflected solar disc is much smaller than a mirror texel.
      // Use the ripple normal to broaden it vertically into broken glints.
      vec3 reflectedEye=reflect(-view,normal);
      float highlight=pow(max(0.,dot(reflectedEye,sunDirection)),314.);
      vec2 sunError=vec2(dot(reflectedEye.xz,across),reflectedEye.y-sunDirection.y);
      float alignment=dot(-view.xz,sunDirection.xz);
      float streak=exp(-dot(sunError*sunError,vec2(2510.,135.)));
      // Project the gate and the stone span onto the lake. Their shadow
      // preserves the reflected mountain even when looking into the sun.
      float span=p.x-p.y*sunDirection.x/(abs(sunDirection.z)<.001?.001:sunDirection.z);
      float bridgeShade=(1.-smoothstep(10.9,12.54,abs(span)))*smoothstep(-1.4,1.8,p.y);
      bridgeShade*=1.-smoothstep(23.,33.,p.y);
      if(sunDirection.z>=0.)bridgeShade=0.;
      float skyAccess=orbit.w<0.?smoothstep(.027,.115,light):smoothstep(.011,.072,light);
      float dimmer=cloudShade(veil,vec3(p.x,0.,p.y));
      float direct=illumination.r;
      if(direct<.998)direct=mix(direct,incident(worldPosition.xyz+sunDirection*2.41).r,.47);
      float waterSun=(1.-bridgeShade)*smoothstep(.88,.94,alignment)*skyAccess*(1.-dimmer)*direct;
      float fleck=smoothstep(-.167,.32,broken-.62*crest);
      lake+=sparkleColour*waterSun*(.049*highlight+1.48*streak*streak*fleck*fleck);
      if(orbit.w>=0.){
        float silver=exp(-dot(sunError*sunError,vec2(534.,32.)));
        lake+=sparkleColour*silver*waterSun*(.068+.54*fleck*fleck)*(.71+.29*skyWeight);
      }
      float shimmer=smoothstep(.101,.36,dot(wave,vec2(.58,.92)));
      lake+=sunColor*highlight*(.019+.078*openSky)*(.16+shimmer);
      lake+=vec3(.917,.873,.877)*(.019*shimmer*skyWeight+.062*visible*max(0.,sparkle));
      // Dark patches carry a faint broken band of skylight between wavelets.
      float line=smoothstep(.018,.295,broken+.52*crest)*smoothstep(-.175,.11,fine.x);
      lake+=vec3(.033,.038,.039)*line*(.38+.62*visible)*skyWeight;
      float run=ruffle*skyWeight*(1.-pond)*(1.-bridgeShade);
      lake*=1.-.125*run;
      lake+=vec3(.126,.166,.205)*line*run*(.92-.51*dimmer);
      lake+=vec3(.006,.013,.011)*rim;
      if(wash>0.){
        float seam=1.-smoothstep(.016,.18,clearance);
        lake*=1.-.31*contact-.28*seam;
        float silver=smoothstep(.29,.98,curl)*smoothstep(-.063,.145,wind.x+current.y);
        lake+=vec3(.052,.075,.092)*silver*(1.-lamp);
      }
      if(brokenEdge>.0){
        float crestLight=smoothstep(.09,.53,pressure+.49*fine.y+.24*wind.x);
        vec3 flash=mix(vec3(.141,.207,.221)*ambientSky(),vec3(.57,.238,.064),silk);
        lake+=flash*brokenEdge*crestLight;
      }
      ${world.expanded?`
        // A real lamp also lights the suspended snow and the disturbed
        // water beside the bow, outside its specular mirror image.
        vec3 beam=skiffLight.xyz-worldPosition.xyz;
        float r2=dot(beam,beam);
        if(r2<22. && coast<.63){
          vec3 hit=(hullInverse*vec4(worldPosition.xyz,1.)).xyz;
          float visibleSilk=throughHood(hit);
          float flux=skiffLight.w*visibleSilk*(1.-smoothstep(5.,22.,r2));
          float seam=smoothstep(.012,.29,clearance);
          float fraction=max(0.,dot(normal,beam))*inversesqrt(.001+r2);
          float facets=smoothstep(-.23,.21,broken+crest+.59*pressure);
          float flakes=brokenEdge*facets;
          vec3 amber=vec3(1.,.389,.09)*flux*seam/(.46+r2);
          float night=orbit.w<0.?0.:1.-orbit.w;
          float lit=(.046+.176*fraction)*(.32+.71*facets)+.77*flakes;
          lake+=amber*lit*(.83+night)*(1.-lamp);
          // A low eye can see the moving lantern on several successive
          // crests, even when the hood cuts the centre of its reflection.
          vec3 h=normalize(view+beam*inversesqrt(.001+r2));
          float slopeError=dot(h-normal,h-normal);
          float streakLight=exp(-113.*slopeError)*(.19+.81*facets);
          lake+=amber*streakLight*(1.56+.7*night)*(1.-.78*lamp);
        }
      `:''}
      float whitecaps=0.;
      if(dot(wake,wake)>.00002){
        // Aerated crests break into bright spume. The trough behind them
        // carries the actual distorted reflection, including nearby sails.
        // Break the foam at incommensurate scales. The larger swirls
        // continue to move after the smaller bright bubbles have burst.
        vec2 film=p+vec2(.14,.051)*time+.18*current+.061*wind;
        float slip=texture2D(veil,mat2(.17,.22,-.22,.17)*film).r;
        float stream=texture2D(veil,film*.87+eddy*.067+.173*slip).r;
        vec2 curlUV=p+.077*wind+.061*wake.xy;
        float lace=texture2D(veil,mat2(2.76,-1.86,1.86,2.76)*curlUV+stream*.091).r;
        float filament=smoothstep(1.18,1.93,1.34*stream+.96*lace+.78*slip+.44*broken);
        float streaks=smoothstep(.038,.079,abs(dot(wake.xy,eddy+fine)));
        filament*=.43+.31*streaks+.39*smoothstep(.38,.82,slip+.41*wind.x);
        float bubble=smoothstep(.41,.93,.72*wake.a+.63*filament+.31*wake.z);
        float peak=smoothstep(.022,.27,wake.z+.139*wake.z*broken);
        float caught=smoothstep(.09,.57,length(wake.xy));
        float under=clamp(.14*wake.a-.37*wake.z,.0,.44);
        float aerated=wake.a*(.064+.59*bubble)+peak*(.047+.35*filament);
        aerated+=caught*(.064+.23*filament)*smoothstep(-.19,.06,wake.z);
        vec3 shade=mix(vec3(.043,.145,.18),vec3(.49,.69,.78),filament);
        vec3 spume=mix(shade,vec3(.82,.92,.965),bubble*filament);
        // Broken water scatters the sky even outside the specular lobe.
        // Keep the moonlit cap from receiving the full deep-water tint.
        spume*=mix(ambientSky(),sqrt(ambientSky()),.37+.29*bubble)*(.63+.37*(1.-bridgeShade));
        spume+=waterSun*sparkleColour*(.12+.74*fleck)*bubble*filament;
        lake*=1.+.58*wake.z-under;
        whitecaps=min(.82,aerated);
        lake=mix(lake,spume,whitecaps);
      }
      // Sheltered shallows carry slivers of glassy ice with a powder
      // fringe. Only the reflected water moves below this static skin.
      vec2 foot=vec2(0.);
      float apron=0.;
      if(p.y< -148.){
        vec2 fjord=(p-vec2(7.3,-181.7))*vec2(.089,.047);
        float melt=exp(-dot(fjord,fjord));
        // Centre on frozenFall's (u=.3, d=14). The second axis runs
        // out from the ice into the channel.
        foot=mat2(-.6,.8,.8,.6)*(p-vec2(5.09,-181.5));
        apron=(1.-smoothstep(3.4,5.9,abs(foot.x)))*(1.-smoothstep(2.1,4.6,abs(foot.y-.5)));
        vec3 tint=mix(vec3(.007,.106,.091),vec3(.014,.079,.089),apron);
        lake+=tint*melt*(1.-.51*rim);
      }
      float openWater=smoothstep(83.,106.,p.x);
      // A shallow band of sea-green water turns around the headlands.
      // The moving edge of the surf only reaches the exposed sandy bay.
      lake+=vec3(.001,.081,.061)*openWater*(1.-.79*shallows)*(.86+.76*coast);
      float lagoon=length((p-vec2(101.,-29.))*vec2(.82,1.));
      lake+=vec3(.013,.106,.066)*(1.-smoothstep(6.,18.,lagoon))*(1.-.79*shallows);
      float pearlDistance=length(p-vec2(98.5,-12.));
      float tidalPool=1.-smoothstep(3.49,5.73,pearlDistance);
      if(tidalPool>0. && distance<43.){
        // Small, current-distorted stones show through the shallows at the cove.
        vec2 bed=p+.19*wave+.08*fine;
        float gravel=texture2D(veil,bed*.47).r;
        float grain=texture2D(veil,bed*1.95+gravel*.08).r;
        vec3 pebbles=mix(vec3(.012,.096,.128),vec3(.085,.42,.44),smoothstep(.36,.71,gravel+.176*grain));
        float caustic=1.-smoothstep(.01,.095,abs(.48-gravel-.16*crest-.11*broken));
        pebbles+=vec3(.086,.129,.098)*caustic;
        float clarity=(.81-.63*shallows)*tidalPool*(1.-smoothstep(24.,43.,distance));
        lake=mix(lake,pebbles,clarity);
        lake+=vec3(.35,.158,.018)*exp(-2.*pearlDistance)*(.71+shimmer);
        lake*=.77+.23*smoothstep(.42,1.18,pearlDistance);
      }
      if(coast>.06){
        float basin=texture2D(veil,p*.081).r;
        float fractures=texture2D(veil,p*vec2(.53,.86)+basin*.24).r;
        float grains=texture2D(veil,p*vec2(1.57,1.81)+fractures*.42).r;
        float field=coast+.71*(basin-.702)+.34*(fractures-.54)+.103*(grains-.52);
        float chill=1.-smoothstep(27.,74.,distance);
        float ice=smoothstep(.544,.69,field)*chill;
        float lip=1.-smoothstep(.006,.052,abs(field-.63));
        float frost=smoothstep(.714,.976,field+.14*(grains-.59));
        vec3 glass=lake*vec3(.39,.45,.49)+vec3(.094,.139,.174);
        vec3 powder=vec3(.639,.726,.819)*(.64+.43*grains);
        float beach=smoothstep(88.,96.,p.x)*(1.-smoothstep(10.,16.,abs(p.y+29.)));
        vec3 bank=mix(lake,mix(glass,powder,.72*frost+.25*lip),ice*.92*(1.-max(beach,tidalPool)));
        float plates=(1.-smoothstep(11.,29.,distance))*(1.-pond)*(1.-max(beach,tidalPool));
        vec3 clearPlate=glass;
        if(plates>.0 && coast>.15){
          mat2 grid=mat2(1.29,.37,-.26,1.88);
          vec2 chart=grid*p+vec2(.089*grains+.18*basin,.16*fractures);
          vec4 floe=iceFloes(chart);
          float density=field+.18*(floe.y-.54)+.046*(grains-.42);
          float gap=.021+.11*(1.-smoothstep(.55,.76,density));
          float footprint=max(.005,1.8*pixelSpan);
          float seamFade=(1.-smoothstep(.016,.089,pixelSpan))*smoothstep(.37,.68,fractures);
          float fissure=(1.-smoothstep(.0,gap+footprint,floe.x))*gap/(gap+footprint)*seamFade;
          float rimIce=(1.-smoothstep(.007,.071,abs(floe.x-gap)))*seamFade;
          float edgeIce=smoothstep(.497,.575,density)*smoothstep(.23,.48,coast);
          float crust=smoothstep(.64,.91,density+.25*(grains-.58));
          float milk=texture2D(veil,p*vec2(.296,.427)+.063*fractures).r;
          float clear=1.-smoothstep(.49,.794,.63*milk+.37*fractures+.22*(grains-.57));
          float frostLoad=crust*(1.-.92*clear);
          // A fixed crack on the surface and its refracted lower edge
          // separate as the eye moves. The orange of a passing lantern
          // can only catch the exposed facet of the upper lip.
          float depth=.022+.059*floe.y+.019*crust;
          vec2 stress=normalize(floe.zw+vec2(.0001));
          vec2 polish=ripple(p*.35+.027*basin);
          vec2 warp=ripple(p*vec2(.16,.11)+.03*grains);
          vec2 tilt=.024*polish+.044*warp+.013*stress*(floe.y-.5);
          tilt+=.081*stress*rimIce;
          vec3 skin=normalize(vec3(tilt.x,1.,tilt.y));
          vec3 ray=refract(-view,skin,1./1.31);
          vec2 inside=ray.xz*(depth/max(.1,-ray.y));
          float shift=dot(grid*inside,floe.zw);
          float lower=floe.x+shift;
          float lineWidth=.009+footprint;
          float spine=1.-smoothstep(.0,lineWidth,abs(lower-gap));
          float cutFace=(1.-smoothstep(.0,lineWidth,lower-gap))*smoothstep(gap-lineWidth,gap+lineWidth,floe.x);
          float silver=seamFade*.021/(.021+footprint);
          float facet=smoothstep(-.58,1.2,dot(grid*sunDirection.xz,floe.zw));
          float trapped=0.,vein=0.,filigree=0.;
          if(pixelSpan<.041 && edgeIce>.02){
            vec2 at=p+.67*inside;
            float fineIce=texture2D(veil,at*vec2(4.93,6.73)+.129*grains).r;
            float hand=texture2D(veil,at*vec2(1.43,2.84)+.11*fractures).r;
            float resolves=1.-smoothstep(.006,.041,pixelSpan);
            float pockets=smoothstep(.57,.84,.69*hand+.31*grains);
            vec2 key=normalize(sunDirection.xz+vec2(.001));
            float large=airLens(at*8.71,pixelSpan*6.1,key);
            float small=airLens((p+.32*inside)*22.3,pixelSpan*15.7,key);
            trapped=pockets*(large+.69*small)*resolves;
            // Stress filaments branch off the seams and fade in clear ice.
            float fork=fractures+.203*(hand-.5)+.058*(fineIce-.5)+.14*floe.x;
            float thread=abs(fork-.714);
            vein=(1.-smoothstep(.001,.011+.56*pixelSpan,thread))*resolves;
            vein*=smoothstep(.52,.81,grains)*(1.-smoothstep(.05,.48,floe.x));
            filigree=(fineIce-.59)*resolves;
          }
          #ifdef LAKE_BED
            if(max(apron,edgeIce)>.001){
              float dim=1.-(1.-max(dimmer,bridgeShade))*direct;
              vec2 underside=.17*warp-.42*tilt;
              clearPlate=plateOptics(p,view,uv,distance,skin,ray,depth,underside,pixelSpan,dim,frostLoad);
            }
          #endif
          vec3 blue=clearPlate*(.942+.126*grains+.137*filigree);
          blue*=1.-.49*cutFace*seamFade;
          blue+=vec3(.32,.52,.61)*silver*spine*(.55+.38*facet);
          blue+=vec3(.63,.746,.792)*(trapped+.32*vein);
          float mottling=smoothstep(.41,.89,grains+.24*filigree);
          float rime=frostLoad*(.24+.76*mottling);
          vec3 slab=mix(blue,powder*(.98+.23*filigree),.63*rime);
          float bevel=1.-smoothstep(.0,lineWidth,abs(floe.x-gap));
          vec3 sheen=mix(vec3(.69,.8,.91),max(reflection,vec3(.13,.07,.02)),.22+.41*lamp);
          float tip=bevel*silver*(.28+.61*facet)*(.41+.61*mottling);
          slab+=sheen*(tip+.19*rimIce*mottling);
          slab*=1.-.18*fissure;
          vec3 frozen=mix(lake,slab,edgeIce*(1.-.78*fissure));
          bank=mix(bank,frozen,plates*smoothstep(.15,.42,coast)*.98);
          float rock=smoothstep(.873,.983,coast+.057*(grains-.61));
          float contactIce=smoothstep(.936,.978,coast+.018*filigree);
          bank*=1.-(vec3(.411,.34,.261)*rock+vec3(.297,.249,.181)*contactIce)*plates;
        }
        // Wet rock darkens the first half metre of water. Thick ice
        // catches skylight above it, with a narrow shadow at its broken lip.
        float wet=smoothstep(.79,.978,coast)*(1.-.79*ice);
        float underIce=(1.-smoothstep(.0,.064,abs(field-.544)))*smoothstep(.19,.48,coast);
        float sheltered=chill*(1.-max(max(beach,tidalPool),apron))*(1.-pond);
        bank*=1.-vec3(.37,.31,.24)*sheltered*(wet+.46*underIce);
        if(shelf>0.){
          float toe=smoothstep(.773,.965,coast+.045*(grains-.5));
          float pulse=sin(coast*29.+1.79*time+4.4*current.x+2.78*wind.y+3.6*basin);
          float slip=smoothstep(.67,.98,pulse)*smoothstep(.52,.79,fractures+.39*wind.x);
          bank*=1.-vec3(.51,.44,.347)*toe*shelf;
          bank+=vec3(.137,.171,.182)*slip*(1.-ice)*shelf*chill*smoothstep(.09,.42,coast);
        }
        if(apron>0.){
          // The shore map fades to zero over 3.5 m from each waterline.
          // Keep a wet blue seam where the ice goes below the surface.
          float gap=3.5*(1.-coast);
          float drift=texture2D(veil,foot*vec2(.128,.37)+vec2(.041*basin,.093*fractures)).r;
          float shade=1.-smoothstep(.036,.31,gap+.21*(drift-.63));
          vec3 pool=lake*mix(vec3(1.),vec3(.55,.68,.73),shade);
          // Wind gathers thin plates across the flow. Only flecks in the
          // open seams catch the moving wavelets.
          float front=.44-gap+1.18*(drift-.63)+.75*(fractures-.65)+.34*(grains-.65);
          // The impact opens the low seams in a travelling band. A
          // narrow wet edge closes gradually as the floating ice drifts.
          bool second=iceSlide.x>15.76;
          vec2 hit=second?vec2(7.89,-181.24):vec2(6.17,-178.94);
          float radius=length(p-hit);
          float age=iceSlide.x-(second?17.9:5.7)-radius*.524;
          float spread=iceSlide.z*(1.-smoothstep(.97,5.14,radius));
          float openSeam=spread*smoothstep(.0,.68,age)*(1.-smoothstep(1.51,8.26,age));
          front-=openSeam*(.16+.38*max(.0,grains-.42));
          float film=smoothstep(-.115,.11,front)*(1.-.87*shade);
          float rime=smoothstep(.75,.93,.63*drift+.37*fractures+.17*(grains-.65));
          float silver=(1.-smoothstep(.015,.13,abs(front-.067)))*smoothstep(.53,.91,grains);
          vec3 plate=mix(mix(glass,clearPlate,plates)*(.83+.24*drift),powder,.51*rime+.19*silver);
          pool=mix(pool,plate,.89*film);
          float froth=smoothstep(.79,.96,grains+.18*broken)*smoothstep(.57,.87,fractures);
          froth*=(1.-smoothstep(.11,.49,gap))*(.32-.15*shade);
          pool=mix(pool,vec3(.67,.784,.813),froth);
          float swell=spread*smoothstep(-.046,.22,age)*(1.-smoothstep(.31,1.84,age));
          float droplets=sin(14.1*age+3.31*grains+.71*crest);
          float lace=smoothstep(.41,.87,droplets)*smoothstep(.28,.68,grains+.194*fine.x);
          pool+=vec3(.26,.38,.49)*swell*lace;
          bank=mix(bank,mix(lake,pool,chill),apron);
        }
        lake=bank;
        if(beach>0.){
          float tide=sin(1.76*time-.54*p.y+basin);
          float wave=coast-.72+.141*tide+.094*(fractures-.5)+.063*fine.y;
          float lace=exp(-16.*abs(wave))+.57*exp(-21.*abs(wave+.34));
          float bubbles=smoothstep(.4,.83,grains+.17*wind.x);
          lake=mix(lake,vec3(.72,.82,.86),lace*(.17+.62*bubbles)*beach*chill);
        }
      }
      if(orbit.w>=0.){
        float litWater=max(whitecaps,max(lamp,smoothstep(.033,.36,light)*.78));
        lake*=mix(mix(vec3(.29,.464,.608),vec3(1.),orbit.w),vec3(1.),litWater);
      }
      // Project a dark eave and a bright bank separately. Keep the
      // travelling reflected lamp at full intensity in the bridge shadow.
      float vertical=smoothstep(.019,.52,view.y);
      float shelter=(1.-illumination.r)*(1.-lamp);
      lake*=1.-shelter*(.271+.253*vertical);
      lake+=vec3(.047,.091,.123)*illumination.g*ambientSky()*vertical;
      vec3 returningLamp=lampSpectrum()*illumination.b;
      lake+=returningLamp*(.056+.061*vertical)*(.83+.69*crest+.51*broken);
      if(abs(flyLights[0].w)>.001){
        vec3 castLight=pilotRadiance(worldPosition.xyz,normal,-view,vec3(.058,.095,.126)+wakePower*.22,.76);
        lake*=1.-flightShade(worldPosition.xyz,direct*(1.-dimmer));
        lake+=castLight*max(.19,.89+crest+broken+whitecaps*1.46);
      }
      lake=mix(lake,vapour,air);
      gl_FragColor=vec4(mix(lake,farColour.rgb,farColour.a),1.);
      #include <colorspace_fragment>
    }`
  lakePlane.rotation.x=-PI/2
  const reflect=lakePlane.onBeforeRender
  const last=new T.Matrix4()
  const lastEye=new T.Vector3()
  const projection=new T.Matrix4()
  let at=-10,motion=0
  world.resizeMirror=width=>{
    mirror.setSize(width,width*9/16)
    at=-10
  }
  // Capture the lake before drawing into the multisampled colour and
  // depth buffers. Switching targets mid-pass forces a store and reload on
  // tile GPUs. Water hides itself while drawing its reflected camera.
  lakePlane.onBeforeRender=()=>{}
  scene.onBeforeRender=(renderer,scene,camera)=>{
    if(!lakePlane.visible){
      if(renderer.getRenderTarget()===mirror){
        inverse.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert()
      }
      return
    }
    if(world.expanded){
      const surge=mat.uniforms.swellBox?.value.w
      surface.setDrawRange(surge?6:0,surge?Infinity:6)
    }
    if(camera.userData.preparing)return
    mat.uniforms.time.value=time.value*.68
    const axes=camera.matrixWorld.elements
    const elapsed=time.value-at
    const altitude=T.MathUtils.smoothstep(axes[13],4.5,15)
    // At high speed well above the lake, a level camera only sees water
    // tens of metres away. Keep the faster refresh for a downward view.
    const cruise=world.mirrorGlide*T.MathUtils.smoothstep(axes[13],16,24)*
      (1-T.MathUtils.smoothstep(axes[9],.19,.48))
    const ferry=world.passage?.pose
    const movingMirror=ferry && axes[13]<10 && Math.hypot(axes[12]-ferry.x,axes[14]-ferry.y)<31
    let rest=world.profile.rest
    if(movingMirror)rest=.04/world.profile.detail
    if(world.closeFlight)rest=.024/world.profile.detail
    if(elapsed<rest && projection.equals(camera.projectionMatrix)){
      const previous=last.elements
      // Ignore residual sub-millimetre motion as the follow spring settles.
      if(previous.every((value,i)=>Math.abs(value-axes[i])<.00002))return
      // The cached texture matrix projects a stationary world point onto
      // the last mirror. Keep that projection for one short, level stride.
      // At altitude the nearest visible reflection is further from the eye.
      const detail=world.profile.detail
      // Well above the tree line, one metre of motion changes the
      // projected position of a reflected roof by less than a ripple.
      // Reproject for longer strides, but refresh on turns or descents.
      const aerial=T.MathUtils.smoothstep(axes[13],24,65)
      const glide=T.MathUtils.smoothstep(axes[13],3.6,6.4)
      // During level flight the strip of water in front of the camera
      // is farther away. Reproject for up to two frames at cruise speed.
      // Stagger a shadow recenter and a mirror refresh by one frame in
      // level flight. A turn, descent or long frame still refreshes both.
      const stagger=renderer.shadowMap.needsUpdate && world.mirrorGlide>.8
      const tolerance=(.226+.131*glide+.66*altitude+.72*aerial+.34*glide*world.mirrorGlide+(stagger?.32:0))/detail
      const distance2=camera.position.distanceToSquared(lastEye)
      const vertical=Math.abs(axes[13]-previous[13])
      const timeLimit=world.profile.stride+.006*altitude+.044*aerial+.013*cruise+(stagger?.017:0)
      if(elapsed<timeLimit && distance2<tolerance*tolerance && vertical<.086+.16*altitude){
        const turn=Math.hypot(axes[8]-previous[8],axes[9]-previous[9],axes[10]-previous[10])
        if(turn<.017/detail){
          mat.uniforms.eye.value.copy(camera.position)
          return
        }
      }
    }
    // The lake is horizontal and the pilot never rolls the camera. Only
    // the area below the horizon can sample the reflection. Include room
    // for distorted wave crests, and skip the pass when looking straight up.
    const horizon=.5+.5*camera.projectionMatrix.elements[5]*axes[9]/axes[5]
    if(horizon<=0)return
    // At steep angles the near water reflects very little. Shrink the
    // viewport inside the same allocation, keeping the bridge view at 1:1.
    const steep=T.MathUtils.smoothstep(axes[9],.14,.57)
    // A moving eye cannot resolve stationary detail through the ripples.
    // Ease the viewport inside the existing target so stopping at the rail
    // restores the full mirror without reallocating either texture.
    const speed=camera.position.distanceTo(lastEye)/Math.max(.001,elapsed)
    const moving=at<0?0:T.MathUtils.smoothstep(speed,1.12,4.36)
    motion+=(moving-motion)*(1-Math.exp(-elapsed*8))
    const glide=at<0?0:T.MathUtils.smoothstep(speed,7,15)
    world.mirrorGlide+=(glide-world.mirrorGlide)*(1-Math.exp(-elapsed*12))
    const scale=1-Math.max(.44*steep,(.27+.10*altitude)*motion,.397*world.mirrorGlide+.048*cruise)
    const width=Math.round(mirror.width*scale)
    const height=Math.round(mirror.height*scale)
    mirrorScale.set(width/mirror.width,height/mirror.height)
    mirror.viewport.set(0,0,width,height)
    mirror.scissor.set(0,0,width,Math.min(height,Math.ceil((horizon+.06)*height)))
    const autoUpdate=scene.matrixWorldAutoUpdate
    scene.matrixWorldAutoUpdate=false
    try{
      reflect.call(lakePlane,renderer,scene,camera)
      const lens=camera.projectionMatrix.elements
      for(let i=0;i<boatLamps.length;i++){
        const [x,y,z]=boatLamps[i]
        const mark=glints[i].set(x,y,z,1).applyMatrix4(mat.uniforms.textureMatrix.value)
        const depth=mark.w
        if(depth<=0)mark.set(-1,-1,1,1)
        else mark.set(mark.x/depth,mark.y/depth,2*depth/(lens[0]*(1+.009*depth)),2*depth/(lens[5]*(1+.047*depth)))
      }
    }finally{
      scene.matrixWorldAutoUpdate=autoUpdate
      lakePlane.visible=true
    }
    lastEye.copy(camera.position)
    last.copy(camera.matrixWorld)
    projection.copy(camera.projectionMatrix)
    at=time.value
  }
  scene.add(lakePlane)
}

// A distant bank gives the volume a detailed horizon, including when flying
// above the peaks. Keep these well behind the near ridges.
function cloudBank({scene,time,assets}){
  const rng=random(622)
  const count=66
  const wisps=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    ...transparent,
    uniforms:{...assets.daylight,mist:{value:assets.cloud},clock:time},
    vertexShader:`
      uniform float clock;
      varying vec2 coord;
      varying float heat;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        float phase=instanceMatrix[2].z;
        center.x+=sin(clock*.056+phase)*2.61;
        center.y+=sin(clock*.11+phase)*.47;
        vec4 p=viewMatrix*vec4(center,1.);
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        coord=uv;
        if(fract(phase)>.5)coord.x=1.-coord.x;
        heat=pow(max(dot(normalize(center-cameraPosition),normalize(vec3(-.663,-.03,-.748))),.0),8.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      ${skyLight}
      uniform sampler2D mist;
      varying vec2 coord;
      varying float heat;
      void main(){
        vec4 c=texture2D(mist,coord);
        float a=c.a*smoothstep(.08,.6,coord.y);
        if(a<.019)discard;
        vec3 night=mix(vec3(.218,.183,.245),vec3(.754,.616,.569),c.r);
        vec3 sun=mix(vec3(.38,.22,.21),vec3(1.7,.83,.337),c.r);
        gl_FragColor=vec4(mix(night,sun,heat)*ambientSky(),a*.94);
        #include <colorspace_fragment>
      }`
  }),count)
  wisps.frustumCulled=false
  for(let i=0;i<count;i++){
    const a=i*2.4,d=164+159*rng()
    const m=new T.Matrix4().makeScale(41+rng()*50,10+rng()*11,2+rng()*12)
    m.setPosition(cos(a)*d,-8+rng()*6,sin(a)*d)
    wisps.setMatrixAt(i,m)
  }
  wisps.renderOrder=2
  scene.add(wisps)
}

const veilVertex=`
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
function cloudGate({scene,assets,time,focus}){
  const veil=new T.Mesh(new T.PlaneGeometry(17,35),new T.ShaderMaterial({
    ...transparent,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:time,noise:{value:assets.noise}},
    vertexShader:veilVertex,
    fragmentShader:`
      uniform float clock;
      uniform sampler2D noise;
      varying vec2 coord;
      void main(){
        float t=clock*.049;
        float h=coord.y;
        float u=coord.x-.51-.25*(h-.33)-.061*sin(h*16.-t*2.)-.21*pow(h,7.);
        vec2 at=vec2(u*2.24,h*.98-t*.51);
        float f=texture2D(noise,at*.51).r;
        float n=texture2D(noise,at*vec2(1.7,.88)+.28*f).r;
        float detail=texture2D(noise,at*vec2(3.9,2.3)+.42*n).r;
        float w=.061+smoothstep(.54,.99,h)*.152;
        float sleeve=exp(-abs(u+.146*(f-.5)+.052*(n-.5))/w);
        float line=pow(n*.57+detail*.43,1.37)*sleeve;
        float peak=smoothstep(.12,.47,h)*(1.-smoothstep(.68,1.,h));
        float bright=exp(-length(vec2((coord.x-.49)*6.,(h-.206)*7.)));
        float opacity=clamp(line*peak*1.65+bright*.86,0.,.97)*smoothstep(0.,.19,min(coord.x,1.-coord.x));
        vec3 silk=mix(vec3(.994,.64,.441),vec3(1.76,.92,.28),smoothstep(.08,.45,bright));
        gl_FragColor=vec4(silk+bright*vec3(1.,.66,.43),opacity);
        #include <colorspace_fragment>
      }`
  }))
  veil.position.fromArray(focus)
  veil.position.y+=9.5
  veil.rotation.y=.27
  veil.renderOrder=4
  scene.add(veil)
}

export function portal(world){
  const {scene,lake,assets,lamps,time}=world
  if(!lake){
    cloudGate(world)
    return
  }
  const veil=new T.Mesh(new T.PlaneGeometry(9.29,5.24),new T.ShaderMaterial({
    ...transparent,
    uniforms:{
      ...assets.daylight,clock:time,noise:{value:assets.noise},horizon:{value:assets.horizon},
      ferry:{value:world.passage?.pose ?? new T.Vector4(0,100,1,0)}
    },
    // Project the opening along the eye rays to the far side of the
    // first bend. The portal gives way to the actual lake on approach.
    // This projection also works from the camera below the water.
    vertexShader:`
      varying vec2 coord;
      varying float reveal;
      varying vec3 remote;
      void main(){
        coord=uv;
        vec3 mouth=(modelMatrix*vec4(position,1.)).xyz;
        float range=cameraPosition.z-mouth.z;
        float distanceRatio=1.+12./max(range,6.);
        // The reflected eye must see the same base of the cloud and
        // the same mountain, down to the waterline.
        vec3 observer=vec3(cameraPosition.x,abs(cameraPosition.y),cameraPosition.z);
        remote=observer+(mouth-observer)*distanceRatio;
        float offAxis=abs(cameraPosition.x)/max(6.,range);
        reveal=smoothstep(6.,23.,range)*(1.-smoothstep(.81,1.59,offAxis));
        gl_Position=projectionMatrix*viewMatrix*vec4(remote,1.);
      }`,
    fragmentShader:`
      ${skyLight}
      uniform sampler2D horizon,noise;
      uniform float clock;
      varying vec2 coord;
      varying float reveal;
      varying vec3 remote;
      uniform vec4 ferry;
      // Layer two banks at different depths. Each has a shaded core and
      // a narrow sunlit crest that moves across the base of the rock.
      vec3 billow(vec3 behind,vec2 at,float top,float shade){
        float bulk=texture2D(noise,at*vec2(.117,.271)).r;
        float shape=texture2D(noise,at*vec2(.263,.481)+.061*bulk).r;
        float fray=texture2D(noise,at*.83+.094*shape).r;
        float h=at.y-top-.94*(bulk-.5)-.41*(shape-.5)-.095*(fray-.5);
        float cover=1.-smoothstep(-.25,.085,h);
        float crest=smoothstep(-.59,.045,h+.35*(shape-.5));
        vec3 body=mix(vec3(.456,.461,.542),vec3(.743,.699,.727),crest)*shade;
        return mix(behind,body+.031*(fray-.5),.93*cover);
      }
      void main(){
        vec2 p=vec2((coord.x-.5)*9.29,coord.y*5.24-.16);
        float archY=p.y+${1/bridgeRise-1}*max(0.,p.y-.92);
        float r=length(vec2(p.x,archY));
        if(r>4.33 || reveal<=0. || remote.y<=0.)discard;
        // Parallax between the far summit and the nearer drifting cloud bank.
        float bearing=cameraPosition.x/max(9.,abs(cameraPosition.z+1.5));
        float shift=clamp(bearing,-1.,1.);
        vec2 uv=vec2(.432+.117*p.x+.059*shift,.154+.158*p.y);
        uv.y+=.036*smoothstep(.046,.216,abs(uv.x-.535))-.015;
        vec3 peak=texture2D(horizon,clamp(uv,.003,.997)).rgb;
        float light=dot(peak,vec3(.29,.56,.15));
        float crag=1.-smoothstep(.087,.32,peak.b);
        vec3 sky=mix(vec3(.49,.476,.601),vec3(1.066,.844,.774),smoothstep(.31,.725,light));
        vec3 granite=vec3(.163,.196,.282)+light*vec3(.77,.748,.809);
        float summitSun=smoothstep(.364,.582,uv.y)*smoothstep(.372,.536,uv.x);
        float gold=smoothstep(.052,.225,peak.r)*summitSun;
        vec3 gleam=orbit.w<0.?vec3(2.38,.966,.135):beamTint*vec3(1.4,1.23,1.1);
        granite+=gold*gleam;
        vec3 summit=mix(sky,granite,crag);
        vec2 farCloud=p+vec2(.77*shift-.048*clock,0.);
        vec2 nearCloud=p+vec2(1.39*shift+.086*clock+7.,0.);
        vec3 pearl=mix(summit,vec3(.586,.588,.674),.137);
        pearl=billow(pearl,farCloud,1.38,1.049);
        pearl=billow(pearl,nearCloud,.799,.995);
        pearl=mix(vec3(.467,.502,.594),pearl,smoothstep(-.09,.41,p.y));
        float edge=texture2D(noise,p*.105+clock*vec2(-.012,.008)).r;
        float fringe=exp(-abs(r-4.18+.063*edge)*18.);
        if(orbit.w>=0.){
          vec3 moonlit=vec3(.042,.108,.249)*pearl+gold*vec3(.086,.142,.201);
          vec3 lightTint=mix(vec3(1.),beamTint,.32);
          pearl=mix(moonlit,pearl*lightTint,orbit.w);
        }
        // Leave a clear volume for the bow and the full sweep of the
        // scull before the boat reaches the reflected bank of cloud.
        vec2 delta=remote.xz-ferry.xy;
        float across=dot(delta,vec2(-ferry.w,ferry.z));
        float along=dot(delta,ferry.zw);
        float gap=length(max(vec2(abs(along+.82)-4.19,abs(across)-1.32),0.));
        float clearing=(1.-smoothstep(.0,5.,gap))*(1.-smoothstep(1.93,3.47,remote.y));
        float mist=smoothstep(.01,1.06,remote.y+.29*(edge-.5))*(1.-clearing);
        float openSky=reveal*mist*(1.-smoothstep(4.17,4.34,r));
        gl_FragColor=vec4(pearl+vec3(.127,.1,.081)*fringe*edge,openSky);
        #include <colorspace_fragment>
      }`
  }))
  veil.position.set(0,2.46,-1.5)
  veil.renderOrder=4
  scene.add(veil)
  // A world-space halo has the same angular size and depth relationship
  // to the lamp in the live view and the lower-resolution mirror.
  for(const [x,y,z] of lamps){
    const pool=new T.Mesh(new T.PlaneGeometry(2.47,2.61),new T.MeshBasicMaterial({
      ...glow,map:assets.soft,color:0xff9e4a,opacity:.476
    }))
    pool.position.set(x,y,z+.32)
    pool.rotation.y=-Math.atan(.12)
    pool.renderOrder=5
    scene.add(pool)
  }
}

