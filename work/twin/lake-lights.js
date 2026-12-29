import * as T from 'three'

import {pearl} from './taohua-ground.js'
import {pier} from './extension-ground.js'
import {tower,terraceY,towerScale,towerFloors,towerClear} from './island-ground.js'

export const moonPool=[pier.end+6.13,pier.z-1.2]
// Set the lanterns just off the landing. Their spacing opens towards
// the viewer on the pier, clear of the pagoda's reflection from the bridge.
export const lanternScale=.69
const aperture=.739*lanternScale
export const moonLamps=[
  [pier.end+4.57,aperture,pier.z-3.8],
  [pier.end+7.32,aperture,pier.z+.02],
  [pier.end+3.19,aperture,pier.z-1.15]
]

// The half-metre flight survey can miss a finial just 4 cm wide.
// Sweep the blade's reach along the next fraction of a second so a low
// pass rises before the sword tip reaches the cap, even under boost.
export function lanternFloor(x,z,lookX,lookZ){
  if(Math.abs(x+4.25)>6+Math.abs(lookX) || Math.abs(z+22.41)>6+Math.abs(lookZ))return 0
  const span=lookX*lookX+lookZ*lookZ
  let nearest=4
  for(const [cx,,cz] of moonLamps){
    const dx=cx-x,dz=cz-z
    const t=span>.0001 ? T.MathUtils.clamp((dx*lookX+dz*lookZ)/span,0,1) : 0
    nearest=Math.min(nearest,Math.hypot(dx-t*lookX,dz-t*lookZ))
  }
  return (1.93*lanternScale+.413)*(1-T.MathUtils.smoothstep(nearest,1.97,3.71))
}

// The leader crosses the stone lanterns at 11–13 s of arc length and
// reaches the north bend at 24 s. Use its distance along the flight for
// every surface, including the mirror, so a second lap never slips.
export const towerCall=23.82
const tiers=towerFloors.map((base,i)=>{
  const floor=terraceY+base*towerScale
  const height=towerScale*towerClear[i]
  const unit=towerScale*(1-i*.069)
  return `vec3(${floor.toFixed(5)},${height.toFixed(5)},${unit.toFixed(5)})`
})
export const passingLight=`
  uniform float birdPass;
  const vec3 sections[5]=vec3[5](${tiers.join(',')});
  float firstLight(float z){
    return 11.22+.254*(${pier.z.toFixed(2)}-z);
  }
  float windowTier(float height){
    vec4 starts=vec4(sections[1].x,sections[2].x,sections[3].x,sections[4].x);
    return dot(step(starts-.21,vec4(height)),vec4(1.));
  }
  float paneLight(vec2 offset,float tier){
    float t=birdPass-${towerCall}-1.05*tier-.133*offset.x-.052*offset.y;
    return smoothstep(.0,.54,t)*(1.-smoothstep(.64,4.36,t));
  }
  float octant(vec2 offset){
    return floor(atan(offset.x,offset.y)*1.27323954+.5);
  }
  float poolReply(float z){
    float age=birdPass-firstLight(z);
    return smoothstep(.0,.44,age)*(1.-smoothstep(.61,3.13,age));
  }
  float lampAnswer(vec3 p){
    if(abs(p.x+4.)<2.96 && abs(p.z+22.36)<2.71 && p.y<.77){
      return poolReply(p.z);
    }
    vec2 delta=p.xz-vec2(${tower.join(',')});
    if(p.y>5.67 && dot(delta,delta)<12.6){
      float tier=windowTier(p.y);
      float spill=1.-smoothstep(8.2,12.6,dot(delta,delta));
      return paneLight(delta,tier)*spill;
    }
    return 0.;
  }
`

