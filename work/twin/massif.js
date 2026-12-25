import * as T from 'three'
import {skyLight} from './firmament.js'
import {faceSample} from './rock-face.js'
import {copses} from './forest.js'

// Aerial perspective must be continuous across trail masonry and distant
// relief. At real mountain scale even the opposite slope can be 2 km away.
export const mountainAir=`
  float sunAlign=pow(max(dot(ray,normalize(vec3(-.663,.04,-.748))),0.),12.);
  float hollow=smoothstep(5.,347.,cameraPosition.y-groundPoint.y);
  vec3 air=mix(vec3(.196,.294,.421),vec3(.63,.512,.468),smoothstep(700.,6200.,d));
  air=mix(air,vec3(1.,.595,.31),sunAlign*.84);
  float optical=.00038*d+.31*hollow+.128*smoothstep(38.,370.,d);
  optical+=.051*smoothstep(15.,117.,d)*exp(-.018*abs(cameraPosition.y-groundPoint.y));
  vec3 rim=mix(vec3(.585,.388,.387),vec3(.956,.52,.33),sunAlign*.83);
  air=mix(air,rim,smoothstep(3000.,6000.,d));
  optical+=3.8*smoothstep(3600.,6400.,d);
  if(orbit.w>=0.)air=aerial(ray)*(1.-.29*exp(-d*.00071));
  outgoingLight=mix(outgoingLight,air,1.-exp(-optical));
`

// The last stretch of Huashan is a bare granite cap. Keep the same
// metre-space fracture field as the fitted shelves. Dry litter collects
// in hollows, not over the whole crown when the camera pulls back.
const southPeakSurface=`
  float summitDistance=distance(P.xz,crestPoint.xz);
  if(summitDistance<206.){
    vec3 axis=P-crestPoint;
    vec2 bedUV=mat2(crestDirection,vec2(-crestDirection.y,crestDirection.x))*axis.xz;
    float fallLine=bedUV.x+.41*bedUV.y+.24*axis.y;
    float dip=bedUV.y-.24*bedUV.x+.32*axis.y;
    vec2 veinAxis=vec2(fallLine,dip);
    float joint=texture2D(veilMap,veinAxis*vec2(.051,.011)+vec2(shade,canopy)*.076).r-.5;
    float band=texture2D(veilMap,veinAxis*vec2(.018,.071)+.16*joint).r-.5;
    float grit=texture2D(bedMap,turn*veinAxis*.42+.096*band).r-.695;
    float fold=joint+.29*band+.11*grit;
    float edge=smoothstep(.002,.026+fwidth(fold),abs(fold));
    float line=(1.-edge)*smoothstep(-.09,.086,band-.33*canopy);
    float tone=clamp(.82+.43*joint+.61*band+.78*grit-.53*line,.26,1.34);
    vec3 granite=vec3(.232,.222,.207)*strata.r*tone;
    granite=mix(granite,vec3(.078,.087,.051)*strata.r,.47*strata.b);
    granite+=vec3(.058,.052,.046)*strata.a;
    float debris=.31*shade+.48*canopy+.65*joint+.34*band-.39*grit;
    float scrub=smoothstep(-.26,.24,debris)*smoothstep(.54,.91,up);
    float meadow=smoothstep(22.,54.,summitDistance);
    // Thin rock pavements emerge along the continuation of the three
    // main ribs. Break their edges where soil pools in a cross joint.
    float seamX=fallLine+8.*band+6.*shade+3.4*canopy;
    float width=min(abs(seamX-12.),min(abs(seamX+5.),abs(seamX+25.)));
    float spur=1.-smoothstep(1.2,6.9,width);
    spur*=smoothstep(12.,23.,summitDistance)*(1.-smoothstep(31.,79.,summitDistance));
    float cover=mix(.07,.94,smoothstep(5.,40.,summitDistance))*mix(scrub,.81,.62*meadow);
    cover*=1.-.87*spur;
    granite*=1.-.29*spur;
    vec3 earth=mix(vec3(.157,.089,.035),vec3(.042,.061,.037),smoothstep(-.18,.21,canopy+.62*joint+.64*treeLine));
    earth*=clamp(.91+1.24*grit+1.21*band+.97*canopy,.32,1.53);
    float shelf=1.-smoothstep(74.,206.,summitDistance);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(granite,earth,cover),shelf);
    float erosion=strata.g+.064*joint+.035*band+.019*grit-.018*line;
    float depth=mix(.18,.88,smoothstep(5.,32.,d));
    relief=mix(relief,erosion*depth,shelf*(1.-.52*cover));
  }
`

