import * as T from 'three'
import {Frame} from './west-architecture.js'
import {Surface,rgb,tau} from './sculpt.js'
import {roundProfile} from './gallery-detail.js'
import {studyY,teaTable,moonX,doorZ,music} from './mei-ground.js'
import {windField} from './lake-wind.js'

const {sin,cos,PI}=Math
const bronze=rgb(0xd79d58),wax=rgb(0x905430),walnut=rgb(0x51241e)
const trim=rgb(0x241517),wine=rgb(0x862d20),reed=rgb(0xdeb06b)
const clay=rgb(0xad4925),foot=rgb(0x4c2117),umber=rgb(0x7a2817)
const celadon=rgb(0xc8e1d6),jade=rgb(0x528684),tea=rgb(0x905128)

function furniture(f){
  const {timber,metal}=f.art
  const {width,depth,top}=teaTable
  const drop=top-studyY
  f.box(timber,0,-.08,0,width-.09,.103,depth-.08,walnut)
  f.box(timber,0,-.048,0,width-.015,.017,depth-.011,trim)
  f.box(timber,0,-.021,0,width,.042,depth,wax)
  for(const side of [-1,1]){
    const edge=f.at(0,0,side*(depth*.5-.025))
    edge.box(timber,0,.011,0,width-.044,.022,.043,walnut)
    edge.box(metal,0,-.02,side*.025,width-.046,.004,.004,bronze)
    f.box(timber,0,-.226,side*.179,1.08,.037,.042,walnut)
    for(const hand of [-1,1]){
      const leg=f.at(.524*hand,0,.176*side)
      leg.box(timber,0,-drop*.5,0,.078,drop-.012,.077,walnut)
      leg.box(metal,0,-drop+.039,0,.082,.063,.081,bronze)
      leg.box(timber,0,-drop+.009,0,.091,.024,.089,trim)
      leg.rod(timber,[[0,-.31,0],[-.047*hand,-.211,0],[-.13*hand,-.152,0],[-.2*hand,-.117,0]],
        [.024,.018,.022,.037],wax,7)
    }
    f.box(timber,side*.611,.012,0,.061,.033,depth-.04,walnut)
    for(let i=-2;i<=2;i++)f.box(timber,side*.545,.007,i*.061,.044,.016,.042,wine)
  }
  // A recessed tray with a split-bamboo grate and a raised edge.
  f.box(timber,0,.019,0,.972,.038,.399,trim)
  for(let i=-16;i<=16;i++)f.box(timber,.027*i,.044,0,.024,.015,.342,i%2?wax:walnut)
  for(const side of [-1,1]){
    f.box(timber,0,.047,.184*side,.974,.028,.034,wine)
    f.box(timber,.471*side,.047,0,.033,.028,.343,wine)
    f.box(metal,0,.061,.171*side,.943,.004,.004,bronze)
  }
}

// Turn the lip back into the spout. The ceramic wall stays round even
// where the centreline bends, and the opening has its own inner shadow.
function makeSpout(p){
  const surface=p.art.ceramic
  const line=new T.CubicBezierCurve(
    new T.Vector2(.108,.079),new T.Vector2(.212,.104),
    new T.Vector2(.183,.189),new T.Vector2(.264,.208))
  const rings=Array.from({length:21},(_,i)=>{
    const s=i/20
    return [s,.016+.034*(1-s)**2+.0033*s**10,clay]
  })
  rings.push([1.014,.0186,clay],[1.018,.0159,clay],[1.003,.014,umber],
    [.972,.0129,foot],[.86,.012,trim],[.76,.008,trim],[.71,.0001,trim])
  const sides=26
  let previous
  for(const [s,r,colour] of rings){
    const point=line.getPoint(s)
    const direction=line.getTangent(Math.min(s,1))
    const row=surface.positions.length/3
    for(let i=0;i<sides;i++){
      const angle=tau*i/sides
      const height=r*cos(angle)
      surface.point(...p.point(point.x-direction.y*height,
        point.y+direction.x*height,r*sin(angle)),colour)
      if(previous!==undefined){
        const next=(i+1)%sides
        surface.quad(previous+i,previous+next,row+next,row+i)
      }
    }
    previous=row
  }
}

