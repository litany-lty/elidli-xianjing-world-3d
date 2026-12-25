import * as T from 'three'

const cells=128
const cellsPerMetre=4
const lifetime=28
const {exp,hypot,max,min,sin}=Math

// One 20 x 40 cm swatch for both feet. Positive x is the outside edge.
// The sole of 云头履 spans 10.4 x 25.8 cm. Its arch takes less weight
// than the ball and heel, and displaced powder piles up round the toe.
function soleProfile(){
  const width=96,height=2*width,pitch=.2/width
  const rgba=new Uint8Array(width*height*4)
  const relief=new Float32Array(width*height)
  const bell=x=>exp(-x*x)
  for(let j=0;j<height;j++){
    const z=(j+.5-height/2)*pitch
    for(let i=0;i<width;i++){
      const x=(i+.5-width/2)*pitch
      const k=j*width+i
      const heel=hypot(x-.003,(z+.072)*.78)-.045
      const ball=hypot(x+.002,(z-.055)*.71)-.053
      const waist=hypot(x-.009,(z+.014)*.56)-.039
      const crumbs=sin(233*x+157*z)*sin(386*z-145*x)
      const edge=min(heel,ball,waist)+.0018*crumbs+.0011*sin(352*x-68*z)
      const recess=bell((z+.018)/.029)*bell((x+.013)/.044)
      const stitch=bell((edge+.01)/.003)*(.56+.44*sin(682*z+427*x))
      const weight=.89+.094*bell((z-.046)/.035)-.39*recess-.12*stitch
      const pressure=weight*(1-T.MathUtils.smoothstep(edge,-.016,.005))
      const ridge=bell((edge-.013)/.011)*(.7+.12*sin(79*x-48*z)+.1*crumbs+.08*z/.15)
      relief[k]=-.023*pressure+.011*ridge
      rgba[k*4+2]=255*pressure
      rgba[k*4+3]=255*ridge
    }
  }
  // Pre-filter the slopes as well as the two masks, so a distant print
  // keeps its light and shade without resolving every ridge of the sole.
  for(let k=0;k<relief.length;k++){
    const dx=(relief[k-1]||0)-(relief[k+1]||0)
    const dz=(relief[k-width]||0)-(relief[k+width]||0)
    rgba[k*4]=Math.round(128+76*T.MathUtils.clamp(dx/(2*pitch),-1.65,1.65))
    rgba[k*4+1]=Math.round(128+76*T.MathUtils.clamp(dz/(2*pitch),-1.65,1.65))
  }
  const profile=new T.DataTexture(rgba,width,height)
  profile.magFilter=T.LinearFilter
  profile.minFilter=T.LinearMipmapLinearFilter
  profile.anisotropy=4
  profile.generateMipmaps=true
  profile.needsUpdate=true
  return profile
}

// Row 0 stores centre and toe direction, row 1 stores support height, time,
// signed load and projected length. Each remaining texel holds up to four
// local contacts, newest first. Rebuild only when a foot takes weight.
export function createSnowTracks(owned){
  const data=new Float32Array(4*cells*(cells+2))
  const field=new T.DataTexture(data,cells,cells+2,T.RGBAFormat,T.FloatType)
  field.needsUpdate=true
  const profile=soleProfile()
  owned.add(field)
  owned.add(profile)
  const bounds=new T.Vector4()
  const clock={value:-1}
  const uniforms={
    trackField:{value:field},trackProfile:{value:profile},trackBounds:{value:bounds},trackTime:clock
  }
  const centre=new T.Vector3()
  let shoes=[],rightSupport=true,prints=0,latest=-Infinity

  function reset(avatar){
    // makeLeg constructs the left shoe first. A pose reset starts midway
    // through right stance and must never connect two teleport locations.
    shoes=avatar.root.getObjectsByProperty('name','云头履')
    rightSupport=true
  }

  function indexContacts(time){
    data.fill(0,8*cells)
    bounds.set(Infinity,Infinity,-Infinity,-Infinity)
    for(let i=max(0,prints-cells);i<prints;i++){
      const slot=i%cells
      if(time-data[4*(cells+slot)+1]>=lifetime)continue
      const x=data[4*slot],z=data[4*slot+1]
      const pad=.225
      bounds.x=min(bounds.x,x-pad)
      bounds.y=min(bounds.y,z-pad)
      bounds.z=max(bounds.z,x+pad)
      bounds.w=max(bounds.w,z+pad)
      for(let u=Math.floor((x-pad)*cellsPerMetre);u<=(x+pad)*cellsPerMetre;u++){
        for(let v=Math.floor((z-pad)*cellsPerMetre);v<=(z+pad)*cellsPerMetre;v++){
          // Stagger adjacent tiles so a straight trail never overwrites
          // itself every 32 metres. The shader verifies exact world position.
          const col=(u+37*Math.floor(v/cells))&(cells-1)
          const row=(v+37*Math.floor(u/cells))&(cells-1)
          const k=4*((row+2)*cells+col)
          data[k+3]=data[k+2]
          data[k+2]=data[k+1]
          data[k+1]=data[k]
          data[k]=slot+1
        }
      }
    }
    field.needsUpdate=true
  }

  function update(time,cycle,speed,grounded,height){
    clock.value=time-latest<lifetime?time:-1
    // Read the traveller's distance-driven gait after IK. The heel strikes
    // at 0 or .5 and rolls onto the sole about six percent of a cycle later.
    const right=cycle>=.06 && cycle<.56
    if(rightSupport===right)return
    rightSupport=right
    const shoe=shoes[right?1:0]
    if(!grounded || speed<.08 || !shoe)return
    shoe.updateWorldMatrix(true,false)
    centre.set(0,0,-.056).applyMatrix4(shoe.matrixWorld)
    const floor=height(centre.x,centre.z)
    if(!Number.isFinite(floor) || floor<=.08)return
    const m=shoe.matrixWorld.elements
    const span=hypot(m[8],m[10])
    if(span<.65)return
    const side=right?1:-1
    const force=.91+.18*min(1,speed/5)+.025*side+.04*sin(prints*2.16)
    const k=4*(prints%cells)
    data[k]=centre.x
    data[k+1]=centre.z
    data[k+2]=-m[8]/span
    data[k+3]=-m[10]/span
    data[k+4*cells]=floor
    data[k+4*cells+1]=time
    data[k+4*cells+2]=side*force
    data[k+4*cells+3]=span
    prints++
    clock.value=latest=time
    indexContacts(time)
  }
  return {uniforms,reset,update}
}

