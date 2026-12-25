import * as T from 'three'

import {pearl} from './taohua-ground.js'
import {pier} from './extension-ground.js'

export const moonPool=[pier.end+6.13,pier.z-1.2]
// Set the lanterns just off the landing. Their spacing opens towards
// the viewer on the pier, clear of the pagoda's reflection from the bridge.
export const lanternScale=.69
const aperture=.739*lanternScale
export const moonLamps=[
  [pier.end+4.57,aperture,pier.z-3.8],
  [pier.end+7.32,aperture,pier.z+.02],
  [pier.end+3.19,aperture,pier.z-1.15]
]

// The three stone lanterns and the tower windows share one draw.
// Each halo is projected in camera space for the normal and reflected views.
function lampGlow({inletLamps,scene,time}){
  const g=new T.BufferGeometry()
  const lamps=[...inletLamps,...moonLamps]
  g.setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
  g.setAttribute('diameter',new T.Float32BufferAttribute(lamps.map(([,y],i)=>
    i>=inletLamps.length?1.62:y>8?1.53:1.12),1))
  const mat=new T.ShaderMaterial({
    uniforms:{clock:time},
    depthWrite:false,blending:T.AdditiveBlending,transparent:true,
    vertexShader:`
      uniform float clock;
      attribute float diameter;
      varying float light;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float range=max(1.,-eye.z);
        eye.z+=min(range*.13,diameter*.14);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(620.*diameter/range,2.,128.);
        light=(.92+.08*sin(clock*2.2+position.x+position.y))*(1.-smoothstep(162.,250.,range));
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=dot(p,p);
        float a=.133*exp(-d*29.)+.28*exp(-d*171.);
        gl_FragColor=vec4(1.,.59,.25,light*a);
        #include <colorspace_fragment>
      }`
  })
  const halos=new T.Points(g,mat)
  halos.renderOrder=5
  scene.add(halos)
}

