import * as T from 'three'
import {random} from '../game/materials.js'
import {detail as surfaceDetail,pineCutout} from './pigment.js'
import {moonLamps} from './west-ground.js'

const breeze=`
  float phase=westTime*1.54+uv.y+vSite.z*.67+vSite.x*.42;
  vec3 bend=vec3(.128*sin(phase)+.047*cos(2.17*phase),.015*sin(phase*1.7),.065*sin(phase-.71));
  transformed+=bend*uv.x/length(modelMatrix[0].xyz);
  vSite+=bend*uv.x;`

const flagstone=`
  vec2 spot=vSite.xz;
  float rough=texture2D(heightField,spot*.58).r;
  float pool=texture2D(flecks,spot*.18).r;
  float patina=texture2D(mineral,spot*.71).g;
  float wet=smoothstep(.38,.694,.49*pool+.38*rough+.92*patina);
  vec3 eye=normalize(cameraPosition-vSite);
  float fleck=texture2D(heightField,spot*2.57).r;
  float grit=texture2D(flecks,spot*4.15).r;
  vec3 broken=normalize(vec3(1.46*(rough-.5)+.35*(grit-.5),1.,.81*(fleck-.5)));
  vec3 rockNormal=inverseTransformDirection(normal,viewMatrix);
  vec3 reflection=reflect(-eye,normalize(mix(rockNormal,broken,.46)));
  float glint=max(0.,dot(reflection,sunset));
  float sky=smoothstep(.04,.23,reflection.y)*(1.-smoothstep(.33,.66,reflection.y));
  float breaks=smoothstep(.47,.758,.7*grit+patina*6.+rough*.27);
  float amber=pow(max(0.,dot(normalize(reflection.xz),normalize(sunset.xz))),9.);
  outgoingLight*=mix(.84,.48,wet)*(.12+.74*rough+15.5*patina)*(.29+1.34*grit);
  outgoingLight+=vec3(.069,.084,.116)*wet*(.23+rough)*(1.-max(0.,eye.y));
  float channel=smoothstep(.11,.7,pool-.21*grit);
  outgoingLight+=vec3(.69,.367,.144)*sky*amber*(.041+wet)*breaks*channel;
  outgoingLight+=vec3(1.,.54,.21)*wet*(.23*pow(glint,36.)+2.37*pow(glint,182.))*(.1+fleck)*(.13+grit);
`

