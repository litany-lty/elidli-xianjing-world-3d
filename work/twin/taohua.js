import {peach} from './west-trees.js'
import {Frame,hippedRoof,lantern,skiff} from './west-architecture.js'
import {archingPeaches} from './peach-trees.js'
import {blossomTips} from './lake-cherry.js'
import {leaningPine} from './snow-garden.js'
import {Surface, rgb, seed, vec, rock, plantFlex} from './sculpt.js'
import {
  ferryStart, ferryEnd, crossing, crossingY, islandVertex, islandHeight,
  nearestPath, beach, shoreWidth, circuit, retreat, lanternPost
} from './taohua-ground.js'

const {sin, cos, hypot, abs, min, max, PI} = Math
const snowWhite = rgb(0xf6f9ff)
const basalt = rgb(0x514e55)
const shale = rgb(0x797074)
const cedar = rgb(0x573327)
const ink = rgb(0x323c46)
const ochre = rgb(0xdbab72)
const surf = rgb(0x77614c)

function coast({snow,rng}) {
  const previous = []
  for(let k=0;k<=138;k++){
    const z=k/2-66
    let left, diagonal
    for(let j=0;j<=120;j++){
      const x=54+j/2, y=islandVertex(x,z)
      const above=previous[j]
      let vertex
      if(y> -1.13){
        const sand=beach(x,z), shore=shoreWidth(x,z)
        const lane=nearestPath(x,z)
        const light=.5+.32*sin(x*.65-.28*z)+.18*cos(1.34*x+z*.67)
        const shade=.79+.21*light+.038*sin(1.43*x-.83*z)+.071*rng()
        const wind=.19*sin(x*1.19+z*.7)+.38*cos(.6*x-.31*z)+.21*sin(2.04*z)
        const path=1-min(1,max(0,(lane.distance-.54+wind*.28)/.65))
        const frost=min(1,max(0,(shore-2.85+wind+1.32*sin(z*.52)+.73*rng())*.49))
        const sandColour=surf.clone().lerp(ochre,min(1,max(0,y*3.2))).lerp(snowWhite,frost)
        const bed=basalt.clone().lerp(snowWhite,min(1,max(0,(y-.09)*1.47)))
        const tone=bed.lerp(sandColour,sand)
        // Cool the shadow at the roots and the foot of the north cliff.
        const foot=min(hypot(x-85,z+15.1),hypot(x-59.4,z+40.1),
          hypot(x-95,z+8.2),hypot(x-77,z+55)*.32)
        const shadow=max(0,1-foot*.41)**2
        tone.multiplyScalar(1-.45*shadow)
        tone.r*=.93+.15*light-.09*shadow
        tone.b*=1.03-.11*light
        tone.multiplyScalar(shade*(1-path*(.19+.14*rng())*(1-.6*sand)))
        vertex=snow.point(x,y,z,tone)
        if(diagonal!=null && left!=null && above!=null)snow.quad(diagonal,left,vertex,above)
      }
      diagonal=above
      previous[j]=left=vertex
    }
  }
}

function beacon({stones,timber,wick,roof,snow,lamps},x,y,z,scale) {
  const box=(batch,level,width,h,d,tone)=>batch.box(x,y+level*scale,z,width*scale,h*scale,d*scale,tone)
  box(stones,.09,.49,.22,.5,shale)
  box(stones,.42,.23,.63,.23,shale)
  box(stones,.71,.5,.11,.5,basalt)
  box(wick,.917,.357,.326,.357,rgb(0xffcf8a))
  for(const dx of [-1,1])for(const dz of [-1,1]){
    timber.box(x+dx*.18*scale,y+.92*scale,z+dz*.18*scale,.034*scale,.36*scale,.034*scale,cedar)
  }
  for(const j of [-1,1]){
    timber.box(x,y+.92*scale,z+j*.18*scale,.017*scale,.34*scale,.021*scale,cedar)
    timber.box(x+j*.18*scale,y+.92*scale,z,.021*scale,.34*scale,.017*scale,cedar)
  }
  box(roof,1.109,.55,.082,.55,ink)
  const here=h=>vec(x,y+h*scale,z)
  snow.tube([here(1.14),here(1.207),here(1.338),here(1.36)],
    [.377,.35,.102,.01].map(r=>r*scale),snowWhite,8)
  lamps.push(here(.92).toArray())
}