// Rubble and intermittent scrub on the warmer slope across the gorge.
// Vary the exposure of the ochre beds with the incline and folded strata.
const hengGorge=`
  float shoulder=1.-smoothstep(450.,750.,length(P.xz));
  if(shoulder>0.){
    vec2 escarpment=vec2(.49*P.x-.87*P.z,P.y-.207*P.x+.17*P.z);
    float cut=texture2D(veilMap,escarpment*vec2(.033,.009)+vec2(.11*basin,.079*shade)).r-.5;
    float seam=texture2D(veilMap,escarpment*vec2(.012,.13)+.147*cut).r-.5;
    float stone=smoothstep(.14,.71,.73-up+.36*cut+.48*seam);
    float stain=smoothstep(-.11,.27,shade+.44*cut+.53*treeLine+.26*seam);
    float shelter=smoothstep(.33,.89,up+.47*treeLine+.28*seam);
    vec3 shale=vec3(.228,.155,.106)*strata.r*clamp(.88+1.27*cut+.78*seam,.35,1.23);
    vec3 grass=mix(vec3(.068,.066,.024),vec3(.152,.064,.023),fall)*foliage;
    vec3 face=mix(diffuseColor.rgb*.84,shale,.86*stone);
    face=mix(face,grass,(.26+.61*stain)*shelter);
    diffuseColor.rgb=mix(diffuseColor.rgb,face,shoulder);
    relief+=shoulder*stone*(.15*cut+.068*seam);
  }
`

