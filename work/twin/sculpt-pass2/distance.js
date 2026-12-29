import {Surface,seed,tau,rgb} from './sculpt.js'

// Broken wooded shorelines in front of two softer, overlapping ridges.
// Crown silhouettes are part of the island batch, including in the mirror.
function lakeHills(group){
  const bank=new Surface('islands')
  const rng=seed(9851)
  const {sin,cos,max}=Math
  const samples=2640
  const ridges=[
    [106,7.01,4.48,0x344259],
    [166,13.68,4.82,0x596c82],
    [243,21.3,5.72,0x8495ab]
  ]
  for(const [layer,[span,mean,rise,colour]] of ridges.entries()){
    const phase=layer*4.1
    const base=rgb(colour)
    const edge=[]
    for(let i=0;i<=samples;i++){
      const a=tau*i/samples
      const mass=.55*sin(11*a+phase)+.31*cos(17*a-phase)+.21*sin(26*a+phase)+.09*cos(47*a-phase)
      const hill=mean+rise*mass+.56*sin(91*a+phase)+.31*sin(161*a+phase)+.37*rng()
      const top=layer===0?max(-.7,hill-2.37*cos(6*a+1.5)+.82*cos(32*a+1.1)):hill
      // Keep the old shore in place around Changchun Bridge. The mountain
      // rings recede to enclose the long arm of water behind the bridge.
      const bay=106*max(0,cos(a))**3
      const depth=span*(1+.071*cos(a*6-phase)+.045*sin(a*9+phase))+bay
      const x=sin(a)*depth,z=-cos(a)*depth
      const height=top*(1+.52*bay/span)
      edge.push([x,height,z])
      const tint=base.clone().multiplyScalar(.94+.09*mass+.09*rng())
      for(let k=-1;k<=1;k++){
        const r=1+.126*k
        const id=bank.point(x*r,k===0?height:-.41,z*r,tint,layer,k)
        if(k>-1 && i)bank.quad(id-4,id-3,id,id-1)
      }
    }
    if(layer===2)continue
    for(let i=0;i<samples;i+=1+Math.floor(rng()*3)){
      const [x,y,z]=edge[i]
      if(y<.58 || rng()<.13)continue
      const width=(.164+.322*rng())*(1+layer*.19)
      const height=width*(.92+1.75*rng())
      const tint=base.clone().multiplyScalar(.62+rng()*.54)
      const a=tau*i/samples
      const foot=bank.point(x,y-.73,z,tint,layer,0)
      for(let j=-3;j<=3;j++){
        const offset=j*width*.333
        const crown=height*(1-.084*j*j)*(.69+.45*rng())
        const vertex=bank.point(x+cos(a)*offset,y+crown-.13,z+sin(a)*offset,tint,layer,0)
        if(j>-3)bank.indices.push(foot,vertex-1,vertex)
      }
    }
  }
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
