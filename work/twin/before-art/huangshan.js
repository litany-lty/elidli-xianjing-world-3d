import {spine,ridge,ridgeWidth,top,soft,stepLength} from './ground.js'
import {Surface,rgb,vec,seed,tau,grid,rock,pavilion} from './sculpt.js'
import {pine} from './trees.js'

const {sin,cos,abs,max,min}=Math

export function summitMap(group){
  const rng=seed(398476)
  const peaks=new Surface('granite')
  const ledge=new Surface('slate')
  const stone=new Surface('stones')
  const boards=new Surface('steps')
  const wood=new Surface('trunk')
  const branch=new Surface('timber')
  const roof=new Surface('roof')
  const foliage=new Surface('needles')
  const trees=[new Surface('pine'),new Surface('pine2')]
  const iron=new Surface('iron')
  const ties=new Surface('silk')
  const trunks=[]
  function distantPine(p,size){
    const yaw=tau*rng()
    const canopy=trees[Number(rng()>.55)]
    const c=rgb(0xc9d0b8).multiplyScalar(.81+.28*rng())
    const center=p.clone().add(vec(0,.36*size,0))
    canopy.card(center,size,size,yaw,.05,.26*rng()-.13,c)
    canopy.card(center,size*.9,size,yaw+1.57,-.03,-.21*rng()+.1,c)
  }

  // Continuously fluted granite spires, a broken crown and a colour falloff
  // into the cloud bank. Each needle in a family has its own lean and profile.
  function pinnacle(x,z,rx,rz,height,lean,large){
    const bottom=-39
    const slices=large?47:23,rings=large?30:17
    const offset=rng()*tau
    const tint=rgb(0xa6a6ad).lerp(rgb(0x6c8194),.94*rng())
    const groove=Array.from({length:slices},()=>.87+.26*rng())
    for(let j=0;j<=rings;j++){
      const t=1-(1-j/rings)**1.57
      const neck=1.28-.58*t-.126*sin(6*t+offset)-.104*t*t
      const scale=neck*Math.pow(max(0,1-Math.pow(t,6.7)),.32)
      for(let k=0;k<=slices;k++){
        const a=k*tau/slices
        const ridgeShape=.089*sin(5*a+offset+2*t)+.055*cos(11*a+3*t)+.113*cos(3*a+offset)
        const r=scale*(groove[k%slices]+ridgeShape+.028*cos(j+4*a))
        const px=rx*(cos(a)*r+lean*(t-.4)+.12*sin(t*7+offset))
        const pz=rz*(sin(a)*r+.21*sin(t*4.1+offset))
        const y=bottom+(height-bottom)*t+(px*.74+pz*.16)*scale+sin(a*7+j+offset)*.57*scale
        const cloud=soft((13-y)/26)
        const moss=.87+.21*sin(a*13+t*2)+.08*cos(t*18+a*3)
        const c=tint.clone().multiplyScalar(moss).lerp(rgb(0xced6e1),cloud)
        if(t>.68 && t<1 && rng()<(large?.073:.071)){
          distantPine(vec(x+px,y-.55,z+pz),1.21+min(3.4,rx*.39)*rng())
          c.multiplyScalar(.39)
        }
        const p=peaks.point(x+px,y,z+pz,c,k/slices*rx*.45+offset+.1*sin(t*6),y*.049+.083*px)
        if(k && j)peaks.quad(p-slices-2,p-1,p,p-slices-1)
      }
    }
  }
  function massif(x,z,r,h,tilt=0){
    pinnacle(x,z,r,r*.78,h,tilt,true)
    for(let i=0;i<7;i++){
      const a=i*2.4+rng()*.6
      const w=r*(.29+.36*rng())
      pinnacle(x+r*cos(a)*.93,z+r*sin(a)*.93,w,w*(.78+rng()*.32),
        h-(1.94+rng()*.52*(h+10)),tilt+.75*rng()-.36,false)
    }
  }
  massif(-37,-35,13.7,31,.11)
  massif(-23,-54,8,24,-.47)
  massif(30,-27,11,22,-.34)
  massif(19,-70,7.7,36,.28)
  massif(-14,-93,6,18,.34)
  massif(53,9,19,41,-.1)
  massif(-54,23,15,24,.26)
  for(let i=0;i<21;i++){
    const a=i*tau/21
    const r=101+rng()*79
    const h=cos(a)<.16 && cos(a)>-.25 ? 7+rng()*11:13+rng()*30
    pinnacle(cos(a)*r,sin(a)*r,12+rng()*18,17,h,.25-rng()*.43,false)
  }
  for(let i=0;i<13;i++){
    const a=i*tau/13
    const r=32+rng()*37
    pinnacle(cos(a)*r,sin(a)*r+10,4+rng()*10,9,-9+rng()*13,.32-rng()*.62,false)
  }
  // Walkable ridge. The outside of the path is set into a massive cliff, not a floating ribbon.
  grid(ledge,212,85,-29,29,-8,30,(x,z)=>ridge(x,z)-max(0,abs(x)-26.1)**2*4,
    (x,y,z)=>rgb(0xc7bca6).multiplyScalar(.64+.32*soft((y-2)/6)+.135*sin(.52*x+z)),3.6)
  for(let i=0;i<167;i++){
    const x=rng()*53-26.5
    const sign=i%2===0?-1:1
    const d=rng()*2.45
    const z=spine(x)+sign*(ridgeWidth(x)+.47+d)
    const height=top(x)-d*1.22
    const w=.51+rng()*1.62
    rock(ledge,rng,x,height-1.8,z,w,1.4+rng()*1.5,w*.71,rgb(0xb3b0a7),false,10)
    if(d>.6 && rng()<.27 && abs(x)>5)distantPine(vec(x,height-.4,z),2.23+rng()*3)
  }
  // Treads follow the same profile as the collision function.
  const count=126
  const dx=stepLength
  const point=(x,s,h)=>[x,top(x)+h,spine(x)+s*(ridgeWidth(x)-.31)]
  for(let k=0;k<count;k++){
    const x=(k+.5)*dx-26.4
    const countZ=3
    for(let l=0;l<countZ;l++){
      const depth=2*ridgeWidth(x)/countZ
      const z=spine(x)-ridgeWidth(x)+(l+.5)*depth
      boards.box(x,top(x)-.155,z,dx-.006,.367,depth-.014,rgb(0xc7bca7).multiplyScalar(.82+.22*rng()))
    }
  }
  for(const sign of [-1,1]){
    let last
    for(let k=0;k<=30;k++){
      const x=(k-15)*1.72
      if(abs(x)<3.5 && sign<0){last=null;continue}
      const [xx,y,z]=point(x,sign,.81)
      stone.box(xx,y-.47,z,.263,1.06,.26,rgb(0x979484))
      stone.box(xx,y+.037,z,.323,.102,.32,rgb(0xc1b59d))
      stone.box(xx,y+.132,z,.178,.11,.18,rgb(0xa89e8b))
      if(last){
        const path=[]
        const end=vec(xx,y,z)
        for(let n=0;n<=8;n++){
          const t=n/8
          const p=last.clone().lerp(end,t)
          p.y-=.07+.272*sin(t*Math.PI)
          path.push(p)
        }
        iron.tube(path,path.map(()=>.026),rgb(0x4a4239),5)
        if(rng()<.58){
          const p=path[3]
          const c=rgb(0xc83220).multiplyScalar(.8+rng()*.4)
          const length=.22+rng()*.23
          for(let j=0;j<2;j++){
            const a=p.clone()
            for(let q=0;q<4;q++){
              const b=p.clone().add(vec(q*.044,-(q+1)*length/4,.055*sin(q*1.4)+.06*j))
              ties.face([a.toArray(),b.toArray(),[b.x+.042,b.y,b.z],[a.x+.042,a.y,a.z]],c)
              a.copy(b)
            }
          }
        }
      }
      last=vec(xx,y,z)
    }
  }
  function oldPine(x,z,s,angle,y=top(x)){
    pine(wood,foliage,rng,vec(x,y-.06,z),s,angle)
    trunks.push([x,z,.48*s])
    rock(stone,rng,x,y-.16,z,1.4,.42,.96,rgb(0x827762),false,11)
  }
  oldPine(7.18,spine(7.18)-2.12,1.22,4.09)
  oldPine(-8.1,spine(-8.1)-2.64,1.05,2.91)
  oldPine(-14.5,spine(-14.5)+2.11,1.13,.2)
  oldPine(17.4,spine(17.4)+1.73,.94,4.26)
  oldPine(25.1,spine(25.1)+2.06,1.07,-.5)
  pavilion(stone,branch,roof,vec(-24,top(-24),spine(-24)),1.03,false)
  for(const batch of [peaks,ledge,stone,boards,wood,foliage,branch,roof,...trees,iron,ties])batch.mesh(group)
  return {id:'huangshan',spawn:[0,spine(0)+.85,-.22,-.019],gate:[-.62,9.13,3.65],radius:1.77,lamps:[],trunks}
}