function kettle(p){
  const {timber,metal,ceramic}=p.art
  // Closely spaced rings on the shoulders keep the reflected screen
  // continuous as the player circles the table.
  const profile=[
    [.087,0,foot],[.092,.004,umber],[.092,.011,foot],[.096,.021,umber],
    [.118,.028,umber],[.129,.035,umber],[.137,.043,clay],[.143,.052,clay],
    [.151,.071,clay],[.155,.089,clay],[.157,.109,clay],[.156,.126,clay],
    [.153,.14,clay],[.148,.154,clay],[.141,.167,clay],[.132,.179,clay],
    [.123,.187,clay],[.111,.193,clay],[.098,.197,clay],[.092,.201,umber],
    [.092,.205,umber],[.094,.208,clay],[.094,.211,umber],[.09,.212,foot],
    [.09,.214,foot],[.097,.216,umber],[.098,.22,clay],[.096,.224,clay],
    [.091,.23,clay],[.08,.235,clay],[.065,.239,clay],[.038,.242,clay],
    [.022,.244,clay],[.012,.247,umber],[.009,.251,foot],[.018,.256,umber],
    [.021,.261,clay],[.022,.266,clay],[.021,.271,clay],[.018,.276,clay],
    [.014,.28,clay],[.008,.283,clay],[.001,.284,clay]
  ]
  roundProfile(p,ceramic,76,profile,true)
  // Draw the fine brass inlay directly on the convex wall of the pot.
  function inlay(a,h){
    const row=profile.findIndex(([,y])=>y>=h)
    const [r0,y0]=profile[row-1],[r1,y1]=profile[row]
    const radius=r0+(r1-r0)*(h-y0)/(y1-y0)+.0011
    return [radius*sin(a),h,-radius*cos(a)]
  }
  const branch=[[-.78,.069],[-.62,.084],[-.37,.086],[-.186,.104],[-.058,.112],[.04,.135],[.275,.149],[.369,.169]]
  for(let i=1;i<branch.length;i++){
    const [a,h]=branch[i-1],[b,k]=branch[i]
    const points=Array.from({length:6},(_,j)=>inlay(a+(b-a)*j/5,h+(k-h)*j/5))
    p.rod(metal,points,.0024-.00019*i,bronze,5)
  }
  for(const [a,h,r] of [[-.433,.096,.007],[-.13,.104,.0065],[.041,.14,.009],[.277,.15,.006],[.39,.176,.004]]){
    for(let i=0;i<5;i++){
      const petal=Array.from({length:8},(_,j)=>{
        const phase=tau*i/5,angle=tau*j/8
        return inlay(a+6.7*r*(cos(phase)+.59*cos(angle)),h+r*(sin(phase)+.59*sin(angle)))
      })
      p.rod(metal,petal.concat([petal[0]]),r*.28,bronze,4)
    }
  }
  // An open spout with a dark inner lip. The bamboo handle is wrapped
  // along the curve, so even the last few turns rise clear of the lid.
  makeSpout(p)
  const arc=a=>[.146*cos(a),.153+.254*sin(a),0]
  p.rod(timber,Array.from({length:37},(_,i)=>arc(i*PI/36)),.012,wax,8)
  for(let i=0;i<35;i++){
    const a=.226*PI+i*.0488
    const loop=Array.from({length:9},(_,j)=>{
      const v=tau*j/8
      const [x,y]=arc(a+.007*sin(v))
      return [x+.014*cos(a)*cos(v),y+.014*sin(a)*cos(v),.014*sin(v)]
    })
    p.rod(timber,loop,.0037,i%5?reed:wax,5)
  }
  for(const side of [-1,1]){
    p.rod(metal,[[side*.145,.153,0],[side*.145,.19,0]],[.02,.014],bronze,10)
    p.rod(ceramic,[[side*.118,.173,0],[side*.145,.166,0],[side*.159,.149,0]],
      [.026,.023,.012],umber,9)
  }
}

function cup(f){
  const {ceramic,metal}=f.art
  roundProfile(f,ceramic,60,[
    [.049,0,trim],[.073,.002,jade],[.089,.008,jade,.0017],[.094,.016,celadon,.0026],
    [.092,.019,celadon,.0024],[.087,.018,celadon,.002],[.071,.012,celadon],
    [.046,.009,celadon],[.031,.009,jade],[.031,.018,jade],[.039,.021,jade],
    [.05,.027,celadon],[.063,.051,celadon],[.07,.081,celadon],
    [.072,.095,jade],[.0715,.099,celadon],[.068,.1,celadon],[.065,.098,celadon],
    [.064,.093,celadon],[.062,.079,jade],[.061,.077,tea],[.059,.076,tea],
    [.055,.076,tea],[.001,.076,tea]
  ],true)
  roundProfile(f,metal,60,[[.0722,.092,bronze],[.0725,.095,bronze],[.072,.096,bronze]])
}

