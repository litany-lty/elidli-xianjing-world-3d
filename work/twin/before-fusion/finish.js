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
  uniform sampler2D colourMap,zMap,clouds;
  uniform vec2 pixel,depthTerms;
  uniform float winter;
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
  vec3 winterLight(vec3 raw){
    const vec3 weights=vec3(.23,.66,.11);
    vec2 offset=pixel*1.12;
    vec3 neighbours=texture2D(colourMap,st+offset).rgb+texture2D(colourMap,st-offset).rgb
      +texture2D(colourMap,st+vec2(offset.x,-offset.y)).rgb
      +texture2D(colourMap,st+vec2(-offset.x,offset.y)).rgb;
    float light=dot(raw,weights);
    float detail=dot(raw-.25*neighbours,weights);
    float contrast=clamp(detail/(.056+light),-.38,.29);
    float shade=1.-smoothstep(.016,.179,light);
    vec3 tone=mix(raw,vec3(light),.074);
    tone*=mix(vec3(1.008,.992,1.009),vec3(.645,.685,.722),shade);
    return tone*(1.+mix(.362,.182,smoothstep(.37,.65,light))*contrast);
  }
  void main(){
    float d=depthAt(st);
    vec3 c=texture2D(colourMap,st).rgb;
    if(winter>.5 && winter<1.5)c=winterLight(c);
    if(d<120.){
      float spread=.012*d;
      float occ=pocket(pixel*vec2(2.1,.75),d,spread)
        +pocket(pixel*vec2(-1.1,2.95),d,spread)
        +pocket(pixel*vec2(4.3,-3.85),d,spread*1.7)
        +pocket(pixel*vec2(4.1,7.67),d,spread*2.4)
        +pocket(pixel*vec2(-10.8,3.88),d,spread*2.8)
        +pocket(pixel*vec2(1.14,13.8),d,spread*3.5);
      c*=exp(-.125*occ);
    }
    if(winter<.5){
      vec4 air=texture2D(clouds,st);
      c=c*(1.-air.a)+air.rgb;
      c=c*vec3(1.,.991,1.017);
    }
    if(winter>1.5)c*=vec3(1.046,1.012,.995);
    float snow=clamp(winter,0.,1.);
    // A soft shoulder keeps colour in the snow and the sunlit cloud rims.
    vec3 extra=max(c-.696,0.);
    c=min(c,vec3(.696))+extra/(1.+extra*mix(2.11,2.69,snow));
    float vignette=dot(st-.5,st-.5);
    c=c*mix(1.064,1.009,snow)*(1.-.267*vignette);
    c+=mix(vec3(.0055,.0042,.006),vec3(.0012,.001,.0023),snow);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=grain*.016;
  }`

export function createFinish(renderer){
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const main=new T.WebGLRenderTarget(1,1,{depthTexture:depth,type,samples:2})
  const mist=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type})
  const size=new T.Vector2()
  const quad=new T.PlaneGeometry(2,2)
  const camera2d=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const eye=new T.Vector3(),axes=new T.Matrix3(),unproject=new T.Matrix4()
  const clock={value:0}
  const pixel=new T.Vector2(),depthTerms=new T.Vector2()
  const winter={value:0}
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
    colourMap:{value:main.texture},clouds:{value:mist.texture},winter,
    pixel:{value:pixel},depthTerms:{value:depthTerms}
  })
  function render(world,camera){
    renderer.getDrawingBufferSize(size)
    if(main.width!==size.x||main.height!==size.y){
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
    winter.value=world.west?2:Number(world.lake)
    const factor=camera.far/(camera.far-camera.near)
    depthTerms.set(camera.near*factor,factor)
    renderer.setRenderTarget(null)
    renderer.render(output,camera2d)
  }
  return {main,render}
}
