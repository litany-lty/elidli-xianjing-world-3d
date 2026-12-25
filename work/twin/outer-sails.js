import * as T from 'three'
import {Surface,geometryTemplate,rgb,tau} from './sculpt.js'
import {Frame,hull} from './west-architecture.js'
import {roundProfile} from './gallery-detail.js'
import {channel,sternWave} from './lake-passage.js'
import {skyLight} from './firmament.js'
import {windField} from './lake-wind.js'

const {abs,cos,sin,exp}=Math
const {smoothstep}=T.MathUtils
const timber=rgb(0x613320),tar=rgb(0x302323),cane=rgb(0xb8834e)
const ivory=rgb(0xd4b387),ochre=rgb(0xa55230),cord=rgb(0x4b3022),bronze=rgb(0xc39155)
const flake=rgb(0xe5ebf7),cloth=rgb(0xa42c21)
const shade=(c,n)=>c.clone().multiplyScalar(n)
const routes=[
  [[129,-5],[129,-30],[146,-58],[177,-50],[188,-15],[163,22],[122,51],[82,47],[68,35],[79,22],[111,16]],
  [[-117,-23],[-113,-44],[-128,-71],[-121,-101],[-80,-120],[-61,-93],[-104,-82],[-142,-51],[-129,1],[-77,25],[-68,6]],
  [[73,-105],[62,-120],[76,-137],[101,-165],[134,-153],[142,-123],[119,-92],[92,-92]]
]

function rig(f,sail,colour,rows){
  const post=f.art.timber
  f.rod(post,[[0,.68,0],[.11,5.71,0],[.18,9.78,0]],[.107,.08,.056],timber,9)
  const sheet=(u,v)=>{
    const fold=Math.abs(sin(v*rows*Math.PI))
    const width=5.12-.69*v**3
    return [1.24-u*width+.146*v,2.17+6.42*v+(.15+.71*v)*u-1.39*v**4*(1-u),
      .125+(.92-.26*v)*sin(Math.PI*u)+.103*fold]
  }
  const across=16
  for(let j=0;j<=rows*4;j++){
    const v=j/(rows*4)
    for(let i=0;i<=across;i++){
      const u=i/across
      const light=.733+.2*v+.136*abs(sin(v*rows*Math.PI))+.064*sin(i*3.72)
      const n=sail.point(...f.point(...sheet(u,v)),shade(colour,light),u,v)
      if(j && i)sail.quad(n-across-2,n-1,n,n-across-1)
    }
    if(j%4===0){
      const spar=Array.from({length:across+1},(_,k)=>sheet(k/across,v))
      f.rod(post,spar,j===0 || j===rows*4?.063:.031,j%8?timber:tar,6)
      const [x,y,z]=spar.at(-1)
      if(j%8===0)f.rod(post,[[x,y,z],[x+.09,y*.53+.5,z-.056],[x+.63,1.43,-.449]],.014,cord,4)
    }
  }
  for(const side of [0,1]){
    f.rod(post,Array.from({length:rows+1},(_,j)=>sheet(side,j/rows)),.036,timber,6)
  }
  for(const side of [-1,1]){
    f.rod(post,[[.172,9.382,0],[.36,4.19,side*.599],[.443,1.017,side*.977]],.018,cord,5)
  }
  f.rod(post,[[.175,9.44,0],[.18,9.682,0]],[.067,.084],bronze,8)
  f.rod(post,[[.175,9.428,0],sheet(1,1)],.021,cord,5)
  f.rod(post,[[.175,9.428,0],sheet(0,1)],.017,cord,5)
}