// The paper lies behind a stone throat. Its local coordinates follow
// the six separate panes, including the two windows facing the mirror.
export const moonPaper=`
  if(abs(groundPoint.x+4.)<2.96 && abs(groundPoint.z+22.36)<2.71 && groundPoint.y<.74 && dot(localUV,localUV)>.001){
    vec2 q=2.*localUV-1.;
    float dist=length(q);
    float light=.92+.08*sin(poolClock*2.2+groundPoint.x+groundPoint.y);
    float silk=texture2D(flecks,localUV*vec2(1.69,3.29)).r;
    float grain=texture2D(flecks,localUV*vec2(6.37,1.37)).r;
    vec2 flame=q-vec2(.044*sin(3.8*poolClock+groundPoint.z),-.17+.052*light);
    float glow=exp(-dot(flame*flame,vec2(3.69,1.61)));
    float screen=1.-smoothstep(.69,.99,dist);
    vec3 paper=mix(vec3(.351,.071,.009),vec3(1.59,.611,.098),.37*screen+.63*glow);
    float stamp=1.-smoothstep(.008,.019+fwidth(dist),abs(dist-.797));
    float ring=stamp*(1.-smoothstep(.07,.24,fwidth(dist)));
    outgoingLight=(paper+vec3(.612,.41,.176)*glow*glow)*light;
    outgoingLight*=(.76+.25*silk+.132*grain)*(1.-.51*ring);
  }
`

export const moonStone=`
  if(d<23. && abs(groundPoint.x+4.)<2.96 && abs(groundPoint.z+22.36)<2.71 && groundPoint.y<.94){
    vec2 origin=groundPoint.z<-23.?vec2(${moonLamps[0][0]},${moonLamps[0][2]}):
      groundPoint.x>-4.?vec2(${moonLamps[1][0]},${moonLamps[1][2]}):vec2(${moonLamps[2][0]},${moonLamps[2][2]});
    vec2 local=groundPoint.xz-origin;
    float phi=floor(atan(local.x,local.y)*.95492966+.5)*1.04719755;
    vec2 axis=vec2(sin(phi),cos(phi));
    vec2 q=vec2(dot(local,vec2(axis.y,-axis.x)),groundPoint.y-${aperture.toFixed(5)});
    float r=length(q);
    float focus=1.-smoothstep(.074,.127,r);
    float lip=exp(-23.*abs(r-.099));
    float base=dot(axis,local);
    float spill=exp(-8.*r-13.*abs(base-.31));
    float visibility=1.-smoothstep(12.,23.,d);
    float shimmer=.92+.08*sin(poolClock*2.2+origin.x+${aperture.toFixed(5)});
    float brightness=visibility*shimmer*(.77+1.13*poolReply(origin.y));
    vec3 amber=vec3(1.,.323,.052)*(.079+diffuseColor.rgb);
    outgoingLight+=amber*brightness*(.84*focus+.47*lip+.71*spill);
    outgoingLight*=1.-.58*(1.-smoothstep(.0,.081,groundPoint.y));
  }
`

