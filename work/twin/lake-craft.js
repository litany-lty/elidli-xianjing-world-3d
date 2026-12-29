import * as T from 'three'
import {Surface, geometryTemplate, rgb, tau, vec} from './sculpt.js'
import {Frame, teaTray} from './west-architecture.js'
import {skiffHull, hood, skirt, fringe, hoodSnow, railWidth, deckHeight} from './lake-skiff.js'
import {casting} from './fittings.js'
import {lampPaper} from './courtyard-light.js'
import {skyLight} from './firmament.js'
import {cloudSheet} from './lake-wind.js'
import {lanternBeam,lakeCaustic} from './lake-radiance.js'
import {boatman} from './lake-boatman.js'

const {cos, sin, PI}=Math
const ink=rgb(0x252532), cedar=rgb(0x67331f), rim=rgb(0x361b17), cane=rgb(0xb17a49)
const brass=rgb(0xd19e57), cinnabar=rgb(0x9d271d)
const shade=(c,f)=>c.clone().multiplyScalar(f)
const sides=[-1,1]
const oarlock=-2.756
const cushion=casting(2.06,.091,.35,.029)
const foot=casting(.086,.122,.067,.009)
const clasp=casting(.084,.048,.114,.011)

// Keep the same hull, fittings and colours as the moored boats. A moving
// assembly has no baked light atlas, so carry its material and local light
// coordinates with it and sample the shore shadows at the new pose.
function surfaces(){
  return {
    timber:new Surface('timber'),snow:new Surface('snow'),metal:new Surface('metal'),
    wick:new Surface('wick'),cloth:new Surface('cloth'),plaster:new Surface('plaster'),
    strake:new Surface('strake'),deck:new Surface('deck'),awning:new Surface('awning'),rope:new Surface('rope')
  }
}

