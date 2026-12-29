import * as T from 'three'
import {readStrands,attachStrands} from './fine-hair.js'
import {closedLidNormals,skinGrain,auricleRelief} from './portrait-detail.js'
import {readPalm} from './palm.js'
import {attention} from './attention.js'
import {swordStance} from './sword-stance.js'
import {bytes} from './landscape.js'
import {dressPlayer,readWardrobe,settleFacing,crossCollar,collarShade,napeMargin} from './brocade.js'
import woven from './qingling.webp'
import pigmentMap from './chelan.webp'

// 澈岚, in the approved straight-on frame. All angles use one surface.
// The portrait faces -Z in the traveller rig. Its neck joint is at 1.488 m.
const unit=.001102
const eyeHeight=1.589

async function streamMesh(name){
  const encoded=bytes(document.getElementById('asset-'+name).textContent)
  const stream=new Blob([encoded]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

async function surfaceMap(url){
  const map=await new T.TextureLoader().loadAsync(url)
  map.flipY=false
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

function readHead(data,groom){
  const [count,length,closeCount]=new Uint32Array(data,0,3)
  const xyz=new Int16Array(data,12,count*3)
  const eyes=new Int16Array(data,12+count*6,count*2)
  const uvStart=12+count*10
  const mapped=new DataView(data).getUint32(uvStart,true)
  const uv=new Uint16Array(count*2)
  uv.set(new Uint16Array(data,uvStart+4,mapped*2))
  const index=new Uint16Array(data,uvStart+4+mapped*4,length)
  const start=index.byteOffset+index.byteLength
  const normal=new Int8Array(data,start,3*count)
  const pigment=new Uint8Array(data,start+3*count,3*count)
  const kind=new Uint8Array(data,start+6*count,count)
  // The same signed short stores distance across locks on hair, or
  // three signed five-bit pigment adjustments on skin vertices.
  const comb=new Int16Array(groom,0,count)
  // Small corrections to the closed pose at the two canthi. Applying
  // them to the displacement field leaves the open-eye surface intact.
  const [patchCount,strokeCount]=new Uint16Array(groom,count*2,2)
  const patches=new Int16Array(groom,count*2+4,patchCount*3)
  for(let i=0;i<patches.length;i+=3){
    const offset=2*(patches[i]&65535)
    eyes[offset]=patches[i+1]
    eyes[offset+1]=patches[i+2]
  }
  const position=new Float32Array(3*count)
  const color=new Float32Array(3*count)
  const detail=new Float32Array(3*count)
  // Rigid ornament adjustments and smooth ear-side lower-bun contouring.
  const smooth=T.MathUtils.smoothstep
  function sideBunDelta(x,y,z){
    const reach=Math.abs(x)
    const outW=smooth(reach,.086,.106)
    const yW=smooth(y,1.555,1.588)*(1-smooth(y,1.622,1.668))
    const zW=smooth(z,-.025,.015)*(1-smooth(z,.055,.090))
    const w=outW*yW*zW
    const earLow=smooth(reach,.082,.102)*smooth(y,1.558,1.576)*(1-smooth(y,1.585,1.615))*
      smooth(z,.005,.030)*(1-smooth(z,.055,.082))
    return [-Math.sign(x)*.0125*w,-.0040*earLow]
  }
  function rigidTurn(x,y,z,nx,ny,nz,px,py,pz,yaw,roll,tx,ty,tz){
    const cy=Math.cos(yaw),sy=Math.sin(yaw)
    const cr=Math.cos(roll),sr=Math.sin(roll)
    let dx=x-px,dy=y-py,dz=z-pz
    let rx=cy*dx+sy*dz,rz=cy*dz-sy*dx
    let fx=cr*rx-sr*dy,fy=sr*rx+cr*dy
    let n1x=cy*nx+sy*nz,n1z=cy*nz-sy*nx
    let n2x=cr*n1x-sr*ny,n2y=sr*n1x+cr*ny
    return [px+fx+tx,py+fy+ty,pz+rz+tz,Math.round(n2x),Math.round(n2y),Math.round(n1z)]
  }
  const c=Math.cos(.155),s=Math.sin(.155)
  for(let i=1;i<length;i++)index[i]+=index[i-1]
  for(let i=0;i<count;i++){
    const j=i*3
    position[j]=(2.35-xyz[j]/128)*unit
    position[j+1]=eyeHeight+xyz[j+1]*unit/128
    position[j+2]=-xyz[j+2]*unit/128
    normal[j]*=-1
    normal[j+2]*=-1
    if(kind[i]===60){
      const x=position[j],y=position[j+1],z=position[j+2]
      const [dx,dy]=sideBunDelta(x,y,z)
      if(dx || dy){
        position[j]=x+dx
        position[j+1]=y+dy
        const h=.0005
        const dxx=1+(sideBunDelta(x+h,y,z)[0]-sideBunDelta(x-h,y,z)[0])/(2*h)
        const dxy=(sideBunDelta(x,y+h,z)[0]-sideBunDelta(x,y-h,z)[0])/(2*h)
        const dxz=(sideBunDelta(x,y,z+h)[0]-sideBunDelta(x,y,z-h)[0])/(2*h)
        const nx=normal[j]/dxx
        const ny=normal[j+1]-nx*dxy
        const nz=normal[j+2]-nx*dxz
        const len=Math.max(1,Math.hypot(nx,ny,nz))
        normal[j]=Math.round(nx*127/len)
        normal[j+1]=Math.round(ny*127/len)
        normal[j+2]=Math.round(nz*127/len)
      }
    }else if(kind[i]===102 || kind[i]===110 || (kind[i]===120 && position[j]<0 && position[j+1]>=1.689)){
      // Angle the celadon butterfly slightly open toward the front view while staying seated.
      const out=rigidTurn(position[j],position[j+1],position[j+2],normal[j],normal[j+1],normal[j+2],
                          -.082,1.708,.010,-.44,.09,-.0048,.0042,-.0062)
      position[j]=out[0]; position[j+1]=out[1]; position[j+2]=out[2]
      normal[j]=out[3]; normal[j+1]=out[4]; normal[j+2]=out[5]
    }else if((kind[i]===100 || kind[i]===120) && position[j]>0 && position[j+2]<.045){
      // Open the upper-right silver floral sprig slightly toward the front silhouette.
      const out=rigidTurn(position[j],position[j+1],position[j+2],normal[j],normal[j+1],normal[j+2],
                          .072,1.720,.024,.26,-.10,.0055,-.0020,-.0050)
      position[j]=out[0]; position[j+1]=out[1]; position[j+2]=out[2]
      normal[j]=out[3]; normal[j+1]=out[4]; normal[j+2]=out[5]
    }else if((kind[i]===100 || kind[i]===120) && position[j]<0 && position[j+1]<1.689){
      const x=position[j],z=position[j+2]
      const nx=normal[j],nz=normal[j+2]
      position[j]=c*x+s*z-.002
      position[j+1]+=.006
      position[j+2]=c*z-s*x+.002
      normal[j]=Math.round(c*nx+s*nz)
      normal[j+2]=Math.round(c*nz-s*nx)
    }
    for(let k=j;k<j+3;k++)color[k]=(pigment[k]/255)**2
    detail[j]=eyes[i*2]/512
    detail[j+1]=eyes[i*2+1]/512
    detail[j+2]=kind[i]/60
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(position,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  geo.setAttribute('color',new T.BufferAttribute(color,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2,true))
  geo.setAttribute('detail',new T.BufferAttribute(detail,3))
  geo.setIndex(new T.BufferAttribute(index,1))
  geo.setAttribute('comb',new T.BufferAttribute(comb,1))
  geo.setAttribute('closedNormal',closedLidNormals(geo,unit))
  // Eight samples per brow or wisp block (two for a cheek lock).
  // The independent shoulder guides use sixteen samples each.
  const strokes=new Int16Array(groom,patches.byteOffset+patches.byteLength,32*strokeCount)
  const guides=new Int16Array(groom,strokes.byteOffset+strokes.byteLength)
  const {start:solidCount,strands}=readStrands(geo,closeCount,strokes,unit)
  if(strands){
    const sp=strands.attributes.position
    for(let i=0;i<sp.count;i++){
      const x=sp.getX(i),y=sp.getY(i),z=sp.getZ(i)
      const [dx,dy]=sideBunDelta(x,y,z)
      if(dx || dy)sp.setXYZ(i,x+dx,y+dy,z)
    }
  }
  return {geo,closeCount,solidCount,strands,guides}
}

// Both the lid and its wet edge follow gaze at the centre. Keep the
// inner and outer canthi anchored when changing the opening.
const lidMotion=`
  float lidFreedom(float reach){
    return smoothstep(.022,.028,reach)*(1.-smoothstep(.034,.040,reach));
  }
`
const skinning=settleFacing+`
  ${lidMotion}
  uniform mat4 headPose;
  uniform vec4 expression,emotion,nuance;
  float turnAt(vec3 point){
    // The mandible turns with the skull. Taper the neck down to
    // the collar behind it, independently of the pigment and UV seams.
    float depth=-point.z;
    float radius=length(vec2(min(abs(point.x),.045),depth));
    float lift=.052*smoothstep(.046,.097,radius)*smoothstep(1.469,1.473,point.y);
    float neck=smoothstep(1.476,1.543,point.y);
    float jaw=smoothstep(1.469,1.532,point.y+lift);
    return mix(neck,jaw,smoothstep(.014,.047,depth));
  }
  vec3 poseHead(vec3 rest,vec3 bind,float turn){
    vec3 local=rest;
    if(bind.z!=1. && bind.z<3.5){
      // The moving lid carries its lashes and comes forward around the cornea.
      float close=expression.z;
      local.y+=bind.x*close*${unit};
      local.z-=bind.y*close*${unit};
      if(bind.z>2.3 && bind.z<2.5)local.z+=.00175*close;
      if(bind.z>2.95){
        float free=1.-smoothstep(1.479,1.625,rest.y);
        local.x+=free*(emotion.w+.00065*sin(2.4*expression.w+24.*rest.x));
      }else if((bind.z<1. || bind.z>2.5) && rest.z<-.08){
        float x=abs(rest.x);
        float locality=(1.-smoothstep(.019,.032,abs(x-.034)))*
          (1.-smoothstep(-.097,-.08,rest.z))*(bind.z>2.5 ? 1.:1.-bind.z);
        float cheek=(1.-smoothstep(.004,.024,abs(rest.y-1.571)))*locality;
        // Release the cheek just below the lower rim, including at full
        // smile. The upper and lower lids already share a closed target.
        cheek*=(1.-smoothstep(1.571,1.578,rest.y))*(1.-smoothstep(.036,.052,x));
        float freedom=(1.-close)*lidFreedom(x);
        float upper=clamp(-.15*bind.x,0.,1.);
        float lower=clamp(.5*bind.x,0.,1.);
        // Carry the lashes when looking up or down. The cheeks release a
        // little later than the lid, without moving the bridge of the nose.
        local.y+=expression.y*(.005*upper+.002*lower)*freedom;
        float lift=nuance.y*(1.+.42*nuance.w*sign(rest.x));
        local.y+=cheek*(.00072*emotion.x+.00112*lift);
        local.y+=lower*.00053*lift*freedom;
        local.z-=cheek*(.00046*emotion.x+.00096*lift);
        float mouth=1.-smoothstep(.002,.014,abs(rest.y-1.52));
        float corner=mouth*smoothstep(.004,.019,x)*(1.-smoothstep(.021,.038,x));
        float smile=corner*emotion.y*(1.+sign(rest.x)*(.04+nuance.w));
        local.xy+=vec2(sign(rest.x)*.00138,.00258)*smile;
        // A small release in the lower lip follows breathing. Leave the
        // nose, jawline and neck at their approved rest positions.
        float lip=mouth*(1.-smoothstep(.007,.018,x));
        float lowerLip=1.-smoothstep(1.515,1.523,rest.y);
        local.y+=lip*(.00031*emotion.y-.00032*lowerLip*nuance.z);
        local.z+=lip*(.00033*emotion.y-.00018*nuance.z);
        float brow=locality*(1.-smoothstep(.002,.014,abs(rest.y-1.609)));
        float arch=1.-smoothstep(.02,.047,x);
        local.y+=brow*(nuance.x*(.00066+.00041*arch)-.00033*emotion.x);
      }
    }
    return mix(local,(headPose*vec4(local,1.)).xyz,turn);
  }
`
const vertex=`
  vDetail=detail;
  // The non-hair vertices carry the lateral surface slope for de-lighting.
  vComb=detail.z<1. ? normal.x : comb/128.;
  // De-light the scan in object space. The same multipliers follow
  // expressions, UV splits and both index ranges under any scene light.
  vPigment=vec3(1.);
  if(detail.z<1.){
    vec3 fields=floor(comb/vec3(1024.,32.,1.));
    vPigment+=(mod(fields+16.,32.)-16.)/38.;
  }
  vLocal=position;
  // On skin, use the unused tangent channel for the lateral normal of
  // the ear cup. It rotates with the upper skull, including in a blink.
  earUp=normalize(normalMatrix*mat3(headPose)*vec3(0.,1.,0.));
  vFibre=normalMatrix*mat3(headPose)*vec3(sign(position.x),0.,0.);
  if(detail.z==1.){
    // Hair vertices carry an octahedral unit tangent where the eyelids
    // carry their closure offsets. Decode before interpolating.
    vec3 fibre=vec3(detail.xy,1.-abs(detail.x)-abs(detail.y));
    vec2 fold=mix(vec2(-1.),vec2(1.),step(vec2(0.),fibre.xy));
    fibre.xy+=fold*min(0.,fibre.z);
    fibre=normalize(mix(fibre,mat3(headPose)*fibre,turn));
    vFibre=normalMatrix*fibre;
  }
  transformed=poseHead(neckline,detail,turn);
  if(detail.z>3.5){
    // The eye and scalp never share a triangle. Store the local direction
    // towards the viewer in the tangent varying on the corneal cap.
    vec3 view=normalize(-(modelViewMatrix*vec4(transformed,1.)).xyz);
    vFibre=(view*mat3(modelViewMatrix)*mat3(headPose))*vec3(-1.,1.,-1.);
  }
`
const portrait=`
  ${lidMotion}
  uniform vec4 lantern;
  uniform sampler2D skinTile;
  uniform sampler2D earTile;
  uniform vec2 lidFilter;
  varying vec3 earUp;
  centroid varying vec3 vDetail;
  varying float vComb;
  centroid varying vec3 vLocal,vFibre,vPigment;
  uniform vec4 expression,emotion,nuance;

  // A narrow highlight follows the grain, while the colour and the
  // broader reflection see the smoother surface. Sample before the
  // material branches so the mip gradients remain valid at boundaries.
  vec4 sampleSkin(vec3 p){
    vec2 uv=p.xy;
    uv.x+=(107.-p.z)*.54*clamp((p.x-2.)*.038,-1.,1.);
    uv.y+=.14*(p.z-95.)+.055*p.x;
    return texture2D(skinTile,uv/41.3)-vec4(.5);
  }

  vec3 complexion(vec3 p,vec4 grain,vec3 N,vec3 L,vec3 V,vec3 key,
                  vec3 base,vec3 direct,vec3 indirect,vec3 specular){
    vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
    vec3 across=cross(up,N);
    across*=inversesqrt(max(.0001,dot(across,across)));
    vec3 along=cross(N,across);
    float x=abs(p.x-2.);
    float face=smoothstep(38.,84.,p.z)*smoothstep(-103.,-81.,p.y);
    float tissue=face*smoothstep(.036,.29,base.r);
    float nose=(1.-smoothstep(9.,19.,x))*smoothstep(-52.,-40.,p.y)*
      (1.-smoothstep(4.,26.,p.y));
    float cheek=smoothstep(12.,25.,x)*(1.-smoothstep(41.,56.,x))*
      (1.-smoothstep(5.,26.,abs(p.y+19.5)));
    float lowerCheek=smoothstep(20.,32.,x)*(1.-smoothstep(46.,58.,x))*
      smoothstep(-54.,-40.,p.y)*(1.-smoothstep(-28.,-18.,p.y));
    float lip=(1.-smoothstep(.62,1.06,length((p.xy-vec2(1.5,-63.))*vec2(.051,.123))))*
      smoothstep(.04,.17,base.r-base.g);
    float oil=clamp(.18+.57*nose+.24*cheek+.74*lip,0.,1.);
    float light=smoothstep(.11,2.8,key.r);
    float nl=dot(N,L);
    float nv=max(.0,dot(N,V));
    float sky=smoothstep(-.43,.69,dot(N,up));
    // Soften the hard edge of the key on small curved areas. Retain
    // cast shadows from the scene and a slightly warmer diffuse falloff.
    float roundness=max(nose,.68*cheek);
    vec3 bounce=vec3(.975,.964,.965)*(.111+.41*light);
    vec3 skin=base*bounce+indirect*.35+direct*(.31-.096*roundness)+.102*specular;
    float scatter=.026+.049*roundness;
    float wrap=(1.-smoothstep(.0,.89,nl))*smoothstep(-.82,.03,nl);
    skin+=base*key*(vec3(.009,.006,.005)*roundness+vec3(1.,.56,.43)*scatter*wrap);
    skin+=vec3(.016,.005,.003)*face*light*(1.-smoothstep(-.47,.28,nl));
    // Do not burn a second blue shadow into the crease at the alar rim.
    float ala=(1.-smoothstep(2.,7.,abs(x-14.)))*(1.-smoothstep(3.,11.,abs(p.y+37.)));
    ala*=smoothstep(96.,104.,p.z)*(1.-smoothstep(107.,114.,p.z));
    skin=mix(skin,base*(bounce+vec3(.32,.225,.167)*light),.75*ala);
    float nostril=1.-smoothstep(.4,1.42,length(vec2((x-8.)*.192,(p.y+41.4)*.346)));
    nostril*=smoothstep(97.,105.,p.z)*(1.-smoothstep(111.,116.,p.z));
    skin*=1.-nostril*vec3(.24,.394,.43);
    // Lift the slightly low, darker cheek shadow and place a soft, higher peach bloom.
    skin+=face*light*(cheek*vec3(.027,.011,.008)+lowerCheek*vec3(.020,.022,.021));
    skin*=1.+face*cheek*vec3(.014,-.008,-.009);
    vec3 micro=normalize(N-(across*grain.r+along*grain.g)*(.47+.16*cheek));
    vec3 halfKey=L+V;
    halfKey*=inversesqrt(max(.001,dot(halfKey,halfKey)));
    vec3 halfSky=normalize(V+.55*up);
    float soft=pow(max(dot(N,halfKey),0.),14.);
    float fine=pow(max(dot(micro,halfKey),0.),mix(56.,108.,oil));
    float sheen=pow(max(dot(micro,halfSky),0.),46.);
    float gloss=(.014+.069*oil)*tissue*(1.-.94*nostril);
    float exposed=smoothstep(.01,.195,direct.r);
    skin+=gloss*(.22*soft+.81*fine)*exposed*key*.51;
    skin+=gloss*(.59*sheen+.059)*vec3(.94,.96,1.)*light*sky;
    vec3 softbox=normalize(V+.39*up-.43*L);
    float reflection=pow(max(dot(softbox,micro),0.),37.);
    float velvet=pow(max(dot(softbox,N),0.),18.);
    skin+=gloss*light*vec3(.9,.95,1.05)*(1.63*reflection+.39*velvet);
    // Fine relief is strongest below the eyes and on the nose. The
    // pigment field is softer and survives a little further into the shot.
    float relief=grain.b*.231+.33*dot(micro-N,L);
    relief+=.21*grain.r*(.23+.77*smoothstep(.17,.58,base.g));
    vec3 pigment=vec3(.021,.078,.088)*grain.a;
    skin*=1.+tissue*(pigment+relief*(.76+.28*cheek+.17*nose));
    // Warm, less directional return on the upper cheek and the chin pad.
    float pad=(1.-smoothstep(10.,26.,x))*(1.-smoothstep(3.,14.,abs(p.y+83.)));
    float fill=cheek*smoothstep(-1.,26.,p.x)*(1.-smoothstep(.34,.77,abs(vComb)));
    skin+=tissue*light*vec3(.052,.037,.035)*(.46*fill+.83*pad);
    float grazing=pow(1.-clamp(nv,0.,1.),3.);
    skin+=key*base*(.003+.019*grazing);
    // Cool light from above can flatten the alar rim. Keep the warm
    // diffuse return inside the rim and at the lateral crease.
    float returnLight=light*tissue*(.14+.86*smoothstep(-.2,.74,1.-nl));
    skin+=returnLight*vec3(.041,.014,.007)*(.67*nose+.74*ala)*(1.-nostril);
    // Suppress the bright pigment fragments that face into the nostril.
    // The outer wing and the silhouette of the nose retain their normals.
    float wall=smoothstep(1.4,4.3,x)*(1.-smoothstep(8.,11.,x));
    wall*=smoothstep(-44.5,-41.3,p.y)*(1.-smoothstep(-40.,-37.5,p.y));
    wall*=smoothstep(104.,108.,p.z)*(1.-smoothstep(111.6,115.1,p.z));
    skin=mix(skin,base*vec3(.47,.36,.312)*(.41+.59*light),.49*nostril);
    vec3 inner=vec3(.108,.029,.017)*(.25+.75*light);
    skin=mix(skin,min(inner,skin*.85+.22*inner),.89*wall);
    // Warm occlusion, shared across both folded walls. Light returns
    // through the thin outer rim and falls away inside the cavity.
    float lower=1.-smoothstep(-44.9,-40.8,p.y);
    float alarRim=smoothstep(8.,12.,x)*(1.-smoothstep(12.5,15.,x));
    alarRim*=smoothstep(-45.4,-43.1,p.y)*(1.-smoothstep(-40.5,-37.8,p.y));
    alarRim*=smoothstep(103.,108.,p.z)*(1.-smoothstep(111.,114.,p.z));
    vec3 blood=vec3(.081,.035,.023)*(.13+.87*light);
    skin+=blood*(.94*nostril*lower+alarRim*(.24+1.15*(1.-nv)));
    return skin;
  }

  // The scalar across the locks is continuous over UV seams. Discard
  // frequencies that would be narrower than a pixel when orbiting.
  vec3 lockValue(vec3 k){
    // Hash adjacent strands in the transverse direction only. A strand
    // has one value all the way around the curl, also across atlas seams.
    k=fract(k*vec3(.1031,.11369,.13787));
    k*=k+33.33;
    return fract(k*(k+k))-.5;
  }
  vec2 filaments(float distanceAcross,float footprint){
    // Integrate out each band as it drops below the sampling limit.
    vec3 frequency=vec3(.73,2.53,5.41);
    vec3 t=distanceAcross*frequency;
    vec3 width=footprint*frequency;
    vec3 w=1.-smoothstep(vec3(.41,.62,.57),vec3(1.7,2.2,2.36),width);
    vec3 f=fract(t);
    vec3 color=mix(lockValue(floor(t)),lockValue(floor(t)+1.),f*f*(3.-2.*f));
    color*=w;
    return vec2(1.38*color.y+1.57*color.z,1.3*color.x);
  }

  vec3 teaIris(vec2 q,vec2 limits,vec3 N,vec3 V,vec3 L){
    vec2 lids=limits*18.-9.;
    float h=(vLocal.y-1.589)/.001102;
    float width=max(.03,lids.x-lids.y);
    // Follow both lid margins through the blink. The tear film narrows
    // near a corner and is hidden at closure, including during a smile.
    float aperture=1.-expression.z;
    float freedom=aperture*lidFreedom(abs(vLocal.x));
    float lift=expression.y*freedom/.001102;
    float upper=lids.x-.8*expression.z*width+.005*lift-h;
    float lowerGap=h-lids.y-.2*expression.z*width-.002*lift-.481*nuance.y*(1.+.42*nuance.w*sign(vLocal.x))*freedom;
    float film=min(.55,.18*max(0.,upper+lowerGap));
    float x=abs(vLocal.x)/.001102;
    float inner=1.-smoothstep(mix(16.3,18.75,step(0.,vLocal.x)),22.9,x);
    float outer=smoothstep(36.1,43.,x);
    float shade=1.-smoothstep(-.37,4.75,upper);
    float corner=max(inner,outer);
    // Rotate the iris on a spherical cap behind the existing fitted
    // cornea. Near and far lids have different radii on this sculpt. Keep
    // their contact surface fixed while the optical axes converge.
    float yaw=expression.x+sign(vLocal.x)*emotion.z;
    float pitch=expression.y;
    float depth=sqrt(max(0.,13.2*13.2-dot(q,q)));
    float pre=q.x*sin(yaw)+depth*cos(yaw);
    vec2 o=vec2(q.x*cos(yaw)-depth*sin(yaw),
                q.y*cos(pitch)-pre*sin(pitch)-.35);
    vec3 viewAxis=normalize(vFibre);
    float oblique=1.-clamp(viewAxis.z,0.,1.);
    // The stroma sits behind a rounded, wet cap. Readjust the small
    // difference between the fitted centres before applying parallax.
    o.y+=mix(.23,.65,step(0.,-vLocal.x));
    o.xy-=viewAxis.xy*(.48+.44*oblique);
    // Reflection stays on the front surface. At grazing incidence the
    // cornea reveals more of the recessed iris than an opaque eye would.
    // Compress the foreshortening most when the iris turns behind the rim.
    vec2 surface=o;
    float away=clamp(-yaw*viewAxis.x*8.,-1.,1.);
    float grazing=smoothstep(.43,.986,oblique);
    float nearCap=step(vLocal.x,0.);
    float recess=mix(1.09,3.83,nearCap)+.61*away;
    o.x-=viewAxis.x*recess*grazing;
    o.x*=1.-.087*smoothstep(.07,.59,oblique)+(.15+.267*nearCap)*grazing;
    // The moving cap slightly magnifies the image towards its edge.
    // Limit that stretch when a turned eye presents the iris head on.
    float frontal=1.-smoothstep(.05,.29,oblique);
    o.x*=1.+frontal*.68*clamp(yaw*viewAxis.x,0.,.061);
    float r=length(o)*(.983+.031*frontal);
    float theta=atan(o.y,o.x);
    float edge=max(.1,min(1.7,fwidth(r)));
    float fibre=theta+.035*sin(13.*theta+.135*r)+.014*sin(25.*theta-.02*r);
    float spokes=sin(fibre*47.+.4*r)+.64*sin(theta*89.-.5*r)+.53*sin(theta*137.+.63*r);
    // Warm strands are visible below the pupil. Fade the fine structure
    // at play distance, where the entire iris spans just a few pixels.
    float grain=1.-smoothstep(.24,.85,edge);
    float ring=sin(4.8*r+sin(17.*fibre)+.71*sin(31.*theta));
    float vein=grain*(.081*spokes+.084*ring+.083*sin(23.*fibre-1.6*r));
    float lower=smoothstep(-3.6,3.35,-o.y);
    float stroma=smoothstep(2.32,3.76,r+.16*spokes*grain);
    vec3 iris=mix(vec3(.044,.019,.011),vec3(.144,.074,.044),lower);
    iris*=clamp(.68+vein+.19*stroma+.108*lower,.38,1.39);
    float limbus=smoothstep(4.63,6.48,r+.08*grain*spokes);
    iris*=1.-limbus*(.66-.29*oblique);
    iris*=1.+.32*grazing;
    float pupil=smoothstep(2.28-edge,2.82+edge,r+.42*grazing);
    iris=mix(vec3(.006,.0048,.0036),iris,pupil);
    // Warm light through the thinner inner stroma, under the wet cap.
    float innerRing=1.-smoothstep(2.45,5.53,r);
    iris+=vec3(.012,.004,.001)*innerRing*pupil*(.5+lower);
    // Soft scleral occlusion, coloured by the corner and lid. Keep
    // the opening continuous as the upper and lower margins approach.
    float contact=1.-smoothstep(.0,1.41,lowerGap);
    float mantle=1.-smoothstep(.55,4.65,min(upper,lowerGap+.8));
    vec3 white=vec3(.448,.374,.357)*(.68+.32*smoothstep(-1.,4.8,-q.y+1.));
    // The sides of the globe turn away from the key and pick up a
    // little colour from the lids. Keep the falloff tied to the socket.
    white*=1.-.29*smoothstep(6.6,13.8,length(q));
    white*=.91+.14*clamp(dot(N,L),0.,1.);
    white+=vec3(.015,.005,.012)*mantle;
    white*=1.-vec3(.09,.16,.19)*contact;
    vec3 pink=mix(vec3(.33,.133,.107),vec3(.228,.083,.067),outer);
    white=mix(white,pink,.76*corner);
    float wet=1.-smoothstep(-.21,film+.33,lowerGap);
    white=mix(white,vec3(.419,.176,.145),.52*wet);
    vec3 eye=mix(iris,white,smoothstep(5.96-edge,6.98+edge,r));
    eye*=1.-vec3(.665,.73,.737)*shade;
    eye*=1.-vec3(.13,.19,.206)*mantle;
    eye=mix(eye,vec3(.233,.073,.052),.78*inner*inner);
    eye+=vec3(.029,.010,.007)*wet*aperture;
    eye*=1.-vec3(.21,.39,.415)*corner;
    eye+=vec3(.042,.014,.009)*contact*aperture;
    // A shallow meniscus. Break the glisten where the lower lashes
    // shield it, and let it taper at both canthi.
    float water=lowerGap-.24+.046*sin(3.1*x);
    float ribbon=exp(-15.*water*water)*smoothstep(.07,.47,film);
    float glimmer=.48+.24*sin(x*2.6)+.20*sin(x*5.4+.7);
    eye+=vec3(.192,.149,.139)*ribbon*glimmer*(1.-corner)*aperture;
    // The sky reflection and its broken, dimmer neighbour respond to
    // head rotation, eye rotation and sun direction at different rates.
    vec2 offset=vec2(2.03,1.41)+L.xy*.53+2.26*viewAxis.xy;
    vec2 glint=mix(q,surface,.46)-offset;
    vec2 glossPos=vec2(glint.x+.24*glint.y,glint.y-.126*glint.x);
    float gap=mix(max(abs(glossPos.x),abs(glossPos.y)*.89),length(glossPos),.62);
    float spec=1.-smoothstep(.18-.15*edge,.74+.25*edge,gap);
    spec*=1.13+.11*sin(4.7*glossPos.x+3.3*glossPos.y);
    spec*=.64+.36*smoothstep(.02,.35,abs(glossPos.y-.42*glossPos.x-.25));
    vec2 side=glint+vec2(2.93-.44*oblique,.51+.21*viewAxis.x);
    vec2 split=vec2(side.x+.18*side.y,.79*side.y);
    float sliver=mix(max(abs(split.x),abs(split.y)),length(split),.57);
    spec+=.53*(1.-smoothstep(.17,.72+.21*edge,sliver))
            *(.53+.47*smoothstep(.02,.22,abs(side.x+.17*side.y)));
    spec+=.009*exp(-.21*dot(glint,glint));
    // Thin reflected skylight ties the pupil and sclera together.
    vec2 sky=vec2((glint.x+.46)*.29,(glint.y-.17+.07*glint.x*glint.x)*1.32);
    spec+=.018*exp(-dot(sky,sky));
    // The bridge shelters the far cornea. At three quarters the
    // reflection narrows sooner on that side than on the near one.
    float shelter=smoothstep(.03,.68,viewAxis.x*sign(vLocal.x));
    spec*=1.-.76*grazing-.32*shelter*(1.-grazing);
    // Reflected light from the lower lid at a shallow angle through the
    // tear film. The edge fades into the sclera instead of a black cut.
    float bevel=grazing*(1.-smoothstep(.19,.55,dot(N,V)));
    eye+=bevel*vec3(.037,.021,.016)*(1.-shade*.71);
    float visible=smoothstep(.0,.79,upper)*smoothstep(.01,.83,lowerGap);
    return eye+vec3(.94,.972,1.)*spec*(.86+.14*dot(N,L))*visible*aperture*(1.-.46*shade);
  }
`
const light=`
  #if NUM_DIR_LIGHTS > 0
    vec3 L=directionalLights[0].direction;
    vec3 key=directionalLights[0].color;
    vec3 V=normalize(vViewPosition);
    vec3 N=normalize(nonPerturbedNormal);
    float facing=clamp(dot(N,V),0.,1.);
    float rim=pow(1.-facing,3.);
    vec3 base=diffuseColor.rgb;
    vec4 grain=sampleSkin(point);
    // The hanging locks run downwards over the shoulder. Keep a second
    // continuous strand coordinate for the turn behind the ears. Filter
    // each independently before mixing their light, never their phases.
    // A half-angle around each bundle is monotone over the side and
    // the rear turn, where a planar projection would fold back on itself.
    float radius=max(4.,abs(point.x)-49.);
    float reach=point.z+mix(34.,9.,step(0.,point.x));
    float hanging=-43.*reach/(radius+length(vec2(radius,reach)));
    // Behind that turn a second curtain runs back across the shoulder.
    // Restore spacing where the two surfaces diverge.
    hanging-=.76*min(0.,reach+24.);
    hanging+=1.12*sin(.073*point.y+.027*point.z)-.051*point.y;
    // The high knot and the lower rolls overlap. Blending their phase
    // coordinates creates closed contour rings in the middle of the knot.
    // Filter the curved fibres on each bun before blending the two returns.
    vec2 coil=vec2(abs(point.x)-54.,point.z+81.);
    float winding=length(vec2(.71*coil.x+.78*coil.y,point.y-47.));
    float spool=winding+.17*coil.x;
    float turn=smoothstep(55.,94.,point.y);
    float swept=point.y+.25*point.x-.29*point.z+.0036*point.x*point.x;
    swept+=1.35*sin(.067*point.x+.041*point.z)+.72*sin(.092*point.y-.032*point.x);
    float sweptWidth=max(abs(dFdx(swept)),abs(dFdy(swept)));
    float coilWeight=max(smoothstep(61.,112.,point.y)*smoothstep(-12.,23.,-point.z),
                         smoothstep(44.,87.,-point.z)*smoothstep(-3.,35.,point.y));
    // The second coordinate is free above the hanging locks.
    vec2 phase=vec2(vComb,point.y< -7. ? hanging : spool);
    vec2 footprint=max(abs(dFdx(phase)),abs(dFdy(phase)));
    vec2 combed=filaments(vComb,footprint.x);
    float strandCoord=point.y-.95*point.z;
    float softness=1.-smoothstep(.30,.89,fwidth(strandCoord));
    if(vDetail.z>3.5){
      vec3 eye=teaIris(vDetail.xy,vMapUv,N,V,L);
      outgoingLight=eye*clamp(.17+.81*smoothstep(.12,2.6,key.r),.12,1.13);
    }else if(vDetail.z>2.3){
      float x=abs(vLocal.x)/.001102;
      float y=(vLocal.y-1.589)/.001102;
      float left=step(0.,vLocal.x);
      vec2 d=vec2(x-mix(16.35,18.92,left),y+mix(4.07,4.12,left));
      vec2 a=d*vec2(2.25,3.46);
      vec2 b=(d-vec2(.46,.25))*vec2(4.5,5.2);
      float sheen=exp(-dot(a,a))+.64*exp(-dot(b,b));
      vec3 tissue=mix(base,vec3(.378,.091,.057),.73)*(.39+.26*smoothstep(.2,2.5,key.r))+.085*totalDiffuse;
      float gather=smoothstep(.1,1.,facing)*smoothstep(.1,2.5,key.r);
      outgoingLight=tissue+.035*totalSpecular+sheen*vec3(.34,.24,.19)*gather*(1.-expression.z);
    }else if(vDetail.z>1.5){
      // A carved celadon wing, its raised veins and the silver setting
      // occupy separate closed surfaces within the head's draw range.
      float silver=step(1.94,vDetail.z);
      vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
      vec3 reflected=reflect(-V,N);
      float sky=dot(reflected,up);
      float window=exp2(-33.*(sky-.42)*(sky-.42));
      float glint=pow(max(.0,dot(reflected,L)),42.);
      float sun=smoothstep(.09,2.83,key.r);
      vec3 environment=vec3(.91,.965,1.)*(.15+.44*smoothstep(-.19,.83,sky));
      environment+=vec3(1.03,1.,.96)*window*1.28;
      float silverBand=exp2(-74.*(sky+.31)*(sky+.31));
      vec3 metal=base*(.024+sun*(.048+.49*environment+.61*silverBand))+.076*totalDiffuse;
      metal+=key*(.62*glint+.009*rim)+.23*totalSpecular;
      // Open sky caught by the silver threads in the back comb.
      float setting=smoothstep(.034,.079,vLocal.z);
      metal+=setting*sun*(.074+.221*window+.23*silverBand)*vec3(1.,.98,.90);
      // Low-frequency transmission in the stone with a tighter reflected
      // window. White silver and pale jade should separate even at dusk.
      float through=pow(.5-.5*dot(N,L),2.);
      float edge=step(1.79,vDetail.z);
      float polish=pow(max(0.,dot(N,normalize(V+.62*up-.36*L))),45.);
      float inner=pow(max(0.,dot(N,normalize(V-.56*up+.61*L))),12.);
      float fresnel=.021+.32*rim;
      vec3 jade=.154*totalDiffuse+base*(.029+sun*(.165+.151*through+.133*inner));
      jade+=sun*(fresnel*environment+.215*polish)+key*.418*glint+.23*totalSpecular;
      jade+=edge*sun*vec3(.038,.049,.046);
      jade+=setting*sun*(.36+.64*through+.34*window)*vec3(.084,.118,.103);
      outgoingLight=mix(jade,metal,silver);
    }else{
      float hair=clamp(vDetail.z,0.,1.);
      vec3 skin=complexion(point,grain,N,L,V,key,base,
                           reflectedLight.directDiffuse,reflectedLight.indirectDiffuse,totalSpecular);
      // Keep the blood-rich lid margin warm under blue snow bounce.
      // Bound the tint in model space, from the tear duct to the temple.
      vec2 socket=vec2(abs(vLocal.x)-.033,vLocal.y-1.585);
      float along=1.-smoothstep(.014,.025,abs(socket.x));
      float lid=along*(1.-smoothstep(.002,.010,abs(socket.y)));
      lid*=1.-smoothstep(-.086,-.071,vLocal.z);
      float ends=smoothstep(.007,.016,abs(socket.x));
      skin+=vec3(.015,.0075,.005)*lid*(.38+.62*smoothstep(.16,2.6,key.r));
      skin*=1.+lid*mix(vec3(.105,-.008,-.048),vec3(.032,-.068,-.102),ends);
      float jaw=(1.-smoothstep(1.481,1.526,vLocal.y))*smoothstep(-.099,-.049,vLocal.z);
      skin*=vec3(1.002,.998,1.004)*(1.-.31*jaw);
      // The ear rim and the angle of the jaw receive some transmitted
      // warmth even on the far side of the key. Fade out under the collar.
      float sideSkin=smoothstep(14.,30.,point.z)*(1.-smoothstep(57.,89.,point.z));
      sideSkin*=smoothstep(25.,41.,abs(point.x-2.))*smoothstep(-99.,-73.,point.y);
      sideSkin*=1.-smoothstep(-52.,-10.,point.y);
      float lightLevel=smoothstep(.06,2.8,key.r);
      // Broad return from the secondary light. Use the live incident
      // direction and intensity, including the change at sunset.
      #if NUM_DIR_LIGHTS > 1
        vec3 fillDir=directionalLights[1].direction;
        float level=min(.65,directionalLights[1].color.r);
        float wrapped=clamp(.56+.6*dot(N,fillDir),.0,1.);
        float returnAngle=dot(V,fillDir+.76*L);
        returnAngle=clamp(returnAngle,-.86,1.);
        float pad=smoothstep(38.,84.,point.z)*smoothstep(-103.,-81.,point.y);
        float broad=level*pad*lightLevel*(.325+.36*wrapped);
        skin*=1.+broad*returnAngle*vec3(.81,.94,1.);
      #endif
      float shelter=1.-smoothstep(-.45,.82,dot(N,L));
      float warm=.78*sideSkin*(1.-ear);
      warm*=mix(.42,1.,smoothstep(.17,.95,facing));
      warm*=mix(.71,1.,smoothstep(-48.,25.,point.x));
      skin+=warm*vec3(.082,.031,.017)*(.14+.86*lightLevel)*(.54+.64*shelter);
      skin+=warm*base*vec3(.198,.089,.052)*(.19+.81*lightLevel);
      // The cartilage and the sheltered neck now carry short-range
      // visibility from the rest mesh. Modulate the transmitted light by
      // that visibility so the deep recess stays dark while rotating.
      float transmission=ear*smoothstep(.026,.31,base.r);
      float through=max(0.,-dot(V,L));
      vec3 warmth=vec3(.17,.073,.044)*(.37+.62*shelter+.61*through);
      skin+=transmission*base*warmth*(.14+.86*lightLevel);
      skin+=ear*base*vec3(.088,.051,.048)*lightLevel;
      // The long lock in front of the right ear covers more of the bowl
      // than the open parting on the left. Estimate the length of the
      // path through these wisps with the head's lateral normal.
      float covered=step(0.,vLocal.x);
      float acrossCup=1.-smoothstep(.47,.96,dot(vFibre,V));
      float roll=smoothstep(44.,58.,abs(point.x-2.35));
      roll*=smoothstep(-49.,-36.,point.y)*(1.-smoothstep(0.,8.,point.y));
      roll*=smoothstep(-12.,-.5,earDepth)*(1.-smoothstep(27.,41.,earDepth));
      float veil=acrossCup*roll*(.085+.733*covered);
      // Grazing rays catch the pinna's outer lip before reaching the bowl.
      float grazingLock=(1.-covered)*(1.-smoothstep(.09,.43,dot(vFibre,V)));
      float underLock=smoothstep(-15.,23.,earDepth);
      veil*=.78+.22*smoothstep(.17,.46,dot(vFibre,V));
      float clearTip=smoothstep(72.,85.,abs(point.x));
      veil+=.51*grazingLock*underLock*roll*(1.-clearTip);
      skin+=clearTip*grazingLock*ear*lightLevel*vec3(.109,.049,.033);
      skin*=1.-veil*vec3(.98,1.03,1.048);
      // The two fans have different densities. A longer path through the
      // near lock occludes more cheek. The open fan admits diffuse return.
      float oblique=1.-smoothstep(.52,.985,dot(vFibre,V));
      float opening=smoothstep(-59.,-35.,point.y)*(1.-smoothstep(-22.,-6.,point.y));
      float sideGap=smoothstep(27.,45.,earDepth)*(1.-smoothstep(58.,83.,earDepth));
      float wispSkin=(1.-hair)*smoothstep(44.,52.,abs(point.x-2.35));
      float sideCover=sideGap*smoothstep(-67.,-40.,point.y)*(1.-smoothstep(-4.,12.,point.y));
      float filterLength=covered*sideCover*oblique*wispSkin;
      skin*=1.-filterLength*vec3(.72,.80,.82);
      float returnPatch=(1.-covered)*sideGap*opening*oblique*wispSkin;
      skin+=returnPatch*vec3(.13,.069,.049)*lightLevel;
      skin*=1.-.32*neck*(1.-ear)*acrossCup*covered;
      float glow=pow(max(0.,dot(N,normalize(V+.51*L))),19.);
      skin+=transmission*lightLevel*(1.-veil)*glow*vec3(.048,.028,.018);
      // Let the diffuse red return reach the near rim past the temple.
      float lipEdge=ear*covered*(1.-acrossCup)*smoothstep(-39.,-25.,point.y);
      skin+=lipEdge*lightLevel*smoothstep(.07,.39,base.r)*vec3(.063,.028,.020);
      if(ear>0. && hair<1.){
        // A crease seen obliquely picks up some of the opposing wall's
        // colour. Only the exposed roll catches the broad sky reflection.
        float cupFacing=smoothstep(.60,.985,dot(vFibre,V));
        float rimBand=smoothstep(15.,19.+3.*covered,backDown.x);
        float rootBand=1.-smoothstep(12.,17.,backDown.y);
        float ridgeLight=mix(.87,.35,covered)*(1.-.52*rimBand);
        float earRidge=rollAndHollow.x*mix(ridgeLight,1.,cupFacing);
        // Retain contact along the narrow sulcus. The broad bowl is
        // open towards the cheek, picking up indirect light at grazing angles.
        float groove=max(rimBand,.38*rootBand);
        float hollow=rollAndHollow.y*mix(.088+.38*groove,1.,cupFacing);
        float rollLight=lightLevel*(1.-veil)*(.90+.28*dot(N,L));
        skin+=earRidge*(.12+.88*rollLight)*vec3(.189,.106,.079);
        skin*=1.-hollow*vec3(.825,.948,.933);

        // The open parting admits light from the cheek. A long lock on
        // the other side absorbs that return and shades the tragus.
        float bowl=1.-smoothstep(.16,1.,length((backDown-vec2(12.,14.))/vec2(10.,17.)));
        float overhang=1.-smoothstep(1.,14.,abs(backDown.x-2.));
        float below=smoothstep(26.,42.,-point.y);
        float fringePath=smoothstep(.02,.73,acrossCup)*roll;
        float outerRound=smoothstep(15.,24.,backDown.x);
        skin*=1.-.131*outerRound*fringePath*(1.-covered);
        float contact=overhang*smoothstep(4.,16.,-point.y)*(1.-smoothstep(21.,32.,-point.y));
        float shadeUnder=below*(.56+.32*below);
        float shadeAhead=mix(.37,.82,covered)*contact;
        skin*=1.-fringePath*max(shadeUnder,shadeAhead)*vec3(.86,.94,.91);
        skin+=fringePath*bowl*(1.-covered)*lightLevel*vec3(.152,.068,.051);
        skin*=1.-fringePath*covered*vec3(.096,.165,.152);
        // Transmission through the soft edge of the lobe and helix.
        float lowerRoll=ear*smoothstep(26.,37.,-point.y)*cupFacing;
        skin+=lowerRoll*lightLevel*vec3(.048,.026,.016);
        // Give the thin shell a warm falloff as it rolls away into
        // the hair. Reduce the pinched white sliver along the underside.
        float rollOver=smoothstep(22.,28.5,backDown.x)*smoothstep(6.,15.,backDown.y);
        float undercut=smoothstep(21.,34.,backDown.y)*(1.-smoothstep(.06,.55,facing));
        skin*=1.-ear*(.28*covered*rollOver+.27*undercut)*vec3(.78,.97,1.);
        skin*=1.+ear*vec3(.038,-.027,-.041);
        // The fine reflection follows local relief, not the planar face UV.
        float earGloss=pow(max(0.,dot(N,normalize(V+.41*earUp+.16*L))),24.);
        skin+=ear*rollLight*earGloss*smoothstep(.032,.28,base.r)*
              (.033+.043*earRidge)*vec3(1.,.82,.74);
        skin*=1.+pinna*(.121*earGrain.b+.073*earGrain.r+.041*earGrain.a);
      }
      // Let the lower lip catch a broad highlight from the scene light.
      // Retain the original pigment and the darker line at the mouth.
      if(abs(point.x-1.5)<21. && abs(point.y+63.)<10. && point.z>94.){
        vec2 mouth=(point.xy-vec2(1.5,-63.))*vec2(.052,.124);
        float vermilion=(1.-smoothstep(.53,1.03,length(mouth)))*smoothstep(.04,.17,base.r-base.g);
        skin*=1.+vermilion*vec3(.017,-.333,-.42);
        float lip=vermilion*smoothstep(-71.,-67.,point.y)*(1.-smoothstep(-66.,-63.,point.y));
        float grainLine=point.x+.23*sin(1.72*point.x+.27*point.y);
        float furrow=5.1*grainLine+.11*(point.y+65.)*sin(.83*point.x);
        float ridge=sin(furrow)*(1.-smoothstep(1.1,3.3,fwidth(furrow)));
        skin*=1.+vermilion*(.086*ridge+.38*grain.b);
        float catchLight=pow(max(dot(N,normalize(V+L)),0.),14.);
        float gloss=smoothstep(.105,.39,.21*ridge+grain.b+.125*grain.a);
        skin+=lip*vec3(.022,.015,.012)*key*(.21+.81*catchLight)*(.19+2.28*gloss);
      }
      vec3 silk=.34*totalDiffuse+(.19+.26*lightLevel)*base+.042*totalSpecular;
      float fall=smoothstep(.44,.96,hair)*smoothstep(36.,53.,abs(point.x-2.));
      fall*=smoothstep(-106.,-81.,point.y)*(1.-smoothstep(-41.,-11.,point.y));
      fall*=smoothstep(-75.,-44.,point.z)*(1.-smoothstep(15.,33.,point.z));
      float wrap=max(fall,coilWeight*hair);
      if(wrap>0.){
        vec2 flow=filaments(phase.y,footprint.y);
        if(turn>0.)flow=mix(flow,filaments(swept,sweptWidth),turn);
        vec2 contrast=mix(vec2(.73,.91),vec2(.395,.55),coilWeight);
        combed=mix(combed,flow*contrast,wrap);
      }
      // The reflected sky is broader and cooler than the warm key.
      // Adjacent filaments have slightly different longitudinal tilts.
      vec3 fibre=vFibre-N*dot(N,vFibre);
      fibre*=inversesqrt(max(.0001,dot(fibre,fibre)));
      vec3 skylight=mat3(viewMatrix)*vec3(0.,1.,0.);
      float sky=smoothstep(-.55,.82,dot(N,skylight));
      float tilt=.037*combed.y+.029*combed.x;
      float skyBand=dot(fibre,skylight+V)+.106+tilt;
      float sunBand=dot(fibre,L+V)-.17+tilt;
      float glancing=smoothstep(-.23,.8,dot(N,L));
      float root=smoothstep(1.472,1.532,vLocal.y);
      float amount=lightLevel*(.45+.55*root);
      float cover=smoothstep(.44,.96,hair)*root;
      float shine=exp2(-14.*skyBand*skyBand);
      float glint=exp2(-34.*sunBand*sunBand);
      float crown=pow(max(0.,dot(N,normalize(.68*V+.67*skylight))),11.);
      float combLight=exp2(-4.6*skyBand*skyBand);
      // A dark fibre has a cool, narrow reflection at its surface and
      // a softer, warmer reflection below it. Both follow the comb.
      silk*=mix(vec3(1.),vec3(.416,.422,.443),cover);
      silk+=vec3(.011,.012,.012)*amount*sky*(.044+.956*shine);
      silk+=vec3(.89,.951,.783)*key*(.0093*glint+.0018*rim)*glancing*root;
      silk+=cover*amount*vec3(.016,.018,.019)*crown*(.25+.75*combLight);
      float stray=exp2(-10.*(sunBand+.31)*(sunBand+.31));
      silk+=amount*glancing*stray*vec3(.0064,.0045,.0036);
      float upperLock=smoothstep(1.,46.,point.y);
      // Preserve a fine band of bounced light on the swept hair
      // above the ear. The high locks see less of the warm snow return.
      float sweep=(1.-smoothstep(33.,73.,point.y))*smoothstep(-6.,22.,point.y);
      sweep*=smoothstep(37.,67.,abs(point.x))*smoothstep(9.,38.,point.z);
      float velvet=pow(max(0.,dot(N,normalize(V+.73*skylight))),2.49);
      silk+=amount*sweep*vec3(.012,.012,.011)*velvet*(.21+.72*shine+.34*combLight);
      // Charcoal hair absorbs more of the blue snow fill than the silk.
      vec3 absorb=vec3(1.023,1.,.554)-vec3(.297,.333,.17)*upperLock;
      vec3 hairLight=silk*absorb;
      float intensity=dot(hairLight,vec3(.28,.61,.11));
      vec3 charcoal=mix(hairLight,vec3(1.085,1.005,.715)*intensity,.36);
      charcoal.b*=.78+.22*smoothstep(.002,.019,intensity);
      silk=mix(silk,charcoal,cover);
      // The swept locks lift into the part before bending around each ear.
      // Shift the two longitudinal lobes with that change of inclination.
      float arc=smoothstep(21.,61.,abs(point.x-2.))*smoothstep(-42.,15.,point.z);
      arc*=smoothstep(-1.,20.,point.y)*(1.-smoothstep(80.,113.,point.y))*cover;
      float lift=smoothstep(-26.,41.,point.x);
      float broadBand=skyBand+.427;
      float narrowBand=sunBand+.377;
      float scattered=exp2(-17.*broadBand*broadBand)*velvet;
      float exposure=smoothstep(-.13,.58,dot(fibre,V));
      float directBand=exp2(-8.*narrowBand*narrowBand)*glancing*exposure;
      float returnBand=mix(directBand,scattered,lift);
      silk*=1.-.83*(1.-lift)*arc*(1.-.37*exposure);
      silk+=amount*arc*returnBand*vec3(.050,.044,.039)*(.045+1.04*velvet);
      float satin=smoothstep(.002,.013,silk.g);
      silk*=mix(vec3(1.),vec3(1.135,.977,.46+.33*satin),cover);
      // The loops at the back reflect a broad patch of sky. Separate the
      // reflection along a bundle from the warmer return within the roll.
      // Both lobes follow the comb as the head turns under the same lights.
      float rolled=cover*smoothstep(.021,.099,vLocal.z);
      float belowRoll=1.-smoothstep(.034,.087,abs(vLocal.x));
      rolled*=smoothstep(1.513,1.594,vLocal.y-.061*belowRoll);
      // The inner turn under the silver comb receives less of the sky.
      float underComb=smoothstep(.029,.079,-vLocal.x)*smoothstep(.023,.061,vLocal.z);
      underComb*=1.-smoothstep(1.657,1.705,vLocal.y);
      rolled*=1.-.63*underComb;
      float cavity=smoothstep(.00071,.0061,vColor.g);
      float visibleSide=smoothstep(-.18,.82,facing);
      // A coarser band survives at playing distance, but follows the
      // same two comb directions as the close-up strands on the rolls.
      vec2 lock=vec2(0.);
      if(rolled>0.){
        lock=filaments(.46*phase.y,.46*footprint.y);
        if(turn>0.)lock=mix(lock,filaments(.46*swept,.46*sweptWidth),turn);
      }
      float glancingSky=dot(fibre,V+.69*skylight)+tilt+.084*lock.x+.076*lock.y;
      float threadBand=exp2(-24.*glancingSky*glancingSky);
      float scatterBand=exp2(-4.1*(glancingSky+.24)*(glancingSky+.24));
      float crest=pow(max(0.,dot(N,normalize(V+.66*skylight))),5.);
      float pool=(.18+.82*sky)*visibleSide*(.36+.64*cavity);
      vec3 high=vec3(.064,.061,.058)*threadBand*(.31+.69*crest);
      high+=vec3(.032,.029,.026)*scatterBand*(.17+.83*crest);
      high+=vec3(.026,.024,.023)*crown;
      silk+=rolled*amount*pool*(1.31*high+vec3(.0083,.0077,.0069)*scatterBand);
      float bundle=clamp(1.+.256*lock.x+.177*lock.y,.584,1.42);
      silk*=mix(1.,bundle*(.80+.20*cavity),rolled);
      silk+=vec3(.009,.007,.005)*rolled*amount*visibleSide*scatterBand*threadBand*bundle;
      // The hanging tresses sit below the swept mass. Skylight
      // reaches the outer fibres, while the hair next to the ear
      // receives a much broader and weaker reflection than the bun.
      float exposed=step(0.,point.x);
      float brush=.40+.34*visibleSide+.26*combLight;
      float returnSky=(.0011+.0127*exposed)*amount*brush*brush;
      vec3 reflected=vec3(1.13,1.,.62)*(returnSky+.53*intensity);
      silk=mix(silk,reflected,fall*root);
      float fleck=1.+(.84+.38*shine+.23*crown)*combed.x+.121*combed.y;
      silk*=mix(1.,clamp(fleck,.165,2.74),cover);
      // The drawn part follows the valley of the actual scalp, with short
      // crossing roots breaking its edges where the two sweeps meet.
      float mid=2.2+6.64*(1.-smoothstep(79.,107.,point.y));
      float divide=point.x-mid+.42*sin(.76*point.y)+.28*sin(2.2*point.y);
      float partSkin=1.-smoothstep(.33,4.18,abs(divide));
      partSkin*=smoothstep(48.,80.,point.z)*smoothstep(63.,76.,point.y);
      partSkin*=1.-smoothstep(108.,131.,point.y);
      float roots=sin(1.9*point.y+.95*abs(divide));
      silk+=cover*partSkin*vec3(.068,.027,.017)*(.24+.76*lightLevel)*(.83+.47*roots);
      outgoingLight=mix(skin,silk,hair);
      // Fine roots overlap the coarser scalp at the temples. Interpolate
      // across that narrow strip in the direction of hair growth.
      float templeRun=point.z-59.;
      float rootEdge=10.+.213*templeRun+.021*pow(max(0.,templeRun-16.),2.);
      rootEdge=mix(rootEdge,11.+.67*templeRun-.022*pow(max(0.,templeRun-30.),2.),covered);
      float strip=point.y-rootEdge;
      float rootBlend=smoothstep(49.,56.,abs(point.x-2.35))*smoothstep(2.,18.,templeRun);
      rootBlend*=1.-smoothstep(33.,46.,templeRun);
      rootBlend*=1.-smoothstep(2.,11.,abs(strip));
      if(rootBlend>0.){
        float line=strandCoord+1.44*sin(.18*point.z+.07*point.y);
        float fly=softness*(.68*sin(2.36*line)+.32*sin(4.73*line));
        float density=1.-smoothstep(-10.,11.,strip+2.3*fly);
        vec3 root=vec3(.005,.0036,.003)+density*vec3(.119,.052,.034);
        root*=(.29+.71*lightLevel)*(.84+.24*glancing)*(.86-.26*fly);
        outgoingLight=mix(outgoingLight,root,.80*rootBlend);
      }
      // Let the folded collar pick up exactly the same ambient light as the robe.
      float seam=1.-smoothstep(1.473,1.504,vLocal.y);
      float noon=smoothstep(.11,2.8,key.r);
      vec3 restPoint=vLocal;
      ${collarShade}
      outgoingLight=mix(outgoingLight,mix(binding,boundHair,hair),seam);
      if(vLocal.y<1.504){
        outgoingLight=lapels(outgoingLight,restPoint,N,L,V,noon,hair,vec2(0.,.5),0.);
        ${napeMargin}
      }
    }
    float lamp=.3*lantern.w+.7*max(0.,dot(N,mat3(viewMatrix)*lantern.xyz));
    outgoingLight+=vec3(1.04,.44,.159)*lamp*base;
  #endif
  #include <opaque_fragment>
`

// At the edge of a fold MSAA may cover a subpixel even though the
// pixel centre lies outside its triangle. Keep colour and atlas samples
// on the contributing face, especially along the tragus and nostrils.
function surfaceSamples(source,stage){
  for(const field of ['color','uv','normal']){
    const name=field+'_pars_'+stage
    const chunk=T.ShaderChunk[name].replace(/varying (vec[234] v(?:Color|MapUv|Normal);)/g,'centroid varying $1')
    source=source.replace('#include <'+name+'>',chunk)
  }
  return source
}

export async function loadChelan(){
  const [head,body,map,brocade,groom,hand]=await Promise.all([
    streamMesh('chelan'),streamMesh('qingling'),surfaceMap(pigmentMap),surfaceMap(woven),streamMesh('groom'),streamMesh('palm')
  ])
  const {geo:geometry,closeCount,solidCount,strands,guides}=readHead(head,groom)
  const grain=skinGrain()
  const ears=auricleRelief()
  const garment=readWardrobe(body,unit,eyeHeight,guides,geometry,strands)
  const palm=readPalm(hand)
  return rig=>{
    // Fit the whole coiffure, face and hair roots together. The neck
    // fades into the unscaled collar through turnAt on both meshes.
    const headScale=.910
    const neck=rig.head.pivot
    const eyeLine=neck.position.y+.0115+(eyeHeight-neck.position.y)*headScale
    neck.position.y+=.0115
    neck.scale.setScalar(headScale)
    const headPose=new T.Matrix4()
    const dress=dressPlayer(rig,garment,brocade,headPose,palm)
    const attend=attention(rig.root,eyeLine)
    const stance=swordStance(rig)
    const nuance={value:new T.Vector4()}
    const emotion={value:new T.Vector4()}
    const expression={value:new T.Vector4()}
    const surface=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:.66})
    const pose={emotion,expression,nuance,headPose:{value:headPose}}
    const lidFilter={value:new T.Vector2()}
    const viewport=new T.Vector4()
    surface.onBeforeCompile=shader=>{
      shader.uniforms.lidFilter=lidFilter
      Object.assign(shader.uniforms,pose)
      shader.uniforms.skinTile={value:grain}
      shader.uniforms.earTile={value:ears}
      shader.uniforms.lantern=rig.lantern
      shader.vertexShader=surfaceSamples(shader.vertexShader,'vertex')
      shader.fragmentShader=surfaceSamples(shader.fragmentShader,'fragment')
      shader.vertexShader=skinning+'attribute vec3 detail,closedNormal; attribute float comb; varying float vComb; varying vec3 earUp; centroid varying vec3 vLocal,vFibre,vDetail,vPigment;\n'+
        shader.vertexShader.replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          float turn=turnAt(position);
          objectNormal=normalize(mix(objectNormal,closedNormal,expression.z));
          objectNormal=normalize(mix(objectNormal,mat3(headPose)*objectNormal,turn));
          vec3 neckline=position;
          easeNeckline(neckline,objectNormal);
        `).replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
      shader.fragmentShader=crossCollar+portrait+shader.fragmentShader
        .replace('#include <map_fragment>',`
          float chart=step(.0008,vMapUv.x)*step(vDetail.z,3.5);
          vec3 rest=texture2D(map,vMapUv).rgb;
          float fade=smoothstep(1.15,3.9,length(vViewPosition));
          float mapped=chart*(.93-.74*fade)*smoothstep(1.472,1.488,vLocal.y);
          // Object space in millimetres. Feather between the painted charts
          // and the scan pigment where the unwrap crosses the alar rim.
          vec3 point=vec3(2.35,0.,0.)+vec3(-vLocal.x,vLocal.y-1.589,-vLocal.z)/.001102;
          float wing=smoothstep(96.,106.,point.z)*(1.-smoothstep(13.,21.,abs(point.x-1.4)));
          wing*=smoothstep(-50.,-42.,point.y)*(1.-smoothstep(-36.,-29.,point.y));
          float browPlane=(1.-smoothstep(5.,15.,length(point.xy-vec2(10.,38.))))*smoothstep(96.,106.,point.z);
          float outer=smoothstep(45.,56.,abs(point.x-2.));
          float earDepth=point.z-6.*step(0.,point.x);
          float ear=outer*smoothstep(-17.,-2.,earDepth)*(1.-smoothstep(26.,41.,earDepth));
          ear*=smoothstep(-51.,-38.,point.y)*(1.-smoothstep(-5.,9.,point.y));
          float neck=smoothstep(-107.,-84.,point.y)*(1.-smoothstep(-47.,-21.,point.y));
          neck*=smoothstep(18.,29.,abs(point.x-2.))*(1.-smoothstep(37.,60.,earDepth));
          float underHair=smoothstep(34.,46.,abs(point.x))*(1.-smoothstep(-12.,8.,point.y));
          underHair*=smoothstep(-87.,-54.,point.y)*(1.-smoothstep(-7.,16.,earDepth));
          // Behind the lobes the ear chart extends down into
          // bare neck. Keep the chart off the neck-facing strip.
          float underLobe=(1.-smoothstep(42.,51.,abs(point.x-2.)))*smoothstep(21.,32.,abs(point.x-2.));
          underLobe*=smoothstep(-8.,6.,earDepth)*(1.-smoothstep(26.,40.,earDepth));
          underLobe*=smoothstep(-53.,-45.,point.y)*(1.-smoothstep(-38.,-26.,point.y));
          float sheltered=max(max(ear,underLobe),max(neck,underHair))*(1.-smoothstep(.06,.81,vDetail.z));
          mapped*=1.-wing-.8*browPlane-.984*sheltered;
          // The underside of the lobe meets an unwrapped gap. Use the
          // continuous vertex pigment across both sides of that UV cut.
          vec3 earFold=(point-vec3(-47.,-32.,4.))*vec3(.064,.096,.09);
          mapped*=smoothstep(.32,1.12,dot(earFold,earFold));
          // The jewellery in the original capture was joined to the bun.
          // The restored hair under each pin uses its own pigment.
          float underPin=smoothstep(18.,42.,point.y)*(1.-smoothstep(2.,29.,point.z));
          underPin*=smoothstep(25.,54.,abs(point.x))*smoothstep(.81,.99,vDetail.z);
          float scalp=smoothstep(3.,42.,point.y)*smoothstep(.73,.98,vDetail.z);
          mapped*=1.-max(underPin,.817*scalp);
          // A sliver of the ear chart spills onto the hair behind it.
          float spill=smoothstep(.04,.23,rest.r-vColor.r)*smoothstep(.87,.98,vDetail.z);
          mapped*=1.-spill*(1.-smoothstep(-11.,8.,point.z))*smoothstep(24.,41.,abs(point.x));
          diffuseColor.rgb=mix(vColor.rgb,rest,mapped);
          float oldPin=underPin*(1.-step(1.45,vDetail.z));
          diffuseColor.rgb=mix(diffuseColor.rgb,min(diffuseColor.rgb,vec3(.0098,.0088,.0084)),oldPin);
          // The scan contains a narrow cool cast through the left cheek.
          // Follow the cheek in object space so the correction turns with it.
          float drop=point.y+45.;
          float across=point.x+40.+.205*drop-.009*drop*drop;
          float cheekBlend=(1.-smoothstep(.35,5.8,abs(across)))*smoothstep(72.,88.,point.z);
          cheekBlend*=smoothstep(-76.,-61.,point.y)*(1.-smoothstep(-45.,-31.,point.y));
          diffuseColor.rgb+=vec3(.048,.023,.014)*cheekBlend;
          // Lower contrast on the part of the scanned forehead which
          // already contains a vertical highlight from the capture light.
          vec2 centre=point.xy-vec2(2.,0.);
          float facePlane=smoothstep(82.,102.,point.z)*(1.-smoothstep(.02,.64,vDetail.z));
          float forehead=facePlane*smoothstep(18.,32.,point.y)*(1.-smoothstep(48.,63.,point.y));
          forehead*=1.-smoothstep(17.,36.,abs(centre.x));
          vec3 evenTint=mix(vec3(.575,.322,.265),vec3(.735,.466,.411),smoothstep(-23.,23.,centre.x));
          diffuseColor.rgb=mix(diffuseColor.rgb,evenTint,.68*forehead);
          float nasal=1.-smoothstep(5.,14.,abs(centre.x));
          nasal*=smoothstep(-35.,-20.,centre.y)*(1.-smoothstep(8.,26.,centre.y))*facePlane;
          float hot=smoothstep(.60,.94,diffuseColor.r);
          diffuseColor.rgb*=1.-nasal*(vec3(.012,.061,.033)+.098*hot);
          // Equalise the two sockets and restore warm pigmentation at the
          // crease. The brow fibres should keep their own darker colour.
          float orbital=facePlane*(1.-smoothstep(8.,22.,abs(abs(centre.x)-32.)));
          float brow=orbital*smoothstep(6.,13.,point.y)*(1.-smoothstep(18.,26.,point.y));
          float browHair=brow*(1.-smoothstep(.19,.46,diffuseColor.r));
          diffuseColor.rgb*=1.-vec3(.065,.115,.155)*browHair;
          diffuseColor.rgb+=vec3(.016,.012,.010)*browHair;
          float shadow=orbital*(1.-smoothstep(5.,16.,abs(point.y+9.)));
          float returnLight=shadow*(1.-smoothstep(.205,.57,diffuseColor.r))*smoothstep(.05,.22,diffuseColor.r);
          diffuseColor.rgb+=returnLight*vec3(.074,.034,.022);
          diffuseColor.rgb*=1.+vec3(.045,-.012,-.04)*orbital*(1.-smoothstep(6.,18.,abs(point.y)));
          vec2 tipOffset=(centre-vec2(.8,-35.))*vec2(.204,.252);
          float skinTip=exp(-dot(tipOffset,tipOffset))*smoothstep(114.,119.,point.z);
          diffuseColor.rgb+=skinTip*vec3(.028,-.004,.008);
          // The side charts contain unequal baked illumination. Remove the
          // low-frequency bias on the planes that faced the capture lamps.
          // Both slope and masks live in the bind pose, for every camera.
          float slopeX=clamp(vComb,-1.,1.);
          float cheekArc=smoothstep(18.,47.,abs(centre.x))*(1.-smoothstep(57.,70.,abs(centre.x)));
          float malar=1.-smoothstep(7.,32.,abs(point.y+28.));
          float lowerFace=smoothstep(-96.,-67.,point.y)*(1.-smoothstep(-8.,2.,point.y));
          float lipSide=(1.-smoothstep(.5,1.19,length((centre-vec2(0.,-63.))*vec2(.05,.116))));
          float volume=smoothstep(29.,63.,point.z)*(1.-smoothstep(.04,.65,vDetail.z));
          float sidePlane=smoothstep(.43,.84,abs(slopeX));
          float balance=lowerFace*cheekArc*(.073+.203*malar)*(.24+.76*sidePlane);
          balance+=.261*lipSide*smoothstep(3.,16.,abs(centre.x))*(.25+.75*sidePlane);
          balance+=.185*wing*sidePlane;
          float tone=balance*volume*clamp(.55*slopeX-.45*clamp(centre.x*.11,-1.,1.),-1.,1.);
          diffuseColor.rgb*=1.+tone*vec3(.97,1.29,1.46);
          // Ease the two abrupt scalp edges along the direction of growth.
          float part=point.x-10.;
          float run=abs(part);
          float right=step(0.,part);
          float slope=mix(.37,.89,right)+run*mix(.0095,.0061,right);
          float path=point.y-67.+run*slope;
          float fringe=smoothstep(14.,25.,point.y)*smoothstep(87.,102.,point.z)*
            (1.-smoothstep(38.,50.,run))*(1.-smoothstep(5.,mix(14.,36.,right),abs(path)));
          if(fringe>0.){
            float lock=path+.21*run+.72*sin(.19*part-.24*path);
            float strand=.52*sin(lock*3.9)+.32*sin(lock*7.2)+.16*sin(lock*12.1);
            float tip=path+1.45*strand+.56*sin(part*.86);
            vec3 root=mix(vec3(.36,.185,.135),vec3(.017,.010,.007),smoothstep(-8.,2.,tip));
            float cover=mix(.56,.33+.64*smoothstep(-4.,6.,tip),right)*smoothstep(1.,11.,run);
            cover=mix(cover,.88,right*smoothstep(27.,36.,run)*smoothstep(-4.,1.,tip));
            // Return skin through the gaps in the two sweeps. Continue
            // the short hairs over the former atlas break on the brow.
            float crossing=right*smoothstep(10.,17.,run)*(1.-smoothstep(28.,41.,run));
            float veil=crossing*smoothstep(4.,13.,tip)*(.77+.13*strand)*sqrt(fringe);
            vec3 dark=vec3(.012,.0086,.0068)*(1.+.32*strand);
            diffuseColor.rgb=mix(diffuseColor.rgb,root,fringe*cover);
            diffuseColor.rgb=mix(diffuseColor.rgb,dark,veil);
          }
          diffuseColor.rgb*=mix(vPigment,vec3(1.),sheltered);
          // Part of the old sideburn shadow was baked into bare skin.
          // Resolve the gaps beneath the physical wisps before lighting.
          float temple=smoothstep(45.,54.,abs(point.x-2.))*(1.-smoothstep(.06,.81,vDetail.z));
          float openSide=1.-step(0.,point.x);
          float track=earDepth-(.19+.18*openSide)*max(0.,point.y+19.);
          temple*=smoothstep(21.+7.*openSide,37.+11.*openSide,track)*(1.-smoothstep(51.+8.*openSide,75.,track));
          temple*=smoothstep(-64.,-42.,point.y)*(1.-smoothstep(-7.,9.,point.y));
          float tintLoss=1.-smoothstep(.028,.33,diffuseColor.r);
          diffuseColor.rgb+=temple*(.54+.46*openSide)*(.20+.80*tintLoss)*vec3(.169,.079,.054);
          // The fine crease unfolds on closure. Release its baked occlusion
          // only on the upper lid, retaining pigment at the lash roots.
          float fold=(1.-step(1.,vDetail.z))*smoothstep(1.2,5.7,-vDetail.x);
          fold*=smoothstep(1.589,1.594,vLocal.y)*smoothstep(.38,.89,expression.z);
          vec3 eyelid=vec3(.395,.198,.147);
          diffuseColor.rgb=mix(diffuseColor.rgb,eyelid,.69*fold);
          if(expression.z>.62 && point.z>86. && abs(point.y)<11. && vDetail.z<1.){
            // The two edges meet under the lash line. Shade that thin
            // contact on the moving lids, leaving the tear ducts exposed.
            float reach=abs(point.x-1.91);
            float closed=-3.66+.43*(1.-smoothstep(19.,28.,reach))
                         +3.44*smoothstep(33.1,44.9,reach);
            float distanceToLash=abs(point.y+vDetail.x*expression.z-closed);
            // Beyond portrait distance the individual lash ribbons fade.
            // Fit the root height to their measured travel, then integrate
            // the fringe below it over a pixel while the two lids meet.
            float pixel=max(.001,lidFilter.x);
            float offset=reach-30.;
            float travel=max(0.,8.64-.037*offset*offset);
            float margin=closed+travel*(1.-expression.z)-.86;
            float gap=abs(point.y+vDetail.x*expression.z-margin);
            float overlap=clamp(.5*pixel+.72-gap,0.,min(pixel,1.44));
            float line=1.-smoothstep(.14,.74,distanceToLash);
            float meeting=mix(line,overlap/pixel,lidFilter.y)*smoothstep(.62,.985,expression.z);
            meeting*=smoothstep(17.6,21.,reach)*(1.-smoothstep(41.5,45.3,reach));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.047,.016,.012),.73*meeting);
          }
        `)
        .replace('#include <color_fragment>','')
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 rollAndHollow=vec2(0.);
          vec4 earGrain=vec4(0.);
          // fwidth and texture gradients refer to the rest surface, even
          // when only a fraction of a pixel belongs to the ear.
          vec2 backDown=vec2(27.-earDepth,-point.y);
          vec2 earUv=(backDown+vec2(9.,12.))/vec2(96.,64.);
          vec2 gx=dFdx(earUv),gy=dFdy(earUv);
          float pinna=ear*(1.-smoothstep(.03,.67,vDetail.z));
          pinna*=smoothstep(51.,62.,abs(point.x-2.35));
          if(pinna>0.){
            // The back of each ear has its own surface. Stop the
            // relief at the rim instead of projecting through the pinna.
            vec3 side=normalize(vFibre);
            pinna*=smoothstep(-.12,.5,dot(side,normal));
            earUv.x=clamp(earUv.x,.01,.49)+.5*step(0.,point.x);
            vec4 relief=textureGrad(earTile,earUv,gx,gy);
            vec2 cells=vec2(96.,64.)/57.;
            earGrain=textureGrad(skinTile,backDown/57.,gx*cells,gy*cells)-.5;
            vec2 slope=(relief.rg*255.-128.)/200.;
            vec3 back=cross(side,earUp)*sign(vLocal.x);
            vec3 gradient=slope.x*back-slope.y*earUp;
            gradient-=normal*dot(normal,gradient);
            normal=normalize(normal-.86*pinna*gradient);
            nonPerturbedNormal=normal;
            rollAndHollow=pinna*relief.ba;
          }
        `)
        .replace('#include <opaque_fragment>',light)
    }
    const face=new T.Mesh(geometry,surface)
    face.name='清灵 · 澈岚'
    face.receiveShadow=true
    attachStrands(face,strands,skinning,pose)
    // Switch index ranges, keeping the shader, fitted socket and expression shared.
    const anchor=new T.Vector3()
    let close=true
    face.onBeforeRender=(renderer,scene,camera)=>{
      anchor.set(0,eyeLine,0).applyMatrix4(face.matrixWorld)
      const scale=anchor.distanceTo(camera.position)/camera.projectionMatrix.elements[5]
      if(expression.value.z>.62){
        // Width of a pixel in scan units, and the fade of the actual lash fibres.
        const width=2*scale/(headScale*unit*renderer.getCurrentViewport(viewport).w)
        lidFilter.value.set(width,T.MathUtils.smoothstep(scale,.46,.88))
      }
      close=scale<(close ? .99 : .89)
      if(strands){
        const first=close ? 0 : strands.userData.middle
        strands.setDrawRange(first,scale<2.95 ? strands.index.count-first : 0)
      }
      if(close)geometry.setDrawRange(0,solidCount)
      else geometry.setDrawRange(closeCount,geometry.index.count-closeCount)
    }
    rig.upper.model.add(face)
    function animate(motion){
      const head=rig.head.pivot.rotation
      const shoulder=rig.upper.pivot.rotation
      // The captured wrist roll also drives the fitted fingers and sleeves.
      // A second altitude envelope would fold the wrist twice on landing.
      const glide=T.MathUtils.clamp(motion.gesture.poise,0,1)
      head.z+=motion.gesture.tilt
      shoulder.x+=.111*glide
      shoulder.y+=.218*glide
      shoulder.z-=.035*glide
      head.x-=.094*glide
      head.y-=.193*glide
      head.z+=.059*glide
      stance.advance(motion,glide,shoulder,head)
      const yaw=head.y+shoulder.y+rig.hips.rotation.y
      const pitch=head.x+shoulder.x
      const look=attend(motion,rig.root.userData.lookAtCall,yaw,pitch)
      head.y+=look.neck
      head.x+=look.pitch
      head.z+=look.tilt
      shoulder.y+=look.chest
      shoulder.z+=.114*look.tilt
      nuance.value.set(look.brow,look.squint,look.breath,look.asymmetry)
      expression.value.set(look.yaw,look.elevation,look.lid,motion.time)
      const temple=dress(motion,glide,stance)
      emotion.value.set(look.cheek,look.smile,look.focus,temple)
    }
    return {animate,balance:stance.balance}
  }
}