// The same paper stays stretched across each facing, including oblique
// panes. Use the eight directions of the real tower, and fade its narrow
// internal ribs wherever they project to less than a pixel.
export const towerPaper=`
  vec2 wall=groundPoint.xz-vec2(${tower.join(',')});
  if(dot(wall,wall)<7.84 && groundPoint.y>5.67){
    float direction=octant(wall)*.78539816;
    float along=dot(wall,vec2(cos(direction),-sin(direction)));
    float tier=windowTier(groundPoint.y);
    vec3 section=sections[int(tier)];
    float panel=along/(.89*section.z);
    float pane=fract(panel+.5)-.5;
    float cotton=texture2D(flecks,vec2(along,groundPoint.y)*vec2(11.3,8.6)).r;
    float grain=texture2D(flecks,vec2(along,groundPoint.y)*3.2).r;
    float bind=1.-smoothstep(.008,.022+fwidth(panel),abs(abs(pane)-.299));
    float edge=smoothstep(.19,.413,abs(pane));
    float fine=1.-smoothstep(.035,.192,fwidth(panel));
    float level=(groundPoint.y-section.x)/section.y;
    // The mullions cast a wider penumbra than the inner bamboo lattice.
    // Join the oblique ribs to the sides of each half-light above and
    // below the rectangular centre. Keep the two rhythms in phase.
    float sectionY=level>.48?.704:.25;
    vec2 halfPane=vec2(abs(pane)-.207,level-sectionY);
    float diamond=dot(abs(halfPane),vec2(1.,3.34))-.147;
    float link=abs(halfPane.y)*3.34+max(.146-abs(halfPane.x),0.);
    vec2 petal=abs(halfPane*vec2(1.,4.7));
    float flower=length(petal-vec2(.025))-.035;
    float tracery=min(min(abs(diamond),link),abs(flower));
    float motif=1.-smoothstep(.005,.016+fwidth(panel),tracery);
    float reed=1.-smoothstep(.006,.02+fwidth(panel),abs(halfPane.x));
    float centre=1.-smoothstep(.147,.168,abs(level-.469));
    float tie=1.-smoothstep(.002,.006+fwidth(level),abs(abs(level-.469)-.09));
    float lattice=mix(motif,max(reed,tie),centre);
    float reveal=1.-smoothstep(.249,.287,abs(level-.48));
    float paper=.801+.212*cotton+.169*grain;
    paper*=1.-fine*(.227*edge+.213*bind+.233*(1.-reveal));
    paper*=1.-.852*fine*lattice;
    float core=level-.494+.042*sin(direction*3.+tier+floor(panel+.5));
    float lit=exp(-4.36*pane*pane-9.31*core*core);
    outgoingLight*=paper*mix(vec3(.91,.609,.45),vec3(1.228,1.171,1.093),lit);
  }
`

// Fold onto the closest of the eight sides. Project onto its lit paper
// rectangle to get a wide reflection on cinnabar and a sharp one on the
// brass collars. The image in the lake uses the reflected eye as well.
export const galleryLight=`
  vec2 offset=groundPoint.xz-vec2(${tower.join(',')});
  if(dot(offset,offset)<27. && groundPoint.y>5.23 && groundPoint.y<18.86){
    float tier=windowTier(groundPoint.y);
    vec3 section=sections[int(tier)];
    float unit=section.z;
    float side=octant(offset);
    float angle=side*.78539816;
    vec2 front=vec2(sin(angle),cos(angle));
    vec2 tangent=vec2(front.y,-front.x);
    float along=dot(offset,tangent);
    float height=groundPoint.y-section.x;
    float face=4.57*unit+.124*${towerScale};
    float y=clamp(height,.26*section.y,.70*section.y);
    float x=clamp(along,-1.18*unit,1.18*unit);
    // A dark pane and the lower entrance doors interrupt the row.
    float covered=1.-step(.5,mod(side+2.*tier+sign(along),4.));
    float open=1.-covered*smoothstep(.13,.81,abs(along)/unit);
    if(tier==0. && abs(side)<.5){
      y=mix(max(y,2.61*unit),y,smoothstep(.58,.94,abs(along)/unit));
    }
    vec2 point=front*face+tangent*x;
    vec2 delta=point-offset;
    vec3 toPaper=vec3(delta.x,y-height,delta.y);
    float r2=dot(toPaper,toPaper);
    vec3 L=toPaper*inversesqrt(.0001+r2);
    float frontLight=max(0.,dot(N,L));
    float pulse=paneLight(point,tier);
    float power=(.32+.68*open)*(.55+1.18*pulse)/(.76+3.25*r2);
    float gold=pow(max(0.,dot(reflect(ray,N),L)),8.+51.*metal);
    float polish=.027+.233*varnish+.67*metal;
    float diffuse=.099+.89*frontLight;
    vec3 warm=(.038+diffuseColor.rgb)*diffuse+polish*gold;
    outgoingLight+=warm*vec3(1.,.412,.112)*power;
    // Reflected daylight from the snowy stone terrace runs along the
    // lower edge of the eaves. Keep recessed bays in shade.
    float rim=smoothstep(4.69,7.35,dot(offset,front)/unit);
    float underside=max(0.,-N.y);
    outgoingLight+=vec3(.046,.057,.074)*ambientSky()*rim*underside*(.38+diffuseColor.rgb);
    vec3 gleam=vec3(.136,.082,.035)*metal+vec3(.019,.006,.002)*varnish;
    float edge=pow(1.-clamp(-dot(ray,N),0.,1.),2.);
    outgoingLight+=gleam*(.45+edge)*(.36+pulse)*(.45+open);
    // Contact at the shoulder of a post, the back of a projecting window
    // and the lower shoe. These joints are smaller than a visibility cell.
    float radius=dot(offset,front)/unit;
    float span=abs(along)/unit;
    float top=(section.y-height)/unit;
    float postGap=min(abs(span-1.104),abs(span-2.208));
    float shaft=1.-smoothstep(.163,.347,length(vec2(postGap,radius-5.33)));
    float neck=exp(-5.9*abs(top-.827))*shaft;
    float joint=exp(-5.5*abs(span-1.37))*exp(-6.1*abs(radius-4.61));
    float shoe=exp(-6.9*abs(height/unit-.117))*(1.-rim);
    float recess=(1.-smoothstep(4.667,5.75,radius))*smoothstep(-1.03,.42,top);
    float eave=exp(-1.62*abs(top-.41))*recess;
    outgoingLight*=1.-.41*neck-.293*joint-.32*shoe-.31*eave;
    // Rubbed rims stay bright where the brass meets a weathered surface.
    // The reflected sky narrows into a line at the lips of the fittings.
    float worn=smoothstep(.39,.84,.64*fleck+.45*tone);
    float stripe=pow(max(0.,1.-abs(reflect(ray,N).y-.13)*3.77),3.);
    vec3 bronze=mix(vec3(.557,.415,.275),vec3(1.082,.907,.811),worn);
    outgoingLight*=mix(vec3(1.),bronze,metal);
    outgoingLight+=vec3(1.,.731,.339)*(.23+ambientSky())*(.092+.273*worn)*metal*stripe;
    outgoingLight*=mix(vec3(1.),vec3(1.21,.883,.873)*(.846+.255*worn),varnish);
  }else if(groundPoint.y<.77){
    outgoingLight+=(.057+diffuseColor.rgb)*vec3(.51,.182,.041)*lampAnswer(groundPoint);
  }
`

