import * as T from 'three'
import {Water} from 'three/addons/objects/Water.js'
import {random} from '../game/materials.js'

const {PI,cos,sin}=Math
const transparent={transparent:true,depthWrite:false}
const glow={...transparent,blending:T.AdditiveBlending}
export function skyAndWater(world){
  const {lake,scene,assets,time}=world
  const sky=new T.Mesh(new T.SphereGeometry(340,56,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{paint:{value:assets.dome},winter:{value:lake?1:0},clock:time},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      uniform sampler2D paint;
      uniform float winter,clock;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float h=asin(dir.y);
        float a=atan(dir.x,-dir.z);
        vec2 p=vec2(.35+a/3.14159,.142+.878*h-.045*(1.-winter));
        float rear=smoothstep(1.42,2.88,abs(a));
        vec3 color=texture2D(paint,vec2(p.x+.005*sin(clock*.02),max(p.y,.078))).rgb;
        float warmth=pow(max(0.,dot(dir,normalize(vec3(-.063,.162,-1.)))),24.);
        vec3 mist=mix(vec3(.615,.64,.74),vec3(.68,.765,.88),winter);
        color=mix(color,vec3(.28,.47,.71),smoothstep(.38,1.24,h));
        color=mix(color,mist,rear*.55+.28*winter);
        color=mix(color,color*vec3(.78,.91,1.12),winter);
        color=mix(mist,color,smoothstep(-.11,.072,h));
        color+=vec3(.59,.31,.116)*warmth*(1.-.63*winter);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=500
  scene.add(sky)
  if(!lake){
    cloudSea(world)
    return
  }
  const lakePlane=new Water(new T.PlaneGeometry(540,540),{
    textureWidth:1152,textureHeight:648,waterNormals:assets.ripples,
    sunDirection:new T.Vector3(-.25,.49,-1).normalize(),
    sunColor:0xffeed9,waterColor:0x396d7c,distortionScale:.69,fog:true
  })
  const mat=lakePlane.material
  world.owned.add(mat.uniforms.mirrorSampler.value.renderTarget)
  mat.uniforms.size.value=4.9
  mat.fragmentShader=mat.fragmentShader
    .replace('float rf0 = 0.3;', 'float rf0 = 0.47;')
    .replace('vec3( 0.1 ) + reflectionSample * 0.9','vec3(.006,.026,.034) + reflectionSample * vec3(.81,.88,.92)')
    .replace('vec3 outgoingLight = albedo;',`
      float line=abs(sin(10.8*worldPosition.z+noise.x*1.9+time*.65));
      float light=pow(max(dot(eyeDirection,normalize(vec3(.23,.142,1.))),0.),58.);
      vec3 outgoingLight=albedo+light*vec3(.42,.24,.15)*smoothstep(.986,1.,line)*.44;
    `)
  lakePlane.rotation.x=-PI/2
  const reflect=lakePlane.onBeforeRender
  const last=new T.Matrix4()
  let at=-10
  lakePlane.onBeforeRender=function(renderer,scene,camera){
    mat.uniforms.time.value=time.value*.38
    // The ripples animate every frame. A stationary reflection needs fewer updates.
    if(last.equals(camera.matrixWorld) && time.value-at<.083)return
    reflect.call(this,renderer,scene,camera)
    last.copy(camera.matrixWorld)
    at=time.value
  }
  scene.add(lakePlane)
}

function cloudSea({scene,time,assets}){
  const rng=random(416)
  const sea=new T.Mesh(new T.PlaneGeometry(610,610),new T.ShaderMaterial({
    uniforms:{noise:{value:assets.noise},clock:time},
    vertexShader:`
      varying vec2 location;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        location=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 location;
      uniform sampler2D noise;
      uniform float clock;
      void main(){
        vec2 at=location*.009+clock*vec2(.00069,.00022);
        float f=texture2D(noise,at).r;
        f=mix(f,texture2D(noise,at*2.3+f*.064).r,.38);
        float sun=exp(-abs(at.x+.02)*7.);
        vec3 col=mix(vec3(.29,.35,.46),vec3(.92,.83,.72),f);
        gl_FragColor=vec4(col+sun*vec3(.12,.057,.01),1.);
        #include <colorspace_fragment>
      }`
  }))
  sea.position.y=-15
  sea.rotation.x=-PI/2
  scene.add(sea)
  const clouds=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    ...transparent,
    uniforms:{mist:{value:assets.cloud},clock:time},
    vertexShader:`
      uniform float clock;
      varying vec2 coord;
      varying float light;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        float phase=instanceMatrix[2].z;
        float rising=step(20.,phase);
        center.x+=sin(clock*.069+phase)*2.61;
        center.y+=sin(clock*.15+phase)*.67;
        center.y+=rising*mod(clock*.64+phase,16.);
        vec4 p=viewMatrix*vec4(center,1.);
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        coord=uv;
        if(fract(phase)>.5)coord.x=1.-coord.x;
        light=mix(.87,1.,smoothstep(9.,84.,-p.z));
        if(rising>.5)light*=1.-smoothstep(-5.,6.,center.y);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D mist;
      varying vec2 coord;
      varying float light;
      void main(){
        vec4 c=texture2D(mist,coord);
        float a=c.a*smoothstep(0.,.43,coord.y)*light;
        if(a<.018)discard;
        vec3 tone=mix(vec3(.393,.46,.58),vec3(1.,.89,.78),c.r+.17*coord.y);
        gl_FragColor=vec4(tone,a*.86);
        #include <colorspace_fragment>
      }`
  }),65)
  clouds.frustumCulled=false
  for(let i=0;i<65;i++){
    const a=i*2.4
    const up=i>=57,d=175*(1-i/68)+9
    const m=new T.Matrix4().makeScale(33+rng()*54,11+rng()*18,rng()*13+(up?20:1))
    m.setPosition(up?-4+rng()*11:cos(a)*d,up?-15:-6+rng()*8,up?-17+rng()*7:sin(a)*d)
    clouds.setMatrixAt(i,m)
  }
  clouds.renderOrder=2
  scene.add(clouds)
}