// Narrow dressed flagstones span the channel. The pale piers are left
// exposed at the centre so the current can run between the two shores.
function passage(art) {
  const {snowWalk,stones,snow,rng}=art
  const span=ferryEnd-ferryStart
  const n=36
  for(let i=0;i<n;i++){
    const start=ferryStart+span*i/n+.006
    const end=ferryStart+span*(i+1)/n-.006
    const edge=1.31+.09*rng()
    const cuts=[-1,-.48+.35*rng(),.09+.52*rng(),1]
    for(let j=1;j<cuts.length;j++){
      const base=rgb(0x777579).multiplyScalar(.72+.54*rng())
      const margin=.008+.011*rng()
      const split=.039*(rng()-.5)
      const first=snowWalk.positions.length/3
      for(const [x,v,side] of [[start,0,1],[end,1,1],[end,1,-1],[start,0,-1]]){
        const u=cuts[side>0?j-1:j]+side*(margin+split*(v-.5))
        const z=crossing(x)+u*edge
        const y=crossingY(x)-.031*abs(u)**6+.009*rng()
        snowWalk.point(x+.014*(1-2*v),y,z+.011*side,base,u,v)
        snowWalk.point(x,y-.031,z,shale,u,v)
        snowWalk.point(x,y-.115,z,basalt,u,v)
      }
      snowWalk.quad(first,first+3,first+6,first+9)
      for(let k=0;k<4;k++){
        const a=first+3*k,b=first+3*((k+1)%4)
        snowWalk.quad(a,a+1,b+1,b)
        snowWalk.quad(a+1,a+2,b+2,b+1)
      }
    }
    const x=(start+end)*.5,y=crossingY(x),z=crossing(x)
    stones.box(x,y-.209,z,span/n+.013,.247,edge*2-.04,shale)
    if(i%4!==1)continue
    stones.box(x,y*.5-.24,z,.644,y+.15,2.65,basalt)
    stones.box(x,y-.312,z,.875,.213,2.92,shale)
    for(const sign of [-1,1]){
      const post=z+1.291*sign
      if((i===13 || i===29) && sign<0){
        beacon(art,x,y-.05,post,1.06)
      }else{
        stones.box(x,y-.078,post,.305,.254,.318,shale)
        snow.tube([vec(x,y+.042,post),vec(x,y+.093,post),vec(x+.038,y+.14,post)],
          [.221,.181,.003],snowWhite,8)
      }
    }
  }
  const boat=new Frame(art,52.7,0,-39.78,1.13,-.94)
  skiff(art,...boat.point(0,0,0),boat.scale,boat.yaw)
  const cleat=vec(50,.98,crossing(50)+1.32)
  const eye=vec(...boat.point(-2.66,.46,-.09))
  art.timber.tube([cleat,vec(50.42,.55,-42.97),eye],[.021,.018,.024],cedar,5)
  for(const [x,off,width,height] of [[38,1.91,1.57,.79],[39.9,2.4,1.32,.5],
    [40.9,2.62,.74,.36],[53,-2.2,1.23,.74],[55,-2.37,1.99,1.43],[56,-4.3,1,.72]]){
    rock(stones,rng,x,-.08,crossing(x)+off,width,height,width*.82,basalt,true,10)
  }
}