// Light on the stone platform is interrupted by the drums under the
// corner and half-bay columns. Shorten the streaks at the top step.
export const galleryStone=`
  vec2 offset=groundPoint.xz-vec2(${tower.join(',')});
  float above=groundPoint.y-sections[0].x;
  if(abs(above)<.18 && dot(offset,offset)<16.2){
    float side=octant(offset);
    vec2 front=vec2(sin(side*.78539816),cos(side*.78539816));
    float along=abs(dot(offset,vec2(front.y,-front.x)));
    float depth=dot(offset,front);
    float post=5.33*${towerScale};
    float span=post*.41421356;
    float foot=length(vec2(min(abs(along-.5*span),abs(along-span)),depth-post));
    float contact=exp(-22.*max(.0,foot-.098))*(1.-smoothstep(.012,.102,abs(above)));
    float shade=smoothstep(.054,.175,foot);
    float band=1.-smoothstep(.53,.98,along);
    if(side==0.)band*=smoothstep(.28,.52,along);
    float nearDoor=exp(-1.85*abs(depth-2.46))*(1.-smoothstep(3.14,3.48,depth));
    float spill=nearDoor*(.34+.66*band)*(.37+1.49*paneLight(offset,0.))*shade;
    float highlight=pow(max(0.,dot(reflect(ray,N),normalize(vec3(-front.x,1.13,-front.y)))),8.);
    outgoingLight*=1.-.57*contact;
    outgoingLight+=vec3(1.,.402,.094)*(.086*diffuseColor.rgb+.013+.053*highlight)*spill;
    // Run-off remains in the floor joints just inside the snow bank.
    float openEdge=side==0.?smoothstep(.46,.7,along):1.;
    float wet=smoothstep(2.89,3.39,depth)*openEdge*max(0.,N.y);
    outgoingLight*=mix(vec3(1.),vec3(.643,.708,.761),wet);
    outgoingLight+=vec3(.047,.063,.083)*ambientSky()*wet*pow(1.-clamp(-dot(ray,N),.0,1.),2.);
    float thaw=texture2D(flecks,groundPoint.xz*1.72).r;
    float rim=depth+.192*(thaw-.52)+.116*(crust.x-.5);
    float crystals=smoothstep(3.187,3.373,rim)*smoothstep(.548,.741,.59*thaw+.49*crust.y);
    outgoingLight=mix(outgoingLight,vec3(.413,.527,.682)*ambientSky(),wet*crystals);
  }
`

