import * as T from 'three'

import {pier} from './extension-ground.js'

export const moonPool=[pier.end+6.13,pier.z-1.2]
// Set the lanterns just off the landing. Their spacing opens towards
// the viewer on the pier, clear of the pagoda's reflection from the bridge.
export const lanternScale=.69
const aperture=.739*lanternScale
export const moonLamps=[
  [pier.end+4.1,aperture,pier.z-3.92],
  [pier.end+6.22,aperture,pier.z-.23],
  [pier.end+2.71,aperture,pier.z-1.48]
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

// The moon lives in this stretch of water. Its reflection and the glints
// in the three apertures follow the same clock as the rest of the lake.
export function moonShimmer(world){
  lampGlow(world)
  const [cx,cz]=moonPool
  const moonZ=pier.z+1.12
  const join={value:0}
  const disc=new T.PlaneGeometry(2.4,2.4)
  const ripples=moonLamps.map(([x,,z],i)=>{
    const mat=new T.ShaderMaterial({
      uniforms:{clock:world.time,join,phase:{value:2*Math.PI*i/3},veil:{value:world.assets.noise}},
      transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
      vertexShader:`
        varying vec2 p;
        void main(){
          p=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float clock,phase,join;
        uniform sampler2D veil;
        varying vec2 p;
        void main(){
          float a=atan(p.y,p.x);
          float r=length(p);
          float sway=.012*sin(5.*a+phase+clock)+.007*sin(19.*a-1.3*clock);
          float edge=abs(r-.9-(1.-.86*join)*sway);
          float crest=.5+.5*cos(a+clock*.33+phase);
          float ring=(.038+.18*crest)*exp(-edge*66.);
          float arc=pow(max(0.,cos(3.*a+phase-clock*.63)),12.)*exp(-edge*31.);
          // The ripples meet before the rim brightens. Their three equal
          // contributions give one continuous, pixel-filtered gold edge.
          float lunar=smoothstep(.74,.97,join);
          float margin=r-.9;
          float aa=clamp(.62*fwidth(r),.002,.042);
          float disc=1.-smoothstep(-aa,aa,margin);
          float rim=1.-smoothstep(.009-aa,.009+aa,abs(margin));
          float glow=exp(-abs(margin)*11.)*(1.-smoothstep(.19,.29,margin));
          float stone=texture2D(veil,.39*p+vec2(.24,.61)).r;
          float grain=texture2D(veil,1.23*p+.15*stone).r;
          float veilLight=texture2D(veil,vec2(.24,.81)*p+vec2(.009*clock,.3)).r;
          float shade=smoothstep(.37,.68,.58*stone+.29*grain+.13*veilLight);
          vec3 pearl=mix(vec3(.68,.592,.429),vec3(.351,.309,.246),shade);
          pearl*=1.+.09*p.y+.13*(grain-.5);
          vec3 gold=vec3(1.,.51,.128)*(.174*glow+1.14*rim);
          vec3 ripple=vec3(1.,.764,.46)*.36*(ring+.21*arc);
          gl_FragColor=vec4(mix(ripple,pearl*disc+gold,lunar),1./3.);
          #include <colorspace_fragment>
        }`
    })
    mat.forceSinglePass=true
    const ring=new T.Mesh(disc,mat)
    world.scene.add(ring)
    return {ring,x,z}
  })
  world.ripplesAt=({x:eyeX,y:height,z:eyeZ})=>{
    const dx=eyeX-cx,dz=eyeZ-cz
    const d=Math.hypot(dx,dz,Math.max(0,height-5))
    const mix=1-T.MathUtils.smoothstep(d,6.45,14)
    if(join.value===0 && !mix)return
    join.value=mix
    const gather=T.MathUtils.smoothstep(mix,0,.8)
    const yaw=Math.atan2(dx,eyeZ-moonZ)
    for(const {ring,x,z} of ripples){
      ring.rotation.set(-Math.PI*.5*(1-gather),yaw,0,'YXZ')
      ring.scale.setScalar(.78+.18*gather)
      ring.position.set(x+gather*(cx-x),.027+gather*1.18,z+gather*(moonZ-z))
    }
  }
  join.value=-1
  world.ripplesAt({x:world.spawn[0],y:0,z:world.spawn[1]})
}
