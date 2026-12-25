import * as T from 'three'
import {winterSun} from './air.js'
import {pavilion} from './extension-ground.js'
import {retreat} from './taohua-ground.js'
import {gallery,music,gateX,doorZ,entryY,studyY} from './mei-ground.js'
import {bridgeRise} from './lake-ground.js'
import {Water} from 'three/addons/objects/Water.js'
import {random} from '../game/materials.js'

const {PI,cos,sin}=Math
const transparent={transparent:true,depthWrite:false}
const glow={...transparent,blending:T.AdditiveBlending}
export function weather(world){
  const {scene,lake,time}=world
  const rng=random(27318)
  const count=lake?18100:360
  const coords=Float32Array.from({length:3*count},rng)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(coords,3))
  const motes=new T.Points(g,new T.ShaderMaterial({
    ...transparent,
    uniforms:{clock:time,winter:{value:lake?1:0}},
    vertexShader:`
      uniform float clock,winter;
      varying float fade,diameter;
      varying float petal;
      varying vec3 form;
      float underRoof(vec3 p,vec2 center,vec2 size,float height){
        vec2 edge=abs(p.xz-center)-size;
        return (1.-smoothstep(-.12,.12,max(edge.x,edge.y)))*(1.-smoothstep(height-.1,height+.28,p.y));
      }
      void main(){
        vec3 p=position;
        float variety=fract(dot(position,vec3(113.3,47.91,21.7)));
        float frontier=smoothstep(41.,70.,cameraPosition.z)+smoothstep(121.,149.,-cameraPosition.z);
        petal=step(.996+.005*frontier,variety)*winter;
        // A separate volume of finer flakes sits between the bridge and
        // the mist. Both volumes travel with the viewer in a single draw.
        float farLayer=winter*step(.623,fract(position.y*127.+position.z*53.));
        float t=clock*(.42+.58*p.y)*(1.-.62*farLayer);
        // The long gust is common to the whole flurry. Fine flakes
        // fall more slowly through it than the near, heavy snow.
        float gust=.038*sin(clock*.71)+.012*cos(clock*1.31);
        p.x+=.027*sin(t+position.z*42.)+.017*t+winter*gust*(.36+.59*position.x)/(1.+1.48*farLayer);
        p.y+=(1.-2.*winter)*t*(.086-.032*petal);
        p.z+=.01*cos(t*1.2+p.x*86.);
        p.x+=.031*petal*sin(t*1.46+position.z*87.);
        p.y+=.013*petal*sin(t*3.1+position.y*28.);
        float tilt=mix(-.53+.18*sin(t*1.83+position.z*37.),.66*sin(t*1.46+position.z*87.),petal);
        form=vec3(cos(tilt),sin(tilt),.5+.5*sin(t*2.85+position.y*68.));
        vec3 field=vec3(34.,17.,34.)*(1.+1.48*farLayer);
        p=(fract(p-cameraPosition/field)-.5)*field+cameraPosition;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float reach=max(.2,-view.z);
        // Most flakes catch a point of light. Leave the largest soft
        // circles to the few flakes that pass very close to the lens.
        float size=mix(22.+37.*position.x,24.+42.*variety*variety+105.*petal,winter);
        size*=1.+winter*(.09+.25*form.z-.21*farLayer-.28*frontier);
        diameter=clamp((size+farLayer*31.)/reach,1.,36.);
        gl_PointSize=diameter;
        // Stop flakes at the exposed sides of the hexagonal pavilion.
        vec2 local=abs(p.xz-vec2(${pavilion.x},${pavilion.z}));
        float radius=max(local.x,dot(local,vec2(.5,.866025)));
        float shelter=1.-smoothstep(2.64,3.03,radius);
        float roof=4.85+max(0.,2.73-radius)*.51;
        float closeSnow=smoothstep(.2,2.4,reach)*(1.-smoothstep(8.,17.,reach));
        float farSnow=smoothstep(8.,15.,reach)*(1.-smoothstep(27.,42.,reach));
        fade=mix(closeSnow,farSnow,farLayer)*(.41+.59*position.y);
        fade*=1.-winter*shelter*(1.-smoothstep(roof-.3,roof,p.y));
        fade*=1.-winter*.37*frontier;
        if(winter>.5 && p.x>36.){
          fade*=.81*(1.-underRoof(p,vec2(${retreat.x},${retreat.z}),vec2(2.41,2.16),${retreat.y+3.03}));
        }
        if(winter>.5 && p.x< -58.){
          fade*=1.-underRoof(p,vec2(${gallery.x},${gallery.z}.0),vec2(${gallery.w+.49},${gallery.d+.52}),${studyY+3.87});
          fade*=1.-underRoof(p,vec2(${music.x},${music.z}),vec2(${music.w+.5},${music.d+.53}),${studyY+3.87});
          fade*=1.-underRoof(p,vec2(${gateX}.0,${doorZ}.0),vec2(1.51,3.12),${entryY+3.89});
        }
        float fringe=smoothstep(1.1,5.8,reach);
        fade*=mix(1.,(.335+.58*fringe+.123*form.z)*(.954+.23*petal),winter);
      }`,
    fragmentShader:`
      uniform float winter;
      varying float fade,petal,diameter;
      varying vec3 form;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q=mat2(form.x,form.y,-form.y,form.x)*q;
        q.x*=1.+winter*(1.-petal)*(.21+.42*form.z);
        q.y+=petal*(.62*q.x*q.x-.035);
        q.y*=1.+petal*(.81+1.6*form.z);
        vec3 tint=mix(vec3(1.,.66,.23),vec3(1.044,1.017,1.065),winter);
        float alpha=1.-smoothstep(.096+.136*petal,.48,length(q));
        float focus=1.-smoothstep(9.,29.,diameter);
        alpha*=mix(1.,.69+.31*focus,winter*(1.-petal));
        vec3 pink=mix(vec3(.813,.192,.347),vec3(1.3,.659,.812),clamp(.71+q.x-.6*q.y,0.,1.));
        gl_FragColor=vec4(mix(tint,pink,petal),alpha*fade);
        #include <colorspace_fragment>
      }`
  }))
  // The weather volume follows the main camera. A reflected camera under
  // the water would create a second, unrelated field of flakes.
  motes.onBeforeRender=(_renderer,_scene,camera)=>{
    const visible=!lake || camera.position.y>0
    g.setDrawRange(0,visible?Math.floor(count*world.profile.weather):0)
  }
  motes.frustumCulled=false
  motes.renderOrder=6
  scene.add(motes)
}