// The three stone lanterns and the tower windows share one draw.
// Each halo is projected in camera space for the normal and reflected views.
function lampGlow({inletLamps,scene,time,assets}){
  const g=new T.BufferGeometry()
  const lamps=[...inletLamps,...moonLamps]
  g.setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
  g.setAttribute('diameter',new T.Float32BufferAttribute(lamps.map(([,y],i)=>
    i>=inletLamps.length?1.62:y>8?1.53:1.12),1))
  const mat=new T.ShaderMaterial({
    uniforms:{clock:time,birdPass:assets.birdPass},
    depthWrite:false,blending:T.AdditiveBlending,transparent:true,
    vertexShader:`
      ${passingLight}
      uniform float clock;
      attribute float diameter;
      varying float light;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float range=max(1.,-eye.z);
        eye.z+=min(range*.13,diameter*.14);
        gl_Position=projectionMatrix*eye;
        float answer=lampAnswer(position);
        gl_PointSize=clamp(620.*diameter*(1.+.64*answer)/range,2.,128.);
        light=(.92+.08*sin(clock*2.2+position.x+position.y))*(1.-smoothstep(162.,250.,range));
        light*=1.+1.64*answer;
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=dot(p,p);
        float a=.133*exp(-d*29.)+.28*exp(-d*171.);
        gl_FragColor=vec4(1.,.59,.25,light*a);
        #include <colorspace_fragment>
      }`
  })
  const halos=new T.Points(g,mat)
  halos.renderOrder=5
  scene.add(halos)
}