// One patch of light caught on the water. Keep all three stone lamps in
// place and let their wakes reach the moon as the viewer walks out.
export function moonShimmer(world){
  lampGlow(world)
  const [cx,cz]=moonPool
  const join={value:0}
  const origin=new T.Vector2(cx+1.87,pier.z+2.4)
  const anchors=moonLamps.map(([x,,z])=>new T.Vector2(x,z))
  const mat=new T.ShaderMaterial({
    uniforms:{clock:world.time,join,origin:{value:origin},lamps:{value:anchors},
      waves:{value:world.assets.ripples},veil:{value:world.assets.noise}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec2 surface;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        surface=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform float clock,join;
      uniform vec2 origin,lamps[3];
      uniform sampler2D waves,veil;
      varying vec2 surface;
      void main(){
        vec2 eye=cameraPosition.xz-origin;
        float reach=max(.01,length(eye));
        vec2 axis=eye/reach;
        vec2 offset=surface-origin;
        float lean=clamp(cameraPosition.y/length(vec2(reach,cameraPosition.y)),.21,1.);
        vec2 p=vec2(dot(offset,vec2(axis.y,-axis.x)),dot(offset,axis)*lean);
        vec2 drift=texture2D(waves,surface*vec2(.32,.112)+vec2(.037,-.017)*clock).rg-.5;
        vec2 wind=texture2D(waves,surface*vec2(1.18,.53)+vec2(-.104,.048)*clock+.036*drift).rg-.5;
        float glitter=wind.y+.64*drift.x;
        float wake=0.;
        for(int i=0;i<3;i++){
          vec2 delta=surface-lamps[i];
          float radius=length(delta)+.043*glitter;
          float crest=fract(.82*radius-.166*clock+.333*float(i));
          float arc=1.-smoothstep(.004,.044,abs(crest-.5));
          wake+=arc*smoothstep(.33,.54,radius)*(1.-smoothstep(.52,3.07,radius));
        }
        // Compress the length of the image in the view direction, like a
        // moon reflected by the long ripples. The broken rim stays on y=0.
        float calm=smoothstep(.46,.96,join);
        p+=vec2(.114*wind.y+.17*drift.x,.51*drift.y+.34*wind.x)*(2.-calm);
        float r=1.12*length(p);
        float lunar=1.-smoothstep(.86,1.068,r);
        float rim=exp(-15.*abs(r-.958));
        float glow=exp(-1.54*r*r);
        float shadow=texture2D(veil,.39*p+vec2(.24,.61)).r;
        float silk=texture2D(veil,vec2(.74,3.6)*p-vec2(.014,.021)*clock).r;
        float gleam=smoothstep(-.225,.214,glitter+.27*(silk-.53));
        float bright=(.34+.66*gleam)*(.82+.4*shadow);
        vec3 pearl=vec3(.716,.632,.48)*bright*lunar;
        vec3 gold=vec3(1.,.603,.21)*(.42*rim+.19*glow);
        vec3 rings=vec3(.199,.126,.053)*wake*gleam;
        gl_FragColor=vec4(rings+calm*(pearl+gold),join);
        #include <colorspace_fragment>
      }`
  })
  const moon=new T.Mesh(new T.PlaneGeometry(16,16),mat)
  moon.rotation.x=-Math.PI/2
  moon.position.set(cx,.012,pier.z+.07)
  moon.renderOrder=3
  world.scene.add(moon)
  const lightPearl=world.taohua?seaPearl(world):null
  world.ripplesAt=position=>{
    lightPearl?.(position)
    const {x,y,z}=position
    const d=Math.hypot(x-cx,z-cz,Math.max(0,y-5))
    join.value=1-T.MathUtils.smoothstep(d,7.45,14)
    moon.visible=join.value>0
  }
  world.ripplesAt({x:world.spawn[0],y:0,z:world.spawn[1]})
}

// The natural stone ball stays seated between the reefs. The player can
// wake the five-petal reflection from either shore or by flying low.
function seaPearl(world) {
  const [x,z]=pearl
  const uniforms={clock:world.time,wake:{value:0},grain:{value:world.assets.noise}}
  const stone=new T.Mesh(new T.SphereGeometry(.57,48,32),new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 axis,eye;
      void main(){
        axis=normal;
        vec4 pos=modelMatrix*vec4(position,1.);
        eye=cameraPosition-pos.xyz;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 axis,eye;
      uniform sampler2D grain;
      uniform float clock,wake;
      void main(){
        vec3 n=normalize(axis),v=normalize(eye);
        float sheen=1.-max(0.,dot(v,n));
        vec3 r=reflect(-v,n);
        vec2 p=n.xy+n.z*vec2(.51,.29);
        float layer=texture2D(grain,p*.58).r;
        float fleck=texture2D(grain,p*3.6+layer*.35).r;
        float veins=sin(12.*layer+fleck+3.*n.y);
        vec3 mineral=mix(vec3(.124,.271,.293),vec3(.786,.826,.864),.53+.45*n.y+.068*veins);
        vec3 nacre=mix(vec3(.591,.9,.85),vec3(1.,.746,.632),.48+.5*sin(6.*sheen+n.z+2.*n.y+.63*layer));
        float amber=.46+.085*sin(clock*1.13);
        vec3 color=mix(mineral,nacre,.16+.22*wake+.27*sheen)*(.64+.28*n.y);
        color+=vec3(1.,.58,.31)*wake*amber*pow(1.-sheen,2.)*(.74+.18*veins);
        color=mix(color,vec3(.095,.272,.263),.68*(1.-smoothstep(-.26,.067,n.y)));
        float glint=max(0.,dot(r,normalize(vec3(-.25,.87,-.42))));
        color+=vec3(1.,.92,.84)*(pow(glint,64.)*1.37+.277*pow(glint,9.));
        color+=vec3(1.,.77,.46)*(.17+.56*wake)*pow(sheen,3.);
        gl_FragColor=vec4(color*(.87+.23*fleck),1.);
        #include <colorspace_fragment>
      }`
  }))
  stone.position.set(x,.115,z)
  const tide=new T.Mesh(new T.PlaneGeometry(9,9),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock,wake;
      uniform sampler2D grain;
      varying vec2 p;
      void main(){
        float wave=texture2D(grain,p*.86+vec2(.028,-.056)*clock).r;
        float r=length(p)+.14*(wave-.48);
        float petal=.5+.5*cos(5.*atan(p.y,p.x)+.16*sin(clock*.41));
        float bud=.94+.72*wake+.13*sin(clock*1.16);
        float radius=bud*(.83+.31*sqrt(petal));
        float rim=exp(-22.*abs(r-radius));
        float thread=exp(-28.*abs(r-radius*.91));
        float glow=exp(-2.4*abs(r-radius));
        float crest=fract(.714*r-.202*clock);
        float ring=exp(-25.*abs(crest-.6))*(1.-smoothstep(2.,4.14,r));
        float glitter=smoothstep(.24,.73,wave);
        vec3 gold=vec3(1.,.687,.31)*(.24*rim+.105*thread+.071*glow+.116*ring);
        vec3 light=gold*(.24+1.16*glitter)+vec3(.36,.178,.041)*exp(-1.24*r);
        gl_FragColor=vec4(light,wake);
        #include <colorspace_fragment>
      }`
  }))
  tide.rotation.x=-Math.PI/2
  tide.position.set(x,.017,z)
  tide.renderOrder=3
  world.scene.add(stone,tide)
  return position=>{
    const d=Math.hypot(position.x-x,position.z-z,Math.max(0,position.y-3))
    uniforms.wake.value=1-T.MathUtils.smoothstep(d,6.86,12.72)
    tide.visible=uniforms.wake.value>0
    stone.visible=d<87
  }
}
