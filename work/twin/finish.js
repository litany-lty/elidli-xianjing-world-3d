import * as T from 'three'
import {contactLight,shoeLight} from './contact-light.js'
import {incidentField,lakeAirLight} from './lake-light-field.js'
import {cloudSheet} from './lake-wind.js'
import {skyLight} from './firmament.js'
import {skyUniforms} from './daylight.js'
import {cloudNoise,cloudFragment,winterSun} from './air.js'

const quadVertex=`
  varying vec2 st;
  varying vec3 worldRay;
  uniform mat3 axes;
  uniform mat4 unproject;
  void main(){
    st=uv;
    worldRay=axes*(unproject*vec4(position.xy,1.,1.)).xyz;
    gl_Position=vec4(position.xy,0.,1.);
  }`
// Integrate bright areas in linear light. The first pass averages a 4×4
// footprint before applying the knee so tiny highlights stay stable in motion.
const collectLight=`
  varying vec2 st;
  uniform sampler2D colourMap;
  uniform vec2 pixel;
  void main(){
    vec2 p=pixel;
    vec3 c=.25*(texture2D(colourMap,st+p).rgb+texture2D(colourMap,st-p).rgb
      +texture2D(colourMap,st+vec2(p.x,-p.y)).rgb+texture2D(colourMap,st+vec2(-p.x,p.y)).rgb);
    float value=max(max(c.r,c.g),c.b);
    float knee=smoothstep(.46,1.31,value);
    gl_FragColor=vec4(min(c,vec3(3.))*knee,1.);
  }`
const soften=`
  varying vec2 st;
  uniform sampler2D source;
  uniform vec2 stride;
  void main(){
    vec3 sum=texture2D(source,st).rgb*.168;
    for(int i=1;i<=4;i++){
      float radius=2.*float(i)-.59;
      float weight=i==1?.211:i==2?.131:i==3?.057:.017;
      vec2 offset=stride*radius;
      sum+=weight*(texture2D(source,st+offset).rgb+texture2D(source,st-offset).rgb);
    }
    gl_FragColor=vec4(sum,1.);
  }`
