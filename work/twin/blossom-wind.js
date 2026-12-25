import * as T from 'three'
import {seed} from './sculpt.js'
import {incidentField,flyingLight} from './lake-light-field.js'
import {branchWind} from './branch-flow.js'
import {skyLight} from './firmament.js'
import {gustTime,interval,releaseTime} from './lake-wind.js'
import {teaTable} from './mei-ground.js'

const {sin,cos,floor,abs,max,min}=Math

// Find a single open flower rather than the transform of an entire spray.
// The single cups occupy the bottom-right tile in both flower atlases.
function floweringTips(world){
  const rng=seed(384257)
  const samples=new Map(),hand=[]
  const transform=new T.Matrix4(),point=new T.Vector3()
  function add(x,y,z,reed){
    const key=floor(x/3.6)+','+floor(z/3.6)+','+Number(reed)
    let set=samples.get(key)
    if(!set){
      set={count:0,points:[],reed}
      samples.set(key,set)
    }
    const slot=set.count<18?set.count:floor(rng()*(set.count+1))
    if(slot<18)set.points[slot]=[x,y,z]
    set.count++
  }
  for(const mesh of world.scene.children){
    if(mesh.userData.openFlowers){
      for(const [x,y,z,r] of mesh.userData.openFlowers)hand.push([x,y,z,r])
    }
    const reed=mesh.name==='reed'
    if(!mesh.isInstancedMesh || !(mesh.name==='blossom' || reed))continue
    const {position,umbelRoot,uv}=mesh.geometry.attributes
    const cups=[]
    let height=0
    for(let i=0;i<position.count;i++){
      if(reed)height=max(height,position.getY(i))
      else if(umbelRoot && uv.getX(i)===.75 && uv.getY(i)===.25){
        cups.push(new T.Vector3().fromBufferAttribute(umbelRoot,i))
      }
    }
    for(let i=0;i<mesh.count;i++){
      if(reed && rng()>.34)continue
      mesh.getMatrixAt(i,transform)
      if(cups.length)point.copy(cups[i%cups.length])
      else point.set(0,.92*height,0)
      point.applyMatrix4(transform)
      if(point.y>.69)add(point.x,point.y,point.z,reed)
    }
  }
  if(hand.length)samples.set('front',{hand:true,points:hand})
  return Array.from(samples.values(),set=>{
    const [x,y,z]=set.points[0]
    return {...set,x,y,z,phase:gustTime(x,z),last:-Infinity,pressed:-Infinity}
  })
}

