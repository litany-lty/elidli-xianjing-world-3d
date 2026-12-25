import * as T from 'three'
import {Water} from 'three/addons/objects/Water.js'
import {random} from '../game/materials.js'

const {PI,cos,sin}=Math
const transparent={transparent:true,depthWrite:false}
const glow={...transparent,blending:T.AdditiveBlending}
export function weather({scene,lake,time}){
  const rng=random(27318)
  const count=lake?14300:360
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
        petal=step(.955,p.x)*winter;
        float t=clock*(.42+.58*p.y);
        p.x+=.027*sin(t+position.z*42.)+.017*t;
        p.y+=(1.-2.*winter)*t*.086;
        p.z+=.01*cos(t*1.2+p.x*86.);
        vec3 field=vec3(34.,17.,34.);
        p=(fract(p-cameraPosition/field)-.5)*field+cameraPosition;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((22.+37.*position.x+92.*petal)/max(.2,-view.z),1.,23.);
        fade=smoothstep(.2,2.4,-view.z)*(1.-smoothstep(8.,17.,-view.z))*(.41+.59*position.y);
      }`,
    fragmentShader:`
      uniform float winter;
      varying float fade,petal;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.x+=q.y*petal*.36;
        q.y*=1.+1.1*petal;
        vec3 tint=mix(vec3(1.,.66,.23),vec3(1.),winter);
        float alpha=1.-smoothstep(.096,.48,length(q));
        gl_FragColor=vec4(mix(tint,vec3(1.,.38,.5),petal),alpha*fade);
        #include <colorspace_fragment>
      }`
  }))
  motes.frustumCulled=false
  motes.renderOrder=6
  scene.add(motes)
}

export function skyAndWater(world){
  const {lake,scene,assets,time}=world
  const sky=new T.Mesh(new T.SphereGeometry(335,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{
      sky:{value:assets.dome},lightBreak:{value:lake?assets.overcast:assets.dawn},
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
      uniform sampler2D sky,lightBreak;
      uniform float winter,clock;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float h=asin(dir.y);
        float a=atan(dir.x,-dir.z);
        vec2 uv=vec2(.388+a*.31831+.003*sin(.023*clock),min(.96,.31+1.26*h));
        vec3 high=texture2D(sky,uv).rgb;
        vec3 colour;
        if(winter>.5){
          float u=.269+(.53-a)*.77+.008*sin(.028*clock);
          float v=.318+2.95*h;
          vec3 cloud=texture2D(lightBreak,vec2(u,clamp(v,.336,1.25))).rgb;
          float lum=dot(cloud,vec3(.34,.54,.12));
          float sun=pow(max(0.,dot(dir,normalize(vec3(.51,.192,-.84)))),58.);
          colour=mix(vec3(.31,.324,.412),vec3(.84,.797,.831),min(1.,lum*1.32));
          colour+=vec3(.56,.382,.194)*sun*(.38+.71*lum);
          colour=mix(colour,vec3(.316,.379,.524)+high*.193,smoothstep(.172,.28,h));
          colour=mix(vec3(.575,.58,.698),colour,smoothstep(.047,.16,h));
        }else{
          vec3 source=normalize(vec3(-.663,.022,-.748));
          float halo=pow(max(0.,dot(dir,source)),14.);
          float horizon=1.-smoothstep(.001,.223,h);
          vec3 rose=mix(vec3(.183,.157,.235),vec3(.565,.354,.317),horizon);
          colour=rose+high*vec3(.24,.149,.174)+vec3(.415,.116,.024)*halo;
          colour=mix(colour,vec3(.32,.34,.511),smoothstep(.18,.68,h));
          // Reproject the small clear-sky atlas onto a fixed solar bearing.
          vec3 F=vec3(-.22524,-.15438,-.96199);
          vec3 R=vec3(.973666,0.,-.227978);
          vec3 U=cross(R,F);
          vec2 point=vec2(.5)+vec2(dot(dir,R),dot(dir,U))/max(.04,dot(dir,F))*vec2(.6965,1.23756);
          vec2 tile=(point-vec2(0.,1.))*vec2(1672.,941.)/vec2(640.,320.)+vec2(0.,1.);
          vec3 fire=texture2D(lightBreak,clamp(tile,.002,.998)).rgb;
          float margin=min(min(tile.x+.068,1.-tile.x),min(tile.y,1.13-tile.y));
          float k=smoothstep(0.,.163,margin)*smoothstep(.45,.67,dot(dir,F));
          colour=mix(colour,fire,k);
          colour+=vec3(.38,.166,.043)*pow(max(0.,dot(dir,source)),968.);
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
}

function reflection({scene,assets,owned,time}){
  const lakePlane=new Water(new T.PlaneGeometry(618,618),{
    textureWidth:1152,textureHeight:648,waterNormals:assets.ripples,
    sunDirection:new T.Vector3(.52,.215,-.83).normalize(),
    sunColor:0xffeed9,waterColor:0x1c4140,distortionScale:.201,fog:false
  })
  const mat=lakePlane.material
  owned.add(mat.uniforms.mirrorSampler.value.renderTarget)
  mat.uniforms.size.value=4.9
  mat.fragmentShader=mat.fragmentShader
    .replace('worldPosition.xz * size','worldPosition.xz * vec2(.42,2.03) * size')
    .replace('vec3 outgoingLight = albedo;',`
      float light=pow(max(dot(eyeDirection,normalize(vec3(-.52,.176,.832))),0.),73.);
      float nearRim=pow(1.-max(.0,eyeDirection.y),4.57);
      vec3 jade=waterColor*(.54+.37*noise.y);
      vec3 outgoingLight=mix(jade,reflectionSample*vec3(.823,.912,.945),.133+.877*nearRim);
      float ring=abs(sin(24.*worldPosition.z+noise.x*4.9+time*.85));
      float glint=smoothstep(.2,.47,noise.y)*smoothstep(.935,1.,ring);
      outgoingLight+=vec3(1.,.854,.663)*(.062*glint+light*(.078+glint));
      outgoingLight+=min(specularLight,vec3(.67))*.107;
      outgoingLight=mix(outgoingLight,vec3(.51,.524,.631),smoothstep(42.,91.,distance));
    `)
  lakePlane.rotation.x=-PI/2
  const reflect=lakePlane.onBeforeRender
  const last=new T.Matrix4()
  let at=-10
  lakePlane.onBeforeRender=function(renderer,scene,camera){
    mat.uniforms.time.value=time.value*.32
    // Reflections follow camera motion immediately. At rest, animate the ripples between refreshes.
    if(last.equals(camera.matrixWorld)&&time.value-at<.13)return
    reflect.call(this,renderer,scene,camera)
    last.copy(camera.matrixWorld)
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
    const a=i*2.4,d=89+105*rng()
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
function cloudGate({scene,assets,time}){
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
  veil.position.set(-13.17,10.1,-30.4)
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
      void main(){
        vec2 p=vec2((coord.x-.5)*9.29,coord.y*5.24-.16);
        float r=length(p);
        if(r>4.33)discard;
        float f=texture2D(noise,p*.105+clock*vec2(-.012,.008)).r;
        vec2 uv=vec2(.5+p.x*.117,.076+p.y*.16);
        uv+=.006*(f-.5);
        vec3 peak=texture2D(horizon,uv).rgb;
        float air=.188+.59*(1.-smoothstep(.0,1.69,p.y));
        vec3 pearl=mix(peak,vec3(.724,.708,.796),air);
        float fringe=exp(-abs(r-4.156+.063*f)*18.);
        gl_FragColor=vec4(pearl+vec3(.22,.15,.09)*fringe*f,1.-smoothstep(4.17,4.34,r));
        #include <colorspace_fragment>
      }`
  }))
  veil.position.set(0,2.46,-1.5)
  veil.renderOrder=4
  scene.add(veil)
  const lampCloud=new T.BufferGeometry()
  lampCloud.setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
  const pool=new T.Points(lampCloud,new T.PointsMaterial({
    ...glow,map:assets.soft,size:5.4,color:0xff8d39,opacity:.88
  }))
  pool.position.z=.32
  pool.renderOrder=5
  scene.add(pool)
}