function cargo(art,f){
  const {timber:wood,snow}=art
  const house=f.at(-1.31,0,0)
  house.box(wood,0,1.342,0,2.73,1.03,1.98,tar)
  house.box(wood,0,1.855,0,3.19,.146,2.4,timber)
  house.box(snow,0,1.966,0,3.07,.092,2.31,flake)
  for(const side of [-1,1]){
    const door=house.at(1.38*side,0,0,side*Math.PI/2)
    for(let i=-3;i<=3;i++){
      const x=i*.252
      door.box(wood,x,1.345,0,.244,1.03,.029,i%2?timber:shade(timber,.83))
      door.box(art.light,x,1.534,.024,.207,.306,.039,shade(ochre,1.12))
      door.box(wood,x,1.548,.048,.026,.319,.032,tar)
    }
    for(const h of [1.124,1.36,1.712])door.box(wood,0,h,.047,1.901,.057,.061,tar)
    for(const s of [-1,1]){
      door.box(wood,.904*s,1.369,.021,.093,1.027,.133,bronze)
      door.box(wood,.943*s,1.295,.034,.106,.69,.149,timber)
    }
    const outside=house.at(0,0,.998*side)
    for(const x of [-.91,0,.91]){
      outside.box(art.light,x,1.379,0,.756,.582,.033,shade(rgb(0xff9936),1.24-.18*x))
      for(let j=-2;j<=2;j++)outside.box(wood,x+j*.179,1.367,.033*side,.04,.619,.033,timber)
      outside.box(wood,x,1.438,.032*side,.83,.041,.041,timber)
      outside.box(wood,x-.422,1.31,.03*side,.124,.973,.134,timber)
    }
    for(let i=0;i<3;i++){
      const box=f.at(1.85+i*.605,0,.427*side)
      box.box(wood,0,1.063,0,.578,.401,.638,cane)
      box.box(snow,0,1.29,0,.554,.072,.591,flake)
      for(const sign of [-1,1])box.box(wood,.19*sign,1.085,0,.036,.496,.669,cord)
    }
    const rail=f.at(0,0,side*1.288)
    rail.box(wood,0,1.136,0,5.64,.073,.112,tar)
    for(let j=-4;j<=4;j++)rail.box(wood,j*.693,.948,0,.068,.391,.062,timber)
    for(let j=-1;j<=1;j++){
      const x=1.95*j
      rail.rod(wood,[[x,1.058,-.077*side],[x,1.19,.031*side],[x,.894,.109*side]],.028,cane,6)
      rail.rod(wood,Array.from({length:19},(_,k)=>[x+.235*sin(k*tau/18),.657+.235*cos(k*tau/18),.103*side]),
        .075,cane,6)
    }
    const mast=f.at(3.94,0,side*.583)
    mast.rod(wood,[[0,1.01,0],[0,2.31,0]],[.065,.035],timber)
    const lantern=rgb(0xff9e3f).multiplyScalar(1.54)
    roundProfile(mast,art.light,16,[[.126,1.65,ochre],[.191,1.813,lantern],[.159,2.048,lantern],[.115,2.1,ochre]])
    for(let i=0;i<8;i++){
      const rib=mast.at(0,0,0,tau*i/8)
      rib.rod(wood,[[0,1.65,.128],[0,1.813,.192],[0,2.048,.161],[0,2.1,.115]],.01,timber)
    }
    for(const h of [1.633,2.079])roundProfile(mast,wood,14,[[.158,h,tar],[.154,h+.058,bronze]])
    f.rod(wood,[[4.283,1.13,.353*side],[1.32,9.84,0]],.016,cord)
  }
  f.rod(wood,[[-3.69,1.942,0],[-4.867,1.27,0],[-6.782,-.324,0]],[.076,.086,.143],timber,7)
}