function material(world){
  const dry=world.site==='heng'
  const granite=world.site==='hua'
  const paint=new T.MeshLambertMaterial({fog:false})
  paint.customProgramCacheKey=()=>granite?'mountain-survey-hua':dry?'mountain-survey-heng':'mountain-survey'
  paint.onBeforeCompile=shader=>{
    if(granite){
      const [,x,z,elevation]=world.summit
      shader.uniforms.crestPoint={value:new T.Vector3(x,elevation,z)}
      shader.uniforms.crestDirection={value:new T.Vector2(Math.cos(world.crestAngle),Math.sin(world.crestAngle))}
    }
    Object.assign(shader.uniforms,{
      ...world.assets.daylight,rockMap:{value:world.assets.cliff},veilMap:{value:world.assets.noise},
      bedMap:{value:world.assets.grain},
      exposed:{value:granite?.94:dry?.887:.688},
      rockTint:{value:new T.Color(granite?0xc8beb0:dry?0xb68464:0x998779)},
      woodTint:{value:new T.Color(dry?0x736243:world.site==='zhu'?0x495a3e:0x5b593f)}
    })
    shader.vertexShader=`
      attribute vec2 skyAccess;
      varying vec2 exposure;
      varying vec3 terrainPoint,terrainNormal;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      exposure=skyAccess;
      terrainPoint=position;
      terrainNormal=normal;`)
    shader.fragmentShader=`
      varying vec3 terrainPoint,terrainNormal;
      varying vec2 exposure;
      uniform float exposed;
      uniform vec3 rockTint,woodTint;
      uniform sampler2D rockMap,veilMap,bedMap;
      ${granite?'uniform vec3 crestPoint; uniform vec2 crestDirection;':''}
      ${skyLight}
      ${faceSample}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 N=normalize(terrainNormal);
      vec3 P=terrainPoint;
      float d=distance(P,cameraPosition);
      vec2 s=P.xz+P.y*vec2(.137,-.22);
      mat2 turn=mat2(.824,.566,-.566,.824);
      float basin=texture2D(veilMap,s*.00083).r-.5;
      float folds=texture2D(veilMap,turn*s*.0021+basin*.28).r-.5;
      float treeLine=texture2D(veilMap,s*.0061+vec2(folds,basin)*.25).r-.5;
      float shade=texture2D(veilMap,turn*s*.034+.14*treeLine).r-.5;
      float canopy=texture2D(veilMap,s*.105+vec2(folds,treeLine)*.19).r-.5;
      float bed=basin*.46+folds*.61+treeLine*.92+.41*shade;
      float up=N.y;
      float woods=smoothstep(exposed-.14,exposed+.16,up+.48*bed)*smoothstep(.54,.846,up);
      vec4 strata=schist(P,N,rockMap,bedMap,veilMap,d);
      float foliage=clamp(.823+1.18*bed+1.26*shade+1.39*canopy,.26,1.74);
      vec3 forest=woodTint*foliage;
      float fall=smoothstep(.069,.33,treeLine+.57*basin-.6*shade);
      forest+=vec3(.166,.048,.009)*fall*foliage;
      vec3 rock=rockTint*strata.r*clamp(.826+.58*folds+.49*basin,.48,1.14);
      rock=mix(rock,vec3(.083,.089,.03)*strata.r,strata.b*.58);
      rock+=vec3(.059,.053,.047)*strata.a;
      float relief=strata.g*(1.-.64*woods);
      float trail=1.-smoothstep(28.,105.,d);
      if(d<160.){
        // Oak litter and broken shale meet at the edge of a ledge. Two
        // pitches rotate independently so long approaches have no tile seams.
        vec2 gravel=turn*s*.28+vec2(shade,canopy)*.12;
        float soil=texture2D(bedMap,gravel).r-.695;
        float pebbles=texture2D(bedMap,turn*gravel*3.79+vec2(.011*soil,.067*shade)).r-.695;
        float needles=texture2D(veilMap,turn*s*1.55+.032*soil).r-.5;
        float litter=texture2D(veilMap,s*.37+.13*canopy).r-.5;
        float loam=.39*treeLine+.42*shade+.62*canopy+.63*litter+.43*needles;
        float moss=smoothstep(-.16,.32,.16*bed+.052+loam-.37*pebbles);
        vec3 earth=mix(vec3(.123,.078,.041),vec3(.063,.082,.033),moss);
        float talus=smoothstep(.118,.37,soil+.42*pebbles+.22*needles);
        earth=mix(earth,vec3(.156,.119,.081),talus*.61);
        float crumb=clamp(.964+1.84*soil+1.33*pebbles+.71*needles+.53*litter,.46,1.47);
        forest=mix(forest,earth*crumb,trail);
        float floorHeight=.059*soil+.02*pebbles+.004*needles+.009*litter;
        relief=mix(relief,floorHeight,trail*woods);
        rock*=1.+trail*(.39*pebbles+.21*needles)*smoothstep(.51,.9,up);
        rock=mix(rock,earth*crumb,.48*trail*smoothstep(.72,.96,up));
      }
      diffuseColor.rgb=mix(rock,forest,woods);
      ${granite?southPeakSurface:''}
      ${dry?hengGorge:''}
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      if(d<1200.){
        relief*=1.-smoothstep(240.,1090.,d);
        vec3 a=-dFdx(vViewPosition),b=-dFdy(vViewPosition);
        vec3 u=cross(b,normal),v=cross(normal,a);
        float det=dot(a,u);
        vec3 bumpy=normalize(normal-(dFdx(relief)*u+dFdy(relief)*v)*sign(det)/max(abs(det),.0000001));
        normal=normalize(mix(normal,bumpy,.54));
      }
    `).replace('#include <opaque_fragment>',`
      vec3 groundPoint=terrainPoint;
      vec3 ray=normalize(terrainPoint-cameraPosition);
      outgoingLight=reflectedLight.indirectDiffuse*mix(vec3(.39,.483,.62),vec3(1.03),exposure.r);
      outgoingLight+=reflectedLight.directDiffuse*mix(vec3(.096,.144,.219),vec3(1.),orbit.w<0.?exposure.g:1.);
      float haze=smoothstep(95.,890.,d);
      outgoingLight*=mix(vec3(1.),vec3(.597,.669,.761),haze);
      ${mountainAir}
      #include <opaque_fragment>`)
  }
  return paint
}

