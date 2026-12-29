import * as T from 'three'
import {random} from '../game/materials.js'
import {flyingLight} from './lake-light-field.js'
import {skyLight} from './firmament.js'
import {windField} from './lake-wind.js'
import {lanternBeam} from './lake-radiance.js'
import {pavilion} from './extension-ground.js'
import {retreat} from './taohua-ground.js'
import {gallery,music,gateX,doorZ,entryY,studyY} from './mei-ground.js'
import {tower,terraceY} from './island-ground.js'
import {moonGate,wallZ} from './lake-ground.js'

// Depth handles the opaque surfaces. Sheltered air below an open roof or
// arch needs a separate test, including when looking out from the interior.
const exposure=`
  float openAir(float edge,float height){
    return 1.-(1.-smoothstep(-.21,.07,edge))*(1.-smoothstep(-.07,.08,height));
  }
  float outside(vec3 p,vec2 center,vec2 halfSpan,float roof){
    vec2 edge=abs(p.xz-center)-halfSpan;
    return openAir(max(edge.x,edge.y),p.y-roof);
  }
  float exposure(vec3 p){
    float air=smoothstep(.015,.13,p.y);
    if(p.x< -58.){
      air*=outside(p,vec2(${gallery.x},${gallery.z}),vec2(${gallery.w+.85},${gallery.d+.92}),${studyY+3.87});
      air*=outside(p,vec2(${music.x},${music.z}),vec2(${music.w+.92},${music.d+.85}),${studyY+3.87});
      air*=outside(p,vec2(${gateX},${doorZ}),vec2(1.74,3.5),${entryY+3.89});
    }else if(p.x>36.){
      vec2 side=abs(p.xz-vec2(${pavilion.x},${pavilion.z}));
      float radius=max(side.x,dot(side,vec2(.5,.866025)));
      float slope=max(0.,1.-radius/${2.47*pavilion.scale});
      air*=openAir(radius-${2.47*pavilion.scale},p.y-${pavilion.base+3.21*pavilion.scale}-${1.848*pavilion.scale}*slope*slope);
      air*=outside(p,vec2(${retreat.x},${retreat.z}),vec2(2.61,2.31),${retreat.y+2.93});
    }else if(p.z< -116.){
      vec2 side=abs(p.xz-vec2(${tower[0]},${tower[1]}));
      float radius=max(max(side.x,side.y),.707107*(side.x+side.y));
      float eave=4.07-.117*max(0.,p.y-10.2);
      air*=openAir(radius-eave,p.y-${terraceY+25.8*.518});
    }else if(abs(p.z)<5.){
      air*=outside(p,vec2(0.),vec2(4.48,1.7),4.22-.079*p.x*p.x);
      float lintel=abs(p.z-(${wallZ(moonGate.x)}+.12*(p.x-${moonGate.x})));
      air*=openAir(max(abs(p.x-${moonGate.x})-1.92,lintel-.87),p.y-6.);
    }
    return air;
  }
`