// Individual flag corners follow the slope. Leave the sand and the central
// glade open, and let the two lines of steps break up on the gentler ground.
function pilgrimTrail(art) {
  const {snowWalk,rng}=art
  for(let i=1;i<circuit.length;i++){
    const [ax,az]=circuit[i-1],[bx,bz]=circuit[i]
    const dx=bx-ax,dz=bz-az
    const length=hypot(dx,dz)
    const slope=abs(islandHeight(ax,az)-islandHeight(bx,bz))/length
    if(min(ax,bx)<ferryEnd || beach(ax,az)>.13 || az< -18 && slope<.28 && rng()>.37)continue
    const count=slope>.49?3:2
    for(let k=0;k<count;k++){
      const width=.75+.28*rng()
      const stone=shale.clone().multiplyScalar(.68+.46*rng())
      for(let j=0;j<=6;j++){
        const u=j/3-1
        const off=u*width
        for(let end=0;end<=1;end++){
          const t=(k+end+(end?-.041:.041))/count
          const x=ax+t*dx+off*dz/length
          const z=az+t*dz-off*dx/length
          const y=islandHeight(x,z)+.051+.016*rng()-.071*u**6
          const p=snowWalk.point(x,y,z,stone,u,end)
          if(j && end)snowWalk.quad(p-3,p-2,p,p-1)
        }
      }
    }
  }
}

// Individual trees lean across the path from shelter, leaving the high
// shoulder clear for the first long view of the open sea.
function peachValley(art) {
  const {trunks,rng,litter}=art
  const trees=[
    [61,-51.9,.81,4.4],[65.5,-40.1,1.43,5.3,1],[66.4,-48,.96,5],
    [69.2,-49.5,1.29,1.5],[70.6,-47.9,.91,3.88],[74,-47.7,1.51,4.2],
    [85.4,-45,1.36,3.8],[96.5,-50.3,.81,4.9],[99.2,-46.7,1.31,1.1],
    [63,-33.1,1.86,.2],[66.7,-36.8,1.35,5.3],[68.7,-39,1.79,4.8],
    [69.8,-33,1.06,5.3],[76.9,-35.2,1.79,1.1],[67.75,-25.7,1.22,.83],
    [70.3,-21.5,1.63,.66],[69.1,-24.1,.84,.43],[78.2,-26.8,1.78,4.16],
    [77.4,-31,1.32,2.1],[81.7,-24.8,1.88,1],[76.4,-17,1.54,0],
    [81.4,-20.7,1.71,2.66],[85.2,-23.3,1.18,1],[84.8,-26.6,1.55,2.2],
    [86.7,-34,.91,4.5],[87.2,-37.2,1.23,2.38],[89.1,-19.6,1.5,4.26,1],
    [91.24,-8.5,1.06,3.43],[84,-6,1.61,3.3],[79,-11,.72,.7],[80.9,-7.4,1.38,2.3]
  ]
  const branches=[art.trunk,art.pink,art.leaf,art.drift]
  for(const [x,z,size,angle,detail=0] of trees){
    const offsets=branches.map(surface=>surface.positions.length)
    const y=islandHeight(x,z)
    peach(art,x,y-.066,z,size,angle,detail)
    // Let the lower limbs turn upwards beside the walk. Warp the wood,
    // its snow and the flowers in the same frame, before instancing tips.
    const lane=nearestPath(x,z)
    const side=Math.sign(lane.normal)
    const nx=side*lane.alongZ, nz=-side*lane.alongX
    branches.forEach(({positions},index)=>{
      for(let j=offsets[index];j<positions.length;j+=3){
        const h=positions[j+1]-y
        const margin=lane.distance+nx*(positions[j]-x)+nz*(positions[j+2]-z)
        const weight=min(1,max(0,h/1.66))
        const lift=weight*max(0,2.42-margin)
        const wind=weight*h*(.13+.097*cos(angle*2))
        positions[j]+=.72*nx*lift-wind
        positions[j+2]+=.72*nz*lift+.26*weight*sin(h*1.7+angle)
        positions[j+1]+=.54*lift+.27*weight
      }
    })
    trunks.push([x,z,size*.29])
    // Snow below a bough catches a loose downwind scatter of petals.
    for(let i=0;i<19;i++){
      const a=rng()*2*PI, r=(.29+2.6*rng())*size
      const u=x+r*cos(a)-.62*size*cos(angle),v=z+r*sin(a)+.62*size*sin(angle)
      const base=islandHeight(u,v)
      if(base<.25)continue
      const across=.018+.034*rng()
      const hue=rgb(0xe77584).lerp(rgb(0xffc5cd),rng())
      for(const turn of [0,1.86,3.05,4.54]){
        const px=u+across*cos(a+turn),pz=v+across*sin(a+turn)
        const id=litter.point(px,islandHeight(px,pz)+.018,pz,hue)
        if(turn===4.54)litter.quad(id-3,id-2,id-1,id)
      }
    }
  }
  for(const [x,z,size,angle] of [
    [71,-53,1.07,.14],[83,-53,0.87,-0.25],[96.5,-54,0.78,0.75],[102,-48,0.97,-2],
    [88.4,-39.9,0.96,0.6],[65,-22.2,1.06,1.23],[87.9,-7,0.87,4.4],[100,-6.4,0.93,3.2]
  ]){
    const y=x===71?10.14:islandHeight(x,z)-.1
    leaningPine(art,x,y,z,size,angle,rng,true)
    trunks.push([x,z,.38*size])
  }
  for(const [x,z,size] of [[79.3,-44.1,.82],[93.6,-41.4,.91],[74.7,-22.1,.72]]){
    beacon(art,x,islandHeight(x,z)-.07,z,size)
    trunks.push([x,z,.26*size])
  }
}

