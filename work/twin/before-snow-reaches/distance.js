import {Surface,seed,tau,rgb,vec} from './sculpt.js'
import {openLake} from './lake-ground.js'

// Let the outer lake reach three overlapping shorelines. The east is open
// water, while wooded fingers break up the steeper foothills to the west.
function lakeHills(group){
  const bank=new Surface('islands')
  const pines=new Surface('grove')
  const rng=seed(9851)
  const {sin,cos,max}=Math
  function tree(x,y,z,angle,size,tint){
    const width=size*(.77+rng()*.93)
    const base=bank.point(x,y-.57*size,z,tint)
    for(let k=-2;k<=2;k++){
      const s=width*k*.5
      const top=y+size*(.523-.089*k*k)*(.58+.66*rng())
      const i=bank.point(x+cos(angle)*s,top,z+sin(angle)*s,tint)
      if(k>-2)bank.indices.push(base,i-1,i)
    }
  }

  // Each contour has a different radius and slope. Leave a saddle behind
  // the pagoda so that the silhouette is carried by the lighter back range.
  function ridge(layer,span,rise,colour,steps){
    const base=rgb(colour)
    const phase=layer*3.84
    const rows=layer===0?7:6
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
      // Keep even the lowest, innermost fold beyond the flight envelope.
      const x=sin(a)*(openLake.width+range-48),z=-cos(a)*(openLake.depth+range-48)
      const stride=bank.positions.length/3
      for(let j=0;j<rows;j++){
        const t=j/(rows-1)
        // The near face gets most of the samples. Exposed crests and
        // gullies turn gradually as they descend to the mist at the foot.
        const f=j/(rows-2)
        const side=j===rows-1 ? 0 : sin(Math.PI*.5*f)
        const slope=(layer ? .132 : .166)*(j===rows-1 ? .77 : f-1.16)
        const r=1+slope+.012*sin(a*19+t*6+phase)+.003*rough
        const fold=a*32+1.83*side+phase
        const ridge=.076*sin(fold)+.045*cos(2.71*fold-.79*t)+.034*sin(4.61*fold+.36*t)
        const y=height*side*(.958+ridge)-.61+.24*rough
        const tint=base.clone().multiplyScalar(.64+.23*side+.17*shoulder+.105*rng()+.19*sin(9*a+t*4+phase))
        const v=bank.point(openLake.x+x*r,y,openLake.z+z*r,tint)
        if(i && j)bank.quad(previous+j-1,previous+j,v,v-1)
      }
      previous=stride
      if(layer===2 || height<1.7 || cos(31*a)+.67*sin(17*a-phase)+rng()<.32)continue
      const peak=3*(stride+rows-2)
      const pos=bank.positions
      tree(pos[peak],pos[peak+1],pos[peak+2],a,.46+.89*rng(),base.clone().multiplyScalar(.62+.48*rng()))
    }
    for(let j=1;j<rows;j++)bank.quad(previous+j-1,previous+j,first+j,first+j-1)
  }

  ridge(0,146,17.8,0x283e4f,1200)
  ridge(1,198,29.6,0x475d6c,1060)
  ridge(2,258,45.7,0x75879a,940)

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
      if(y<.24 || rng()<.23)continue
      const h=(1.15+rng()*2.84)*(.92+.34*cos(.46*i))
      const stem=vec(x,y+.16*h,z)
      const hue=rgb(0x9eafb7).multiplyScalar(.57+.46*rng())
      pines.card(stem,h*1.41,h,Math.atan2(-x,-z-48),.06,.19*rng()-.095,hue)
    }
  }
  islet(-195,-115,35,10,8.6,1.12)
  islet(-172,-157,16,4,4,.86)
  islet(136,-232,32,8,9,.32)
  islet(170,-215,14,4,3.6,.17)
  islet(210,78,23,8,5.7,-1.14)
  islet(-53,157,37,9,9,.31)
  bank.mesh(group)
  pines.mesh(group)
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