const vertexShader=`
  ${skyLight}
  ${flyingLight}
  ${windField}
  ${exposure}
  #ifdef WINTER_PASSAGE
    ${lanternBeam}
  #endif
  uniform float clock,viewportHeight;
  uniform vec4 lamps[4];
  attribute vec4 traits;
  varying vec4 colour,form;
  varying float detail;
  void main(){
    float mass=traits.x;
    float petal=step(.996,traits.y);
    float distant=step(.623,traits.z);
    float phase=6.283185*traits.w;
    vec3 field=vec3(34.,18.,34.)*(1.+1.48*distant);
    float descent=(.52+.47*mass+.25*traits.y)*(1.-.46*petal);
    vec3 drift=vec3(.27+.18*traits.w,-descent,.13*(mass-.39));
    vec3 cell=fract(position+(clock*drift-cameraPosition)/field)-.5;
    vec3 p=cameraPosition+cell*field;
    // A broad front crosses the lake. Within it, the shorter gust has the
    // phase used by the cherry boughs in pigment.js. Loose clusters lag.
    float front=weatherFront.x*.47-dot(p.xz,vec2(.187,.092))+.113*p.y;
    float gust=clock*1.27+dot(p.xz,vec2(.533,.34))-.31*mass;
    float flutter=phase+clock*(1.21+1.39*traits.y);
    float curl=sin(flutter);
    float sweep=sin(front);
    float squall=snowWind(p.xz,.28*mass);
    p.xz+=vec2(.39,.101)*squall*(.85+.51*petal);
    p.y+=squall*(.041+.138*mass);
    p.x+=(.62*sweep+.19*sin(gust))*(1.19-.38*mass)+(.105+.29*petal)*curl;
    p.z+=.27*cos(front)+.085*cos(.86*gust)+.069*cos(flutter);
    p.y+=.136*sweep+(.042+.064*petal)*sin(1.63*flutter);

    vec4 eye=viewMatrix*vec4(p,1.);
    float reach=-eye.z;
    vec4 clip=projectionMatrix*eye;
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    if(p.y<=.015 || reach<.42 || max(abs(clip.x),abs(clip.y))>clip.w)return;
    // Fade before wrapping any axis, also when diving or looking straight up.
    vec3 edge=abs(cell);
    float air=1.-smoothstep(.394,.497,max(max(edge.x,edge.z),edge.y));
    air*=exposure(p);
    if(air<=0.)return;
    float close=smoothstep(.42,2.56,reach)*(1.-smoothstep(9.,17.,reach));
    float farSnow=smoothstep(7.,14.,reach)*(1.-smoothstep(26.,42.,reach));
    float frontier=smoothstep(41.,70.,p.z)+smoothstep(121.,149.,-p.z);
    float fade=air*mix(close,farSnow,distant);
    fade*=1.-.19*smoothstep(36.,59.,p.x);
    fade*=1.-mix(.33,1.,petal)*frontier;
    fade*=1.-petal*smoothstep(7.,15.,p.y);
    float turn=.5+.5*cos(1.37*flutter+.22*gust);
    float flurry=.5+.33*sweep+.17*sin(.63*gust+.53*p.y);
    fade*=(.61+.39*flurry)*(.71+.25*turn+.13*mass);
    // The air clears between two showers. The nearest clumps turn
    // edge-on before smaller loose grains run through the clearing.
    float surge=max(.0,squall);
    float density=.768+.392*weatherFront.w+.26*surge;
    fade*=mix(density,1.,petal)*(.42+.58*smoothstep(1.45,4.87,reach));

    // Size the cluster in metres. Tiny flakes keep a soft footprint and
    // lose coverage, avoiding on/off single-pixel glints at low resolution.
    float size=.036+.046*mass*mass+.018*distant+.076*petal;
    size*=(.93+.15*turn)*(1.-.24*frontier);
    float pixels=.5*viewportHeight*projectionMatrix[1][1]*size/reach;
    float diameter=clamp(pixels,2.5,max(2.5,min(46.,viewportHeight*.049)));
    fade*=clamp(.43*pixels,.26,1.);
    fade*=1.-.23*smoothstep(8.,22.,diameter);
    detail=(.42+.58*traits.w)*smoothstep(4.4,12.,diameter)*(1.-smoothstep(15.,35.,diameter));
    float tilt=phase+.49*curl+.23*sweep+.47*surge;
    form=vec4(cos(tilt),sin(tilt),turn,petal);

    vec3 ray=normalize(p-cameraPosition);
    float back=pow(max(0.,dot(ray,skyKey(normalize(vec3(.297,.146,-.944))))),8.);
    float day=orbit.w<0.?1.:orbit.w;
    vec3 beam=orbit.w<0.?vec3(1.,.69,.44):beamTint;
    vec3 tint=mix(vec3(.215,.36,.61),vec3(.865,.927,1.),day);
    tint+=beam*(.046+.23*back+.13*turn*turn);
    if(reach<25. && lamps[0].w>0.){
      float warm=0.;
      for(int i=0;i<4;i++){
        vec3 delta=p-lamps[i].xyz;
        float falloff=max(0.,1.-dot(delta,delta)*.094);
        warm+=lamps[i].w*falloff*falloff;
      }
      tint+=vec3(.94,.35,.084)*warm;
    }
    #ifdef WINTER_PASSAGE
      // Shade the snow on its way past the boat. A flake that falls
      // behind the lamp post or under the awning leaves the beam.
      vec3 toLight=skiffLight.xyz-p;
      float r2=dot(toLight,toLight);
      if(r2<16. && reach<30.){
        vec3 deck=(hullInverse*vec4(p,1.)).xyz;
        vec2 arch=vec2(deck.z/.705,max(0.,deck.y-.472)/1.216);
        float roof=max(length(arch)-1.,abs(deck.x+.395)-1.315);
        fade*=smoothstep(-.019,.048,roof);
        float fringe=1.-smoothstep(7.,16.,r2);
        float glow=throughHood(deck)*skiffLight.w*fringe/(.43+r2);
        tint+=vec3(1.67,.723,.191)*glow*(1.-smoothstep(14.,30.,reach));
      }
    #endif
    if(reach<27.)tint+=pilotRadiance(p,vec3(.0,1.,.0),ray,vec3(.51),.17);
    colour=vec4(tint,fade);
    gl_Position=clip;
    gl_PointSize=diameter;
  }
`

