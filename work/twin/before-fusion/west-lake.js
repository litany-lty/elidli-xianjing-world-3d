import {Surface, vec, rgb, tau, seed, grid, rock} from './sculpt.js'
import {sixBridges, pagoda, moonGate, moonLamps, pierZ, bankHeight, banks, dike, laneX, laneWidth, sunsetHill} from './west-ground.js'
import {causewayBridge} from './west-bridge.js'
import {willow,peach} from './west-trees.js'
import {leifengTower, lookout, songPavilion, templeCompound, pleasureBoat, skiff} from './west-architecture.js'

const {sin,cos,abs,hypot,floor,min,max}=Math
const tones=[0x666269,0x555051,0x727075,0x565763,0x454442,0x787164,0x56565e].map(rgb)
const moss=rgb(0x647039),soil=rgb(0x4c492e),granite=rgb(0x777161)
const flowerColors=[0xaf3441,0xe96557,0xe9948b,0xffe6d2].map(rgb)

// A shallow bevel and separately coloured edges make wet joints catch light.
function slab(art,x,z,w,d){
  const {rng,pavers}=art
  const top=tones[floor(rng()*tones.length)].clone().multiplyScalar(.8+rng()*.32)
  const rim=top.clone().multiplyScalar(.34)
  const y=.786+rng()*.021
  const edge=min(w,d)*.46
  const corners=[[-w,-d],[-w,d],[w,d],[w,-d]]
  const ids=[]
  for(const [u,v] of corners){
    const a=x+.5*u+rng()*.016,b=z+.5*v+rng()*.014
    const bevel=.003+.022*rng()
    const i=pavers.point(a-Math.sign(u)*bevel,y+.006*rng(),b-Math.sign(v)*bevel,top,a,b)
    pavers.point(a,y-min(edge*.36,.053),b,rim,a,b)
    ids.push(i)
  }
  pavers.quad(...ids)
  for(let i=0;i<4;i++){
    const a=ids[i],b=ids[(i+1)%4]
    pavers.quad(a,a+1,b+1,b)
  }
}

function causeway(art){
  const {meadow,quay,rng}=art
  const endpoints=[-99,...sixBridges.map(pair=>pair[1]),127]
  for(let k=0;k<endpoints.length-1;k++){
    const start=endpoints[k]+(k?6:0),end=endpoints[k+1]-(k<6?6:0)
    const count=Math.ceil((end-start)*3)
    for(let i=0;i<=count;i++){
      const z=start+(end-start)*i/count
      const base=laneX(z),width=laneWidth(z)
      const cross=[-width-.69,-width,-2.02,-1.78,0,1.78,2.02,width,width+.69]
      for(let j=0;j<cross.length;j++){
        const off=cross[j],x=base+off
        const outer=j===0 || j===cross.length-1
        const path=abs(off)<=1.78
        const c=path?rgb(0x37342c):soil.clone().lerp(moss,rng()*.77)
        const y=outer?-.23:path?.73:dike(x,z)+.06*rng()
        const idx=meadow.point(x,y,z,c,x,z)
        if(j && i)meadow.quad(idx-10,idx-1,idx,idx-9)
      }
      if(i===0 || i===count){
        quay.box(base,.26,z,2*width+.41,1.03,.24,granite)
      }
    }
    const low=start+(k?3:0),high=end-(k<6?3:0)
    for(let z=low;z<high-.01;){
      let d=.28+rng()*.32
      if(z+d+.23>high)d=high-z
      const center=laneX(z+d*.5)
      const cols=rng()>.62?4:5
      const w=3.68/cols
      let left=center-1.84
      for(let j=1;j<=cols;j++){
        const right=center-1.84+j*w+(j===cols?0:(rng()-.5)*.44)
        slab(art,(left+right)*.5,z+d*.5,right-left-.015,d-.014)
        left=right
      }
      z+=d
    }
  }
  for(const [i,[,z]] of sixBridges.entries())causewayBridge(art,18,z,i)
}