function steam(world,sources){
  const planes=new T.InstancedBufferGeometry()
  const sheets=new T.PlaneGeometry(2,2)
  planes.setAttribute('position',sheets.attributes.position)
  planes.setIndex(sheets.index)
  const offsets=[]
  for(const [x,y,z,size] of sources)for(let i=0;i<23;i++)offsets.push(x,y,z,size*(1+i/230))
  planes.instanceCount=offsets.length/4
  planes.setAttribute('kettle',new T.InstancedBufferAttribute(new Float32Array(offsets),4))
  const mist=new T.Mesh(planes,new T.ShaderMaterial({
    uniforms:{clock:world.time,veil:{value:world.assets.noise},...world.assets.daylight},
    transparent:true,depthWrite:false,
    vertexShader:`
      ${windField}
      uniform float clock;
      attribute vec4 kettle;
      varying vec2 point;
      varying vec3 flow;
      void main(){
        float id=float(gl_InstanceID);
        float f=fract(id*.39130435+clock*(.44+.18*kettle.w));
        float pulse=clock*2.14-.7*kettle.z;
        float h=kettle.w*f;
        vec3 p=kettle.xyz;
        float breeze=.055+.17*snowWind(p.xz,.41*f);
        p.y+=h;
        p.x+=h*(breeze+.152*sin(6.*f-pulse-5.*kettle.z));
        p.z+=h*(.18*sin(8.*f-pulse*.78)+.095*cos(11.*f-pulse));
        vec4 eye=viewMatrix*vec4(p,1.);
        eye.xy+=position.xy*vec2(1.14,1.63)*(.006+.19*h);
        gl_Position=projectionMatrix*eye;
        point=position.xy;
        flow=vec3(.13*id+.081*clock,.231*f-.1*clock,
          .083*smoothstep(.0,.18,f)*(1.-smoothstep(.19,1.,f)));
      }`,
    fragmentShader:`
      uniform sampler2D veil;
      uniform vec4 orbit;
      varying vec2 point;
      varying vec3 flow;
      void main(){
        float mist=texture2D(veil,point*.215+flow.xy).r;
        float density=smoothstep(.27,.726,mist)*(1.-smoothstep(.023,.84,dot(point,point)));
        vec3 tint=orbit.w<0.?vec3(.851,.848,.791):mix(vec3(.413,.308,.242),vec3(.823,.879,.96),orbit.w);
        gl_FragColor=vec4(tint,flow.z*density);
        #include <colorspace_fragment>
      }`
  }))
  mist.frustumCulled=false
  mist.renderOrder=4
  world.scene.add(mist)
  const location=new T.Vector3().fromArray(sources[0])
  return camera=>{mist.visible=camera.position.distanceToSquared(location)<24*24}
}