function teaShelter(art){
  const {timber,stones,trunks}=art
  const {x,z,y,half}=retreat
  const frame=new Frame(art,x,y,z,1,0)
  frame.box(stones,0,-.155,0,half*2,.24,half*2,basalt)
  for(let i=0;i<10;i++){
    frame.box(timber,0,-.035,half*((i+.5)*.2-1),2*half,.07,.2*half-.009,cedar)
  }
  for(const i of [-1,1]){
    for(const j of [-1,1]){
      const column=frame.at(1.48*i,0,1.48*j)
      column.rod(timber,[[0,.11,0],[0,2.74,0]],[.123,.1],cedar,9)
      column.box(stones,0,.12,0,.32,.24,.32,shale)
      column.box(timber,0,2.45,0,.43,.14,.42,cedar)
      trunks.push([x+1.48*i,z+1.48*j,.135])
    }
    frame.box(timber,0,2.64,1.48*i,3.98,.21,.17,cedar)
    frame.box(timber,1.48*i,2.64,0,.17,.21,3.68,cedar)
  }
  frame.box(timber,0,2.8,0,3.87,.16,3.64,ink)
  hippedRoof(frame,2.61,2.31,2.93,1.32,.48,.139)
  lantern(frame.at(1.14,2.09,1.48),1.05)
  const [px,pz]=lanternPost
  const post=new Frame(art,px,islandHeight(px,pz),pz,1,0)
  post.rod(timber,[[0,-.15,0],[0,2.18,.06]],[.078,.052],cedar,7)
  post.rod(timber,[[0,2.02,.27],[0,2.07,-.65]],.046,cedar,6)
  post.rod(timber,[[0,2.04,-.46],[0,1.83,-.46]],.014,ink,4)
  lantern(post.at(0,1.51,-.46),1.24)
  trunks.push([px,pz,.093])
}