function grassTuft(art,x,y,z,size,blossom){
  const {herbs,rng}=art
  const colour=rgb(0x526334).multiplyScalar(.48+rng()*.96)
  const base=colour.clone().multiplyScalar(.51)
  const light=colour.clone().lerp(rgb(0xaca354),.27+rng()*.35)
  const count=blossom?11:6
  for(let i=0;i<count;i++){
    const a=rng()*tau,c=cos(a),s=sin(a),w=size*(.015+.078*rng())
    const reach=size*(.19+.68*rng()),h=size*(.26+rng()*.85)
    const v=herbs.point(x-s*w,y,z+c*w,base)
    herbs.point(x+s*w,y,z-c*w,base)
    herbs.point(x+c*reach*.48+s*w,y+h*.79,z+s*reach*.48-c*w,colour)
    herbs.point(x+c*reach*.48-s*w,y+h*.79,z+s*reach*.48+c*w,colour)
    herbs.point(x+c*reach,y+h,z+s*reach,light)
    herbs.quad(v,v+1,v+2,v+3)
    herbs.indices.push(v+3,v+2,v+4)
  }
  if(!blossom)return
  const petal=flowerColors[floor(rng()*flowerColors.length)]
  for(let j=0;j<3;j++){
    const px=x+(rng()-.5)*size,pz=z+(rng()-.5)*size,h=y+size*(.85+rng()*.72)
    art.herbs.tube([vec(x,y,z),vec(px,h,pz)],[.007,.004],colour,3)
    for(let i=0;i<5;i++){
      const a=i*tau/5,s=sin(a),c=cos(a),r=.025+size*.067
      const p=herbs.point(px,h,pz,petal)
      herbs.point(px+(c-.61*s)*r,h+.52*r,pz+(s+.61*c)*r,petal)
      herbs.point(px+c*1.37*r,h+.71*r,pz+s*1.37*r,petal)
      herbs.point(px+(c+.61*s)*r,h+.64*r,pz+(s-.61*c)*r,petal)
      herbs.quad(p,p+1,p+2,p+3)
    }
  }
}

function shorePlanting(art){
  const {rng,stones,timber,herbs}=art
  for(const side of [-1,1]){
    for(let z=-98.5;z<126.5;z+=.42+rng()*.46){
      const near=z> -61 && z< -33
      if(sixBridges.some(([,center])=>abs(z-center)<8.7))continue
      if(side<0 && abs(z-pierZ)<2.6)continue
      const x=laneX(z),width=laneWidth(z)
      const r=.32+.37*rng()
      rock(stones,rng,x+side*(width+.23),.18+.16*rng(),z,r*.8,.34+.33*rng(),r,granite,false,near?7:4)
      for(let k=0;k<(near?13:2);k++){
        const px=x+side*(1.84+.92*rng()*(width-1.75))
        const pz=z+rng()*.61
        grassTuft(art,px,dike(px,pz)-.08,pz,.116+.44*rng(),near && rng()<.12)
      }
    }
    let previous=null
    for(let z=-59.8;z< -33;z+=.91+.53*rng()){
      const x=laneX(z)+side*1.95
      const p=vec(x,.972+.063*rng(),z)
      timber.box(x,.86,z,.075,.4,.074,rgb(0x70523a))
      if(previous)timber.tube([previous,previous.clone().lerp(p,.5).add(vec(0,-.082,0)),p],[.013,.013,.013],rgb(0x9f794f),4)
      previous=p
    }
  }
  for(let i=0;i<570;i++){
    const z=-58+rng()*24
    const x=laneX(z)+(rng()-.5)*3.6
    const r=.011+.034*rng(),a=rng()*tau
    const tint=flowerColors[1+floor(3*rng())]
    herbs.card(vec(x,.817+.009*rng(),z),r*1.5,r,a,Math.PI/2,rng()*.32,tint)
  }
}