export function skyAndWater(world){
  const {lake,scene,assets,time}=world
  const sky=new T.Mesh(new T.SphereGeometry(335,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{
      veil:{value:assets.noise},sky:{value:assets.dome},lightBreak:{value:lake?assets.overcast:assets.dawn},
      winter:{value:Number(lake)},clock:time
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
      uniform sampler2D sky,lightBreak,veil;
      uniform float winter,clock;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        vec3 colour;
        if(winter>.5){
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
          vec2 uv=vec2(.388+a*.31831+.003*sin(.023*clock),min(.96,.31+1.26*h));
          vec3 high=texture2D(sky,uv).rgb;
          vec3 source=normalize(vec3(-.663,.022,-.748));
          float sunward=max(0.,dot(dir,source));
          float halo=pow(sunward,14.);
          float horizon=1.-smoothstep(.001,.223,h);
          vec3 rose=mix(vec3(.183,.157,.235),vec3(.565,.354,.317),horizon);
          colour=rose+high*vec3(.24,.149,.174)+vec3(.415,.116,.024)*halo;
          colour=mix(colour,vec3(.32,.34,.511),smoothstep(.18,.68,h));
          // Wispy high clouds share a horizontal plane with the sunset.
          // Use one continuous projection as the player turns through north.
          vec2 cloudUV=dir.xz/(max(h,0.)+.158)*.073+clock*vec2(.00049,.00007);
          float body=texture2D(veil,cloudUV).r;
          float streak=texture2D(veil,cloudUV*vec2(1.46,2.42)+.092*body).r;
          float lace=texture2D(veil,cloudUV*4.1+.082*streak).r;
          float density=smoothstep(.364,.68,.47*body+.32*streak+.21*lace);
          float cover=smoothstep(.033,.26,h)*(1.-smoothstep(.7,.97,h));
          colour+=cover*(density-.19)*mix(vec3(.12,.099,.106),vec3(.57,.219,.082),sunward);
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
        }
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=500
  scene.add(sky)
  if(lake)reflection(world)
  else cloudBank(world)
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
    depthWrite:false,transparent:true,uniforms:{veil:{value:assets.noise},clock:time},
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
  const lakePlane=new Water(new T.PlaneGeometry(1600,1600),{
    textureWidth:world.profile.mirror,textureHeight:world.profile.mirror*9/16,waterNormals:assets.ripples,
    sunDirection:new T.Vector3(.297,.146,-.944).normalize(),
    sunColor:0xffeed9,waterColor:0x2c4554,fog:false
  })
  const mat=lakePlane.material
  const mirror=mat.uniforms.mirrorSampler.value.renderTarget
  owned.add(mirror)
  mirror.scissorTest=true
  const mirrorScale=new T.Vector2(1,1)
  mat.uniforms.mirrorScale={value:mirrorScale}
  mat.uniforms.veil={value:assets.noise}
  const {width,height,origin}=world.shoreIce
  mat.uniforms.iceMap={value:assets.coast}
  mat.uniforms.shore={value:new T.Vector4(origin[0],origin[1],4/width,4/height)}
  // Derive the distortion from travelling waves in world space. The
  // reflection texture is still rendered from the live scene by Water.
  mat.fragmentShader=`
    ${winterSun}
    uniform sampler2D normalSampler,mirrorSampler,veil,iceMap;
    uniform vec4 shore;
    uniform vec2 mirrorScale;
    uniform vec3 eye,waterColor,sunColor,sunDirection;
    uniform float time;
    varying vec4 mirrorCoord,worldPosition;
    vec2 ripple(vec2 uv){
      return texture2D(normalSampler,uv).rg-.5;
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
    void main(){
      vec2 p=worldPosition.xz;
      vec3 toEye=eye-worldPosition.xyz;
      float distance=length(toEye);
      vec3 view=toEye/distance;
      float rim=clamp(1.-view.y,0.,1.);
      // Thin streaks only stretch across the sheltered reaches. Distance
      // to the eye controls haze, so flying across a bank reveals open water.
      float sunward=pow(max(0.,dot(-view.xz,sunDirection.xz)),8.);
      vec3 vapour=mix(vec3(.298,.423,.535),vec3(.597,.519,.465),.59*sunward);
      vapour+=vec3(.29,.107,.004)*westHaze(-view);
      vapour+=vec3(.35,.115,.021)*eastHaze(-view);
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
      air=mix(air,.83,1.-distanceFade);
      vapour*=mix(vec3(1.),vec3(.588,.678,.832),reaches);
      vec2 uv=mirrorCoord.xy/mirrorCoord.w;
      // Large, anisotropic wavelets keep the distant islands' reflections
      // readable without evaluating the near-bank rain and eddies.
      vec4 farColour=vec4(0.);
      if(distance>58.){
        vec2 rippleSlope=ripple(p*vec2(.038,.127)+time*vec2(-.008,.017));
        vec2 waves=(mat3(viewMatrix)*vec3(rippleSlope.x,0.,rippleSlope.y)).xz;
        vec3 peer=texture2D(mirrorSampler,mirrorScale*clamp(uv+waves*vec2(.006,.026),.002,.998)).rgb;
        float fresnel=.22+.66*(1.-smoothstep(.016,.57,view.y));
        vec3 surface=mix(vec3(.049,.124,.15),peer*vec3(.732,.849,.918),fresnel);
        float bay=1.-smoothstep(7.,19.,length((p-vec2(101.,-29.))*vec2(.82,1.)));
        surface*=mix(vec3(1.),vec3(.55,.85,.95),smoothstep(75.,118.,p.x));
        surface+=vec3(.004,.22,.157)*bay*(1.-fresnel);
        surface*=.91+.13*shoal+.073*waves.y;
        float trail=dot(view.xz,vec2(.954,.3));
        float flecks=smoothstep(.046,.238,waves.y+.088*sheet);
        surface+=vec3(.693,.387,.176)*sunward*exp(-1054.*trail*trail)*flecks;
        surface*=mix(vec3(1.),vec3(.364,.594,.737),reaches);
        vec3 distant=mix(surface,vapour,air);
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
      vec2 wave=.27*current+.59*wind+.4*eddy+.21*fine+.09*drop;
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
      vec3 reflection=texture2D(mirrorSampler,mirrorScale*clamp(uv+aberration,.002,.998)).rgb;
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
      fresnel=mix(fresnel,.83,pond);
      jade*=1.-.71*pond;
      float lamp=smoothstep(.69,.99,reflection.r)*(1.-smoothstep(.251,.549,reflection.b));
      fresnel=mix(fresnel,.917,lamp);
      vec3 reflected=reflection*vec3(.873,.949,1.036);
      reflected*=1.-.152*smoothstep(.42,1.04,light)*(1.-lamp);
      float blossom=smoothstep(.028,.18,reflection.r-reflection.g)*smoothstep(.0,.057,reflection.b-reflection.g);
      reflected+=blossom*vec3(.024,.009,.016);
      reflected=mix(reflected,vec3(1.27,.628,.21)*(.48+.59*reflection.g),lamp);
      vec3 lake=mix(jade,reflected,fresnel);
      lake*=mix(vec3(1.),vec3(.451,.728,.843),reaches*(1.-lamp));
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
      vec2 sunError=vec2(dot(reflectedEye.xz,vec2(.954,.3)),reflectedEye.y-sunDirection.y);
      float alignment=dot(-view.xz,sunDirection.xz);
      float streak=exp(-dot(sunError*sunError,vec2(2510.,135.)));
      // Project the gate and the stone span onto the lake. Their shadow
      // preserves the reflected mountain even when looking into the sun.
      float span=p.x-p.y*sunDirection.x/sunDirection.z;
      float bridgeShade=(1.-smoothstep(10.9,12.54,abs(span)))*smoothstep(-1.4,1.8,p.y);
      bridgeShade*=1.-smoothstep(23.,33.,p.y);
      float waterSun=(1.-bridgeShade)*smoothstep(.88,.94,alignment)*smoothstep(.027,.115,light);
      float fleck=smoothstep(-.167,.32,broken-.62*crest);
      lake+=vec3(1.,.62,.344)*waterSun*(.049*highlight+1.48*streak*streak*fleck*fleck);
      float shimmer=smoothstep(.101,.36,dot(wave,vec2(.58,.92)));
      lake+=sunColor*highlight*(.019+.078*openSky)*(.16+shimmer);
      lake+=vec3(.917,.873,.877)*(.019*shimmer*skyWeight+.062*visible*max(0.,sparkle));
      // Dark patches carry a faint broken band of skylight between wavelets.
      float line=smoothstep(.018,.295,broken+.52*crest)*smoothstep(-.175,.11,fine.x);
      lake+=vec3(.033,.038,.039)*line*(.38+.62*visible)*skyWeight;
      lake+=vec3(.006,.013,.011)*rim;
      // Sheltered shallows carry slivers of glassy ice with a powder
      // fringe. Only the reflected water moves below this static skin.
      float coast=texture2D(iceMap,(p-shore.xy)*shore.zw).r*(1.-.39*pond);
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
          float film=smoothstep(-.115,.11,front)*(1.-.87*shade);
          float rime=smoothstep(.75,.93,.63*drift+.37*fractures+.17*(grains-.65));
          float silver=(1.-smoothstep(.015,.13,abs(front-.067)))*smoothstep(.53,.91,grains);
          vec3 plate=mix(glass*(.83+.24*drift),powder,.51*rime+.19*silver);
          pool=mix(pool,plate,.89*film);
          float froth=smoothstep(.79,.96,grains+.18*broken)*smoothstep(.57,.87,fractures);
          froth*=(1.-smoothstep(.11,.49,gap))*(.32-.15*shade);
          pool=mix(pool,vec3(.67,.784,.813),froth);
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
    if(!lakePlane.visible || camera.userData.preparing)return
    mat.uniforms.time.value=time.value*.68
    const axes=camera.matrixWorld.elements
    const elapsed=time.value-at
    const altitude=T.MathUtils.smoothstep(axes[13],4.5,15)
    // At high speed well above the lake, a level camera only sees water
    // tens of metres away. Keep the faster refresh for a downward view.
    const cruise=world.mirrorGlide*T.MathUtils.smoothstep(axes[13],16,24)*
      (1-T.MathUtils.smoothstep(axes[9],.19,.48))
    if(elapsed<world.profile.rest && projection.equals(camera.projectionMatrix)){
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
    uniforms:{mist:{value:assets.cloud},clock:time},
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
      uniform sampler2D mist;
      varying vec2 coord;
      varying float heat;
      void main(){
        vec4 c=texture2D(mist,coord);
        float a=c.a*smoothstep(.08,.6,coord.y);
        if(a<.019)discard;
        vec3 night=mix(vec3(.218,.183,.245),vec3(.754,.616,.569),c.r);
        vec3 sun=mix(vec3(.38,.22,.21),vec3(1.7,.83,.337),c.r);
        gl_FragColor=vec4(mix(night,sun,heat),a*.94);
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
    transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:time,noise:{value:assets.noise},horizon:{value:assets.horizon}},
    vertexShader:veilVertex,
    fragmentShader:`
      uniform sampler2D horizon,noise;
      uniform float clock;
      varying vec2 coord;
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
        if(r>4.33)discard;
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
        granite+=gold*vec3(2.38,.966,.135);
        vec3 summit=mix(sky,granite,crag);
        vec2 farCloud=p+vec2(.77*shift-.048*clock,0.);
        vec2 nearCloud=p+vec2(1.39*shift+.086*clock+7.,0.);
        vec3 pearl=mix(summit,vec3(.586,.588,.674),.137);
        pearl=billow(pearl,farCloud,1.38,1.049);
        pearl=billow(pearl,nearCloud,.799,.995);
        pearl=mix(vec3(.467,.502,.594),pearl,smoothstep(-.09,.41,p.y));
        float edge=texture2D(noise,p*.105+clock*vec2(-.012,.008)).r;
        float fringe=exp(-abs(r-4.18+.063*edge)*18.);
        gl_FragColor=vec4(pearl+vec3(.127,.1,.081)*fringe*edge,1.-smoothstep(4.17,4.34,r));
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

