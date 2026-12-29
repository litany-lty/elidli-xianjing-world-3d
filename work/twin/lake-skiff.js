import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {edgeOffset} from './drifts.js'
import {rgb, seed, tau} from './sculpt.js'

const {sin,cos,abs,sqrt,min,max,PI}=Math
const sides=[-1,1]
const snow=rgb(0xe3eaf2),brass=rgb(0xd2a461),walnut=rgb(0x52271c)
const tint=(colour,scale)=>colour.clone().multiplyScalar(scale)
const weather=new SimplexNoise({random:seed(edgeOffset[0]*4294967296)})
const field=(u,v)=>weather.noise(u+edgeOffset[1],v)

// On the moving hull keep the moored boat's waterline, rake and sheer.
// Each strake has its own bevel and continuous grain along the bend.
// Dimensions are [height, beam, length] fractions of the original mould.
const chines=[
  [-.81,.53,.83],[-.09,.794,.897],[.225,.873,.921],
  [.54,.948,.957],[.801,.992,.99],[.921,1.012,1],[1,1.02,1]
]
const timber=[0x412722,0x5a3229,0x67382a,0x955234,0x6a2b1d,0x9a5530].map(rgb)
const beam=t=>.795*(1-(.813+.075*t)*abs(t)**3)**.86
const rise=t=>.425*(.634+.268*t)*t**4
export const railWidth=x=>1.02*beam(x/2.97)
export const deckHeight=x=>.425+rise(x/2.97)
function plank(t,side,j,q,offset=0){
  const [h,w,l]=chines[j],next=chines[j+1]
  return [2.97*t*(l+q*(next[2]-l)),rise(t)+.425*(h+q*(next[0]-h)),
    side*(beam(t)*(w+q*(next[1]-w))+offset)]
}

// Sample the immersed section, including the stern and the raked cutwater.
// The bow ends before t=1 where the bottom rises above the lake.
export function waterSection(t,side,height,out){
  const level=(height-rise(t))/.425
  const [h,w,l]=chines[1]
  const next=chines[level<h?0:2]
  const q=(level-h)/(next[0]-h)
  return out.set(2.97*t*(l+q*(next[2]-l)),height,side*beam(t)*(w+q*(next[1]-w)))
}

function railSnow(frame,rim,sign){
  const {snow:cap}=frame.art
  const n=rim.length-1
  for(let i=0;i<=n;i++){
    const [x,y,z]=rim[i]
    const patch=field(x*1.61,sign*4)+.36*field(x*5.8,sign)
    const thickness=max(.004,.029+.035*patch)
    for(let k=0;k<=5;k++){
      const a=PI*(k/5-.5)
      const depth=.029+thickness*cos(a)-.014*abs(sin(a))
      const at=cap.point(x,y+depth,z+.038*sin(a),tint(snow,.62+.34*cos(a)),x,.04*a)
      if(i&&k)cap.quad(at-7,at-6,at,at-1)
    }
  }
}

export function skiffHull(f,fine){
  const sections=fine?32:16
  const seams=fine?[0,.049,.948,1]:[0,1]
  const {strake,deck,timber:wood,metal}=f.art
  for(const side of sides){
    for(const [j,colour] of timber.entries()){
      for(let i=0;i<=sections;i++){
        const t=i*2/sections-1
        for(const [k,q] of seams.entries()){
          const joint=fine && (k===0||k===3)
          const p=plank(t,side,j,q,joint?-.004:0)
          const at=strake.point(...p,tint(colour,joint?.48:.99+.052*cos(i*1.13+j)),t*2.97,q+j)
          if(i&&k)strake.quad(at-seams.length-1,at-seams.length,at,at-1)
        }
      }
      const end=(sign,q)=>plank(side,sign,j,q,fine?-.004:0)
      wood.face([end(-1,0),end(1,0),end(1,1),end(-1,1)],colour)
    }
    const rim=Array.from({length:sections+1},(_,i)=>plank(2*i/sections-1,side,5,1))
    f.rod(wood,rim,.039,walnut,8)
    railSnow(f,rim,side)
    const band=Array.from({length:sections+1},(_,i)=>plank(2*i/sections-1,side,4,.47,.002))
    f.rod(metal,band,.0095,brass,6)
    if(!fine)continue
    const chine=Array.from({length:sections+1},(_,i)=>plank(2*i/sections-1,side,3,.036,.001))
    f.rod(wood,chine,.012,walnut,5)
    // Copper guards wrap the cutwater and continue below the lake surface.
    const guard=chines.map(([h,w,l])=>[2.97*l,rise(1)+.425*h,side*w*beam(1)*.97])
    f.rod(wood,guard,.024,walnut,6)
    f.rod(metal,guard.map(([x,y,z])=>[x+.017,y,z]),.0085,brass,5)
    for(let i=1;i<sections;i+=2){
      const [x,y,z]=plank(2*i/sections-1,side,3,.71)
      f.rod(metal,[[x,y,z],[x,y,z+.008*side],[x,y,z+.012*side]],[.009,.009,.001],brass,5)
    }
  }
  for(let i=0;i<=sections;i++){
    const t=2*i/sections-1
    for(const sign of sides){
      const p=plank(t,sign,0,0,fine?-.004:0)
      const at=wood.point(...p,walnut)
      if(i&&sign>0)wood.quad(at-3,at-2,at,at-1)
    }
    for(let j=0;j<=10;j++){
      const x=2.97*t,z=(j*.2-1)*beam(t)*1.02
      const at=deck.point(x,.425+rise(t),z,tint(rgb(0x915436),.9+.094*cos(j*4.8)),x,j)
      if(i&&j)deck.quad(at-12,at-11,at,at-1)
    }
  }
  const y=rise(1)+.425
  f.rod(wood,[[2.97,y,-.143],[2.983,y+.011,0],[2.97,y,.143]],.041,walnut,8)
  f.rod(metal,[[2.985,y-.06,-.119],[2.985,y-.06,.119]],.011,brass,6)
  f.box(metal,2.993,y-.023,0,.046,.114,.064,brass)
}