export function teaService(world){
  world.assets.teaLanding={value:-100}
  const {x,z,top}=teaTable
  const timber=new Surface('timber'),ceramic=new Surface('plaster'),metal=new Surface('timber')
  const f=new Frame({timber,ceramic,metal},x,top,z,1,PI*.5)
  furniture(f)
  const pot=f.at(.092,.052,-.032,PI-.21)
  kettle(pot)
  const first=f.at(-.296,.052,.029),second=f.at(.334,.052,.067)
  cup(first)
  cup(second)
  const sources=[pot.point(.266,.207,0).concat(.49),first.point(0,.076,0).concat(.271),
    second.point(0,.076,0).concat(.195)]
  for(const [surface,roughness,metalness] of [[timber,.51,.05],[ceramic,.285,.03],[metal,.266,.68]]){
    const mesh=surface.mesh(world.scene)
    mesh.material.dispose()
    mesh.material=new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,side:T.DoubleSide})
    mesh.material.onBeforeCompile=s=>{
      s.uniforms.clock=world.time
      s.uniforms.teaLanding=world.assets.teaLanding
      s.uniforms.orbit=world.assets.daylight.orbit
      s.uniforms.maple={value:world.assets.wood}
      s.uniforms.clayGrain={value:world.assets.noise}
      s.vertexShader='varying vec3 table;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        table=vec3(${z}-position.z,position.y-${top},position.x-(${x}));
      `)
      s.fragmentShader='uniform sampler2D maple,clayGrain; uniform float clock,teaLanding; uniform vec4 orbit; varying vec3 table;\n'+s.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          vec2 plane=table.xz;
          float cup=min(length(plane-vec2(-.296,.029)),length(plane-vec2(.334,.067)));
          float pot=length(plane-vec2(.092,-.032));
          float grit=texture2D(clayGrain,table.xy*8.03+table.z*5.8).r;
          float glaze=.019;
          float contact=1.;
          if(metalness<.2 && roughness>.4){
            vec2 uv=table.y<-.12?table.yx:table.xz;
            float fibres=texture2D(maple,uv*vec2(.57,3.15)+.005*grit).r;
            diffuseColor.rgb*=clamp(.476+6.9*fibres+.103*grit,.39,1.55);
            if(table.y<.057){
              float soft=min(smoothstep(.067,.119,cup),smoothstep(.067,.185,pot));
              float reach=length((plane-vec2(.068,.006))*vec2(.73,1.));
              contact=(.27+.73*soft)*(.57+.43*smoothstep(.03,.225,reach));
            }
          }
          if(roughness<.4 && metalness<.2){
            bool teapot=table.y>.159 || cup>.098;
            if(teapot){
              vec2 clayUv=table.xy*31.1+table.z*vec2(12.63,17.33)+.18*grit;
              float pores=texture2D(clayGrain,clayUv).r;
              roughnessFactor=.339+.147*pores;
              float striae=sin(table.y*841.+3.*grit)*(1.-smoothstep(.001,.005,fwidth(table.y)));
              diffuseColor.rgb*=vec3(.753,.641,.451)*(.79+.18*grit+.202*pores+.018*striae);
              contact=.46+.54*smoothstep(.065,.171,table.y);
              glaze=.067;
            }else{
              glaze=.214;
              contact=.67+.33*smoothstep(.054,.114,table.y);
              if(table.y<.072)contact*=.55+.45*smoothstep(.031,.063,cup);
              if(table.y>.094 && table.y<.127){
                float band=abs(table.y-.101);
                diffuseColor.rgb*=mix(vec3(.115,.325,.391),vec3(1.),smoothstep(.00051,.00167,band));
              }
              if(cup<.059 && table.y>.127 && table.y<.129){
                roughnessFactor=.126;
                glaze=.268;
                diffuseColor.rgb*=vec3(.55,.47,.236);
                if(table.x<0. && clock>=teaLanding){
                  float age=clock-teaLanding;
                  float ring=exp(-442.*abs(cup-.111*age))+.35*exp(-452.*abs(cup-.083*age+.013));
                  diffuseColor.rgb+=vec3(.25,.17,.085)*ring*(1.-smoothstep(.28,.97,age));
                }
              }
              diffuseColor.rgb*=.75+.22*smoothstep(.062,.113,table.y);
            }
          }
        `).replace('#include <opaque_fragment>',`
          // The moon window and silk screens reflect in the glaze.
          // The clay diffuses both highlights.
          vec3 N=inverseTransformDirection(normal,viewMatrix);
          vec3 P=vec3(${x}+table.z,${top}+table.y,${z}-table.x);
          vec3 reflected=reflect(normalize(P-cameraPosition),N);
          vec3 west=vec3(${moonX.toFixed(2)},3.,${doorZ.toFixed(2)})-P;
          float soft=roughnessFactor*.23;
          float opening=smoothstep(.959-soft,.971+soft,dot(reflected,normalize(west)));
          if(orbit.w>=0.)opening*=.18+.82*orbit.w;
          vec3 windowCentre=vec3(${music.x},2.35,${(music.z+2.09).toFixed(2)})-P;
          vec2 pane=reflected.xy*(-windowCentre.z/max(.05,-reflected.z))-windowCentre.xy;
          vec2 outside=abs(vec2(abs(pane.x)-2.83,pane.y))-vec2(1.1,1.56);
          float blur=.013+3.4*roughnessFactor*roughnessFactor;
          float paper=(1.-smoothstep(-blur,blur,max(outside.x,outside.y)))*step(reflected.z,0.);
          float bars=abs(fract((pane.x-2.83)*4.83)-.5);
          paper*=.79+.21*smoothstep(.03,.24+blur,bars);
          vec3 windowLight=normalize(windowCentre+vec3(2.83,0.,0.));
          vec3 rim=vec3(1.,.455,.154);
          float warm=max(0.,dot(N,windowLight));
          float cool=max(0.,dot(N,normalize(west)));
          float grazing=1.-abs(dot(normalize(P-cameraPosition),N));
          float reflection=metalness>.4?.94:glaze;
          // Most of the sky is cut off by the eaves. The moon gate and
          // illuminated paper screens light opposite sides of each bowl.
          outgoingLight*=.59+.24*max(0.,N.y)+.13*warm+.27*cool;
          outgoingLight+=rim*diffuseColor.rgb*(.067+.47*warm+.091*max(0.,N.y));
          outgoingLight+=(vec3(.65,.77,.96)*opening+rim*paper)*reflection*(.68+grazing*grazing);
          outgoingLight*=contact;
          if(table.y<-.1)outgoingLight*=.44+.56*smoothstep(-.789,-.749,table.y);
          #include <opaque_fragment>
        `)
    }
    mesh.receiveShadow=mesh.castShadow=true
  }
  return steam(world,sources)
}