// Sections of the same tilted bed have split apart. Broad feet, fissures
// and snowy ledges give the stack a different outline from each shore.
function bluff({stones,rng},x,y,z,width,rise,depth,dx,dz) {
  const layers=[[0,1],[.19,.91],[.41,.8],[.49,.68],[.52,.72],[.71,.59],
    [.78,.59],[.813,.46],[.938,.36],[.987,.31],[1,.16],[1.01,0]]
  const blocks=13, offset=rng()*PI
  const face=Array.from({length:blocks},()=>.82+.33*rng())
  const colour=basalt.clone().lerp(shale,.73*rng())
  // Follow the same fracture up several ledges, opening it wider where
  // the exposed lip has weathered. Keep the original outer corners.
  const joints=seed(Math.round(x*4291+z*1837))
  const sections=[]
  for(let i=0;i<blocks;i++){
    sections.push([i,face[i],0])
    if(joints()<.24)continue
    const inset=.26+.47*joints(),depth=.04+.19*joints()
    for(const d of [-.138,0,.087]){
      const along=inset+d
      const foot=face[i]+along*(face[(i+1)%blocks]-face[i])
      sections.push([i+along,foot*.968,d===0?depth:0])
    }
  }
  const sides=sections.length
  for(let j=0;j<layers.length;j++){
    const [t,scale]=layers[j]
    for(let i=0;i<=sides;i++){
      const [corner,breadth,inset]=sections[i%sides]
      const a=offset+corner*2*PI/blocks
      const cut=inset*(.56+.38*cos(a*4+9*t))
      const f=(breadth-cut)*(1+.12*sin(a*4+8*t)+.091*cos(a*3-t*19))
      const u=scale*f*cos(a),v=scale*f*sin(a)
      const h=t+(.058*u+.073*v+.021*scale*sin(a*5+t))*(1+.56*sin(12*t))
      const exposure=.79+.23*cos(a*3)+.11*sin(a*5+4*t)+.092*t
      const paint=colour.clone().multiplyScalar(exposure*(j===3?.31:.56)*(1-1.89*cut))
      if(j>=10 || j===9 && cos(a*4+offset)<.21 || j===7 && sin(a*3)>.23)paint.lerp(snowWhite,.88)
      const px=x+width*u+dx*t, pz=z+depth*v+dz*t
      const id=stones.point(px,y+rise*h,pz,paint,i/sides*width*2.6,t*rise)
      if(j && i)stones.quad(id-sides-2,id-1,id,id-sides-1)
    }
  }
}

