import {rgb,vec,tau} from './sculpt.js'

const {sin,cos}=Math

// Individual tapering boughs, with old wood bending horizontally over the water.
export function cherry(wood,flowers,rng,base,scale,heading,hero=false){
  const bark=rgb(0x543934)
  const world=(x,y,z)=>vec(x*cos(heading)-z*sin(heading),y,z*cos(heading)+x*sin(heading)).multiplyScalar(scale).add(base)
  const path=[[0,-.32,0],[-.08,.28,.06],[.16,1.09,0],[.28,1.45,.05],[.18,1.91,.14],[.58,2.48,.21],[.79,2.95,.11]]
  const trunk=path.map(a=>world(...a))
  wood.tube(trunk,[.55,.39,.328,.285,.267,.198,.14].map(r=>r*scale),bark,11,true)
  for(let j=0;j<6;j++){
    const a=j*tau/6+.32*rng()
    wood.tube([trunk[2],world(.37*cos(a),.17,.37*sin(a)),world(cos(a),-.04,sin(a))],
      [.11*scale,.16*scale,.013*scale],bark,5)
  }

  function cluster(tip,size){
    const r=size*(.72+.48*rng())
    const c=rgb(0xfff8ff).lerp(rgb(0xffb5ce),.78*rng()).multiplyScalar(.86+.45*rng())
    const a=rng()*tau
    for(let i=0;i<3;i++){
      flowers.card(tip,r*(.96+.44*rng()),r*(.74+.37*rng()),a+1.05*i,(i-1)*.76+.22,rng()-.5,c)
    }
  }
  function limb(start,a,len,lift,radius,depth){
    const dir=vec(cos(a),0,sin(a))
    const side=vec(-dir.z,0,dir.x)
    const mid=start.clone().addScaledVector(dir,len*.49).addScaledVector(side,(rng()-.5)*len*.38)
    mid.y+=lift*(.19+rng()*.4)
    const end=start.clone().addScaledVector(dir,len)
    end.y+=lift
    const kink=mid.clone().lerp(end,.55).addScaledVector(side,len*(rng()-.5)*.25)
    kink.y+=len*(rng()-.53)*.19
    wood.tube([start,mid,kink,end],[radius,radius*.74,radius*.54,radius*.27],bark,depth?6:4,true)
    if(depth===0){
      cluster(end,(hero?.81:1.26)*scale)
      cluster(kink,(hero?.73:1.09)*scale)
      if(hero)cluster(mid,scale*.57)
      return
    }
    const polarity=rng()<.5?1:-1
    for(let k=0;k<3;k++){
      const next=k===1?end:k===2?kink:mid
      const angle=a+(k-1)*polarity*(.59+rng()*.76)+.57*(rng()-.5)
      const rise=len*(.54*rng()-.12)+(depth>1?.39:.17)*scale
      limb(next,angle,len*(.45+rng()*.28),rise,radius*.47,depth-1)
    }
  }
  for(let j=0;j<7;j++){
    const length=(1.36+rng()*.85)*scale
    const a=heading+j*2.42
    const start=trunk[j===0?3:4+j%3]
    limb(start,a,length,(.78+rng()*1.01)*scale,scale*(.16-rng()*.055),hero?2:1)
  }
}

export function pine(wood,needles,rng,base,scale,heading){
  const bark=rgb(0x533a30)
  const world=(x,y,z)=>vec(x*cos(heading)-z*sin(heading),y,z*cos(heading)+x*sin(heading)).multiplyScalar(scale).add(base)
  function branch(coords,radii){
    const path=coords.map(a=>world(...a))
    wood.tube(path,radii.map(r=>r*scale),bark,9)
  }
  branch([[0,-.3,0],[-.18,.35,0],[.05,1,-.17],[.46,1.53,-.24],[.85,1.93,-.34],[1.09,2.46,-.42],[1.16,2.92,-.25],[1.7,3.72,-.08],[2.4,4.52,-.31],[2.65,4.82,-.2]],
    [.5,.43,.33,.31,.27,.235,.22,.159,.077,.025])
  for(let j=0;j<9;j++){
    const a=tau*j/9
    branch([[-.1,.67,-.08],[.47*cos(a),.19,.47*sin(a)],[1.2*cos(a),-.15,1.4*sin(a)]],[.174,.12,.033])
  }
  const boughs=[
    [[.84,1.93,-.34],[1.86,1.85,-.61],[2.42,1.66,-.74],[3.42,1.69,-.84],[4.19,2.01,-1.08],[5.13,2.23,-.89]],
    [[1.15,2.82,-.3],[.57,3.34,-.25],[-.54,3.56,-.24],[-1.57,3.44,-.63],[-2.17,3.96,-.94]],
    [[1.6,3.55,-.11],[2.35,3.44,-.56],[3.04,3.5,-.32],[3.8,3.81,-.43]],
    [[1.06,2.45,-.38],[1.41,2.76,.69],[1.71,2.62,1.21],[2.08,2.93,1.72]],
    [[1.8,3.8,-.13],[1.62,4.74,.02],[2.46,5.17,-.36],[3.66,5.12,-.55]],
    [[.59,3.29,-.23],[.41,4.11,-.96],[.11,4.56,-1.52],[-.21,4.66,-1.79]]
  ]
  for(const line of boughs){
    branch(line,line.map((_,i)=>.177*(1-i/line.length)**1.15))
    for(let j=1;j<line.length;j++){
      const anchor=world(...line[j])
      for(let k=0;k<3;k++){
        const a=k*2.09+rng()*1.5
        const dir=vec(cos(a),.1+.45*rng(),sin(a))
        const tip=anchor.clone().addScaledVector(dir,scale*(.37+rng()*.64))
        const middle=anchor.clone().lerp(tip,.65)
        tip.y+=.32*scale
        wood.tube([anchor,middle,tip],[.049*scale,.033*scale,.011*scale],bark,5)
        for(let i=0;i<7;i++){
          const angle=i*2.4
          const p=tip.clone().addScaledVector(vec(cos(angle),.27*rng(),sin(angle)),.54*scale*rng())
          const c=rgb(0x87947c).lerp(rgb(0x3d494b),rng())
          const width=(.83+rng()*.8)*scale
          needles.card(p,width,width*.52,angle,(rng()-.5)*2.42,.27*(rng()-.5),c)
        }
      }
    }
  }
}
