import {vec,rgb,rock,seed} from './sculpt.js'
import {reachBed} from './reach-ground.js'

const {sin,cos,abs,min,max}=Math
// Local axes follow the exposed diagonal face of the western peak.
// U runs along the lip, D points out of the rock towards the channel.
function at(u,d,y){
  return vec(-5.93+.8*d-.6*u,y,-190.14+.6*d+.8*u)
}

export function frozenFall({icefall,snow,stones}){
  const rng=seed(9630)
  // Each hanging tongue starts inside its ledge. Some join the next
  // one below, while others break off, exposing wet vertical seams.
  const tint=rgb(0x678da1),pearl=rgb(0xd9eff4)
  function tongue(u,d,y,width,h,run){
    const n=8
    const wave=rng()*5
    const vein=Array.from({length:n+1},()=>rng()*.235)
    const drop=Array.from({length:n+1},()=>h*(.83+.27*rng()))
    const rows=[[-.08,-.77],[0,-.083],[.044,.097],[.16,.236],[.43,.48],[.78,.82],[.98,1],[1,-.43]]
    for(const [j,[v,extension]] of rows.entries()){
      for(let i=0;i<=n;i++){
        const f=i/n*2-1,flank=f**4
        const side=u+width*f*(1+.084*sin(v*9+wave))+.126*sin(v*8+wave)
        const lip=.26*sin(side*2.7+wave)+.14*sin(side*6.3)
        const out=d+extension*run+vein[i]-.66*flank+.15*cos(4*v+wave)
        const p=at(side,out,y+lip-v*drop[i]+.119*cos(4*v+side))
        const col=tint.clone().lerp(pearl,.21+vein[i]*1.94+.11*rng()).multiplyScalar(.68+.25*rng()-.14*flank)
        const k=icefall.point(p.x,p.y,p.z,col)
        if(i && j)icefall.quad(k-n-2,k-1,k,k-n-1)
      }
    }
    for(let i=0;i<11;i++){
      const lateral=rng()*2-1
      const shift=width*lateral
      const start=y+.14+.42*sin(shift*3+wave)
      const length=h*(.26+.88*rng())
      const r=width*(.045+.099*rng())
      const face=d-.35*lateral**4+.22*rng()
      const path=[0,.08,.33,.74,1].map(t=>at(u+shift+.061*sin(6*t+u),
        face+run*(.14+t*length/h)+.23*rng(),start-t*length))
      icefall.tube(path,[r*.37,r,r*.76,r*.45,.008],tint.clone().lerp(pearl,.27+.68*rng()),5)
    }
  }
  for(const params of [
    [-1.94,1.76,28.1,.88,8.3,3.39],[.13,2.28,28.32,1.42,8.65,3.27],[1.72,2.47,26.94,.57,5.32,2.82],
    [-2.29,5.2,19.97,.62,9.76,3.61],[-.24,5.02,22.11,1.09,10.21,3.48],[1.2,5.93,19.51,1.28,8.03,2.96],
    [3.83,4.9,20.12,.795,8.72,3.21],[4.63,6.66,14.03,.87,6.81,2.09],
    [-1.29,8.19,12.49,.97,13.27,2.79],[.32,8.63,13.33,1.22,12.61,3.69],
    [1.91,8.22,12.4,.64,13.2,4.25],[2.89,9.72,8.2,.51,7.88,2.42],
    [4.99,8.54,9.1,.79,9.75,2.96],[-3.5,4.67,17.31,.33,4.73,1.93]
  ])tongue(...params)

  // Buttresses and snow cornices hide the joins of the different curtains.
  for(const [u,d,y,w] of [[-4.22,2,26,1.97],[-3.14,4.22,21.81,1.29],
    [-3.45,6.66,14.36,1.57],[-2.9,8,10.85,1.48],[-2.31,9.38,6.44,1.22],
    [3.03,2.51,27.37,1.79],[3.07,5.9,21.1,.71],[3.05,8.13,14,1.12],
    [4.62,8.37,10.03,.79],[6.32,6.17,17.88,1.6],[6.91,8.27,10,1.43],[.74,4.1,22.23,.69]]){
    const p=at(u,d,0)
    const floor=min(y-1.1,max(-.41,reachBed(p.x,p.z)-3.12))
    rock(stones,rng,p.x,(y+floor)*.5,p.z,w,(y-floor)*.58,w*1.14,rgb(0x4c5760),false,8)
  }
  for(let i=0;i<81;i++){
    const u=(rng()-.5)*11.9,d=10.68+3.93*rng()-.21*abs(u)
    const p=at(u,d,-.115),r=.16+.87*rng()
    const surface=i%4===0?stones:i%7===0?snow:icefall
    rock(surface,rng,p.x,p.y,p.z,r,r*(.33+.78*rng()),r*.81,
      rgb(surface===stones?0x4c6570:0xc3dbe1),false,6)
  }
}