function reefs(art) {
  const {stones,rng,trunks}=art
  for(const [x,z,w,h,d,dx,dz] of [
    [110,-7.91,3.1,14.3,2.28,5.26,5.52],[108.2,-7.32,2.48,10.64,1.99,3.94,3.48],
    [112.7,-8.6,3.08,12.23,1.98,4.35,3.08],[109,-6.24,3.83,6.3,2.31,1.81,2.34],
    [104,-19.6,3.9,6.9,3.12,1.09,-1.24],[102.6,-17.8,3.34,4.93,2.26,.94,.88],
    [105.5,-16.68,2.13,3.66,1.34,.28,-.34],[113.6,-7.37,2.15,5.67,2.26,1.39,1.62],
    [75,-54.8,5.91,22.65,4.24,2.61,.74],[72.2,-55,3.77,14.1,5.8,.14,-1.49],
    [79.8,-56.55,6.11,17.85,5.22,-1.46,.32],[69.1,-52,3.77,11.4,4.1,-.92,-.36],
    [66.2,-53.6,3.7,8.63,3.6,.25,.69],[83.6,-40,4.91,8.45,3.32,.81,-.99],
    [89.2,-58.11,4.66,12.71,4.11,-3.4,1.24],[94,-57,5.68,9.53,3.74,-3,.68],
    [72.6,-53.8,2.74,17.66,2.21,1.6,.02],[77.03,-56.12,2.51,20.42,3.62,3.1,.28],
    [81.6,-38.1,3.14,5.98,3.26,1.54,-.56],[105,-51.5,3.45,6.9,3.44,1.23,.94],
    [109.1,-50.3,2.54,5.08,2.9,.61,.54]
  ]){
    bluff(art,x,-.87,z,w,h,d,dx,dz)
    trunks.push([x,z,min(w,d)*.86])
  }
  // A pair of half submerged ledges hold the pearl in the open tidal pool.
  for(const [x,z,w,h,d] of [
    [98.8,-8.56,1.68,1.04,1.03],[99.5,-15.54,1.77,1.66,1.36],
    [99.16,-14.94,.88,.68,.89],[97.63,-9.29,1.23,.67,.95],[100,-14.97,1.02,1.37,.98],
    [95.7,-16.63,1.28,1.04,1.53],[102.3,-16.4,2.23,2.11,1.7],[103.7,-8.9,2.2,1.43,1.72],
    [62.8,-49.9,2.36,3.28,1.58],[58.5,-37.6,1.91,2.36,2.53],
    [66.7,-40.1,1.38,2.5,1.16],[88.4,-36,1.61,2.23,1.34],[88.8,-22.2,1.48,2.05,1.64],
    [68,-24,2.22,2.86,1.37],[77,-19.7,1.12,2.46,1.38]
  ]){
    rock(stones,rng,x,-.03,z,w,h,d,basalt,true,12)
    if(h>islandHeight(x,z)+.26)trunks.push([x,z,min(w,d)*.82])
  }
  // Wind-carved sills across the lower cliff break up the long faces.
  const joint=seed(39117)
  for(const [x,y,z,w,h,d] of [
    [83.8,6.9,-56.9,2.73,1.98,2.39],[82.76,8.88,-56.1,1.93,1.1,1.56],
    [84.9,5.13,-55.2,2.46,2.14,1.94],[82.6,4.2,-38.2,2.01,1.16,1.64]
  ])rock(stones,joint,x,y,z,w,h,d,basalt,true,10)
  // Low evergreens root in the fissures at the crest of the sea stack.
  for(const [x,y,z,size] of [[77.55,21.61,-54.08,1.49],[77.46,21.71,-54.22,.91],
    [105.26,5.84,-20.69,.81],[105,5.81,-20.62,.77],[105.41,5.84,-20.83,.74]]){
    for(let i=0;i<7;i++){
      const center=vec(x+size*(joint()-.5),y+.18*joint(),z+size*(joint()-.5))
      art.grove.card(center,size*2,size*1.37,i*2.4,.22*joint(),.33*(joint()-.5),rgb(0x89a3a6))
    }
  }
  // The tide has carried a handful of small, dark pebbles up the sand.
  for(const [z,x] of [[-37.5,-1.3],[-32.4,-.4],[-23.5,-.72],[-20.7,-1.3]]){
    for(let i=0;i<14;i++){
      const r=.023+.147*rng()**3
      const v=z+2.15*(rng()-.5)
      const u=95.5+.038*(v+29)**2+x+.98*(rng()-.5)
      const y=islandHeight(u,v)
      rock(stones,rng,u,y+.005,v,r,r*.52,r*.83,basalt,false,5)
    }
  }
  // Small clumps of last autumn's grasses break through the soft banks.
  for(const [cx,cz] of [[64.6,-43.34],[69,-34],[70,-27.2],[79,-20],[83.4,-14.7],
    [89,-18.1],[88.3,-29],[90.1,-31.3],[91.1,-38.4],[98.4,-46.8],[77.4,-48.9]]){
    for(let k=0;k<4;k++){
      const x=cx+2.08*(joint()-.5),z=cz+1.44*(joint()-.5)
      const y=islandHeight(x,z)
      if(y<.18 || nearestPath(x,z).distance<1.09)continue
      const height=.13+.25*joint()
      for(let j=0;j<7;j++){
        const a=j*2.4,dx=.092*cos(a),dz=.092*sin(a)
        const tip=rgb(0xc0a27c),root=rgb(0x65564b)
        const flex=plantFlex([art.litter],y-.08,height+.08,.63*height)
        const id=art.litter.point(x+dx,y-.08,z+dz,root)
        art.litter.point(x+dx+.018,y-.08,z+dz+.023,root)
        art.litter.point(x+dx*1.92+.088,y+height*(.54+.57*joint()),z+dz*1.92,tip)
        art.litter.indices.push(id,id+1,id+2)
        flex()
      }
    }
  }
  // Break up the narrow lip of snow with groups of tide-darkened stones.
  // The middle of the beach stays sandy.
  for(let i=0;i<880;i++){
    const x=56+56*rng(),z=-65+67*rng()
    const d=shoreWidth(x,z)
    if(d< -1.78 || d>1.31 || beach(x,z)>.28 || hypot(x-98,z+12)<5.3)continue
    if(abs(z+45)<2.15 && x<63 || nearestPath(x,z).distance<2.75)continue
    const scale=.26+1.32*rng()**2
    for(let j=0;j<3;j++){
      const r=scale*(j?.27+.34*rng():1)
      const at=x+j*scale*(rng()-.5)*1.88,az=z+j*scale*(rng()-.5)*1.48
      const h=r*(.2+.56*rng())
      rock(stones,rng,at,-.04,az,r,h,r*(.68+.51*rng()),basalt,h>.32,r>.95?10:6)
      if(h>.68 && islandHeight(at,az)>.05)trunks.push([at,az,r*.77])
    }
  }
}