const vertex=`
  ${skyLight}
  ${incidentField}
  ${flyingLight}
  ${branchWind}
  uniform float clock;
  uniform sampler2D iceMap;
  uniform vec4 shore;
  attribute vec4 start,settle,whirl,throwOff;
  varying vec4 tone;
  varying vec2 face;
  varying float materialId;
  void main(){
    materialId=whirl.w;
    float age=clock-start.w;
    gl_Position=vec4(2.,2.,2.,1.);
    if(age<0. || age>settle.w+6.1 || (cameraPosition.y<0. && materialId>2.5))return;
    float f=clamp(age/settle.w,0.,1.);
    float wind=sin(f*3.14159);
    float phase=whirl.y+age*whirl.z;
    bool powder=materialId>3.5 && materialId<4.5;
    bool clump=materialId>4.5;
    vec3 centre=mix(start.xyz,settle.xyz,vec3(1.-pow(1.-f,1.72),f*(.36+.64*f),f));
    float sideways=clump?.11:1.;
    centre.xz+=wind*sideways*vec2(.436*sin(phase),.319*cos(phase*.75));
    centre.y+=wind*sideways*(.16+.174*cos(phase*1.61));
    vec3 breeze=passingAir(centre);
    centre+=wind*sideways*(.53+.27*cos(phase))*breeze;
    centre.y+=.27*wind*length(breeze.xz);
    // A petal travels with the passing air first, turns over, then joins
    // the prevailing drift. Return to the measured landing point at f=1.
    float releaseArc=(1.-exp(-5.1*age))*(1.-f)*(1.-f);
    centre+=releaseArc*throwOff.xyz;
    float rest=max(0.,age-settle.w);
    if(settle.y<.08){
      float bank=texture2D(iceMap,(settle.xz-shore.xy)*shore.zw).r;
      centre.xz+=rest*vec2(.104+.037*sin(phase),.021)*(1.-smoothstep(.34,.59,bank));
      centre.y+=.002*cos(phase);
    }
    float d=distance(cameraPosition,centre);
    float fade=smoothstep(.32,1.67,d)*(1.-smoothstep(19.,36.,d));
    fade*=smoothstep(0.,.096,age)*(1.-smoothstep(1.41,6.,rest));
    if(fade<=.001)return;
    float flutter=1.-smoothstep(.77,1.,f);
    bool contact=position.z<-.5;
    if(contact && (materialId>2.5 || settle.y>.02 || f<.974 || d>11. || cameraPosition.y<0.))return;
    float radius=whirl.x;
    face=position.xy;
    float edge=0.;
    if(powder){
      vec4 eye=viewMatrix*vec4(centre,1.);
      eye.xy+=position.xy*radius*(.62+f)*vec2(1.52,.91);
      gl_Position=projectionMatrix*eye;
      fade*=.38*(1.-smoothstep(.13,.96,f));
    }else{
      float twist=whirl.y+flutter*phase*.58;
      float yaw=whirl.y+min(age,settle.w)*1.38;
      vec3 axis=vec3(cos(yaw),0.,sin(yaw));
      vec3 tilt=vec3(-axis.z,0.,axis.x);
      float pitch=flutter*1.32*sin(phase*1.49+releaseArc*throwOff.w);
      vec3 along=tilt*cos(pitch)+vec3(0.,sin(pitch),0.);
      vec3 across=cos(twist)*axis+sin(twist)*along;
      vec3 other=cos(twist)*along-sin(twist)*axis;
      vec3 N=normalize(cross(along,axis));
      vec3 p=centre+radius*(across*position.x+other*position.y+N*position.z);
      if(contact){
        materialId=-1.;
        vec2 offset=(across.xz*position.x*.9+other.xz*position.y*1.24)*radius;
        p=vec3(centre.x,.003,centre.z);
        p.xz+=offset-.11*radius*skyKey(vec3(.294,.261,-.92)).xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        tone=vec4(.012,.029,.039,.61*fade*smoothstep(.974,1.,f));
        return;
      }
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      edge=abs(dot(N,skyKey(vec3(.297,.146,-.944))));
    }
    vec3 pink=vec3(1.09,.493,.614);
    if(materialId>.5)pink=vec3(.904,.029,.074);
    if(materialId>1.5)pink=vec3(1.067,.241,.332);
    if(materialId>2.5)pink=vec3(1.086,.752,.426);
    if(powder||clump)pink=vec3(.837,.899,1.);
    if(clump)fade*=1.-smoothstep(.0,.61,rest);
    float facing=.74+.37*edge+.21*sin(whirl.y)+.24*releaseArc*edge;
    vec4 probe=incident(centre);
    vec3 bounced=ambientSky()*(.58+.42*probe.r+.089*probe.g);
    bounced+=lampSpectrum()*probe.b;
    vec3 sunlit=pink*bounced*facing;
    vec3 away=normalize(centre-cameraPosition);
    sunlit+=pilotRadiance(centre,vec3(0.,1.,0.),away,pink,.19);
    tone=vec4(sunlit,fade);
  }`