function craftMaterial(world){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,world.assets.daylight,{
      skiffLight:world.assets.skiffLight,hullInverse:world.assets.hullInverse,
      wickCentre:world.assets.wickCentre,lakeClock:world.time,
      grain:{value:world.assets.noise},fir:{value:world.assets.wood},
      powder:{value:world.assets.powder},crystals:{value:world.assets.crystals}
    })
    shader.vertexShader=`
      attribute float finish;
      varying float kind;
      varying vec3 board,local;
      varying vec2 strip;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      kind=finish;
      local=position;
      strip=uv;
      board=(modelMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader=`
      ${skyLight}
      ${cloudSheet}
      uniform sampler2D grain,fir,powder,crystals;
      ${lanternBeam}
      ${lakeCaustic}
      uniform float lakeClock;
      varying float kind;
      varying vec3 board,local;
      varying vec2 strip;
      vec3 relief(vec3 N,float height){
        vec3 sx=dFdx(board),sy=dFdy(board);
        vec3 a=cross(sy,N),b=cross(N,sx);
        float det=dot(sx,a);
        vec3 gradient=dFdx(height)*a+dFdy(height)*b;
        return normalize(N-sign(det)*gradient/max(abs(det),1e-9));
      }
      float lineAt(float t,float width){
        float pixel=fwidth(t);
        float centre=abs(fract(t+.5)-.5);
        return (1.-smoothstep(width,width+.006+pixel,centre))*(1.-smoothstep(.15,.52,pixel));
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      vec3 V=cameraPosition-board;
      float d=length(V);
      V/=max(.01,d);
      vec3 ray=skyKey(normalize(vec3(16.,14.2,-50.)));
      vec3 H=normalize(V+ray);
      float sheen=max(0.,dot(N,H));
      float grazing=pow(1.-clamp(dot(N,V),0.,1.),3.);
      vec3 lamp=vec3(1.,.365,.094);
      float flame=skiffLight.w;
      vec3 toLamp=skiffLight.xyz-board;
      float r2=dot(toLamp,toLamp);
      vec3 beam=toLamp*inversesqrt(max(.0001,r2));
      float facing=max(0.,dot(N,beam));
      float wick=pow(max(.0,dot(N,normalize(V+beam))),44.);
      float cabin=exp(-1.9*abs(local.x+.36)-1.6*abs(local.y-.86));
      vec3 onBoat=(hullInverse*vec4(board,1.)).xyz;
      float transmission=throughHood(onBoat);
      float spill=transmission*flame;
      float light=transmission*(.067+.88*facing)/(.23+1.71*r2)+.29*cabin;
      // The narrow opening restricts the diffuse sky even where the low
      // sun shines through. The lantern keeps its own colour inside.
      float vault=(1.-smoothstep(.81,2.91,abs(board.z)))*(1.-smoothstep(2.92,4.42,abs(board.x)));
      outgoingLight-=reflectedLight.indirectDiffuse*vault*vec3(.51,.445,.368);
      float occlusion=cloudShade(grain,board);
      outgoingLight-=reflectedLight.directDiffuse*occlusion;
      float litSky=(orbit.w<0.?1.:orbit.w)*(1.-occlusion);
      vec3 sky=ambientSky()*(1.-.49*vault);
      vec3 reflected=reflect(-V,N);
      float horizon=smoothstep(-.25,.71,reflected.y);
      vec3 enamel=mix(vec3(.027,.055,.085),vec3(.34,.44,.57),horizon)*sky;
      vec2 uv=vec2(.71*local.x+.29*local.z,1.31*local.y+.63*local.z);
      float tooth=texture2D(grain,uv).r;
      if(kind<.5 || (kind>5.5 && kind<7.5)){
        bool hull=kind>5.5;
        bool deck=kind>6.5;
        vec2 grainUV=hull?strip*vec2(.52,.283):strip.yx*vec2(1.27,.45);
        grainUV.y+=.017*(tooth-.5)+.0064*sin(8.64*grainUV.x+1.23*grainUV.y);
        float fibres=texture2D(fir,grainUV).r;
        float streak=texture2D(grain,grainUV*vec2(.63,5.8)).r;
        float score=texture2D(grain,grainUV*vec2(2.1,23.14)+.057*streak).r;
        float seam=hull?lineAt(strip.y,deck?.009:.014):0.;
        float rings=sin(grainUV.y*277.+10.3*streak+4.7*fibres);
        rings*=1.-smoothstep(.001,.008,fwidth(grainUV.y));
        float wear=clamp(.379+6.82*fibres+.52*(streak-.43)+.23*(score-.48)+.128*rings,.29,1.61);
        vec3 varnish=relief(N,.0035*fibres+.0008*streak+.00038*score+.00016*rings-.00052*seam);
        float sheenWood=max(.0,dot(varnish,H));
        float flash=pow(max(.0,dot(varnish,normalize(V+beam))),52.);
        float cloud=smoothstep(-.26,.35,reflect(-V,varnish).y);
        vec3 skyFilm=mix(vec3(.015,.052,.088),vec3(.29,.362,.473),cloud)*sky;
        float wet=1.-smoothstep(.066,.286,board.y+.061*(score-.5)+.11*(tooth-.5));
        float reflectance=.16+.29*wet+.41*grazing;
        float edge=smoothstep(.064,.196,board.y+.018*tooth);
        float finish=reflectance*(.62+.69*streak+.23*score);
        float shade=1.;
        if(deck){
          float seat=abs(local.x+.4)-1.36;
          float rope=length(local.xz-vec2(1.741,.088));
          float post=length(local.xz-vec2(1.398,-.362));
          float stanchion=length(local.xz-vec2(${oarlock},0.));
          shade=(.49+.51*smoothstep(-.17,.27,seat))*(.49+.51*smoothstep(.13,.276,rope));
          shade*=.41+.59*smoothstep(.049,.152,min(post,stanchion));
          shade*=.43+.57*smoothstep(0.,.78,min(strip.y,10.-strip.y));
        }else if(hull){
          vec2 delta=vec2(min(abs(local.x+1.31),abs(local.x-.57)),local.y-.278);
          shade=(.61+.39*smoothstep(.074,.181,length(delta)))*(.68+.32*edge);
        }
        outgoingLight*=wear*(.71+.29*edge)*shade;
        outgoingLight+=finish*skyFilm*(.152+.61*grazing+.29*wet);
        outgoingLight+=vec3(.86,.71,.51)*litSky*finish*pow(sheenWood,57.);
        outgoingLight+=lamp*spill*finish*flash/(.194+1.23*r2);
        // Amber waterlight travels up the strakes and breaks on each
        // lower plank. On a roll the dark wet band rises on the lee side.
        if(hull && !deck){
          float focus=waterFocus(grain,board,lakeClock*.68,length(fwidth(board)));
          float below=1.-smoothstep(.06,.51,board.y);
          float ripple=below*(.12+focus)*(.37+.63*edge);
          float bow=max(0.,1.-.51*abs(onBoat.x-wickCentre.x));
          float window=max(0.,1.-1.26*abs(onBoat.x+.36));
          float load=bow*bow*(.53-.43*sign(onBoat.z))+.37*window*window;
          outgoingLight+=(diffuseColor.rgb+.039)*ripple*(.39*sky+lamp*load*flame);
        }
        outgoingLight*=1.-.69*seam;
        light*=shade*(1.-.63*seam);
      }else if(kind<1.5){
        vec2 iceUV=strip*.5+vec2(.219,.78);
        vec4 bed=texture2D(powder,iceUV).rgba;
        float pits=texture2D(powder,iceUV*3.1).r;
        vec2 glint=texture2D(crystals,iceUV).rg-.575;
        float sparkle=pow(max(.0,dot(normalize(N+vec3(glint.x,.0,glint.y)),H)),86.);
        float density=clamp(.988+.63*(bed.r-.56)+1.01*(bed.g-.56)+.47*(pits-.56),.59,1.102);
        outgoingLight*=mix(vec3(.69,.78,.89),vec3(1.03,1.02,1.),density)*density;
        outgoingLight+=vec3(.122,.149,.17)*sky*(grazing+.76*sparkle);
        light*=.32;
      }else if(kind<2.5){
        float pit=texture2D(grain,uv*9.12+tooth*.131).r;
        float verdigris=smoothstep(.71,.89,pit+.56*(tooth-.5));
        float patina=clamp(.64+.68*pit+.25*(tooth-.5),.54,1.16);
        outgoingLight*=.91*patina;
        outgoingLight+=diffuseColor.rgb*(enamel*(.51+1.35*grazing)+litSky*pow(sheen,104.)*3.7);
        outgoingLight+=lamp*(.39+diffuseColor.rgb)*spill*wick/(.074+.54*r2);
        outgoingLight=mix(outgoingLight,vec3(.023,.096,.091)*sky,.5*verdigris);
        light*=1.-.48*verdigris;
      }else if(kind<3.5){
        float core=.63+.41*pow(abs(dot(N,V)),1.7);
        outgoingLight=diffuseColor.rgb*flame*core*(.93+.17*tooth);
        if(local.y<0.){
          // Use the same flower seal and paper as the bridge lamps.
          float angle=atan(local.z,local.x)/6.2831853;
          float v=(local.y+.323)/.414;
          vec2 localUV=vec2(fract(angle*10.),.5+v/(.674+1.304*v*v));
          vec3 groundPoint=local;
          #define flecks grain
          {
            ${lampPaper}
          }
          #undef flecks
          float thread=lineAt(local.y*92.+.018*tooth,.022);
          float glow=1.-abs(localUV.y-.5)*1.83;
          outgoingLight=(outgoingLight*(.81+.25*core)+vec3(.63,.318,.082)*glow)*flame*(1.-.106*thread);
        }else{
          float paper=texture2D(grain,local.xy*8.+local.z*4.).r;
          float grainEdge=texture2D(grain,local.xy*vec2(23.,5.)).r;
          float edge=smoothstep(.46,.735,local.y)*(1.-smoothstep(.84,1.32,local.y));
          outgoingLight*=.68+.21*paper+.16*grainEdge+.21*edge;
          if(abs(local.z)>.55 && local.x>-.8){
            float bow=exp(-dot(strip-.5,strip-.5)*5.17);
            outgoingLight*=vec3(.69,.361,.18)+vec3(.86,1.13,1.39)*bow;
          }
        }
      }else if(kind<4.5){
        float fibre=texture2D(grain,uv*13.9).r;
        float weave=lineAt(local.x*73.+local.y*96.+local.z*36.,.043);
        outgoingLight*=.78+.28*fibre+.24*(tooth-.5)-.127*weave;
        outgoingLight+=diffuseColor.rgb*.41*grazing*sky;
        if(onBoat.x< -1.78 && onBoat.y>1.28){
          float weft=lineAt(local.y*151.+.069*tooth,.131);
          float cape=smoothstep(1.31,1.62,onBoat.y)*smoothstep(.021,.101,diffuseColor.r);
          outgoingLight*=1.-.175*weft*cape;
          outgoingLight+=vec3(.185,.147,.112)*cape*(.66+.71*tooth)
             *(.68*grazing+.44*pow(max(dot(ray,N),0.),2.4))*sky;
        }
      }else if(kind<5.5){
        outgoingLight+=vec3(.31,.35,.37)*pow(sheen,96.)*litSky;
        outgoingLight+=lamp*spill*wick/(.27+r2);
      }else if(kind<8.5){
        float arc=atan(1.216*local.z,.705*(local.y-.472));
        vec2 panel=vec2(strip.x,arc);
        float reeds=lineAt(strip.x*38.+.04*tooth,.044);
        float tie=lineAt(arc*9.7,.019);
        float mat=texture2D(grain,panel*vec2(8.6,1.47)).r;
        float resin=texture2D(grain,panel*vec2(1.18,4.67)).r;
        float frost=strip.y+.142*(resin-.5)+.102*(mat-.5);
        float melt=1.-smoothstep(.01,.271,frost);
        float crumbs=(1.-smoothstep(-.013,.04,frost))*smoothstep(.435,.763,mat+.23*resin);
        float rib=lineAt(strip.x/.21916667,.044);
        float weather=.67+.66*mat+.21*resin-.26*tie-.42*reeds;
        outgoingLight*=weather;
        float wet=smoothstep(.43,1.571,local.y)*(.57+.59*resin);
        float shine=pow(sheen,34.)*.444+pow(sheen,125.)*.57;
        float shimmer=exp(-abs(reflected.y-.18)*6.)*(.43+.57*abs(dot(reflected.xz,ray.xz)));
        vec3 lacquer=enamel*(.118+.31*grazing)+.112*sky*shimmer;
        outgoingLight+=wet*(.53+.61*mat)*(lacquer+litSky*vec3(.69,.574,.42)*shine);
        outgoingLight+=lamp*spill*(wick+.195*grazing)/(.34+2.1*r2);
        outgoingLight*=(1.-.48*rib)*(1.-.32*melt);
        outgoingLight+=sky*vec3(.43,.516,.63)*crumbs*(.61+.32*resin);
        outgoingLight+=melt*(.018+.071*reeds)*sky*smoothstep(.431,.78,mat+.17*resin);
        light*=.69;
      }else{
        float strands=strip.y*80.+strip.x*3.3333;
        float twist=.78+.21*cos(6.2831853*strands)*(1.-smoothstep(.19,.62,fwidth(strands)));
        outgoingLight*=twist*(.71+.59*tooth);
        outgoingLight+=diffuseColor.rgb*.31*grazing*sky;
      }
      if(kind<2.5 || kind>3.5)outgoingLight+=(.038+diffuseColor.rgb)*lamp*light*flame;
      vec3 air=orbit.w<0.?vec3(.392,.474,.57):aerial(-V);
      outgoingLight=mix(outgoingLight,air,1.-exp(-.000021*d*d));
      #include <opaque_fragment>
    `)
  }
  return material
}

function craftGeometry(art,distant=null){
  const batch=new Surface('craft'),finish=[]
  function join(parts){
    for(const [kind,surface] of Object.values(parts).entries()){
      const offset=finish.length
      for(const n of surface.indices)batch.indices.push(n+offset)
      for(const x of surface.positions)batch.positions.push(x)
      for(const x of surface.colors)batch.colors.push(x)
      for(const x of surface.uv)batch.uv.push(x)
      for(let i=0;i<surface.positions.length;i+=3)finish.push(kind)
    }
  }
  join(art)
  const full=batch.indices.length
  if(distant)join(distant)
  const geometry=batch.geometry()
  geometry.setAttribute('finish',new T.Uint8BufferAttribute(finish,1))
  geometry.setDrawRange(0,full)
  return geometry
}

function part(parent,geometry,material,name){
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  parent.add(mesh)
  mesh.receiveShadow=true
  const full=geometry.drawRange.count
  const reduced=geometry.index.count-full
  if(reduced){
    // Preserve a single draw. The reflection can simplify the unseen
    // cabin joinery sooner than the view above water.
    mesh.onBeforeRender=(_renderer,_scene,camera)=>{
      const reach=camera.position.y<0?13:28
      const near=parent.position.distanceToSquared(camera.position)<reach*reach
      mesh.geometry.setDrawRange(near?0:full,near?full:reduced)
    }
  }
  return mesh
}

function awning(f,fine){
  const {timber,metal,cloth,wick,awning}=f.art
  const point=hood
  const rows=32,panels=fine?42:21
  for(let j=0;j<=rows;j++){
    const a=PI*(j/rows-.5)
    for(let i=0;i<=panels;i++){
      const u=i/panels
      const c=shade(ink,.73+.56*cos(a)+.18*cos(2.73*i)+.105*sin(j*3.5))
      const gap=Math.abs(a)-Math.abs(fringe(u,Math.sign(a)))
      const k=awning.point(...skirt(u,a),c,u*2.63,gap)
      const opening=u>8/21 && u<=13/21 && (j<=5 || j>=28)
      if(i && j && !opening)awning.quad(k-panels-2,k-1,k,k-panels-1)
    }
  }
  // The second layer of basketry lines the inside. Recess it below the
  // thinnest melt edge, allowing the lining to meet both window frames.
  for(let j=0;j<=22;j++){
    const a=PI*(j/32-11/32)
    for(let i=0;i<=12;i++){
      const p=point(i/12,a,.956)
      const k=cloth.point(...p,shade(cedar,.45+.11*cos(i*2.6)))
      if(i&&j)cloth.quad(k-14,k-13,k,k-1)
    }
  }
  if(fine){
    for(let i=0;i<=6;i++){
      const arch=Array.from({length:19},(_,k)=>point(i/6,PI*(k/26-9/26),.947))
      f.rod(timber,arch,.014,cane,5)
    }
    for(const sign of sides){
      const a=sign*PI*9/26
      f.rod(timber,[point(0,a,.945),point(1,a,.945)],.023,cedar,6)
    }
    for(const u of [0,1]){
      for(let i=0;i<32;i++){
        const a=PI*(i/32-.5),b=a+PI/32
        timber.face([point(u,a),point(u,b),point(u,b,.943),point(u,a,.943)],cedar,.081,.054)
      }
    }
  }
  hoodSnow(f.art.snow,fine)
  for(let i=0;i<=12;i++){
    const main=i%3===0,edge=i===0||i===12
    if(!main&&!fine)continue
    const rings=fine?32:16
    const hoop=Array.from({length:rings+1},(_,k)=>skirt(i/12,PI*(k/rings-.5)))
    if(main){
      f.rod(timber,hoop,edge?.049:.027,edge?cane:cedar,fine?8:5)
      for(const sign of sides){
        if(fine)foot(f,metal,hoop[0][0],.539,.709*sign,brass)
        f.rod(timber,[[hoop[0][0],.622,.71*sign],[hoop[0][0],.46,.78*sign],
          [hoop[0][0],.361,.759*sign]],.018,cane)
      }
    }else{
      const visible=i===5 || i===7?hoop.slice(5,28):hoop
      f.rod(timber,visible,.012,shade(cedar,.66),5)
    }
  }
  for(const sign of sides){
    // A curved wicket follows the woven hood. Recess the washi to leave
    // the horizontal blind and the mullions visible from either bank.
    const window=(i,j,r=1.01)=>point((8+i)/21,sign*PI*(.5-j/rows),r)
    for(let j=0;j<=5;j++){
      const paper=rgb(0xff9c48)
      const a=wick.point(...window(0,j,.948),paper,0,j/5)
      wick.point(...window(5,j,.948),paper,1,j/5)
      if(j)wick.quad(a-2,a-1,a+1,a)
    }
    for(const i of [0,1,2.5,4,5]){
      f.rod(timber,Array.from({length:6},(_,j)=>window(i,j)),i===0||i===5?.033:.012,cedar)
    }
    for(const j of [0,.96,3.4,3.63,3.86,4.09,4.32,4.55,4.78,5]){
      f.rod(timber,[window(0,j),window(5,j)],j===5?.03:.014,j>3?cane:rim,6)
    }
    f.rod(metal,[window(0,3.33,1.035),window(5,3.33,1.035)],.023,brass,6)
    f.box(timber,-.396,.467,sign*.707,2.77,.124,.103,cedar)
    f.box(metal,-.396,.512,sign*.766,2.73,.015,.018,brass)
    f.box(timber,-.473,.59,sign*.435,2.13,.314,.34,rim)
    if(fine)cushion(f,cloth,-.473,.759,sign*.435,cinnabar)
    else f.box(cloth,-.473,.759,sign*.435,2.06,.083,.35,cinnabar)
    f.rod(timber,[[.531,.731,sign*.263],[.553,.733,sign*.282],[.553,.733,sign*.591]],.006,cane,4)
  }
  // Light behind the stern blind, a split indigo curtain at the bow.
  for(let j=0;j<18;j++){
    const a=j/18*PI
    const b=(j+1)/18*PI
    const side=t=>[-1.61,.471+1.161*sin(t),-.663*cos(t)]
    const p=side(a),q=side(b)
    wick.face([[-1.61,.427,p[2]],p,q,[-1.61,.427,q[2]]],shade(rgb(0xe07828),.23+.59*sin(a)))
  }
  for(let i=0;i<23;i++){
    const y=.56+i*.046,z=.67*Math.sqrt(1-((y-.47)/1.19)**2)
    f.rod(timber,[[-1.646,y,-z],[-1.656,y-.015,0],[-1.646,y,z]],.017,shade(cane,.77+.16*sin(i)),5)
    f.rod(timber,[[-1.563,y,-z],[-1.553,y-.015,0],[-1.563,y,z]],.01,rim)
  }
  for(let i=-3;i<=3;i++){
    const z=i*.182,y=.47+1.164*Math.sqrt(1-(z/.666)**2)
    f.rod(timber,[[-1.533,.481,z],[-1.533,y,z]],.023,cedar)
  }
  for(const sign of sides){
    f.rod(timber,[[-1.662,.47,.354*sign],[-1.662,1.48,.354*sign]],.016,cedar)
    for(let j=0;j<=12;j++){
      const v=j/12
      for(let i=0;i<=10;i++){
        const u=i/10,a=.12+u*1.414
        const z=sign*(.65*sin(a)*v+(.465+.194*u)*(1-v))
        const x=.849+.025*cos(14*u+v)+.046*sin(v*PI)
        const y=.49+v*1.128*cos(a)
        const k=cloth.point(x,y,z,shade(rgb(0x28415a),.83+.25*cos(14*u+v)))
        if(i && j)cloth.quad(k-12,k-1,k,k-11)
      }
    }
    f.rod(timber,[[.904,1.56,sign*.082],[.931,1.16,sign*.306],[.918,.512,sign*.471]],.015,cane)
    f.rod(metal,[[.95,.828,sign*.4],[.959,.782,sign*.675]],.02,brass)
  }
  if(fine)teaTray(f.at(.079,.43,-.064))
}

const lampGeometry=geometryTemplate(()=>{
  const art=surfaces()
  const {metal,wick,timber}=art
  const f=new Frame(art,0,0,0,1,0)
  const profile=[[-.116,.104],[-.137,.129],[-.17,.16],[-.214,.182],[-.272,.199],[-.318,.203],
    [-.375,.199],[-.421,.183],[-.481,.152],[-.512,.121],[-.53,.104]]
  const count=40
  const ring=(y,r,i)=>{
    const angle=tau*i/count
    const radius=r*(1-.023*cos(10*angle))
    return [radius*cos(angle),y,radius*sin(angle)]
  }
  const silk=rgb(0xffa354)
  for(const [j,[y,r]] of profile.entries()){
    for(let i=0;i<count;i++){
      const p=wick.point(...ring(y,r,i),silk)
      if(j){
        const next=p+1-(i===count-1?count:0)
        wick.quad(p-count,p,next,next-count)
      }
    }
    if(j===1 || j===9){
      const tie=Array.from({length:count+1},(_,i)=>ring(y,r+.002,i))
      f.rod(timber,tie,.006,cinnabar,5)
    }
  }
  for(let i=0;i<count;i+=4){
    f.rod(timber,profile.map(([y,r])=>ring(y,r+.003,i)),.0061,cinnabar,5)
  }
  f.rod(timber,[[0,.014,0],[0,-.117,0]],.013,cedar)
  for(const [y,sign] of [[-.53,-1],[-.116,1]]){
    const rings=[[0,.118],[.011,.124],[.02,.103],[.036,.077],[.048,.041],[.072,.025]]
    f.rod(metal,rings.map(([h])=>[0,y+sign*h,0]),rings.map(([,r])=>r),shade(brass,.76),16)
    const rim=Array.from({length:25},(_,i)=>[.087*cos(tau*i/24),y+.03*sign,.087*sin(tau*i/24)])
    f.rod(timber,rim,.007,cinnabar,5)
  }
  f.rod(timber,[[0,-.599,0],[0,-.621,0],[0,-.638,0]],[.012,.032,.019],cinnabar,8)
  f.rod(metal,[[0,-.638,0],[0,-.651,0]],.023,brass,8)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const fringe=[[.014*cos(a),-.649,.014*sin(a)],[.008+.021*cos(a),-.761,.022*sin(a)],
      [.023+.035*cos(a),-.849+.014*cos(3.1*i),.032*sin(a)]]
    f.rod(art.cloth,fringe,[.009,.011,.006],shade(cinnabar,.84+.23*sin(i*2.4)),4)
  }
  return craftGeometry(art)
})

function lantern(parent,material){
  const light=part(parent,lampGeometry(),material,'silk-lantern')
  light.position.set(1.897,1.616,-.32)
  const geo=new T.BufferGeometry().setFromPoints([vec(0,-.32,0)])
  const glow=new T.Points(geo,new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.z+=.221;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=min(205.,1330./max(.2,-eye.z));
      }`,
    fragmentShader:`
      void main(){
        vec2 v=gl_PointCoord-.5;
        float a=.171*exp(-dot(v,v)*25.);
        gl_FragColor=vec4(1.,.435,.134,a);
        #include <colorspace_fragment>
      }`
  }))
  light.add(glow)
  return light
}

