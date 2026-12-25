import {vec,rgb,rock,seed} from './sculpt.js'

const {sin,cos,abs,min,max}=Math
// Local axes follow the exposed diagonal face of the western peak.
// U runs along the lip, D points out of the rock towards the channel.
function at(u,d,y){
  return vec(-5.93+.8*d-.6*u,y,-190.14+.6*d+.8*u)
}

// The headwall and the hanging sheets share one broken cross-section.
// The largest shelf turns the lower falls out over the plunge pool.
function wall(u,y){
  const step=12.9+.67*sin(.89*u)
  return 10.81-.148*y+.57*Math.tanh((step-y)*1.07)+.18*sin(2.1*u+.23*y)
}
function crest(u){
  return 28.32+.26*sin(2.7*u)+.11*sin(6*u)-.32*max(0,abs(u)-1)**2
}

function headwall(stones,rng){
  const count=50
  const sections=[-1,-.12,1.2,5.3,8.6,11.5,12.6,13.2,14.9,18.4,21.1,23.7,25.9,27.8,28.3,29.1,31]
  const grain=Array.from({length:count+1},()=>rng()-.5)
  for(const [j,height] of sections.entries()){
    for(let i=0;i<=count;i++){
      const f=2*i/count-1
      const u=.55+6.83*f+.17*sin(height*.64+f*3)
      const lip=crest(u)
      const t=max(0,(height-27.8)/3.2)
      const y=min(height,lip)+.27*sin(u*3.6+height*.63)-5.3*t*t
      const rib=.74*sin(3*u-.14*y)+.5*sin(5.71*u+.06*y)+grain[i]
      const flank=min(1,max(0,(abs(u-.38)-1.36)*.62))
      const d=wall(u,y)-.22+(.25+.71*flank)*rib-10.2*f**6-8.4*t
      const p=at(u,d,y)
      const tone=rgb(0x4a515b).multiplyScalar(.84+.28*rib+.16*flank)
      const k=stones.point(p.x,p.y,p.z,tone)
      if(i && j)stones.quad(k-count-2,k-1,k,k-count-1)
    }
  }
}