const fragment=`
  varying vec4 tone;
  varying vec2 face;
  varying float materialId;
  uniform sampler2D veil;
  void main(){
    vec3 tint=tone.rgb;
    float a=tone.a;
    if(materialId<-.5){
      a*=1.-smoothstep(.087,1.,dot(face,face));
    }else if(materialId>4.5){
      float tooth=texture2D(veil,face*.61).r;
      a*=1.-smoothstep(.31,.67,dot(face,face)+.34*(tooth-.5));
      tint*=.54+.69*tooth;
    }else if(materialId>3.5){
      float density=texture2D(veil,face*.43).r;
      a*=smoothstep(.12,.74,density)*(1.-smoothstep(.04,.88,dot(face,face)));
    }else{
      float u=face.x+.081*face.y-.074*face.y*face.y;
      float across=abs(u);
      float edge=length(fwidth(face));
      float groove=.243*exp(-24.*across);
      float vein=sin(38.*face.y-37.*across+5.2*sin(3.31*u+.81*face.y));
      float wisps=(1.-smoothstep(.019,.23,edge))*smoothstep(.0,.19,across);
      float satin=.84+.23*face.y+.32*across-groove+.081*vein*wisps;
      tint*=satin*mix(vec3(.93,.38,.47),vec3(1.,1.08,1.02),smoothstep(-.97,.37,face.y));
      tint+=tone.rgb*vec3(.123,.16,.164)*smoothstep(.36,.66,across);
    }
    gl_FragColor=vec4(tint,a);
    #include <colorspace_fragment>
  }`

function drifting(world){
  const geometry=new T.InstancedBufferGeometry()
  // Folded midrib, notch and curled lips. The petal keeps its thickness
  // during the fraction of a turn when the face is edge-on.
  const rim=[
    [0,-1,.017],[-.16,-.89,.081],[-.36,-.54,.134],[-.53,-.31,.16],
    [-.65,-.02,.194],[-.68,.226,.203],[-.63,.509,.164],[-.57,.621,.124],
    [-.428,.807,.117],[-.32,.869,.107],[-.186,.903,.092],[-.096,.867,.084],
    [.026,.742,.074],[.091,.909,.09],[.191,.948,.117],[.347,.901,.14],
    [.513,.739,.15],[.594,.57,.168],[.627,.33,.164],[.614,.014,.161],
    [.529,-.25,.147],[.41,-.415,.113],[.242,-.714,.091],[.136,-.93,.053]
  ]
  const shade=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]]
  geometry.setAttribute('position',new T.Float32BufferAttribute([...shade,[0,0,0],...rim].flat(),3))
  geometry.setIndex([0,1,2,0,2,3,...rim.flatMap((_,i)=>[4,i+5,5+(i+1)%rim.length])])
  const fields=['start','settle','whirl','throwOff']
  // Two nearby groves can release over 2,000 petals and snow fragments
  // in one gust. Retire particles by lifetime, preserving draw order.
  const capacity=4096
  for(const field of fields){
    const a=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
    geometry.setAttribute(field,a.setUsage(T.DynamicDrawUsage))
  }
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...world.assets.daylight,...world.assets.airstream.uniforms,clock:world.time,veil:{value:world.assets.noise},
      iceMap:world.waterLight.iceMap,shore:world.waterLight.shore},depthWrite:false
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='windfall'
  mesh.renderOrder=3
  mesh.frustumCulled=false
  world.scene.add(mesh)
  const buffers=fields.map(field=>geometry.attributes[field])
  const expiry=new Float32Array(capacity)
  let changed=capacity,nextSweep=0
  geometry.instanceCount=0
  function retire(t){
    if(t<nextSweep)return
    nextSweep=t+.62
    let keep=0
    for(let i=0;i<geometry.instanceCount;i++){
      if(expiry[i]<=t)continue
      if(keep!==i){
        for(const buffer of buffers)buffer.copyAt(keep,buffer,i)
        expiry[keep]=expiry[i]
        changed=min(changed,keep)
      }
      keep++
    }
    geometry.instanceCount=keep
  }
  function add(x,y,z,t,u,h,v,duration,radius,phase,spin,colour,launchX=0,launchZ=0,lift=0){
    if(geometry.instanceCount>=capacity)return
    const slot=geometry.instanceCount++
    geometry.attributes.start.setXYZW(slot,x,y,z,t)
    geometry.attributes.settle.setXYZW(slot,u,h,v,duration)
    geometry.attributes.whirl.setXYZW(slot,radius,phase,spin,colour)
    geometry.attributes.throwOff.setXYZW(slot,launchX,lift,launchZ,3.1*lift)
    // Powder disperses in flight, snow clumps break on contact, petals rest.
    const rest=colour===4 ? 0 : colour===5 ? .61 : 6
    expiry[slot]=t+duration+rest
    changed=min(changed,slot)
  }
  function update(){
    const count=geometry.instanceCount
    mesh.visible=count>0
    if(changed>=count)return
    for(const buffer of buffers){
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(changed*4,(count-changed)*4)
      buffer.needsUpdate=true
    }
    changed=capacity
  }
  return {retire,add,update}
}

