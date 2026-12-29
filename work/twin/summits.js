import {vec,rgb,rock,seed,tau} from './sculpt.js'
import {mountainPine} from './yue-trees.js'
import {jadeTemple} from './yue-heritage.js'
import {southPeak,southPeakBearing} from './hua-ridge.js'

const {sin,cos,abs,max,min}=Math
const tint=(base,v)=>base.clone().multiplyScalar(v)

// The lowest course sinks below the downhill corner of the survey stone.
// Both returns are clipped to fit the original circular walking obstacle.
function footing(batch,x,z,w){
  const cream=rgb(0xb5ac9c)
  const half=w*.52,depth=.42
  const rim=[[-half+.095,depth],[-half,depth-.097],[-half,-depth+.116],
    [-half+.11,-depth],[half-.115,-depth],[half,-depth+.126],
    [half,depth-.103],[half-.094,depth]]
  let lower
  for(const [y,scale,tone] of [[-.49,1,.42],[.028,1,.69],[.066,.973,.95],
    [.073,.946,.47],[.099,.946,.59],[.107,.976,1.03],[.14,.956,1.18]]){
    const ring=rim.map(([u,v],i)=>batch.point(x+scale*u,y+.005*sin(i*3.18),
      z+scale*v,tint(cream,tone*(.92+.08*cos(i*4.53)))))
    if(lower)for(let i=0;i<ring.length;i++){
      const next=(i+1)%ring.length
      batch.quad(lower[i],ring[i],ring[next],lower[next])
    }
    lower=ring
  }
  for(let i=2;i<lower.length;i++)batch.indices.push(lower[0],lower[i],lower[i-1])
}

function surveyStone(art,site,name,height,rng,plaques){
  const broad=site==='hua',tall=site==='song'
  const w=broad?2.28:tall?1.08:1.87,h=broad?1.55:tall?2.51:1.81
  const x=-1.61,z=-.18
  const chalk=rgb(tall?0xc2ae98:site==='heng'?0xd0bba1:0xd6cbb6)
  const stone=rgb(site==='heng'?0xb99878:0xb2ada1)
  const points=[[-w*.5,-.14],[w*.5,-.14],[w*.51,h*.79],
    [w*.32,h*.95],[-w*.16,h],[-w*.45,h*.94],[-w*.55,h*.64]]
  // Sample each of the original seven cuts with its three original random
  // values. Weather the arrises without shifting the chains and rock field.
  const rim=[]
  const mid=h*.47
  for(let i=0;i<points.length;i++){
    const [u,v]=points[i],[p,q]=points[(i+1)%points.length]
    const tone=.91+.16*rng(),phase=rng()*tau,wear=rng()
    const n=Math.ceil(Math.hypot(p-u,q-v)/.105)
    for(let j=0;j<n;j++){
      const t=j/n,dx=u+(p-u)*t,dy=v+(q-v)*t-mid
      const chip=.5+.5*sin(phase+1.32*j)*cos(j*3.92)
      const bite=(.011+.052*wear)*chip**3
      rim.push({dx,dy,r:Math.hypot(dx,dy),bite,tone:tone+.11*chip})
    }
  }
  // Leave a honed, slightly recessed face under the lettering. Duplicate
  // the boundary at the rough shoulder to give the bevel a hard crease.
  function shell(batch,colour,profile){
    let previous
    for(const [inset,depth,light,chipping] of profile){
      const ring=rim.map(({dx,dy,r,bite,tone})=>{
        const scale=1-(inset+chipping*bite)/r
        const y=mid+dy*scale
        const stain=.51+.49*min(1,max(0,(y-.053)*3.04))
        return batch.point(x+dx*scale,y,z+depth,tint(colour,tone*light*stain))
      })
      if(previous)for(let i=0;i<ring.length;i++){
        const next=(i+1)%ring.length
        batch.quad(previous[i],ring[i],ring[next],previous[next])
      }
      else if(batch===art.plaster){
        const centre=batch.point(x,mid,z+depth,colour)
        for(let i=0;i<ring.length;i++)batch.indices.push(centre,ring[i],ring[(i+1)%ring.length])
      }
      previous=ring
    }
    return previous
  }
  const arris=[.074,.363,1.02,.12]
  shell(art.plaster,chalk,[[.145,.357,.98,.16],[.097,.357,.91,.12],[.088,.358,.75,.12],arris])
  // Retain the full seven-cut profile through the core: the half-metre
  // flight survey samples the top at both the front and the back shoulder.
  const outer=shell(art.slate,stone,[arris,[.044,.353,1.18,.51],[.016,.335,.94,.48],
    [0,.319,.91,0],[0,-.332,.81,0],[.018,-.348,.96,.35],[.072,-.36,.86,.53]])
  const back=art.slate.point(x,mid,z-.36,stone)
  for(let i=0;i<outer.length;i++)art.slate.indices.push(back,outer[(i+1)%outer.length],outer[i])
  footing(art.slate,x,z,w)
  const title=broad?'华山南峰':name
  plaques.push([title,x,h*.56,z+.375,tall?.39:w*.78,tall?1.44:.45,0,'inscription'])
  plaques.push([height.toFixed(1)+'米',x,.32,z+.375,tall?.71:1.08,.146,0,'height'])
  art.trunks.push([x,z,w*.51])
}