const fragmentShader=`
  varying vec4 colour,form;
  varying float detail;
  void main(){
    vec2 q=mat2(form.x,form.y,-form.y,form.x)*(gl_PointCoord-.5);
    float r;
    vec3 tint=colour.rgb;
    if(form.w>.5){
      q.y+=.59*q.x*q.x-.036;
      q.y*=1.71+1.62*form.z;
      r=length(q);
      tint*=mix(vec3(.94,.24,.36),vec3(1.32,.72,.8),clamp(.67+q.x-.57*q.y,0.,1.));
    }else{
      q.y*=1.1+.33*form.z;
      r=length(q);
      // At reading distance a cluster resolves into uneven, overlapping
      // ice grains. Use its soft envelope outside the focused range.
      if(detail>0.){
        vec2 side=abs(q);
        float arms=max(side.x,dot(side,vec2(.5,.866025)));
        float centre=min(length(q+vec2(.068,.03)),length(q-vec2(.105,.06))+.059);
        float edge=min(centre+.037,length(q-vec2(.032,-.141))+.114);
        r=mix(r,edge+1.46*(r-arms)-.028,detail);
      }
    }
    float coverage=1.-smoothstep(.085+.09*detail+.126*form.w,.475,r);
    gl_FragColor=vec4(tint,coverage*colour.a);
    #include <colorspace_fragment>
  }
`

export function lakeSnow(world){
  const count=18100
  const rng=random(27318)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:3*count},rng),3))
  // Fall speed must be independent of starting height, otherwise the
  // whole volume periodically collapses into a horizontal sheet.
  const traits=Uint16Array.from({length:4*count},()=>rng()*65536)
  geometry.setAttribute('traits',new T.BufferAttribute(traits,4,true))
  const viewportHeight={value:1}
  const flakes=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader,fragmentShader,
    defines:world.passage?{WINTER_PASSAGE:1}:{},
    uniforms:{
      ...world.assets.daylight,clock:world.time,viewportHeight,lamps:{value:world.assets.localLight.lights},
      skiffLight:world.assets.skiffLight,hullInverse:world.assets.hullInverse,wickCentre:world.assets.wickCentre
    }
  }))
  flakes.onBeforeRender=(renderer,scene,camera)=>{
    // A reflected eye below the water must not emit its own snowfall.
    geometry.setDrawRange(0,camera.position.y>0?Math.floor(count*world.profile.weather):0)
    viewportHeight.value=renderer.getRenderTarget()?.height??renderer.domElement.height
  }
  flakes.frustumCulled=false
  flakes.renderOrder=6
  world.scene.add(flakes)
}