const grade=`
  ${contactLight}
  ${winterSun}
  ${skyLight}
  ${cloudSheet}
  uniform vec3 lakeEye;
  varying vec2 st;
  varying vec3 worldRay;
  uniform sampler2D colourMap,zMap,clouds,fibre,diffusion;
  uniform float diffusionPower,airPower;
  uniform vec2 pixel,depthTerms;
  uniform vec4 faceCentre;
  uniform float winter,ink,clock;
  float depthAt(vec2 q){
    return depthTerms.x/(depthTerms.y-texture2D(zMap,q).r);
  }
  // Project along the two gaps in the painted sky. Angular coordinates
  // anchor the fan in the world even at the edge of the screen. Modulate
  // light by the air column in front of the first visible surface.
  vec3 shafts(vec3 dir,float depth){
    float facing=dot(dir,vec3(.297,.146,-.944));
    if(facing<.773 || depth<13. || dir.y<=-.127)return vec3(0.);
    vec2 p=solarPlane(dir);
    if(p.y>=.117)return vec3(0.);
    float drop=max(0.,-p.y);
    float span=.063+1.21*drop;
    float u=(p.x+1.03*drop)/span;
    float gap=(p.x+.273+.53*(.072-p.y))/(.085+.68*max(0.,.072-p.y));
    if(min(abs(u),abs(gap))>1.71)return vec3(0.);
    vec2 drift=vec2(.0027*clock,.087*p.y);
    float slit=texture2D(fibre,vec2(.53*u,.372)+drift).r;
    float strand=texture2D(fibre,vec2(1.58*u,.647)+drift).r;
    float veil=texture2D(fibre,vec2(.85*gap,.14)-drift).r;
    float fan=exp(-2.18*u*u-16.*drop*drop)*(1.-smoothstep(-.034,.026,p.y));
    float notch=exp(-2.7*gap*gap-24.*(.072-p.y)*(.072-p.y))*(1.-smoothstep(.029,.117,p.y));
    float light=fan*(.053+.523*smoothstep(.318,.821,.74*slit+.32*strand));
    light+=notch*(.057+.368*smoothstep(.339,.757,veil));
    float path=smoothstep(9.,92.,depth)*smoothstep(-.127,.029,dir.y)*smoothstep(.773,.92,facing);
    vec3 middle=lakeEye+dir*(.57*min(depth,141.));
    float shadow=cloudShade(fibre,middle);
    return vec3(.761,.409,.164)*light*path*(1.06-.94*shadow);
  }
  // Symmetric pairs reject a constant slope, keeping the tread faces clear.
  float pocket(vec2 dir,float centre,float spread){
    float a=centre-depthAt(st+dir), b=centre-depthAt(st-dir);
    float delta=max(a,b);
    float edge=clamp((a+b)/spread-.07,0.,1.);
    return edge*(1.-smoothstep(spread*1.2,spread*6.4,delta));
  }
  // Use the unoccluded colour for the local contrast estimate. Limit its
  // amplitude on silhouettes so the bright sky cannot outline a dark twig.
  vec3 winterLight(vec3 raw,float facial,out float edge){
    const vec3 weights=vec3(.23,.66,.11);
    vec2 offset=pixel*1.12;
    vec3 neighbours=texture2D(colourMap,st+offset).rgb+texture2D(colourMap,st-offset).rgb
      +texture2D(colourMap,st+vec2(offset.x,-offset.y)).rgb
      +texture2D(colourMap,st+vec2(-offset.x,offset.y)).rgb;
    float light=dot(raw,weights);
    float detail=dot(raw-.25*neighbours,weights);
    float contrast=clamp(detail/(.056+light),-.38,.29);
    // Retain the real lash and pore contrast. Additional sharpening
    // at the lid and the nostril rim generates single-pixel spikes.
    contrast*=1.-.76*facial;
    edge=contrast;
    float shade=1.-smoothstep(.021,.247,light);
    vec3 tone=mix(raw,vec3(light),.031);
    // Cool reflected skylight in the half-tones, warm paper in the whites.
    float paper=smoothstep(.29,.882,light);
    tone*=mix(vec3(.876,.981,1.042),vec3(1.119,1.025,.914),paper);
    tone*=mix(vec3(1.),vec3(.587,.659,.724),shade);
    return tone*(1.+mix(.209,.114,smoothstep(.37,.65,light))*contrast);
  }
  // Keep the wash in the same pass as the normal grade. The four neighbours
  // sampled above give us a broken dark stroke on the inside of contours.
  vec3 inkWash(vec3 c,float depth,float edge,float grain){
    vec2 at=gl_FragCoord.xy;
    float paper=texture2D(fibre,at*vec2(.0035,.0086)).r-.5;
    float bloom=texture2D(fibre,at*vec2(.00062,.00091)).r-.5;
    float dry=grain*.029+paper*.091+bloom*.097;
    float light=sqrt(dot(c,vec3(.25,.66,.09)));
    float wash=smoothstep(.066,.908,light+dry*.46);
    float stroke=smoothstep(.035,.38,-edge)*(.124+dry);
    float haze=smoothstep(55.,220.,depth);
    // Ink thins out into mist. Preserve the last pale folds of the hills.
    wash=mix(wash+.028,.843*wash+.124,haze);
    wash=clamp(wash-stroke*(1.-.68*haze),0.,1.);
    vec3 soot=vec3(.009,.015,.019);
    vec3 slate=vec3(.215,.271,.283);
    vec3 ivory=vec3(.949,.898,.792);
    vec3 tone=mix(soot,slate,min(wash*2.,1.));
    tone=mix(tone,ivory,max(wash*2.-1.,0.));
    // Leave a trace of cinnabar in the flowers and ochre in lamplight.
    float warm=c.r-c.b;
    float red=smoothstep(.038,.166,(c.r-c.g)/(.32+c.r))*smoothstep(.017,.08,warm);
    float ochre=smoothstep(.09,.46,warm)*smoothstep(.035,.28,c.g-c.b);
    vec3 pigment=c*vec3(1.11,.77,.68)+.07*tone;
    tone=mix(tone,pigment,.88*red*(1.-.68*haze));
    tone=mix(tone,c*vec3(1.12,.81,.49),(.84-.57*haze)*ochre);
    return tone*(1.+.54*dry);
  }
  void main(){
    float d=depthAt(st);
    vec3 c=texture2D(colourMap,st).rgb;
    float edge=0.;
    vec3 offset=d*worldRay-faceCentre.xyz;
    float facial=faceCentre.w>0. ? 1.-smoothstep(.0064,.0156,dot(offset,offset)*faceCentre.w) : 0.;
    if(winter>.5)c=winterLight(c,facial,edge);
    if(anchor.w>0.)c*=groundResponse(anchor.xyz+d*worldRay);
    // Suppress false occlusion on the horizon, where a few pixels span
    // metres of depth across the water and the unrelated distant shore.
    float reach=mix(92.,76.,winter);
    if(d<reach){
      float spread=.012*d;
      float occ=pocket(pixel*vec2(2.1,.75),d,spread)
        +pocket(pixel*vec2(-1.1,2.95),d,spread)
        +pocket(pixel*vec2(4.3,-3.85),d,spread*1.7)
        +pocket(pixel*vec2(4.1,7.67),d,spread*2.4)
        +pocket(pixel*vec2(-10.8,3.88),d,spread*2.8)
        +pocket(pixel*vec2(1.14,13.8),d,spread*3.5);
      // The six scene-scale probes span both cheeks at play distance.
      // A grazing surface on the nose otherwise gets a black contour.
      // Keep short-range eyelid and nostril occlusion in the skin shader.
      c*=exp(-.125*occ*(1.-.87*facial)*(1.-smoothstep(mix(54.,40.,winter),reach,d)));
    }
    if(winter<.5){
      vec4 air=texture2D(clouds,st);
      c=c*(1.-air.a)+air.rgb;
      float value=dot(c,vec3(.223,.689,.088));
      vec3 shade=vec3(.82,.952,1.095);
      vec3 light=vec3(1.08,1.037,.958);
      c*=mix(shade,light,smoothstep(.023,.38,value));
      c*=.797+.258*smoothstep(.008,.23,value);
      c+=vec3(.0018,.0045,.008)*(1.-smoothstep(.032,.12,value));
    }else{
      vec3 dir=normalize(worldRay);
      if(airPower>.0){
        vec4 column=texture2D(clouds,st);
        // Reject long columns behind the silhouette of a short twig.
        float reach=min(37.,d*length(worldRay));
        float weight=min(1.,reach/max(.01,column.a*37.));
        float middle=smoothstep(.004,.148,dot(c,vec3(.23,.66,.11)));
        c+=airPower*column.rgb*weight*(.27+.73*middle)/(1.+1.63*c);
      }
      if(orbit.w<0.){
        c+=shafts(dir,d);
        float sun=pow(max(0.,dot(dir,normalize(vec3(.297,.146,-.944)))),34.);
        c+=vec3(.109,.044,.013)*sun*smoothstep(11.,80.,d)*(1.-.77*airPower);
      }
    }
    if(orbit.w>=0.){
      vec3 dir=normalize(worldRay);
      float toward=max(0.,dot(dir,orbit.xyz));
      float air=smoothstep(9.,110.,d);
      vec3 halfLight=beamTint*pow(toward,24.)*air;
      float base=dot(c,vec3(.233,.653,.114));
      c+=halfLight*(.022+.053*smoothstep(.02,.317,base));
      c+=vec3(.001,.003,.006)*(1.-orbit.w);
    }
    if(diffusionPower>0. && ink<.5){
      vec3 halo=texture2D(diffusion,st).rgb;
      float colour=max(halo.r-halo.b,0.);
      float glow=.084+.145*smoothstep(.014,.37,colour);
      c+=diffusionPower*halo*glow/(1.+1.21*c);
    }
    // Roll off the hot channels gradually to keep colour in sunlit snow.
    vec3 extra=max(c-.626,0.);
    c=min(c,vec3(.626))+extra/(1.+extra*vec3(2.42,2.51,2.56));
    float vignette=dot(st-.5,st-.5);
    c=c*mix(1.072,1.01,winter)*(1.-.362*vignette);
    c+=mix(vec3(.0011,.0013,.0015),vec3(.0012,.001,.0023),winter);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    if(ink>.5)c=inkWash(c,d,edge,grain);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=grain*mix(.01,.006,winter);
  }`