export function blossomWind(world,touch,heard){
  const sites=floweringTips(world)
  const drift=drifting(world)
  const contacts=[]
  let lastPass,nextRustle=0,nextApproach=5
  const front=world.assets.daylight.weatherFront.value
  const load=world.assets.winterLoad
  const history=world.assets.snowHistory
  const {height}=world
  const air=world.assets.airstream
  const push=new T.Vector2()
  const {width,origin}=world.shoreIce
  const coast=world.assets.coast.image.data
  function tap(x,z,t,size){
    const cell=floor(4*(x-origin[0]))+width*floor(4*(z-origin[1]))
    if(coast[cell]<153)contacts.push({x,z,t,size})
  }
  function shed(site,t,passing,impulse=0){
    const {x,y,z,hand,points,reed}=site
    const rng=seed((x*4651+z*5371+floor(t)*193)>>>0)
    const red=x< -40
    const count=hand?5:reed?2:red?4:3
    const gust=impulse>0?1.24+1.25*impulse:passing?.73:min(1.32,.23+.77*front.y)
    const total=max(1,Math.round(count*world.profile.weather*gust))
    const kind=reed?3:red?1:x>53?2:0
    // Solid pieces leave the same place as the soft plume. Use a
    // separate seed to keep the hand-placed petals and pond strikes.
    if(!reed && y>1.79 && (hand || passing || front.y>.77)){
      const force=impulse?min(1,.47+.51*impulse):hand?.98:passing?.85:min(.87,.56*front.y)
      air.sample(x,y,z,push)
      load.stamp(x,z,t,force,false)
      const grains=seed((x*18371+z*8203+floor(t)*193)>>>0)
      const total=hand?13:passing?7:4
      let landed=false
      for(let k=0;k<total;k++){
        const u=x+.59*(grains()-.5),v=z+.56*(grains()-.5)
        const destX=u+(.21+.69*grains())*force+.81*push.x
        const destZ=v+.12+.32*(grains()-.5)+.81*push.y
        const level=height(destX,destZ)
        if(!Number.isFinite(level) || level>y-.53)continue
        const bed=max(.016,level+.019)
        const flight=Math.sqrt((y-bed)*.216)*(.93+.31*grains())
        const start=t+.16+.55*grains()
        const size=.033+.057*grains()
        drift.add(u,y-.02,v,start,destX,bed,destZ,flight,size,5.86*grains(),6.4,5)
        if(bed<.02){
          if(k%3===0)tap(destX,destZ,start+flight,.34)
        }else if(!landed){
          load.stamp(destX,destZ,start+flight,force,true)
          landed=true
        }
        if(k%4===0 && bed>.02){
          drift.add(destX,bed,destZ,start+flight,destX+.21,bed+.16,destZ+.034,.82,.186,1.5,1.74,4)
        }
      }
    }
    // The actual flower closes on its calyx as the five blades leave
    // it. The same socket drives both mesh LODs. A later gust must find
    // another open flower, even after returning from the mountains.
    const offset=floor(rng()*points.length)
    let released=0
    for(let k=0;k<points.length && released<total;k++){
      const [u,h,v,radius]=points[(offset+k)%points.length]
      air.sample(u,h,v,push)
      const delay=impulse?.13:.68
      const start=t+.046+rng()*delay
      if(!reed && !world.assets.flowerLoss.release(u,h,v,start))continue
      released++
      const sway=T.MathUtils.smoothstep(h,1.31,5.18)
      const wave=start*1.27+u*.533+v*.34
      const breeze=impulse?.28:front.y
      const a=u+sway*(.392*push.x+.088*breeze+.019*sin(wave))
      const b=v+sway*(.392*push.y+.031*breeze+.007*cos(.86*wave))
      const high=h-sway*(.031*breeze+.145*push.length())
      // The flight impulse is strongest just after detachment. Nearby
      // petals share the first impulse but diverge in flight and on landing.
      const dx=push.x*2.47+.36*breeze,dz=push.y*2.47+.16*breeze
      if(!reed && k%2===0){
        drift.add(a,high,b,start,a+dx+.41,high-.95,b+dz,1.19,.23,1.9,2.68,4)
      }
      const blades=reed?3:5
      for(let j=0;j<blades;j++){
        const phase=rng()*6.283
        const driftX=(.46+rng())*(red?1.37:2.27)*(.48+.59*front.y)
        const endX=a+dx+driftX+.61*cos(phase)
        const endZ=b+dz+.34+1.38*(rng()-.5)+.42*sin(phase)
        const bed=max(.013,height(endX,endZ)+.022)
        if(!Number.isFinite(bed) || bed>high-.16)continue
        const duration=min(5.4,Math.sqrt(high-bed)*(.83+.99*rng()))
        const size=radius?radius*(.4+.16*rng()):(.026+.028*rng())*(red?.78:reed?.68:1)
        const release=start+(hand?.046:.014)*j
        if(bed<.02 && j===0)tap(endX,endZ,release+duration,reed?.17:.231)
        const lift=impulse?(.42+min(1,push.length()))*(.97+.57*sin(phase)):0
        drift.add(a,high,b,release,endX,bed,endZ,duration,size,phase,2.25+rng()*3.2,kind,
          1.79*push.x,1.79*push.y,lift)
      }
    }
    if(t>=nextRustle && heard('bough',x,y,z,18,reed?.059:.104,reed?1.24:.871+.234*rng())){
      nextRustle=t+2.06
    }
    if(impulse)site.pressed=t
    site.last=t
  }
  return (t,camera,player,lead)=>{
    const {x,y,z}=player
    const dx=camera.position.x,dz=camera.position.z
    drift.retire(t)
    // Keep the weather cursor through a round trip. Replaying an earlier
    // gust with the new wind speed would stamp the same snow twice.
    const previousFlow=history.lastFront
    if(!lastPass)lastPass=player.clone()
    const passing=!air.uniforms.airBox.value.w && t>=nextApproach && player.distanceToSquared(lastPass)>5.76
    let near=null,radius=9.7
    // The first small cup catches a single petal from the plum above
    // the water. Its impact time is shared with the tea meniscus.
    const release=2.04+floor((front.x-2.04)/interval)*interval
    if(world.manor && release>previousFlow && abs(dx-teaTable.x)<24 && abs(dz-teaTable.z)<24){
      const lift=releaseTime(release)
      world.assets.teaLanding.value=lift+2.37
      drift.add(-74.89,2.784,-45.74,lift,teaTable.x+.029,teaTable.top+.13,teaTable.z+.296,
        2.37,.028,3.68,3.743,1)
    }
    for(const site of sites){
      if(abs(dx-site.x)>38 || abs(dz-site.z)>38)continue
      const reach=(site.x-x)**2+(site.z-z)**2
      const phase=site.phase+floor((front.x-site.phase)/interval)*interval
      if(phase>previousFlow){
        const onset=releaseTime(phase)
        if(t-onset<6 && onset-site.last>6.5)shed(site,onset,false)
      }
      if(t-site.pressed>3.73 && t-site.last>.39 && reach<342){
        const amplitude=air.sample(site.x,site.y,site.z,push).length()
        if(amplitude>(site.reed?.266:.18)){
          shed(site,t,true,amplitude)
          continue
        }
      }
      if(t-site.last<7)continue
      const sweep=site.reed && lead.y<1.4 && (lead.x-site.x)**2+(lead.z-site.z)**2<5
      if(sweep)shed(site,t,true)
      else if(passing && reach<radius && abs(y-site.y)<3.81){
        near=site
        radius=reach
      }
    }
    if(near){
      shed(near,t,true)
      lastPass.copy(player)
      nextApproach=t+5.41
    }
    for(let i=contacts.length-1;i>=0;i--){
      const mark=contacts[i]
      if(mark.t>t)continue
      if(t-mark.t<1.4)touch(mark.x,mark.z,mark.t,-mark.size)
      contacts.splice(i,1)
    }
    drift.update()
    load.update(t)
    history.lastFront=front.x
  }
}