export function hood(u,a,r=1){
  return [-1.71+2.63*u,.472+1.216*r*cos(a),.705*r*sin(a)]
}
export function skirt(u,a){
  return hood(u,a,.992+.008*cos(8*PI*u))
}

// Structural ribs drain the two sides differently. The accumulated bank
// and the dark wet band below it share the same edge in awning space.
export function fringe(u,side){
  const sweep=.127*field(u*3.67,side*14)+.075*field(12.3*u,side*5)
  const chip=.048*field(31*u,side*7)+.021*field(67*u,side*2)
  const hoop=abs(cos(4*PI*u))**22
  const lee=.059*side+.031*sin(u*7+.31)
  const depth=.826+lee+sweep+chip-.064*hoop
  return side*min(depth,.995+.045*min(1,abs(u-.5)*7))
}

// A single bank of snow drapes over all five hoops. Its cross-section
// turns under at the broken edges, avoiding exposed single-sided cutouts.
export function hoodSnow(cap,fine){
  const count=fine?92:46
  const profile=[-1,-.994,-.976,-.932,-.862,-.785,-.69,-.58,-.47,-.35,-.23,-.11,
    0,.11,.23,.35,.47,.58,.69,.785,.862,.932,.976,.994,1]
  const rows=fine ? profile : profile.filter((v,j)=>j%2===0)
  const stride=rows.length
  for(let i=0;i<=count;i++){
    const u=i/count
    const left=fringe(u,-1),right=fringe(u,1)
    const edge=92*min(u,1-u)
    for(const [j,v] of rows.entries()){
      const a=v*(v<0?-left:right)
      const broad=field(u*4.14,a*1.38),chip=field(22*u,6.7*a)
      const air=field(u*1.85,a+.41)
      const bed=field(u*8.4,a*3.1)
      const bank=min(1,(1-abs(v))*3.6,edge*.6)
      const soft=.89+.11*bank+.26*field(7*u,3*v)*(1-bank)
      const thickness=(.084+.027*broad+.013*bed+.006*chip+.012*air)*sqrt(bank*(2-bank))*soft
      const p=skirt(u,a)
      const dy=.705*cos(a),dz=1.216*sin(a),norm=Math.hypot(dy,dz)
      const hoop=abs(cos(4*PI*u))**23
      const lift=thickness+.017*hoop-.004
      p[1]+=lift*dy/norm+.017*bank
      p[2]+=lift*dz/norm
      if(edge<2)p[0]+=(u-.5)*.047*(1-edge*.5)*(.82+.19*broad)
      const value=.48+.52*sqrt(bank)+.068*broad+.048*bed+.054*chip
      const k=cap.point(...p,tint(snow,value),p[0],a)
      if(i&&j)cap.quad(k-stride-1,k-stride,k,k-1)
    }
  }
  if(!fine)return
  // Detached grains cling below the broken lip. Each patch is projected
  // onto the bowed cane, using the player's saved storm seed.
  for(const side of sides){
    for(let i=1;i<count;i++){
      const u=i/count
      const pocket=field(i*.347,side*13)
      if(pocket<.33 || field(u*4,side*9)<-.19)continue
      const a=fringe(u,side)+side*(.008+.081*field(u*16,side*7)**2)
      if(abs(a)>.994 && abs(u-.5)<.16)continue
      const width=.003+.011*pocket
      const centre=cap.point(...hood(u,a,1.002+.009*pocket),snow,u*2.63,a)
      for(let j=0;j<=7;j++){
        const phase=tau*j/7
        const s=u+width*cos(phase),b=a+width*1.65*sin(phase)
        const point=cap.point(...skirt(s,b),tint(snow,.64),s*2.63,b)
        if(j)cap.indices.push(centre,point-1,point)
      }
    }
  }
}