function fittings(fine){
  const art=surfaces(),{timber,metal}=art
  const f=new Frame(art,0,0,0,1,0)
  skiffHull(f,fine)
  awning(f,fine)
  f.rod(timber,[[1.398,.44,-.362],[1.365,1.68,-.362]],[.051,.034],cedar,9)
  f.rod(timber,[[1.21,1.57,-.364],[1.89,1.632,-.32],[2.021,1.668,-.312]],.034,cedar,8)
  f.rod(metal,[[1.377,1.238,-.362],[1.597,1.581,-.345]],.018,brass)
  for(const y of [.476,1.236,1.516,1.632])f.rod(metal,[[1.381,y,-.362],[1.381,y+.046,-.362]],.052,brass,10)
  for(const sign of sides){
    f.box(timber,1.416,.496,.49*sign,.732,.096,.104,cedar)
    if(fine)clasp(f,metal,1.445,.555,.49*sign,brass)
    for(const x of [-1.31,.57]){
      const side=f.at(x,0,sign*(railWidth(x)+.019))
      const segments=fine?16:10
      const loop=Array.from({length:segments+1},(_,i)=>{
        const a=tau*i/segments
        return [.099*sin(a),.278+.099*cos(a),sign*.019*cos(a)]
      })
      side.rod(art.rope,loop,.034,cane,fine?8:5)
      const top=deckHeight(x)+.088
      side.rod(art.rope,[[0,.357,.032*sign],[0,top-.018,.039*sign],
        [0,top,.004*sign],[0,top,-.132*sign],[0,top-.054,-.151*sign]],.013,cane)
    }
  }
  if(fine){
    const line=Array.from({length:58},(_,i)=>{
      const a=tau*i/14,r=.062+.0028*i,x=1.741+r*cos(a)
      return [x,deckHeight(x)+.018,.088+r*sin(a)]
    })
    f.rod(art.rope,line,.019,cane,7)
  }
  // Keep the fulcrum aft of the rising stern so a driven blade cannot
  // pass through the planking. The blade and splash use this same pivot.
  f.rod(timber,[[oarlock,.467,0],[oarlock,.828,0]],.056,cedar,9)
  f.rod(metal,[[oarlock,.776,0],[oarlock,.853,0]],.066,brass,9)
  return art
}