function avenue(art){
  function plant(isWillow,side,z,scale,yaw,detail){
    const x=laneX(z)+side*min(laneWidth(z)-.45,2.8)
    const y=dike(x,z)
    art.trunks.push([x,z,scale*(isWillow?.46:.23)])
    const tree=isWillow?willow:peach
    tree(art,x,y,z,scale,yaw,detail)
  }
  plant(true,1,-48.6,1.25,-.19,2)
  plant(false,1,-42.3,1.5,1.52,2)
  plant(false,1,-52,.85,1.65,2)
  plant(true,1,-57.1,1.24,2.8,1)
  plant(true,-1,-31,1.08,.28,2)
  plant(false,-1,-35.65,1.17,.45,2)
  plant(false,-1,-60.8,.67,-.16,2)
  for(const side of [-1,1]){
    let n=0
    for(let z=-96;z<=125;z+=5.24+art.rng()*2.72){
      if((z>=-60 && z< -30) || abs(z-pierZ)<4.1)continue
      if(sixBridges.some(([,center])=>abs(z-center)<9.4))continue
      const angle=side===-1?0:Math.PI
      plant((n+++(side===1?1:0))%2===0,side,z,.78+art.rng()*.42,angle+(art.rng()-.5)*1.67,1)
    }
  }
}

function hills(art){
  const {ridge,meadow,grove,rng}=art
  // Folded shore lines beyond the flight boundary. Elevation changes are
  // intentionally gentle: the south and north hills form a low basin.
  const layers=[[203,7,4,0x34443f],[251,13,7,0x545760],[312,20,14,0x797481]]
  for(const [i,[r,h,amp,colour]] of layers.entries()){
    for(let j=0;j<=1740;j++){
      const a=tau*j/1740
      const f=.57*sin(a*11+3*i)+.3*cos(a*22+5*i)+.22*sin(35*a-3*i)+.084*cos(91*a)
      const height=h+amp*f+.44*rng()+.43*sin(a*127)+.29*cos(a*247)
      const d=r*(1+.03*cos(9*a-i)+.044*sin(6*a))
      const c=rgb(colour)
      for(let k=0;k<=3;k++){
        const radius=d+(k-2)*12
        const y=k===0||k===3?-.45:k===1?height*.44:height
        const id=ridge.point(radius*sin(a),y,-radius*cos(a),c.clone().multiplyScalar(.58+k*.18+.08*rng()),i,k)
        if(k && j)ridge.quad(id-5,id-4,id,id-1)
      }
    }
  }
  const [tx,tz]=pagoda
  grid(meadow,80,71,tx-60,tx+60,tz-52,tz+52,sunsetHill,()=>soil.clone().lerp(moss,rng()*.76),4)
  for(let i=0;i<1440;i++){
    const x=tx+(rng()-.5)*99,z=tz+(rng()-.5)*79
    const y=sunsetHill(x,z)
    if(y<.28 || hypot(x-tx,z-tz)<10.5 || (z>-108 && abs(x+45)<11))continue
    const angle=abs(Math.atan2(x-tx,z-tz)-.53)
    const space=min(1,max(0,(angle-.38)/.38))
    // Keep the trees below the line of sight from the stone rail.
    const fullSize=2.03+3.75*rng()
    const sightLine=11.58-.096*(hypot(x-tx,z-tz)-10)
    const size=min(fullSize,max(1.92,sightLine-y)+space*fullSize)
    const tint=rgb(0xbacd86).multiplyScalar(.48+.79*rng())
    for(let j=0;j<3;j++){
      grove.card(vec(x,y+.32*size,z),1.22*size,1.21*size,j*Math.PI/3+.54*rng(),-.28+.52*rng(),.45*(rng()-.5),tint)
    }
  }
  lookout(art,tx,11.49,tz)
  leifengTower(art,tx,11.49,tz,.42,-.22)
  templeCompound(art,-45,.75,-100,.51,-.07)
  for(const [x,z,s] of [[-83,-113,.32],[-22,-116,.29],[-70,-100,.28]]){
    const y=sunsetHill(x,z)
    if(y>.15)templeCompound(art,x,y-.15,z,s,-.15)
  }
}

