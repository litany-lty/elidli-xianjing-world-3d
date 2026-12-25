import * as T from 'three'

import {pier} from './extension-ground.js'

export const moonPool=[pier.end+6.13,pier.z-1.2]
// The three real stone heads form an open triangle across the inlet.
export const moonLamps=[
  [pier.end+2.23,.739,pier.z-5.25],
  [3.65,.739,pier.z-5.75],
  [10.71,.739,pier.z-1.72]
]

// The three stone lanterns and the windows, posts and bows share one draw.
// Each halo is projected in camera space for the normal and reflected views.
function lampGlow({inletLamps,scene,time}){
  const g=new T.BufferGeometry()
  const lamps=[...inletLamps,...moonLamps]
  g.setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
  g.setAttribute('diameter',new T.Float32BufferAttribute(lamps.map(([,y],i)=>
    i>=inletLamps.length?2.87:y>8?2.13:1.69),1))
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
        float a=.251*exp(-d*29.)+.48*exp(-d*171.);
        gl_FragColor=vec4(1.,.48,.12,light*a);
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
          float ring=.14*exp(-edge*12.)+(.25+.65*crest)*exp(-edge*141.);
          float arc=pow(max(0.,cos(3.*a+phase-clock*.63)),12.)*exp(-edge*46.);
          float slowDrift=.004*clock;
          float mist=texture2D(veil,.39*p+slowDrift).r;
          float haze=texture2D(veil,p*1.38+.185*mist-slowDrift).r;
          float mottling=smoothstep(.46,.82,mist*.74+.26*haze);
          vec3 light=vec3(1.,.656,.26)*(ring+arc);
          float lunar=smoothstep(.69,1.,join)*(1.-smoothstep(.835,.91,r));
          light+=vec3(.96,.851,.705)*lunar*(.082+.184*mottling+.21*pow(r,3.));
          gl_FragColor=vec4(light,.77-.26*join);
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
    const yaw=Math.atan2(dx,dz)
    for(const {ring,x,z} of ripples){
      ring.rotation.set(-Math.PI*.5*(1-mix),yaw,0,'YXZ')
      ring.scale.setScalar(1.24+.18*mix)
      ring.position.set(x+mix*(cx-x),.047+mix*3.39,z+mix*(cz-z))
    }
  }
  join.value=-1
  world.ripplesAt({x:world.spawn[0],y:0,z:world.spawn[1]})
}