// One patch of light caught on the water. Keep all three stone lamps in
// place and let their wakes reach the moon as the viewer walks out.
export function moonShimmer(world){
  lampGlow(world)
  const [cx,cz]=moonPool
  const join={value:0}
  const origin=new T.Vector2(cx+1.87,pier.z+2.4)
  const anchors=moonLamps.map(([x,,z])=>new T.Vector2(x,z))
  const mat=new T.ShaderMaterial({
    uniforms:{clock:world.time,birdPass:world.assets.birdPass,join,origin:{value:origin},lamps:{value:anchors},
      waves:{value:world.assets.ripples},veil:{value:world.assets.noise}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec2 surface;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        surface=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      ${passingLight}
      uniform float clock,join;
      uniform vec2 origin,lamps[3];
      uniform sampler2D waves,veil;
      varying vec2 surface;
      void main(){
        vec2 eye=cameraPosition.xz-origin;
        float reach=max(.01,length(eye));
        vec2 axis=eye/reach;
        vec2 offset=surface-origin;
        float lean=clamp(cameraPosition.y/length(vec2(reach,cameraPosition.y)),.21,1.);
        vec2 p=vec2(dot(offset,vec2(axis.y,-axis.x)),dot(offset,axis)*lean);
        vec2 drift=texture2D(waves,surface*vec2(.32,.112)+vec2(.037,-.017)*clock).rg-.5;
        vec2 wind=texture2D(waves,surface*vec2(1.18,.53)+vec2(-.104,.048)*clock+.036*drift).rg-.5;
        float glitter=wind.y+.64*drift.x;
        float wake=0.;
        float crossing=0.,spill=0.;
        float pixel=length(fwidth(surface));
        float lace=texture2D(veil,surface*vec2(1.48,2.86)+.28*drift).r;
        float flashes=smoothstep(.52,.91,lace+.37*glitter);
        for(int i=0;i<3;i++){
          vec2 delta=surface-lamps[i];
          float dist=length(delta);
          float radius=dist+.113*glitter+.06*(lace-.56);
          float crest=fract(.82*radius-.166*clock+.333*float(i));
          float arc=1.-smoothstep(.004,.029+.38*pixel,abs(crest-.5));
          float answer=poolReply(lamps[i].y);
          wake+=arc*smoothstep(.33,.54,radius)*(1.-smoothstep(.52,2.89,radius))*
                (.29+.71*flashes)*(.53+.47*answer);
          if(dist<2.83){
            // Each lantern has six round openings facing (sin a, cos a).
            // cos²(3a) follows all six axes without a polar seam.
            vec2 bend=delta+.095*wind+.08*drift;
            float c=bend.y/max(.001,length(bend));
            float aperture=c*(4.*c*c-3.);
            float ray=smoothstep(.09,.99,aperture*aperture);
            float beyond=dist-${(.456*lanternScale).toFixed(4)};
            float falloff=1./(1.+5.37*beyond*beyond);
            float foot=smoothstep(.335,.533,dist)*(1.-smoothstep(1.45,2.83,dist));
            float flicker=.92+.08*sin(clock*2.2+lamps[i].x+${aperture.toFixed(4)});
            float scud=.18+.39*flashes+.53*smoothstep(-.11,.36,glitter);
            spill+=(.052+.96*ray)*foot*falloff*scud*flicker*(.48+1.38*answer);
          }
          float age=birdPass-firstLight(lamps[i].y);
          float leading=radius-(.39+1.17*age)+.082*wind.y+.077*drift.x;
          float body=exp(-abs(leading)*24.)+.41*exp(-abs(leading+.14)*32.);
          crossing+=body*smoothstep(.0,.18,age)*(1.-smoothstep(.28,2.98,age));
        }
        // Compress the length of the image in the view direction, like a
        // moon reflected by the long ripples. The broken rim stays on y=0.
        float calm=smoothstep(.46,.96,join);
        p+=vec2(.114*wind.y+.17*drift.x,.51*drift.y+.34*wind.x)*(2.-calm);
        float r=1.12*length(p);
        float lunar=1.-smoothstep(.86,1.068,r);
        float rim=exp(-15.*abs(r-.958));
        float glow=exp(-1.54*r*r);
        float shadow=texture2D(veil,.39*p+vec2(.24,.61)).r;
        float silk=texture2D(veil,vec2(.74,3.6)*p-vec2(.014,.021)*clock).r;
        float gleam=smoothstep(-.225,.214,glitter+.27*(silk-.53));
        float bright=(.34+.66*gleam)*(.82+.4*shadow);
        vec3 pearl=vec3(.716,.632,.48)*bright*lunar;
        vec3 gold=vec3(1.,.603,.21)*(.42*rim+.19*glow);
        vec3 rings=vec3(.149,.064,.014)*wake*gleam;
        rings+=vec3(.53,.217,.033)*crossing*(.05+.95*gleam)*(.16+.73*flashes);
        rings+=vec3(.204,.068,.009)*spill;
        gl_FragColor=vec4(rings+calm*(pearl+gold),join);
        #include <colorspace_fragment>
      }`
  })
  const moon=new T.Mesh(new T.PlaneGeometry(16,16),mat)
  moon.rotation.x=-Math.PI/2
  moon.position.set(cx,.012,pier.z+.07)
  moon.renderOrder=3
  world.scene.add(moon)
  const lightPearl=world.taohua?seaPearl(world):null
  world.ripplesAt=position=>{
    lightPearl?.(position)
    const {x,y,z}=position
    const d=Math.hypot(x-cx,z-cz,Math.max(0,y-5))
    join.value=1-T.MathUtils.smoothstep(d,7.45,14)
    moon.visible=join.value>0
  }
  world.ripplesAt({x:world.spawn[0],y:0,z:world.spawn[1]})
}

// The natural stone ball stays seated between the reefs. The player can
// wake the five-petal reflection from either shore or by flying low.
function seaPearl(world) {
  const [x,z]=pearl
  const uniforms={clock:world.time,wake:{value:0},grain:{value:world.assets.noise}}
  const stone=new T.Mesh(new T.SphereGeometry(.57,48,32),new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 axis,eye;
      void main(){
        axis=normal;
        vec4 pos=modelMatrix*vec4(position,1.);
        eye=cameraPosition-pos.xyz;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 axis,eye;
      uniform sampler2D grain;
      uniform float clock,wake;
      void main(){
        vec3 n=normalize(axis),v=normalize(eye);
        float sheen=1.-max(0.,dot(v,n));
        vec3 r=reflect(-v,n);
        vec2 p=n.xy+n.z*vec2(.51,.29);
        float layer=texture2D(grain,p*.58).r;
        float fleck=texture2D(grain,p*3.6+layer*.35).r;
        float veins=sin(12.*layer+fleck+3.*n.y);
        vec3 mineral=mix(vec3(.124,.271,.293),vec3(.786,.826,.864),.53+.45*n.y+.068*veins);
        vec3 nacre=mix(vec3(.591,.9,.85),vec3(1.,.746,.632),.48+.5*sin(6.*sheen+n.z+2.*n.y+.63*layer));
        float amber=.46+.085*sin(clock*1.13);
        vec3 color=mix(mineral,nacre,.16+.22*wake+.27*sheen)*(.64+.28*n.y);
        color+=vec3(1.,.58,.31)*wake*amber*pow(1.-sheen,2.)*(.74+.18*veins);
        color=mix(color,vec3(.095,.272,.263),.68*(1.-smoothstep(-.26,.067,n.y)));
        float glint=max(0.,dot(r,normalize(vec3(-.25,.87,-.42))));
        color+=vec3(1.,.92,.84)*(pow(glint,64.)*1.37+.277*pow(glint,9.));
        color+=vec3(1.,.77,.46)*(.17+.56*wake)*pow(sheen,3.);
        gl_FragColor=vec4(color*(.87+.23*fleck),1.);
        #include <colorspace_fragment>
      }`
  }))
  stone.position.set(x,.115,z)
  const tide=new T.Mesh(new T.PlaneGeometry(9,9),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock,wake;
      uniform sampler2D grain;
      varying vec2 p;
      void main(){
        float wave=texture2D(grain,p*.86+vec2(.028,-.056)*clock).r;
        float r=length(p)+.14*(wave-.48);
        float petal=.5+.5*cos(5.*atan(p.y,p.x)+.16*sin(clock*.41));
        float bud=.94+.72*wake+.13*sin(clock*1.16);
        float radius=bud*(.83+.31*sqrt(petal));
        float rim=exp(-22.*abs(r-radius));
        float thread=exp(-28.*abs(r-radius*.91));
        float glow=exp(-2.4*abs(r-radius));
        float crest=fract(.714*r-.202*clock);
        float ring=exp(-25.*abs(crest-.6))*(1.-smoothstep(2.,4.14,r));
        float glitter=smoothstep(.24,.73,wave);
        vec3 gold=vec3(1.,.687,.31)*(.24*rim+.105*thread+.071*glow+.116*ring);
        vec3 light=gold*(.24+1.16*glitter)+vec3(.36,.178,.041)*exp(-1.24*r);
        gl_FragColor=vec4(light,wake);
        #include <colorspace_fragment>
      }`
  }))
  tide.rotation.x=-Math.PI/2
  tide.position.set(x,.017,z)
  tide.renderOrder=3
  world.scene.add(stone,tide)
  return position=>{
    const d=Math.hypot(position.x-x,position.z-z,Math.max(0,position.y-3))
    uniforms.wake.value=1-T.MathUtils.smoothstep(d,6.86,12.72)
    tide.visible=uniforms.wake.value>0
    stone.visible=d<87
  }
}