export function frozenFall({icefall,snow,stones}){
  const rng=seed(9630)
  const tint=rgb(0x35647a),pearl=rgb(0xe3eff3)
  headwall(stones,rng)
  // A fluted curtain with irregular vertical seams. The lip and the two
  // sides turn back into the rock so they also read correctly in flight.
  function curtain(u,width,top,foot,thickness){
    const n=Math.ceil(17*width)+8
    const phase=rng()*6.28
    const height=top-foot
    const groove=Array.from({length:n+1},()=>rng())
    function skin(f,t){
      const flare=1+.13*sin(7*t+phase)+.19*t*t
      const side=u+width*f*flare+.16*sin(5*t+phase)+.18*t
      const lip=top+crest(side)-crest(u)+.14*sin(5.73*side+phase)
      const y=lip*(1-t)+foot*t
      const bulge=.146*sin(7.1*side+.32*sin(.85*y))+.055*cos(1.9*y+side*4)
      const out=wall(side,y)+thickness+bulge+.39*t*t
      return {side,y,out}
    }
    const rows=Math.ceil(height*1.46)+4
    for(let j=0;j<=rows;j++){
      const t=j===0?0:j===1?.19/height:(j-1)/(rows-1)
      for(let i=0;i<=n;i++){
        const f=i/n*2-1
        const {side,out,y}=skin(f,t)
        const roll=j===0?-1.82:j===1?-.24:0
        const rib=groove[i]
        const seam=.26*(rib-.49)+.043*sin(1.71*y+i)
        const end=foot>0?max(0,1-3*(1-t)):0
        const d=out+roll+seam-1.44*f**4-1.8*end**3
        const p=at(side+.063*sin(i+t*7),d,y-end*(1.68*rib+.74*sin(side*6)))
        const frost=.1+.4*rib+.17*sin(5*side+.12*y)+.11*rng()
        const c=tint.clone().lerp(pearl,max(.024,frost)).multiplyScalar(1-.53*f**4)
        const k=icefall.point(p.x,p.y,p.z,c)
        if(i && j)icefall.quad(k-n-2,k-n-1,k,k-1)
      }
    }

    // Broken fingers grow plumb from clustered wet seams. Separate the
    // longest needles from their neighbours to leave slivers of dark rock.
    const bands=[.012]
    if(height>8)bands.push(.23+.2*rng())
    if(height>16)bands.push(.48+.076*rng(),.67+.12*rng())
    if(foot>0)bands.push(.81)
    for(const t of bands){
      const knots=2+Math.ceil(width*3)
      for(let i=0;i<knots;i++){
        const f=1.72*((i+.12+.76*rng())/knots-.5)
        const v=t+.086*rng()
        const {side,out,y}=skin(f,v)
        const spread=.085+.22*rng()
        const drop=min(7.3,1.18+height*(.084+.23*rng()))
        const base=out-1.44*f**4
        if(t<.02 || rng()<.31){
          const p=at(side,base-.052,y)
          rock(snow,rng,p.x,p.y,p.z,spread*1.17,.053+.082*rng(),spread*.93,pearl,false,6)
        }
        for(let j=0;j<6;j++){
          const start=side+spread*(j/3-.86)+.027*sin(i+4*j)
          const length=drop*(.21+.96*rng()**1.75)
          const radius=.019+spread*(.054+.29*rng())
          const overhang=.086+.32*rng()
          const sy=y+.063+.14*sin(i*7+j*2)
          const path=[0,.086,.22,.54,.82,1].map(s=>{
            const reach=overhang*Math.tanh(7*s)+.123*length*s
            return at(start+.033*sin(3*s+j),base-.117+reach,sy-length*s)
          })
          icefall.tube(path,[.61,1,.78,.62,.29,.022].map(r=>radius*r),
            tint.clone().lerp(pearl,.21+.64*rng()),5)
        }
      }
    }
  }
  // The central drop is continuous. Thin side flows end on exposed
  // shelves, and two wider blue curtains meet below the bend.
  for(const params of [
    [.31,1.33,28.24,-.43,.53],[-1.31,.72,28.03,10.43,.34],
    [1.84,.69,27.16,14.03,.31],[2.54,.37,22.12,18.16,.026],
    [-2.91,.44,21.62,15.12,-.12],[.68,.82,19.41,8.23,.77],
    [-1.16,.98,13.41,-.33,.71],[2.46,1.06,12.4,-.45,.58],
    [4.1,.62,9.28,-.49,.11],[-2.75,.4,7.76,-.26,.14]
  ])curtain(...params)
  // Strands of rime on either side of the rolled edge interrupt the
  // outline at the oblique viewing angle from the western stair.
  for(const [u,y,length,offset] of [[2.6,23.8,4.7,-.25],[2.68,20.2,5.7,-.17],
    [2.23,16.7,5.3,.13],[1.82,14.5,4.4,.28],[3.08,11.6,4.3,.37],[-2.13,26,5.1,.12]]){
    for(let i=0;i<26;i++){
      const side=u+.76*(rng()-.5)
      const top=y+.91*(rng()-.5)+.34*sin(7*side)
      const fall=length*(.14+rng()**1.4)
      const root=wall(side,top)+offset-.11+.17*rng()
      const radius=.028+.075*rng()
      const path=[0,.073,.193,.34,.57,.81,1].map(t=>
        at(side+.032*sin(6*t+i),root+.49*Math.tanh(9*t)+.123*fall*t,top-t*fall))
      icefall.tube(path,[.84,1,.96,.71,.62,.4,.027].map(r=>radius*r),
        tint.clone().lerp(pearl,.32+.51*rng()),5)
    }
  }
  // Waterlogged stone at the perimeter, fractured ice at the centre.
  for(let i=0;i<93;i++){
    const u=(rng()-.5)*11.9,d=11.57+3.22*rng()-.23*abs(u)
    const p=at(u,d,-.081)
    const r=(.15+.87*rng())*min(1,(15.2-d)*.57)
    const surface=abs(u)>3.7 || i%6===0?stones:icefall
    rock(surface,rng,p.x,p.y,p.z,r,r*(.32+1.33*rng()),r*(.47+.4*rng()),
      rgb(surface===stones?0x455866:0xb0d1de),false,5)
  }
}