// Low fragments of the same tilted beds run out from the crest. Sample
// each corner on the walking mesh so flat flakes follow the convex slope.
function summitMargins(art,site,ground,rough){
  const temple=site==='tai',dry=site==='hua'||site==='heng'
  const rng=seed(14083+site.charCodeAt(0))
  const grass=art.dryGrass,stone=art.granite
  const straw=rgb(dry?0xd1a464:0xbeac62),moss=rgb(dry?0x756340:0x788048)
  const root=rgb(0x453933)
  const outline=[[-1,-.18],[-.76,.74],[.19,1],[.96,.54],[.78,-.63],[-.42,-.85]]
  function flake(x,z,angle,width,depth,rise){
    const c=cos(angle),s=sin(angle)
    const colour=tint(rough,.65+.48*rng())
    const rim=outline.map(([a,b])=>{
      const u=width*(a+.25*(rng()-.5)),v=depth*(b+.31*(rng()-.5))
      return [u*c-v*s,v*c+u*s,.77+.37*rng()+.09*b]
    })
    let previous
    for(const [scale,lift,tone] of [[1,-.44,.39],[.95,.49,.75],[.79,.89,1.14]]){
      const ring=rim.map(([u,v,level])=>{
        const px=x+scale*u,pz=z+scale*v
        const y=ground(px,pz)+rise*level*lift
        return stone.point(px,y,pz,tint(colour,tone*level))
      })
      if(previous)for(let i=0;i<ring.length;i++){
        const next=(i+1)%ring.length
        stone.quad(previous[i],previous[next],ring[next],ring[i])
      }
      previous=ring
    }
    const top=stone.point(x,ground(x,z)+rise,z,tint(colour,1.18))
    for(let i=0;i<previous.length;i++)stone.indices.push(top,previous[i],previous[(i+1)%previous.length])
  }
  function tuft(x,z,size){
    const colour=moss.clone().lerp(straw,rng())
    for(let i=0;i<8;i++){
      const a=i*2.4+.72*rng(),dx=cos(a),dz=sin(a)
      const h=size*(.48+.73*rng())
      const px=x+.31*h*dx,pz=z+.31*h*dz
      const y=ground(px,pz)-.014
      const w=.004+.011*rng()
      const tip=tint(colour,.86+.46*rng())
      const n=grass.point(px-w*dz,y,pz+w*dx,root,2,0)
      grass.point(px+w*dz,y,pz-w*dx,root,3,0)
      grass.point(px+h*(.33+.53*dx),y+h,pz+h*(.46*dz-.09),tip,2.5,1)
      grass.indices.push(n,n+1,n+2)
    }
  }
  if(!temple){
    // Keep the walking disk clear. Only a thin scatter of scree and dry
    // sedge enters it along the masonry and the outer edge of the path.
    const half=site==='hua' ? 1.14 : site==='song' ? .54 : .935
    const patches=[[-1.61-half*.63,.29],[-1.61+half*.79,.3],[-1.61,-.71],
      [-2.63,1.17],[2.66,.56],[2.17,2.44],[1.78,-2.33],[-.93,-2.92]]
    for(const [x,z] of patches){
      const a=.26+.55*rng()
      for(let j=0;j<8;j++){
        const size=.032+.22*rng()**2
        const u=x+.67*(rng()-.5),v=z+.38*(rng()-.5)
        flake(u,v,a+.56*rng(),size,size*(.33+.49*rng()),.012+.019*rng())
        if(rng()<(dry ? .27 : .64))tuft(u,v+.09,.091+.102*rng())
      }
    }
  }
  if(site==='hua')return
  // The temple's gate, footings and forecourt lie inside a separate
  // terrace. Keep its axial approach open along with the summit view.
  const edge=temple?16:4
  for(let i=0;i<25;i++){
    const angle=i*2.4+.43*rng()
    const distance=edge+1.47+22*rng()**1.61
    const x=cos(angle)*distance,z=sin(angle)*distance
    if(temple && (abs(x)<3.3 || abs(x)<16 && abs(z)<16))continue
    const axis=.24+.37*sin(x*.19)+.32*rng()
    const width=min(1.86+.061*distance,(distance-edge)*.37)
    for(let j=0;j<3;j++){
      const t=j-1,span=width*(.48+.51*rng())
      const u=x+width*(.74*t+.27*rng()),v=z+width*(.37*t+.24*rng())
      if(temple && abs(u)<15+1.5*span && abs(v)<14.85+1.5*span)continue
      flake(u,v,axis,span,span*(.36+.33*rng()),span*(.11+.21*rng()))
      if(!dry||j===1)tuft(u,v+.58*span,.16+.22*rng())
    }
  }
}