const boatGeometry=geometryTemplate(()=>craftGeometry(fittings(true),fittings(false)))

export function launch(world){
  const material=craftMaterial(world)
  const boat=new T.Group()
  boat.name='winter-passage'
  world.scene.add(boat)
  part(boat,boatGeometry(),material,'covered-boat')
  const lamp=lantern(boat,material)
  const oar=surfaces(),handle=new Frame(oar,0,0,0,1,0)
  handle.rod(oar.timber,[[.652,.252,0],[0,0,0],[-1.255,-.628,0],[-1.66,-.851,0]],
    [.026,.04,.039,.021],cane,8)
  for(const x of [-1.07,-1.115]){
    handle.rod(oar.metal,[[x,.5*x,0],[x-.022,.5*x-.011,0]],.042,brass,8)
  }
  const blade=[[-1.16,-.58,.037,.034],[-1.35,-.678,.069,.043],[-1.62,-.84,.093,.035],
    [-1.97,-1.039,.096,.024],[-2.014,-1.06,.083,.022],[-2.04,-1.07,.008,.008]]
  for(const [i,[x,y,width,depth]] of blade.entries()){
    for(let j=0;j<=10;j++){
      const a=tau*j/10,r=depth*cos(a)
      const k=oar.timber.point(x-r*.48,y+r*.88,width*sin(a),cedar,j/10,.42*x)
      if(i&&j)oar.timber.quad(k-12,k-11,k,k-1)
    }
  }
  const sweep=part(boat,craftGeometry(oar),material,'scull')
  sweep.position.set(oarlock,.852,0)
  return {boat,lamp,sweep,row:boatman(boat,sweep,material)}
}