// Anchor the sea stacks to a wider submerged shelf. The smaller
// stones break up the sand where it meets the two promontories.
function tideShelf({stones,trunks}){
  const rng=seed(91024)
  for(const [x,z,r,h,d] of [
    [107.3,-6.54,4.14,2.26,2.4],[112.64,-8.25,3.64,2.07,2.75],
    [105.7,-7.01,2.36,1.52,1.45],[112.2,-4.22,2.06,1.18,1.36],
    [101.63,-18.5,3.06,1.31,2.33],[106.55,-18.02,2.46,1.94,2.18],
    [100.18,-17.7,1.12,.82,1.35],[105.6,-20.96,2.28,.84,2.47],
    [91.53,-42.62,2.02,2.71,1.94],[89.8,-41.1,1.54,2.57,1.67],
    [95.73,-15.52,.86,.61,.56],[98.4,-15.91,.93,1.09,.87],
    [96.92,-9.38,.87,.56,1],[101.41,-9.04,1.42,.72,1.17]
  ]){
    rock(stones,rng,x,-.08,z,r,h,d,basalt,true,10)
    trunks.push([x,z,min(r,d)*.83])
    for(let i=0;i<4;i++){
      const angle=rng()*PI*2
      const u=x+r*cos(angle),v=z+d*sin(angle),width=r*(.15+.22*rng())
      if(islandHeight(u,v)<.1)rock(stones,rng,u,-.08,v,width,.61*width,.79*width,shale,i%3===0,6)
    }
  }
}

export function buildTaohua(group,shared) {
  const names=['snow','stones','snowWalk','timber','wick','roof','trunk','leaf','drift','grove','litter']
  const art={orchard:true,rng:seed(23791),trunks:shared.trunks,lamps:shared.lamps}
  // The small flower cups only supply attachment points for the textured
  // whorls. Sending both meshes would double up the centres at close range.
  art.pink=new Surface('pink')
  for(const name of names)art[name]=new Surface(name)
  coast(art)
  passage(art)
  pilgrimTrail(art)
  art.rng=seed(8021)
  reefs(art)
  tideShelf(art)
  teaShelter(art)
  peachValley(art)
  const sprays=archingPeaches(art)
  // All the island's rocks use world-projected stone. Negative UVs are
  // reserved for the separate exposed-bark markings on the old lake.
  for(let i=1;i<art.stones.uv.length;i+=2)art.stones.uv[i]=0
  blossomTips(group,art.pink,sprays,rgb(0xffdee0))
  for(const name of names){
    const mesh=art[name].mesh(group)
    if(!mesh)continue
    mesh.userData.inlet=true
    if(name==='drift')mesh.userData.boughs=true
  }
}