export function westMaterial(part,assets,time){
  const {name,peak}=part
  const mat=new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,color:new T.Color(peak,peak,peak),fog:false
  })
  if(name==='grove'){
    mat.map=assets.pine
    mat.alphaTest=.32
    mat.alphaToCoverage=true
  }
  const blowing=name==='leaf'||name==='pink'
  const wood=name==='trunk'||name==='timber'
  const uneven=wood||['stones','pavers','bridge','quay'].includes(name)
  const relief=uneven?`
    vec3 axisWeight=pow(abs(inverseTransformDirection(normal,viewMatrix)),vec3(4.));
    axisWeight/=max(.001,dot(axisWeight,vec3(1.)));
    vec3 grid=vSite*${wood?'vec3(1.36,.69,1.36)':'vec3(.68,.79,.68)'};
    float pits=tri(heightField,grid,axisWeight).r;
    float flecksInStone=tri(mineral,grid,axisWeight).r;
    normal=roughen(normal,${wood?'.045':'.025'}*(flecksInStone+pits));
  `:''
  let finish=''
  if(name==='pavers')finish=flagstone
  if(name==='wick')finish='outgoingLight=diffuseColor.rgb*vec3(5.,4.1,3.8)+vec3(.26,.09,.018);'
  if(wood || ['quay','meadow','bridge','roof','stones','plaster'].includes(name)){
    finish=`
      vec3 axis=abs(inverseTransformDirection(normal,viewMatrix));
      vec2 spot=axis.y>max(axis.x,axis.z)?vSite.xz:vec2(axis.x>axis.z?vSite.z:vSite.x,vSite.y);
      float grain=texture2D(mineral,spot*${wood?'vec2(1.25,.52)':'vec2(.39)'}).g;
      float crack=texture2D(heightField,spot*1.54).r;
      outgoingLight*=${wood?'.45+1.06*grain+.54*crack':'.35+13.3*grain+.67*crack'};
    `
  }
  if(name==='trunk'){
    finish+=`
      float bark=texture2D(mineral,spot*vec2(3.4,1.47)).r;
      outgoingLight*=clamp(.02+2.81*bark+.31*crack,.31,2.3);
    `
  }
  if(blowing||name==='herbs'||name==='grove'){
    finish=`
      float edge=1.-abs(normal.z);
      outgoingLight+=diffuseColor.rgb*(.055+.28*edge+.07*sunward)*vec3(1.,.81,.51);
    `
  }
  if(name==='pink'){
    // UV.x also distinguishes the centre and rim of the cupped petals.
    finish+=`
      float cup=smoothstep(.028,.037,flower);
      float dust=1.-smoothstep(.026,.139,abs(cup-.173));
      outgoingLight*=.68+.39*cup;
      outgoingLight+=vec3(.89,.496,.142)*dust*(1.-smoothstep(3.,12.,dist));
    `
  }
  mat.customProgramCacheKey=()=>name
  mat.onBeforeCompile=shader=>{
    const texture=name==='trunk'?assets.rind:wood?assets.wood:assets.stone
    Object.assign(shader.uniforms,{westTime:time,mineral:{value:texture},heightField:{value:assets.grain},flecks:{value:assets.noise}})
    shader.vertexShader=`
      varying vec3 vSite;
      varying float flower;
      uniform float westTime;
      ${shader.vertexShader}
    `.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      flower=uv.x;
      vSite=(modelMatrix*vec4(transformed,1.)).xyz;
      ${blowing?breeze:''}
    `)
    if(name==='grove')shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',pineCutout)
    shader.fragmentShader=`
      varying vec3 vSite;
      varying float flower;
      ${shader.fragmentShader}
    `.replace('void main() {',surfaceDetail+'void main() {')
      .replace('#include <normal_fragment_maps>',relief)
      .replace('#include <opaque_fragment>',`
      vec3 sunset=normalize(vec3(-.376,.108,-.921));
      vec3 delta=vSite-cameraPosition;
      float dist=length(delta);
      float sunward=pow(max(0.,dot(normalize(delta),sunset)),12.);
      ${finish}
      float fog=1.-exp(-.00265*max(0.,dist-12.));
      float bank=exp(-max(0.,vSite.y)*.29)*smoothstep(30.,164.,dist);
      float gap=exp(-.094*max(0.,vSite.y));
      vec3 haze=mix(vec3(.34,.362,.427),vec3(.642,.402,.289),sunward);
      outgoingLight=mix(outgoingLight,haze,fog*(.58+.28*gap));
      outgoingLight+=vec3(.109,.106,.09)*bank*(.8+sunward);
      #include <opaque_fragment>
    `)
  }
  return mat
}

// Project just the opening in the clouds. Trees, hills, boats and their
// reflections stay in world space when the player turns or takes flight.
function eveningSky({scene,assets,time}){
  const sky=new T.Mesh(new T.SphereGeometry(1,52,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{paint:{value:assets.evening},mist:{value:assets.noise},clock:time},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform float clock;
      uniform sampler2D paint,mist;
      void main(){
        vec3 d=normalize(ray);
        float a=atan(d.x,-d.z)+.3876;
        float dx=atan(sin(a),cos(a));
        float h=max(d.y,0.);
        vec2 field=d.xz/(.21+max(-.094,d.y));
        float n=texture2D(mist,.34*field+.0015*clock).r;
        float fleck=texture2D(mist,field*1.89+n*.096).r;
        float w=n*.72+fleck*.28;
        float light=exp(-3.55*dx*dx);
        vec3 rim=mix(vec3(.88,.601,.447),vec3(1.27,.752,.382),light);
        vec3 c=mix(rim,vec3(.281,.318,.391),smoothstep(.0,.57,h));
        c+=smoothstep(.42,.78,w)*vec3(.36,.254,.182);
        c*=.76+.39*w;
        vec2 uv=vec2(.466+.77*sin(dx),.5-1.37*d.y);
        uv+=.007*vec2(sin(.049*clock)*(.45+n),w-.55);
        float left=mix(.213,.321,smoothstep(.16,.237,uv.y));
        float mask=1.-smoothstep(.29,.52,abs(dx));
        if(uv.x<left){
          float span=left-uv.x;
          uv.x=left+.129*sin(span*7.);
          uv.y+=min(.071,span)*(.57*(fleck-.57)+.27);
        }
        if(uv.x>.514){
          float span=uv.x-.514;
          uv.x=.514-.145*sin(span*7.);
          uv.y+=min(.083,span)*(.54*(n-.54)+.33);
        }
        mask*=smoothstep(.002,.055,uv.y)*(1.-smoothstep(.354,.397,uv.y));
        if(abs(dx)<.55 && mask>.001){
          vec3 cloud=texture2D(paint,vec2(uv.x,1.-uv.y)).rgb;
          c=mix(c,cloud*(.77+smoothstep(.58,1.,cloud.r)*.48),mask);
        }
        float sun=distance(d,normalize(vec3(-.376,.108,-.921)));
        c+=vec3(1.,.602,.245)*(.32*exp(-11.*sun)+.58*exp(-47.*sun)+4.*(1.-smoothstep(.007,.012,sun)));
        c=mix(vec3(.69,.527,.41),c,smoothstep(-.13,.033,d.y));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=500
  scene.add(sky)
}

function lights({scene,owned,assets,lamps}){
  const glow=new T.SpriteMaterial({
    map:assets.soft,color:0xff9831,depthWrite:false,transparent:true,opacity:.53,blending:T.AdditiveBlending
  })
  owned.add(glow)
  for(const point of [...lamps,...moonLamps]){
    const lamp=new T.Sprite(glow)
    lamp.position.fromArray(point)
    const diameter=point[1]<1?3.94:1.78
    lamp.scale.set(diameter,diameter,1)
    scene.add(lamp)
  }
}

// Three pools of light lift off the lake and share one rim on approach.
// Use the traveller's position for both the main view and its reflection.
function lunarPassage(world){
  const [gx,gy,gz]=world.gate
  const surface=new T.PlaneGeometry(2.38,2.38)
  const join={value:0}
  const vertexShader=`
    varying vec2 xy;
    void main(){
      xy=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  // The far shore is a small view of the real Taihu build. The second
  // 3D scene is only prepared once the traveller reaches the threshold.
  const windowMaterial=new T.ShaderMaterial({
    uniforms:{clock:world.time,join,horizon:{value:world.assets.horizon}},
    vertexShader,transparent:true,depthWrite:false,side:T.DoubleSide,
    fragmentShader:`
      uniform sampler2D horizon;
      uniform float clock,join;
      varying vec2 xy;
      void main(){
        float r=length(xy);
        float ink=smoothstep(.65,.98,join)*(1.-smoothstep(.661,.896,r));
        if(ink<.002)discard;
        vec2 p=.5+.526*xy;
        p.y+=.005*sin(clock*2.1+p.x*18.)+.036*(1.-join)*cos(29.*r-clock);
        p.x+=.016*sin(clock*.26)+.006*sin(clock+46.*p.y)*(1.-smoothstep(.2,.6,p.y));
        vec3 winter=texture2D(horizon,p).rgb*vec3(.91,1.07,1.21);
        vec2 flake=xy*19.+vec2(.17*clock,.75*clock);
        vec2 cell=floor(flake);
        float dice=fract(sin(dot(cell,vec2(45.7,71.9)))*853.37);
        vec2 centre=.52+.32*sin(vec2(34.,231.)*dice);
        float fall=1.-smoothstep(.018,.085,length(fract(flake)-centre));
        winter+=vec3(.91,.94,1.)*(.036+.67*fall*dice);
        gl_FragColor=vec4(winter,.92*ink);
        #include <colorspace_fragment>
      }`
  })
  windowMaterial.forceSinglePass=true
  const sceneInMoon=new T.Mesh(surface,windowMaterial)
  sceneInMoon.position.set(gx,gy,gz)
  sceneInMoon.scale.setScalar(2.55)
  sceneInMoon.renderOrder=-1
  world.scene.add(sceneInMoon)
  const rings=moonLamps.map(([x,,z],i)=>{
    const material=new T.ShaderMaterial({
      uniforms:{clock:world.time,join,phase:{value:2*Math.PI*i/3}},
      transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
      vertexShader,
      fragmentShader:`
        uniform float clock,phase,join;
        varying vec2 xy;
        void main(){
          float a=atan(xy.y,xy.x);
          float sway=.013*sin(5.*a+phase+clock)+.008*sin(19.*a-1.3*clock);
          float r=length(xy);
          float edge=abs(r-.9-(1.-.86*join)*sway);
          float crest=.58+.42*cos(a+clock*.33+phase);
          float ring=.17*exp(-edge*12.)+(.42+crest)*exp(-edge*163.);
          float arc=pow(max(0.,cos(3.*a+phase-clock*.63)),12.)*exp(-edge*43.);
          vec3 light=vec3(1.,.69,.305)*(ring+arc);
          light+=vec3(.61,.87,1.)*join*(.045+.193*pow(r,4.))*(1.-smoothstep(.842,.91,r));
          gl_FragColor=vec4(light,1.-.39*join);
          #include <colorspace_fragment>
        }`
    })
    material.forceSinglePass=true
    const ring=new T.Mesh(surface,material)
    world.scene.add(ring)
    return {ring,x,z}
  })
  world.animateGate=p=>{
    const d=Math.hypot(p.x-gx,p.z-gz,Math.max(0,p.y-gy-2))
    const mix=join.value=1-T.MathUtils.smoothstep(d,6.5,20)
    const yaw=Math.atan2(p.x-gx,p.z-gz)
    sceneInMoon.rotation.y=yaw
    sceneInMoon.visible=mix>.65
    for(const {ring,x,z} of rings){
      ring.rotation.set(-Math.PI*.5*(1-mix),yaw,0,'YXZ')
      ring.scale.setScalar(1.25+mix*1.3)
      ring.position.set(x+mix*(gx-x),.053+mix*(gy-.053),z+mix*(gz-z))
    }
  }
  world.animateGate({x:world.spawn[0],y:0,z:world.spawn[1]})
}

function petals({scene,time}){
  const rand=random(730)
  const positions=[]
  for(let i=0;i<525;i++)positions.push(rand()*14+10,rand()*7,-32-rand()*29)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const falling=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{clock:time},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      varying float turn,opacity;
      void main(){
        float a=position.z*3.+clock*1.51;
        vec3 p=position;
        p.y=mod(position.y-.45*clock,7.)+.18*sin(a);
        p.x=10.+mod(p.x-10.-clock*.47+.21*cos(a),14.);
        p.z+=.54*sin(a*.61);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        opacity=.84*smoothstep(0.,1.,p.y)*(1.-smoothstep(4.6,6.9,p.y));
        turn=a;
        gl_PointSize=clamp(28./-mv.z,1.,18.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float turn,opacity;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float s=sin(turn),c=cos(turn);
        q=mat2(c,-s,s,c)*q;
        q.x*=1.33+abs(c);
        gl_FragColor=vec4(1.,.347,.243,opacity*(1.-smoothstep(.25,.49,length(q))));
        #include <colorspace_fragment>
      }`
  }))
  scene.add(falling)
}

export function westSky(world){
  eveningSky(world)
  lights(world)
  lunarPassage(world)
  petals(world)
}
