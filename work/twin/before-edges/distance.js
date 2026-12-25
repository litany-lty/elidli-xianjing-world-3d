import {Surface,seed,tau,rgb} from './sculpt.js'

// Layered, wooded islands on the lake and long eroded ridges on the horizon.
// Built with the map so a crossing never has to synthesise terrain on the GPU.
export function horizons(group,lake){
  const beach=new Surface('islands')
  const rng=seed(18231)
  const {cos,sin,abs,pow,max}=Math
  const samples=3280
  for(let j=0;j<3;j++){
    const span=(lake?[91,151,234]:[143,198,261])[j]
    const phase=5.1*j
    const base=rgb((lake?[0x59667a,0x758296,0x8c95ab]:[0x886f74,0xa38a8a,0xc89d8e])[j])
    for(let i=0;i<=samples;i++){
      const a=tau*i/samples
      const mass=.44+.26*sin(a*13+phase)+.238*cos(a*7-phase)+.105*cos(a*22+phase)+.076*sin(a*51+phase)
      const rough=.019*sin(a*97+phase)+.01*cos(a*173-phase)+.015*sin(a*341+phase)+.028*rng()
      const hill=lake?.58+mass*.61+rough:1+pow(abs(mass),.86)*.79+rough*3.
      const top=lake?(.097+.016*j)*span*hill-.55*(2-j):9.5+span*(.035*hill-.085+.006*j)
      const depth=span*(.92+mass*.07+.13*cos(a*6-phase))
      for(let v=0;v<3;v++){
        const r=depth+(v-1)*span*.18
        const d=v===1?top:lake?-.28:-16
        const tint=base.clone().multiplyScalar((v===1?.89:.62)+.17*rng()+.11*mass)
        const n=beach.point(sin(a)*r,d,-cos(a)*r,tint,a,d)
        if(v && i)beach.quad(n-4,n-3,n,n-1)
      }
    }
  }
  beach.mesh(group)
}