export const trackUniforms=`
  uniform sampler2D trackField;
  uniform sampler2D trackProfile;
  uniform vec4 trackBounds;
  uniform float trackTime;
`

// Apply to the existing snow normal and albedo before direct lighting.
// The material's own cover excludes exposed rock, puddles and wet paving.
export const trackPress=`
  vec2 trackDx=dFdx(snowP.xz),trackDy=dFdy(snowP.xz);
  float trackRange=dot(vViewPosition,vViewPosition);
  if(trackTime>=0. && cover>.01 && faceN.y>.52 && trackRange<625. &&
     all(greaterThanEqual(snowP.xz,trackBounds.xy)) && all(lessThanEqual(snowP.xz,trackBounds.zw))){
    vec2 cell=floor(snowP.xz*${cellsPerMetre}.);
    ivec2 key=ivec2(mod(cell+37.*floor(cell.yx/${cells}.),${cells}.));
    vec4 ids=texelFetch(trackField,key+ivec2(0,2),0);
    vec4 imprint=vec4(0.);
    for(int i=0;i<4;i++){
      if(ids[i]==0.)break;
      int slot=int(ids[i])-1;
      vec4 foot=texelFetch(trackField,ivec2(slot,0),0);
      vec2 delta=snowP.xz-foot.xy;
      if(dot(delta,delta)>.051)continue;
      vec4 load=texelFetch(trackField,ivec2(slot,1),0);
      float elevation=abs(snowP.y-load.x);
      float age=trackTime-load.y;
      if(elevation>.132 || age>=${lifetime}.)continue;
      vec2 along=foot.zw;
      vec2 outside=vec2(-along.y,along.x)*sign(load.z);
      mat2 chart=mat2(outside*5.,along*(2.5/load.w));
      vec2 offset=delta*chart;
      float limit=max(abs(offset.x),abs(offset.y));
      if(limit>=.5)continue;
      vec2 uv=.5+offset;
      vec4 sole=textureGrad(trackProfile,uv,trackDx*chart,trackDy*chart);
      if(sole.b+sole.a<.004)continue;
      // Fresh flakes fill the shallow rim and arch first, then the heel.
      float dust=clamp(.54+1.6*granules+.72*(airPockets-.5),0.,1.);
      float bury=age/${lifetime}.*(1.+.23*dust+.31*(1.-sole.b));
      float force=abs(load.z)*(1.-smoothstep(.12,1.,bury))*(1.-smoothstep(.062,.132,elevation));
      // Keep the coarsest mips from extending the lip past the swatch.
      force*=1.-smoothstep(.38,.5,limit);
      force*=smoothstep(-.04,.046,age+.063*(.5-uv.y));
      float hollow=force*sole.b;
      float crest=force*sole.a*(.67+.54*dust);
      if(hollow+.24*crest<=imprint.z+.24*imprint.w)continue;
      vec2 grade=(sole.rg*255.-128.)/76.;
      imprint=vec4((outside*grade.x+along*grade.y)*force,hollow,crest);
    }
    if(imprint.z+imprint.w>0.){
      float depth=smoothstep(.01,.57,cover)*smoothstep(.52,.87,faceN.y)*(1.-smoothstep(196.,625.,trackRange));
      imprint*=depth;
      float pressed=min(1.,imprint.z);
      vec3 slope=vec3(imprint.x,0.,imprint.y);
      vec3 compressed=mix(normal,mat3(viewMatrix)*faceN,.62*pressed);
      normal=normalize(compressed+mat3(viewMatrix)*(slope-faceN*dot(slope,faceN)));
      diffuseColor.rgb*=1.-vec3(.69,.599,.48)*pressed;
      diffuseColor.rgb+=vec3(.133,.149,.159)*imprint.w;
      rough=mix(rough,.41,pressed);
      translucent*=1.-.62*pressed;
      grain*=1.-.84*pressed;
    }
  }
`