export function createFinish(renderer,noise,avatar){
  const shoes=shoeLight(avatar)
  const faceCentre=new T.Vector4()
  const faceOrigin=new T.Vector3()
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const main=new T.WebGLRenderTarget(1,1,{depthTexture:depth,type})
  const mist=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type})
  const pool=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type})
  const lateral=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type})
  const size=new T.Vector2()
  const quad=new T.PlaneGeometry(2,2)
  const camera2d=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const eye=new T.Vector3(),axes=new T.Matrix3(),unproject=new T.Matrix4()
  const clock={value:0}
  const pixel=new T.Vector2(),depthTerms=new T.Vector2()
  const winter={value:0},ink={value:0}
  const diffusionPower={value:0}
  function pass(fragmentShader,uniforms){
    const mat=new T.ShaderMaterial({
      vertexShader:quadVertex,fragmentShader,
      uniforms:{...uniforms,axes:{value:axes},unproject:{value:unproject},clock,zMap:{value:depth}},
      depthTest:false,depthWrite:false
    })
    const triangle=new T.Mesh(quad,mat)
    triangle.frustumCulled=false
    return triangle
  }
  const daylight=skyUniforms()
  const air=pass(skyLight+cloudFragment,{
    ...daylight,
    eye:{value:eye},
    density:{value:cloudNoise()}
  })
  const airPower={value:0}
  const lakeAir=pass(skyLight+cloudSheet+incidentField+lakeAirLight,{
    ...daylight,eye:{value:eye},fibre:{value:noise},
    lightProjection:{value:null},lightDepth:{value:null},
    irradianceField:{value:null},lightGrid:{value:null},wick:{value:null}
  })
  const light=lakeAir.material.uniforms
  const highlights=pass(collectLight,{colourMap:{value:main.texture},pixel:{value:pixel}})
  const strideX=new T.Vector2(),strideY=new T.Vector2()
  const across=pass(soften,{source:{value:pool.texture},stride:{value:strideX}})
  const down=pass(soften,{source:{value:lateral.texture},stride:{value:strideY}})
  const output=pass(grade,{
    ...daylight,...shoes.uniforms,faceCentre:{value:faceCentre},
    lakeEye:{value:eye},diffusion:{value:pool.texture},diffusionPower,
    colourMap:{value:main.texture},clouds:{value:mist.texture},winter,ink,airPower,fibre:{value:noise},
    pixel:{value:pixel},depthTerms:{value:depthTerms}
  })
  function render(world,camera,painted=false){
    renderer.getDrawingBufferSize(size)
    const samples=Math.min(renderer.capabilities.maxSamples,world.profile.samples)
    if(main.width!==size.x || main.height!==size.y || main.samples!==samples){
      // setSize disposes on a size change. A sample-only change must also
      // release the old framebuffer before the renderer binds it again.
      if(main.width===size.x && main.height===size.y)main.dispose()
      main.samples=samples
      main.setSize(size.x,size.y)
      mist.setSize(Math.ceil(size.x*.372),Math.ceil(size.y*.372))
      pool.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4))
      lateral.setSize(pool.width,pool.height)
      const width=Math.max(1,pool.height/184)
      strideX.set(width/pool.width,0)
      strideY.set(0,width/pool.height)
      pixel.set(1/size.x,1/size.y)
    }
    for(const key in daylight)daylight[key].value=world.assets.daylight[key].value
    world.updateForest?.(camera)
    renderer.setRenderTarget(main)
    renderer.render(world.scene,camera)
    shoes.update(world,camera)
    if(avatar.faceFrame && avatar.root.visible){
      const pose=avatar.faceFrame.matrixWorld
      faceOrigin.set(0,1.567,-.067).applyMatrix4(pose).sub(camera.position)
      const scale=pose.getMaxScaleOnAxis()
      faceCentre.set(faceOrigin.x,faceOrigin.y,faceOrigin.z,1/Math.max(.0001,scale*scale))
    }else{
      faceCentre.set(0,0,0,0)
    }
    axes.setFromMatrix4(camera.matrixWorld)
    unproject.copy(camera.projectionMatrixInverse)
    clock.value=world.time.value
    eye.copy(camera.position)
    const shadow=world.sun.shadow
    airPower.value=0
    if(world.lake && shadow.map && world.assets.daylight.irradianceField){
      light.lightProjection.value=shadow.matrix
      light.lightDepth.value=shadow.map.texture
      light.irradianceField.value=world.assets.daylight.irradianceField.value
      light.lightGrid.value=world.assets.daylight.lightGrid.value
      light.wick.value=world.assets.skiffLight.value
      try{
        renderer.setRenderTarget(mist)
        renderer.render(lakeAir,camera2d)
        airPower.value=1
      }finally{
        // The post stack survives portals. Drop the map-owned references.
        light.irradianceField.value=null
        light.lightDepth.value=null
        light.lightProjection.value=null
        light.lightGrid.value=null
        light.wick.value=null
      }
    }else if(!world.lake){
      if(world.site){
        // Place cloud banks below the main trails at local mountain scale.
        eye.y-=({hua:1600,tai:1100,zhu:1225,song:378,heng:1100})[world.site]
      }
      renderer.setRenderTarget(mist)
      renderer.render(air,camera2d)
    }
    winter.value=Number(world.lake)
    ink.value=Number(world.lake && painted)
    diffusionPower.value=samples>0 && !ink.value?1:0
    if(diffusionPower.value){
      renderer.setRenderTarget(pool)
      renderer.render(highlights,camera2d)
      renderer.setRenderTarget(lateral)
      renderer.render(across,camera2d)
      renderer.setRenderTarget(pool)
      renderer.render(down,camera2d)
    }
    const factor=camera.far/(camera.far-camera.near)
    depthTerms.set(camera.near*factor,factor)
    renderer.setRenderTarget(null)
    renderer.render(output,camera2d)
  }
  return {main,render}
}