export function portal(world){
  const {scene,lake,gate,radius,time,assets,lamps}=world
  const veil=new T.Mesh(new T.PlaneGeometry(radius*2.6,radius*2.6),new T.ShaderMaterial({
    ...transparent,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:time,noise:{value:assets.noise},winter:{value:lake?1:0},horizon:{value:assets.horizon}},
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=(uv-.5)*2.6;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noise,horizon;
      uniform float clock,winter;
      varying vec2 vUv;
      void main(){
        vec2 u=vUv;
        float r=length(u);
        float a=atan(u.y,u.x);
        float t=clock*.47;
        float arc=sin(3.*a-t);
        float n=texture2D(noise,u*.25-t*.053).r;
        float d=abs(r-.94-.02*arc*n);
        float edge=exp(-d*150.)*.68+exp(-d*36.)*.27+exp(-d*9.)*.21;
        float silk=.52+.48*sin(a*9.+t*4.+11.*r+n*7.);
        float curl=exp(-abs(r-.88-.04*sin(t*2.-a*3.)-.051*n)*215.);
        float spiral=exp(-abs(r-.75-.126*sin(t-a*2.5)-.045*n)*176.);
        float mist=(1.-smoothstep(.03,1.,r))*(.033+n*.13)*(.91+.09*sin(t*4.));
        float radiance=(edge*(.52+.32*arc)+curl*.68*silk+spiral*silk*.49+mist)*(.89+.11*sin(t));
        vec2 view=vec2(.5,u.y*.46+.5);
        view.x+=u.x*.46+.018*(n-.5);
        view.y=mix(view.y,.17+.77*u.y+.014*n,winter);
        vec3 beyond=texture2D(horizon,clamp(view,.003,.997)).rgb;
        float interior=1.-smoothstep(.69,.98,r);
        float light=min(1.,radiance*1.71);
        vec3 mixed=mix(beyond,vec3(1.,.72,.38),light);
        gl_FragColor=vec4(mixed+vec3(1.,.56,.24)*light,max(light,interior*.94));
        #include <colorspace_fragment>
      }`
  }))
  veil.position.fromArray(gate)
  veil.renderOrder=4
  scene.add(veil)
  const seed=random(959)
  const dots=[]
  for(let i=0;i<218;i++){
    const a=seed()*PI*2
    const r=(.64+.48*seed())*radius
    dots.push(r*cos(a),r*sin(a),(seed()-.5)*.48)
  }
  const dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.Float32BufferAttribute(dots,3))
  const orbit=new T.Points(dust,new T.PointsMaterial({...glow,color:0xffd782,map:assets.soft,size:lake?.15:.092}))
  orbit.position.copy(veil.position)
  orbit.renderOrder=5
  scene.add(orbit)
  world.orbit=orbit
  if(lamps.length){
    const box=new T.InstancedMesh(new T.BoxGeometry(.316,.402,.316),new T.MeshBasicMaterial({color:0xffdeb0}),lamps.length)
    lamps.forEach((p,i)=>box.setMatrixAt(i,new T.Matrix4().makeTranslation(...p)))
    scene.add(box)
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
    scene.add(new T.Points(g,new T.PointsMaterial({...glow,map:assets.soft,size:2.22,color:0xff9b37,opacity:.72})))
  }
}

export function weather({scene,lake,time}){
  const rng=random(27318)
  const count=lake?3100:1024
  const coords=Float32Array.from({length:3*count},rng)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(coords,3))
  const motes=new T.Points(g,new T.ShaderMaterial({
    ...transparent,
    uniforms:{clock:time,winter:{value:lake?1:0}},
    vertexShader:`
      uniform float clock,winter;
      varying float fade;
      varying float petal;
      void main(){
        vec3 p=position;
        petal=step(.89,p.x)*winter;
        float t=clock*(.42+.58*p.y);
        p.x+=.027*sin(t+position.z*42.)+.017*t;
        p.y+=(1.-2.*winter)*t*.086;
        p.z+=.01*cos(t*1.2+p.x*86.);
        vec3 field=vec3(34.,17.,34.);
        p=(fract(p-cameraPosition/field)-.5)*field+cameraPosition;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((21.+35.*position.x+48.*petal)/max(.2,-view.z),1.,23.);
        fade=smoothstep(.2,2.4,-view.z)*(1.-smoothstep(8.,17.,-view.z))*(.37+.49*position.y);
      }`,
    fragmentShader:`
      uniform float winter;
      varying float fade,petal;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.x+=q.y*petal*.53;
        q.y*=1.+1.1*petal;
        vec3 tint=mix(vec3(1.,.66,.23),vec3(1.),winter);
        float alpha=1.-smoothstep(.13,.48,length(q));
        gl_FragColor=vec4(mix(tint,vec3(1.,.38,.5),petal),alpha*fade);
        #include <colorspace_fragment>
      }`
  }))
  motes.frustumCulled=false
  motes.renderOrder=6
  scene.add(motes)
}