function sailMaterial(world){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,world.assets.daylight,{clothNoise:{value:world.assets.noise},clock:world.time})
    s.vertexShader=`
      ${windField}
      uniform float clock;
      attribute float layer;
      varying vec4 surface;
      varying vec2 canvasUV;
      varying vec3 board;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 keel=modelMatrix[3].xyz;
      float gust=snowWind(keel.xz,0.);
      if(layer>3.5){
        float swing=clock*4.7-7.*uv.x;
        transformed.z+=(.11+.076*gust)*uv.x*sin(swing);
        transformed.y+=.085*uv.x*cos(swing*.84);
      }else if(layer>2.5){
        float tension=abs(sin(uv.y*3.141593*9.));
        transformed.z+=.068*tension*gust*sin(uv.x*3.141593);
      }
      canvasUV=uv;
      board=position;
      surface=vec4((modelMatrix*vec4(transformed,1.)).xyz,layer);
    `)
    s.fragmentShader=`
      ${skyLight}
      uniform sampler2D clothNoise;
      varying vec4 surface;
      varying vec2 canvasUV;
      varying vec3 board;
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 offset=surface.xyz-cameraPosition;
      float d=length(offset);
      float day=orbit.w<0.?1.:orbit.w;
      if(surface.w>2.5){
        float mottling=texture2D(clothNoise,canvasUV*vec2(2.3,1.4)).r;
        float width=fwidth(canvasUV.x)*7.;
        float seam=1.-smoothstep(.023,.064+width,abs(fract(canvasUV.x*7.)-.5));
        seam*=1.-smoothstep(.073,.33,width);
        float batten=abs(sin(canvasUV.y*28.27433));
        float fold=abs(sin(86.*canvasUV.x+2.3*mottling));
        float wrinkles=(.092*fold-.154)*(1.-smoothstep(.08,.84,batten));
        float cloth=texture2D(clothNoise,canvasUV*vec2(17.,31.)).r;
        float back=pow(max(0.,dot(normalize(offset),skyKey(vec3(.297,.146,-.944)))),3.);
        outgoingLight+=diffuseColor.rgb*day*(.391+.723*back);
        outgoingLight*=.693+.478*mottling+.172*cloth-.183*seam+wrinkles;
      }else if(surface.w>1.5){
        float silk=texture2D(clothNoise,board.xy*5.3+board.zy*2.47).r;
        float wick=exp(-4.8*abs(board.y-1.41));
        outgoingLight=diffuseColor.rgb*(.78+.53*wick+.31*silk+.57*(1.-day));
      }else if(surface.w<.5){
        // Grain and the plank seams move with the hull. Only its wet
        // edge rises and falls with respect to world water level.
        float grain=texture2D(clothNoise,vec2(board.x+.55*board.z,board.y*6.)).r;
        float seam=(board.y-.54*pow(abs(board.x)/5.7,4.))*6.2;
        float join=1.-smoothstep(.009,.057+fwidth(seam),abs(fract(seam)-.5));
        outgoingLight*=.726+.56*grain-.31*join*(1.-smoothstep(.72,.86,board.y))*(1.-smoothstep(.08,.42,fwidth(seam)));
        outgoingLight+=diffuseColor.rgb*vec3(.434,.16,.057)*exp(-4.6*abs(board.y-1.36));
        outgoingLight*=.61+.39*smoothstep(.01,.57,surface.y);
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        float fresnel=pow(1.-abs(dot(normalize(offset),N)),3.);
        outgoingLight+=day*vec3(.062,.071,.087)*(.129+fresnel)*(1.-smoothstep(.036,.49,surface.y));
      }
      vec3 air=orbit.w<0.?vec3(.339,.437,.56):aerial(normalize(offset));
      outgoingLight=mix(outgoingLight,air,1.-exp(-.000023*d*d));
      #include <opaque_fragment>
    `)
  }
  return m
}