export function mountains(world,heights){
  if(world.site==='hua'){
    // Only the small packed summit batch fits in the local shadow map.
    const [,x,z]=world.summit
    for(const mesh of world.scene.children){
      if(mesh.name!=='granite' || Math.hypot(mesh.position.x-x,mesh.position.z-z)>40)continue
      mesh.material.defines={...mesh.material.defines,HUA_CREST:1}
      mesh.castShadow=true
    }
  }
  copses(world,mountainAir)
  const {xs,zs,lightOffset}=world.terrain
  const cols=xs.length,rows=zs.length
  const points=new Float32Array(heights.length*3)
  const normal=new Float32Array(points.length)
  // Central differences at the same shared vertices keep the shading
  // smooth across tile boundaries, including the nonuniform outer grid.
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*cols+i
    const a=Math.max(0,i-1),b=Math.min(cols-1,i+1)
    const c=Math.max(0,j-1),d=Math.min(rows-1,j+1)
    points[k*3]=xs[i]
    points[k*3+1]=.05*heights[k]
    points[k*3+2]=zs[j]
    const x=(heights[j*cols+a]-heights[j*cols+b])*.05/(xs[b]-xs[a])
    const z=(heights[c*cols+i]-heights[d*cols+i])*.05/(zs[d]-zs[c])
    const length=Math.hypot(x,1,z)
    normal[k*3]=x/length
    normal[k*3+1]=1/length
    normal[k*3+2]=z/length
  }
  const positions=new T.BufferAttribute(points,3),normals=new T.BufferAttribute(normal,3)
  const access=lightOffset==null?new Uint8Array(heights.length*2).fill(255):
    new Uint8Array(world.buffer,lightOffset,heights.length*2)
  const light=new T.BufferAttribute(access,2,true)
  const paint=material(world)
  const tile=104
  for(let z=0;z<rows-1;z+=tile)for(let x=0;x<cols-1;x+=tile){
    const endX=Math.min(cols-1,x+tile),endZ=Math.min(rows-1,z+tile)
    const indices=new Uint32Array(6*(endX-x)*(endZ-z))
    let n=0,lo=Infinity,hi=-Infinity
    for(let j=z;j<=endZ;j++)for(let i=x;i<=endX;i++){
      const a=j*cols+i
      lo=Math.min(lo,heights[a])
      hi=Math.max(hi,heights[a])
      if(i===endX || j===endZ)continue
      indices[n++]=a
      indices[n++]=a+cols
      indices[n++]=a+1
      indices[n++]=a+1
      indices[n++]=a+cols
      indices[n++]=a+cols+1
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',positions)
    g.setAttribute('normal',normals)
    g.setAttribute('skyAccess',light)
    g.setIndex(new T.BufferAttribute(indices,1))
    g.boundingBox=new T.Box3(new T.Vector3(xs[x],lo*.05,zs[z]),new T.Vector3(xs[endX],hi*.05,zs[endZ]))
    g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(g,paint)
    mesh.receiveShadow=true
    mesh.renderOrder=1
    world.scene.add(mesh)
  }
}
