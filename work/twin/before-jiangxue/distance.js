import {Surface,seed,tau,rgb} from './sculpt.js'

// Let the outer lake reach three overlapping shorelines. The east is open
// water, while wooded fingers break up the steeper foothills to the west.
function lakeHills(group){
  const bank=new Surface('islands')
  const rng=seed(9851)
  const {sin,cos,max}=Math
  function tree(x,y,z,angle,size,tint){
    const width=size*(.48+rng()*.51)
    const base=bank.point(x,y-.57*size,z,tint)
    for(let k=-2;k<=2;k++){
      const s=width*k*.5
      const top=y+size*(1-.174*k*k)*(.78+.32*rng())
      const i=bank.point(x+cos(angle)*s,top,z+sin(angle)*s,tint)
      if(k>-2)bank.indices.push(base,i-1,i)
    }
  }

  // Each contour has a different radius and slope. Leave a saddle behind
  // the pagoda so that the silhouette is carried by the lighter back range.
  function ridge(layer,span,rise,colour,steps){
    const base=rgb(colour)
    const phase=layer*3.84
    const rows=layer===0?5:4
    const first=bank.positions.length/3
    let previous
    for(let i=0;i<steps;i++){
      const a=tau*i/steps
      const rough=.32*sin(49*a-phase)+.18*cos(93*a+phase)+.11*sin(176*a)
      const shoulder=.22*sin(4*a+phase)-.27*cos(7*a-phase)+.14*sin(13*a+phase)
      const crest=.056*cos(21*a+phase)+.047*sin(37*a)+.13*rough
      const saddle=1-(.78-layer*.22)*max(0,cos(a-.125))**32
      const water=1-.86*max(0,sin(a))**5
      const height=rise*max(.04,.74+shoulder+crest)*saddle*(layer===2?.54+.46*water:water)+.36*rough
      const range=span*(1+.064*cos(a*6-phase)+.049*sin(a*9+phase)+.027*rough)
      const x=sin(a)*range,z=-cos(a)*(range+55)
      const stride=bank.positions.length/3
      for(let j=0;j<rows;j++){
        const t=j/(rows-1)
        const side=sin(Math.PI*t)
        const slope=(layer ? .13 : .166)*(t-.75)*2
        const r=1+slope+.021*sin(a*19+t*6+phase)+.008*rough
        const y=height*side*(.95+.095*sin(28*a+2.8*t+phase))-.55+.31*rough
        const tint=base.clone().multiplyScalar(.57+.38*side+.19*shoulder+.077*rng()+.19*sin(9*a+t*4+phase))
        const v=bank.point(x*r,y,z*r-48,tint)
        if(i && j)bank.quad(previous+j-1,previous+j,v,v-1)
      }
      previous=stride
      if(layer===2 || height<1.7 || rng()<.17)continue
      const peak=3*(stride+Math.floor(rows/2))
      const pos=bank.positions
      tree(pos[peak],pos[peak+1],pos[peak+2],a,.46+.89*rng(),base.clone().multiplyScalar(.62+.48*rng()))
    }
    for(let j=1;j<rows;j++)bank.quad(previous+j-1,previous+j,first+j,first+j-1)
  }

  ridge(0,146,10.9,0x374c57,1392)
  ridge(1,198,20.9,0x506374,1230)
  ridge(2,258,30.4,0x72839b,1120)

  // Low, irregular islets provide parallax between the playable shore and
  // the mountains. Store them in the same opaque batch as the foothills.
  function islet(cx,cz,length,depth,rise,angle){
    const ca=cos(angle),sa=sin(angle),tint=rgb(0x344b50)
    const first=bank.positions.length/3
    const steps=Math.round(length*3.1)
    const phase=tau*rng()
    for(let i=0;i<=steps;i++){
      const u=i/steps
      const along=length*(2*u-1)
      const cap=sin(Math.PI*u)**.63
      const spur=sin(u*14+phase)+.4*cos(29*u-phase)
      const mass=cap*(.65+.21*spur+.17*sin(8*u))+.03*rng()
      const x=cx+ca*along,z=cz+sa*along
      const width=depth*cap*(.89+.21*spur)
      for(let k=-3;k<=3;k++){
        const cross=width*(k/3+.14*sin(9*u))*(.93+.14*rng())
        const y=rise*mass*(1-.108*k*k)*(.86+.19*rng())-.46
        const tone=tint.clone().multiplyScalar(.58+.6*rng()+.09*k)
        const v=bank.point(x-sa*cross,y,z+ca*cross,tone)
        if(i && k>-3)bank.quad(v-8,v-7,v,v-1)
      }
    }
    for(let i=1;i<steps;i++){
      const index=3*(first+i*7+3)
      const [x,y,z]=bank.positions.slice(index,index+3)
      if(y<.27 || rng()<.18)continue
      tree(x,y,z,angle,.4+rng()*1.24,tint.clone().multiplyScalar(.51+.53*rng()))
    }
  }
  islet(-93,-71,29,11,10,1.12)
  islet(-83,-104,12,4,3,.86)
  islet(98,-133,25,8,6,.32)
  islet(122,-115,11,4,2.6,.17)
  islet(97,18,19,8,3.7,-1.14)
  islet(-45,89,28,9,6,.31)
  bank.mesh(group)
}

// Layered, wooded islands on the lake and long eroded ridges on the horizon.
// Built with the map so a crossing never has to synthesise terrain on the GPU.
export function horizons(group,lake){
  if(lake)return lakeHills(group)
  const beach=new Surface('islands')
  const rng=seed(18231)
  const {cos,sin,abs,pow,max}=Math
  const samples=3280
  for(let j=0;j<3;j++){
    const span=[143,198,261][j]
    const phase=5.1*j
    const base=rgb([0x886f74,0xa38a8a,0xc89d8e][j])
    for(let i=0;i<=samples;i++){
      const a=tau*i/samples
      const mass=.44+.26*sin(a*13+phase)+.238*cos(a*7-phase)+.105*cos(a*22+phase)+.076*sin(a*51+phase)
      const rough=.019*sin(a*97+phase)+.01*cos(a*173-phase)+.015*sin(a*341+phase)+.028*rng()
      const hill=1+pow(abs(mass),.86)*.79+rough*3.
      const top=9.5+span*(.035*hill-.085+.006*j)
      const depth=span*(.92+mass*.07+.13*cos(a*6-phase))
      for(let v=0;v<3;v++){
        const r=depth+(v-1)*span*.18
        const d=v===1?top:-16
        const tint=base.clone().multiplyScalar((v===1?.89:.62)+.17*rng()+.11*mass)
        const n=beach.point(sin(a)*r,d,-cos(a)*r,tint,a,d)
        if(v && i)beach.quad(n-4,n-3,n,n-1)
      }
    }
  }
  beach.mesh(group)
}
