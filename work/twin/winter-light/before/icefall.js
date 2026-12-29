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
  const tint=rgb(0x4e788b),pearl=rgb(0xe4f0f2)
  const rime=seed(2193)
  function tongue(u,d,y,width,h,run){
    const n=16
    const wave=rng()*5
    const vein=Array.from({length:n+1},()=>rng()*.29)
    const drop=Array.from({length:n+1},()=>h*(.86+.21*rng()))
    // The lip rolls over, hangs almost vertically, then pushes forward
    // again where ice has accumulated on the next ledge.
    const ledge=.39+.29*rng()
    function skin(f,t){
      const side=u+width*f*(1+.125*sin(t*8+wave))+.15*sin(t*7+wave)
      const lip=.21*sin(side*2.7+wave)+.098*sin(side*6.3)
      const shelf=ledge+.04*sin(4*side)
      const knee=Math.tanh((t-shelf)*17)
      const bulge=sin(3.4*side+.53*sin(12*t+wave))*.139+.067*cos(31*t+side*5)
      const extension=.188+.552*t+.13*(1+knee)
      const out=d+extension*run-.67*f**4+bulge
      return at(side,out,y+lip-t*h)
    }
    const rows=[0,.023,.07,.13,.19,.28,.36,.44,.5,.57,.64,.72,.79,.87,.94,1]
    for(const [j,v] of rows.entries()){
      for(let i=0;i<=n;i++){
        const f=i/n*2-1
        const p=skin(f,v)
        const roll=j===0?-1.25:j===1?-.25:j===rows.length-1?-1.8:0
        const depth=roll+vein[i]+.092*(rng()-.5)
        p.x+=.8*depth
        p.z+=.6*depth
        p.y+=v*v*(h-drop[i])+.084*sin(i*5+v*12)
        const col=tint.clone().lerp(pearl,.13+vein[i]*1.74+.11*rng()).multiplyScalar(.74+.23*rng()-.15*f**4)
        const k=icefall.point(p.x,p.y,p.z,col)
        if(i && j)icefall.quad(k-n-2,k-1,k,k-n-1)
      }
    }
    for(const lip of [.048,ledge+.065]){
      for(let i=0;i<5;i++){
        const f=(i-2)*.44+.16*(rime()-.5)
        const t=lip+.038*rime()
        const p=skin(f,t)
        const w=width*(.29+.19*rime())
        const r=.153+.18*rime()
        // Snow rests on the shoulders of the flow. Each clump anchors
        // a family of pendants with a different age and thickness.
        rock(icefall,rime,p.x,p.y,p.z,w,r,w,pearl.clone().multiplyScalar(.74+.26*rime()),false,8)
        rock(snow,rime,p.x,p.y+r*.61,p.z,w*.91,r*.64,w*.96,pearl,false,7)
        for(let k=0;k<4;k++){
          const a=skin(f+.19*(rime()-.5),t)
          const length=h*(.093+.46*rime()**1.6)
          const radius=.029+w*(.08+.24*rime())
          const overhang=.17+.27*rime()
          const path=[0,.063,.17,.34,.51,.79,1].map(v=>{
            const extent=v*length/h
            const depth=overhang*Math.tanh(v*17)+run*extent*.61
            return vec(a.x+depth*.8+.037*sin(9*v+k),a.y-length*v,a.z+depth*.6+.052*sin(4*v+i))
          })
          const radii=[.47,.94,1,.86,.69,.39,.041].map(s=>radius*s)
          icefall.tube(path,radii,tint.clone().lerp(pearl,.32+.54*rime()),6)
        }
      }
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
  for(const [u,d,y,w] of [[-1.58,1.4,28.11,1.82],[.62,2.08,28.26,1.48],
    [1.88,2.16,26.95,1.24],[-2.14,4.93,20.17,1.42],[3.58,4.62,20,1.33],
    [4.65,6.52,14.11,1.02],[4.95,8.6,9.15,1.1]]){
    const p=at(u,d,y)
    rock(stones,rime,p.x,p.y-1.74,p.z,w,2.15,w*.94,rgb(0x646d73),false,10)
    rock(snow,rime,p.x,p.y+.24,p.z,w,.42,w*.96,pearl,false,10)
  }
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
