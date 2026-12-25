import * as T from 'three'
import {cloudNoise,cloudFragment} from './air.js'

const quadVertex=`
  varying vec2 st;
  void main(){
    st=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }`
const grade=`
  varying vec2 st;
  uniform sampler2D colourMap,zMap,clouds,fibre;
  uniform vec2 pixel,depthTerms;
  uniform float winter,ink;
  float depthAt(vec2 q){
    return depthTerms.x/(depthTerms.y-texture2D(zMap,q).r);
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
  vec3 winterLight(vec3 raw,out float edge){
    const vec3 weights=vec3(.23,.66,.11);
    vec2 offset=pixel*1.12;
    vec3 neighbours=texture2D(colourMap,st+offset).rgb+texture2D(colourMap,st-offset).rgb
      +texture2D(colourMap,st+vec2(offset.x,-offset.y)).rgb
      +texture2D(colourMap,st+vec2(-offset.x,offset.y)).rgb;
    float light=dot(raw,weights);
    float detail=dot(raw-.25*neighbours,weights);
    float contrast=clamp(detail/(.056+light),-.38,.29);
    edge=contrast;
    float shade=1.-smoothstep(.016,.179,light);
    vec3 tone=mix(raw,vec3(light),.094);
    // Cool reflected skylight in the half-tones, warm paper in the whites.
    float paper=smoothstep(.42,.94,light);
    tone*=mix(vec3(.974,1.035,1.016),vec3(1.034,1.026,.991),paper);
    tone*=mix(vec3(1.,1.,1.),vec3(.675,.722,.777),shade);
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
    if(winter>.5)c=winterLight(c,edge);
    // Suppress false occlusion on the horizon, where a few pixels span
    // metres of depth across the water and the unrelated distant shore.
    float reach=mix(120.,76.,winter);
    if(d<reach){
      float spread=.012*d;
      float occ=pocket(pixel*vec2(2.1,.75),d,spread)
        +pocket(pixel*vec2(-1.1,2.95),d,spread)
        +pocket(pixel*vec2(4.3,-3.85),d,spread*1.7)
        +pocket(pixel*vec2(4.1,7.67),d,spread*2.4)
        +pocket(pixel*vec2(-10.8,3.88),d,spread*2.8)
        +pocket(pixel*vec2(1.14,13.8),d,spread*3.5);
      c*=exp(-.125*occ*(1.-winter*smoothstep(40.,76.,d)));
    }
    if(winter<.5){
      vec4 air=texture2D(clouds,st);
      c=c*(1.-air.a)+air.rgb;
      c=c*vec3(1.,.991,1.017);
    }
    // A soft shoulder keeps colour in the snow and the sunlit cloud rims.
    vec3 extra=max(c-.696,0.);
    c=min(c,vec3(.696))+extra/(1.+extra*mix(2.11,2.69,winter));
    float vignette=dot(st-.5,st-.5);
    c=c*mix(1.064,1.009,winter)*(1.-.267*vignette);
    c+=mix(vec3(.0055,.0042,.006),vec3(.0012,.001,.0023),winter);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    if(ink>.5)c=inkWash(c,d,edge,grain);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=grain*mix(.016,.006,winter);
  }`

export function createFinish(renderer,noise){
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const main=new T.WebGLRenderTarget(1,1,{depthTexture:depth,type})
  const mist=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type})
  const size=new T.Vector2()
  const quad=new T.PlaneGeometry(2,2)
  const camera2d=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const eye=new T.Vector3(),axes=new T.Matrix3(),unproject=new T.Matrix4()
  const clock={value:0}
  const pixel=new T.Vector2(),depthTerms=new T.Vector2()
  const winter={value:0},ink={value:0}
  function pass(fragmentShader,uniforms){
    const mat=new T.ShaderMaterial({
      vertexShader:quadVertex,fragmentShader,
      uniforms:{...uniforms,zMap:{value:depth}},depthTest:false,depthWrite:false
    })
    const triangle=new T.Mesh(quad,mat)
    triangle.frustumCulled=false
    return triangle
  }
  const air=pass(cloudFragment,{
    clock,eye:{value:eye},axes:{value:axes},unproject:{value:unproject},
    density:{value:cloudNoise()}
  })
  const output=pass(grade,{
    colourMap:{value:main.texture},clouds:{value:mist.texture},winter,ink,fibre:{value:noise},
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
      pixel.set(1/size.x,1/size.y)
    }
    renderer.setRenderTarget(main)
    renderer.render(world.scene,camera)
    if(!world.lake){
      eye.copy(camera.position)
      axes.setFromMatrix4(camera.matrixWorld)
      unproject.copy(camera.projectionMatrixInverse)
      clock.value=world.time.value
      renderer.setRenderTarget(mist)
      renderer.render(air,camera2d)
    }
    winter.value=Number(world.lake)
    ink.value=Number(world.lake && painted)
    const factor=camera.far/(camera.far-camera.near)
    depthTerms.set(camera.near*factor,factor)
    renderer.setRenderTarget(null)
    renderer.render(output,camera2d)
  }
  return {main,render}
}