function landings(art){
  const {meadow,grove,stones}=art
  const rng=seed(1071)
  for(const [side,end] of banks){
    const left=side<0?-9:-88
    const top=(x,z)=>bankHeight(x,z,side,end)
    grid(meadow,112,50,left,133,end-46+31*side,end+46+31*side,top,
      ()=>soil.clone().lerp(moss,rng()*.52),4)
    for(let i=0;i<1020;i++){
      const x=left+(130-left)*rng(),z=end+side*(rng()*66-6)
      const h=top(x,z)
      if(h<.39 || (abs(x-18)<9 && abs(z-end)<15))continue
      const size=2.5+4.3*rng()
      const tint=rgb(0xbec689).multiplyScalar(.55+rng()*.66)
      for(let j=0;j<2;j++){
        grove.card(vec(x,h+.39*size,z),1.28*size,1.32*size,j*Math.PI/2+rng()*.9,
          .24*rng()-.12,rng()*.36-.18,tint)
      }
    }
    const z=end+side*9.4
    if(side<0)templeCompound(art,18,.74,z,.53,0)
    else songPavilion(art,18,.65,end+side*7,1.08,0)
    for(let j=0;j<30;j++){
      const a=tau*j/30
      if(cos(a)*side<-.89)continue
      const x=18+5.93*sin(a),pz=end+5.93*cos(a)
      rock(stones,rng,x,.672,pz,.71,.28+.32*rng(),.69,granite,false,5)
      grassTuft(art,x,.74,pz,.32+.41*rng(),rng()>.69)
    }
  }
}

function lakeLife(art){
  const {timber,stones,wick}=art
  const oak=rgb(0x754c33)
  for(let i=0;i<32;i++){
    const x=3.2+.444*i
    timber.box(x,.703,pierZ,.436,.193,4.1,oak.clone().multiplyScalar(.81+art.rng()*.47))
    if(i%4===0)for(const k of [-1,1])timber.box(x,.43,pierZ+k*1.94,.2,1.35,.23,oak)
  }
  songPavilion(art,5.38,.61,pierZ,.77,Math.PI/2)
  pleasureBoat(art,3.45,0,-52.4,.688,.54)
  skiff(art,-14,.01,-101,.63,-.38)
  skiff(art,29,0,5,.94,.61)
  pleasureBoat(art,-12,.02,49,.74,-.57)
  skiff(art,4,.02,8,.86,-1.22)
  for(const [x,,z] of moonLamps){
    const pt=y=>vec(x,y,z)
    stones.tube([pt(-.12),pt(.28),pt(.41),pt(.54),pt(.87),pt(1.03),pt(1.19)],
      [.42,.42,.32,.4,.39,.28,.51],rgb(0x68665f),14)
    stones.tube([pt(1.19),pt(1.3),pt(1.5),pt(1.67),pt(1.93)],
      [.51,.45,.14,.18,.027],rgb(0x484441),14)
    for(let j=0;j<5;j++){
      const angle=tau*j/5
      const c=vec(x+.399*sin(angle),.737,z+.399*cos(angle))
      wick.card(c,.15,.15,angle,0,.785,rgb(0xffcd7c))
    }
  }
}

export function westLakeMap(group){
  const art={rng:seed(1209),trunks:[],lamps:[]}
  const names=['ridge','meadow','quay','stones','pavers','bridge','timber','roof','plaster','wick','trunk','leaf','pink','herbs','grove']
  for(const name of names)art[name]=new Surface(name)
  hills(art)
  causeway(art)
  avenue(art)
  shorePlanting(art)
  lakeLife(art)
  landings(art)
  for(const name of names)art[name].mesh(group)
  return {
    id:'xihu',spawn:[18,-41,-.335,0],gate:moonGate,focus:moonGate,
    lamps:art.lamps,trunks:art.trunks,gridRadius:170,flightRadius:168,ceiling:54
  }
}