function ridgeRail(art,site,rng){
  const brass=rgb(0xad8042),iron=rgb(0x49392f)
  for(const side of [-1,1]){
    let last
    for(let i=0;i<=5;i++){
      const u=i/5
      const x=side*(2.68+.33*cos(u*4)-.24*sin(u*3.1)),z=-2.21+5.68*u
      const foot=vec(x,-.82,z),top=vec(x,.95-.38*u,z)
      art.timber.tube([foot,top],[.047,.041],iron,8)
      art.plaster.box(x,top.y,z,.105,.084,.093,brass)
      art.trunks.push([x,z,.074])
      if(last){
        const loop=[]
        for(let j=0;j<=10;j++){
          const p=last.clone().lerp(top,j/10)
          p.y-=.08+.14*sin(Math.PI*j/10)
          loop.push(p)
          if(site==='hua' && rng()<.83){
            art.plaster.box(p.x,p.y-.071,p.z,.074,.098,.038,tint(brass,.63+.58*rng()))
            const colour=rgb(rng()<.55?0xb52115:0xd93821)
            for(const twist of [-1,1]){
              const end=p.clone().add(vec(-.15*rng(),-.18-.61*rng(),twist*(.09+.3*rng())))
              const mid=p.clone().lerp(end,.51).add(vec(-.099,.023,.04))
              const edge=v=>[v.x+.024,v.y,v.z+twist*.03]
              art.plaster.face([p.toArray(),edge(p),edge(mid),mid.toArray()],colour)
              art.plaster.face([mid.toArray(),edge(mid),edge(end),end.toArray()],tint(colour,.74))
            }
          }
        }
        art.timber.tube(loop,loop.map(()=>.022),iron,5)
      }
      last=top
    }
  }
}

// The summit is a separate draw group so centimetre-scale carvings survive
// a kilometre-wide footprint. Convert local easting/southing to site space.
export function summit(art,settings,land,rng){
  const {site,bearing,summit:[name,x,z,h]}=settings
  const temple=site==='tai'
  const angle=temple?-bearing:({hua:southPeakBearing,song:.69,zhu:.77,heng:.93})[site]
  const c=cos(angle),s=sin(angle)
  const point=(u,v)=>[x+u*c+v*s,z-u*s+v*c]
  const ground=(u,v)=>land(...point(u,v))-h
  const rough=rgb(site==='heng'?0x966d55:site==='hua'?0xb1a999:0x978676)
  const plaques=[]
  if(temple){
    plaques.push(...jadeTemple(art,()=>-.8))
    art.slate.box(0,-1.58,-2,29.85,1.5,24.89,rough)
    const cut=rgb(0xb7a995)
    for(let j=0;j<20;j++){
      let u=-14.85
      while(u<14.84){
        const w=min(14.85-u,1.71+1.66*rng())
        art.steps.box(u+w/2,-.852,-13.78+j*1.235,max(w-.015,.02),.1,1.222,tint(cut,.71+.23*rng()))
        u+=w
      }
    }
    for(let j=0;j<5;j++)art.steps.box(0,-1.13-j*.069,10.53+.49*j,3.32,.52,.5,cut)
  }else{
    surveyStone(art,site,name,h,rng,plaques)
    if(site==='hua' || site==='song')ridgeRail(art,site,rng)
  }
  if(site==='hua')southPeak(art,settings,ground,point)
  else{
    // Ruptured shelves on the lee side. Keep the approach open.
    const edge=temple?24:5
    for(let i=0;i<75;i++){
      const a=rng()*tau,d=edge+36*rng()**1.2
      const u=sin(a)*d,v=cos(a)*d
      if(!temple && v<0 && abs(u)<d*.64)continue
      const size=.24+min(d*.34,3.2)*rng()
      const y=ground(u,v)
      rock(art.granite,rng,u,y-.28*size,v,size*(1.17+rng()),(.31+.39*rng())*size,size*.76,tint(rough,.83+.41*rng()),false,9)
    }
    for(const side of [-1,1]){
      const u=side*(edge+3+rng()*3.16),v=-5+rng()*3.54
      mountainPine(art,u,ground(u,v)-.31,v,.81+.42*rng(),tau*rng(),side+827)
    }
  }
  summitMargins(art,site,ground,rough)
  for(const batch of Object.values(art)){
    if(!batch.positions)continue
    const xyz=batch.positions
    for(let j=0;j<xyz.length;j+=3){
      const [px,pz]=point(xyz[j],xyz[j+2])
      xyz[j]=px
      xyz[j+2]=pz
    }
  }
  const position=(u,v,tilt,elevation=0)=>{
    const [x,z]=point(u,v)
    return [x,z,-angle,tilt,0,0,elevation,{tilt,offset:0}]
  }
  settings.crestAngle=angle
  const pose=temple?position(0,3.92,.074):position(.14,2.3,-.046)
  if(temple)pose[7].range=2.91
  const high=temple?position(0,35,-.39,h+16):position(0,142,-.32,h+63)
  return {pose,high,trunks:art.trunks.map(([u,v,r])=>[...point(u,v),r]),
    plaques:plaques.map(([text,u,y,v,w,d,unused,finish])=>{
      const [px,pz]=point(u,v)
      return [text,px,h+y,pz,w,d,angle,finish]
    })}
}
