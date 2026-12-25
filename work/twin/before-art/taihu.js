import * as T from 'three'
import {bank,bankX,pondDistance,shore,soft} from './ground.js'
import {Surface,vec,rgb,tau,seed,grid,rock,pavilion} from './sculpt.js'
import {cherry} from './trees.js'
import {buildBridge,bridgeHeight} from './bridge.js'

const {sin,cos,abs,min,max}=Math

export function lakeMap(group){
  const rng=seed(118838)
  const snow=new Surface('snow')
  const bark=new Surface('trunk')
  const flowers=new Surface('blossom')
  const stone=new Surface('stones')
  const timber=new Surface('timber')
  const tiles=new Surface('roof')
  const haze=new Surface('hills')
  const path=new Surface('snowWalk')
  const petals=new Surface('litter')
  const lamps=[]
  const trunks=[]
  const tint=(x,y,z)=>{
    const rim=soft((y+.14)/.96)
    const c=rgb(0x727880).lerp(rgb(0xe5f0ff),rim)
    return c.multiplyScalar(.96+.04*cos(.34*x+.13*z)+.05*sin(z*.42))
  }
  grid(snow,192,148,-28,28,-23,30,shore,tint,3.8)
  // Broken flags and exposed stone in a snow-covered promenade.
  function step(x,z,a,w,d){
    const y=shore(x,z)
    path.box(x,y-.092,z,w,.215,d,rgb(0xd6e0ea).multiplyScalar(.76+.23*rng()),a)
  }
  for(let j=-22;j<22;j++){
    const x=(j+.5)*.787
    const a=-Math.atan((bank(x+.1)-bank(x-.1))*5)
    for(const i of [-1,1])step(x-.51*i*sin(-a),bank(x)+.51*i*cos(a),a,.78,1.006)
  }
  for(const sign of [-1,1]){
    for(let k=-20;k<23;k++){
      const z=k*.817
      const a=Math.atan((bankX(z+.05)-bankX(z-.05))*10)*sign
      step(bankX(z)*sign,z,a,2.08,.813)
    }
    for(let j=0;j<6;j++)step(sign*(12.35+.68*j),0,0,.675,2.41)
  }
  for(let i=0;i<540;i++){
    const x=(rng()-.5)*47,z=rng()*45-18
    const d=pondDistance(x,z)
    if(abs(d)>.85 || abs(z)<2.2)continue
    const r=.24+rng()*.77
    rock(stone,rng,x,.16+rng()*.29,z,r,.43+rng()*.47,r*.83,rgb(0x8c8791),true)
  }
  function tree(x,z,s,yaw,hero=false){
    const y=shore(x,z)
    if(y<.52)return
    cherry(bark,flowers,rng,vec(x,y-.12,z),s,yaw,hero)
    trunks.push([x,z,.45*s])
    for(let j=0;j<8;j++){
      const a=j*tau/8
      rock(stone,rng,x+cos(a)*.63,y-.06,z+sin(a)*.57,.24+rng()*.34,.19+rng()*.28,.36,rgb(0x716e76),true,6)
    }
  }
  tree(-10.46,17.83,1.22,-.15,true)
  tree(3.4,19.15,1.04,3.44,true)
  tree(-13.25,3.4,1.17,.33,true)
  tree(13.8,-3.25,1.14,2.7,true)
  for(const sign of [-1,1]){
    for(let k=-3;k<5;k++){
      const z=k*4.68+1.1*rng()
      tree(sign*(bankX(z)+2.56),z,.9+rng()*.56,rng()*tau)
      if(abs(z)>5 && z<14)tree(sign*(bankX(z)-2.56),z,.68+rng()*.36,rng()*tau)
    }
  }
  for(let k=-3;k<=3;k++){
    if(k!==-1)tree(4.87*k,bank(k*4.87)+2.87,.78+rng()*.34,rng()*tau)
  }
  for(let i=0;i<2400;i++){
    const x=rng()*40-20,z=rng()*36-10
    if(pondDistance(x,z)>-.4 || abs(z)<2)continue
    const h=shore(x,z)
    const w=.023+.043*rng()
    const a=rng()*tau
    const c=rgb(rng()<.4?0xf497a8:0xffced2)
    const tip=petals.point(x,h+.052,z,c)
    for(let k=0;k<=7;k++){
      const t=tau*k/7
      const v=w*Math.sin(t)*(.65+cos(t)*.21)
      const u=w*cos(t)
      const p=petals.point(x+u*cos(a)-v*sin(a),h+.053+.004*cos(t),z+v*cos(a)+u*sin(a),c)
      if(k)petals.indices.push(tip,p,p-1)
    }
  }
  for(let i=0;i<15;i++){
    const a=tau*i/15
    const d=74+57*rng()
    const h=2.5+6*rng()
    rock(haze,rng,d*cos(a),-3,d*sin(a),18+21*rng(),h,17+14*rng(),rgb(0x658196),false,13)
  }
  pavilion(stone,timber,tiles,vec(-bankX(-13),shore(-bankX(-13),-13),-13),1.15,true)
  pavilion(stone,timber,tiles,vec(bankX(13)+.55,shore(bankX(13),13),13),.91,true)
  function lantern(x,z){
    const y=shore(x,z)
    const ash=rgb(0x9298a5)
    stone.box(x,y+.13,z,.48,.26,.48,ash)
    stone.box(x,y+.49,z,.25,.57,.25,ash)
    stone.box(x,y+.69,z,.35,.12,.35,ash)
    timber.box(x,y+.81,z,.49,.094,.49,rgb(0x4c3431))
    for(const i of [-1,1])for(const j of [-1,1])timber.box(x+.16*i,y+1.047,z+.16*j,.035,.48,.035,rgb(0x5d4037))
    timber.box(x,y+1.294,z,.55,.072,.55,rgb(0x513633))
    for(let k=0;k<6;k++){
      const w=.58-k*.077
      stone.box(x,y+1.345+.036*k,z,w,.043,w,rgb(0xe6f3ff))
    }
    stone.tube([vec(x,y+1.55,z),vec(x,y+1.616,z),vec(x,y+1.709,z)],
      [.053,.085,.01],rgb(0xc2c8ce),8)
    lamps.push([x,y+1.047,z])
  }
  for(const sign of [-1,1]){
    for(const z of [-7,6,14])lantern(sign*(bankX(z)-1.62),z)
    for(const x of [1,11.77])lantern(sign*x,bank(sign*x)-1.67)
  }
  for(const surface of [snow,path,stone,bark,flowers,timber,tiles,haze,petals])surface.mesh(group)
  const map=new T.Texture()
  map.name='chalk'
  const masonry=new T.Group()
  buildBridge(masonry,map)
  masonry.traverse(o=>{if(o.isMesh)o.name='bridge'})
  group.add(masonry)
  return {id:'taihu',stairs:Array.from({length:961},(_,k)=>bridgeHeight(-12+k/40)),lamps,trunks,
    spawn:[-5.3,17.95,.115,-.116],gate:[0,.05,0],radius:3.92}
}