function vesselGeometry(index){
  const [wood,snow,light,sail,flag]=Array.from({length:5},()=>new Surface('winter-junk'))
  const art={timber:wood,snow,light}
  const f=new Frame(art,0,0,0,1,0)
  hull(f,11.4,2.88,.852,false)
  cargo(art,f)
  const mast=f.at(1.14,0,0,index===1?-.24:.323)
  rig(mast,sail,index===0?ochre:ivory,9)
  if(index!==1)rig(new Frame(art,-3.31,.54,0,.56,-.39),sail,index===0?ivory:ochre,9)
  for(let i=0;i<=14;i++){
    const u=i/14
    const at=mast.point(.173-1.91*u,9.637-.144*u,.039)
    const n=flag.point(...at,cloth,u,0)
    flag.point(at[0],at[1]-.35*(1-.83*u),at[2],cloth,u,1)
    if(i)flag.quad(n-2,n,n+1,n-1)
  }
  const id=[]
  for(const [kind,surface] of [wood,snow,light,sail,flag].entries()){
    if(surface!==wood){
      const start=id.length
      wood.positions.push(...surface.positions)
      wood.uv.push(...surface.uv)
      wood.colors.push(...surface.colors)
      for(const n of surface.indices)wood.indices.push(start+n)
    }
    for(let i=0;i<surface.positions.length;i+=3)id.push(kind)
  }
  const geometry=wood.geometry()
  geometry.setAttribute('layer',new T.Uint8BufferAttribute(id,1))
  return geometry
}

const hulls=routes.map((_,index)=>geometryTemplate(()=>vesselGeometry(index)))

export function outerSails(world){
  const material=sailMaterial(world)
  const fore=new T.Vector3(),aft=new T.Vector3()
  const fleet=routes.map((points,index)=>{
    const scale=[.96,.812,.716][index]
    const ship=new T.Mesh(hulls[index](),material)
    ship.name='winter-junk'
    ship.receiveShadow=true
    world.scene.add(ship)
    ship.scale.setScalar(scale)
    const route=channel(points)
    const wake=sternWave(world,route,1.86*scale)
    const pose=new T.Vector4()
    let lost=0,pace=1,started=false
    function update(t,camera,player,dt){
      const speed=1.87-.247*index
      if(!started){
        route(t*speed,fore)
        if(player.y<11 && fore.distanceToSquared(player)<121)lost=24
        started=true
      }
      route(t*speed-lost+5.7*scale,fore)
      const gap=Math.hypot(player.x-fore.x,player.z-fore.z)
      const giveWay=player.y>10.65*scale?1:smoothstep(gap,3.76,8.44)
      pace+=(giveWay-pace)*(1-exp(-dt*3.3))
      lost+=dt*speed*(1-pace)
      const s=t*speed-lost
      route(s,ship.position)
      route(s+3,fore)
      route(s-3,aft)
      fore.sub(aft).normalize()
      ship.position.y=.048*sin(1.16*t+index)
      ship.rotation.set(.032*sin(.97*t+index),-Math.atan2(fore.z,fore.x),.021*sin(.78*t),'YXZ')
      const d=camera.position.distanceToSquared(ship.position)
      ship.visible=d<470*470
      wake(s,d<109*109,pace*.83)
      pose.set(ship.position.x,ship.position.z,fore.x,fore.z)
    }
    return {update,pose,scale}
  })
  function cover(x,z){
    let high=0
    for(const {pose,scale} of fleet){
      const dx=x-pose.x,dz=z-pose.y
      if(abs(dx)>8 || abs(dz)>8)continue
      const u=(dx*pose.z+dz*pose.w)/scale
      const v=abs(dz*pose.z-dx*pose.w)/scale
      if(u< -7.6 || u>6.57 || v>2.35)continue
      const roof=u> -5.9 && u<3.2?10.51:2.63
      high=Math.max(high,scale*roof)
    }
    return high
  }
  const fixed=world.flightFloor
  world.flightFloor=(x,z)=>Math.max(fixed(x,z),cover(x,z))
  function cameraLimit(target,dir,limit){
    for(const {pose} of fleet){
      if(abs(target.x-pose.x)>limit+8 || abs(target.z-pose.y)>limit+8)continue
      for(let d=.19;d<limit;d+=.23){
        const h=target.y+dir.y*d
        if(h<11 && h<cover(target.x+dir.x*d,target.z+dir.z*d))return d
      }
    }
    return limit
  }
  return {
    cover,cameraLimit,marks:fleet.map(ship=>ship.pose),sizes:fleet.map(ship=>ship.scale),
    update(t,camera,player,dt){for(const ship of fleet)ship.update(t,camera,player,dt)}
  }
}
