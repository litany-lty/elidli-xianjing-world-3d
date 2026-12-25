import {peach} from './west-trees.js'
import {blossomTips} from './lake-cherry.js'
import {leaningPine} from './snow-garden.js'
import {Surface, rgb, seed, vec, rock} from './sculpt.js'
import {
  ferryStart, ferryEnd, crossing, crossingY, islandVertex, islandHeight,
  nearestPath, beach, shoreWidth, circuit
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
        const shade=.93+.038*sin(1.43*x-.83*z)+.071*rng()
        const wind=.19*sin(x*1.19+z*.7)+.38*cos(.6*x-.31*z)+.21*sin(2.04*z)
        const path=1-min(1,max(0,(lane.distance-.54+wind*.28)/.65))
        const frost=min(1,max(0,(shore-2.85+wind+1.32*sin(z*.52)+.73*rng())*.49))
        const sandColour=surf.clone().lerp(ochre,min(1,max(0,y*3.2))).lerp(snowWhite,frost)
        const bed=basalt.clone().lerp(snowWhite,min(1,max(0,(y-.09)*1.47)))
        const tone=bed.lerp(sandColour,sand)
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
    const base=rgb(0x948a80).multiplyScalar(.77+.27*rng())
    const edge=1.31+.06*rng()
    for(let j=0;j<=8;j++){
      const u=j/4-1
      for(const [x,v] of [[start,0],[end,1]]){
        const z=crossing(x)+u*edge
        const y=crossingY(x)
        const p=snowWalk.point(x,y-.027*abs(u)**6,z,base,u,v)
        if(j && v)snowWalk.quad(p-3,p-1,p,p-2)
      }
    }
    const x=(start+end)*.5,y=crossingY(x),z=crossing(x)
    stones.box(x,y-.159,z,span/n+.013,.247,edge*2-.04,shale)
    if(i%4!==1)continue
    stones.box(x,y*.5-.24,z,.644,y+.15,2.65,basalt)
    stones.box(x,y-.312,z,.875,.213,2.92,shale)
    for(const sign of [-1,1]){
      const post=z+1.291*sign
      if((i===5 || i===29) && sign<0 || i===17 && sign>0){
        beacon(art,x,y-.05,post,1.06)
      }else{
        stones.box(x,y+.08,post,.305,.439,.318,shale)
        snow.tube([vec(x,y+.29,post),vec(x,y+.354,post),vec(x+.038,y+.4,post)],
          [.221,.181,.003],snowWhite,8)
      }
    }
  }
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
    if(min(ax,bx)<ferryEnd || beach(ax,az)>.13 || slope<.28 && rng()>.37)continue
    const count=slope>.49?3:2
    for(let k=0;k<count;k++){
      const width=.78+.21*rng()
      const stone=shale.clone().multiplyScalar(.68+.46*rng())
      for(let j=0;j<=6;j++){
        const u=j/3-1
        const off=u*width
        for(let end=0;end<=1;end++){
          const t=(k+end+(end?-.041:.041))/count
          const x=ax+t*dx+off*dz/length
          const z=az+t*dz-off*dx/length
          const y=islandHeight(x,z)+.043+.016*rng()-.078*u**6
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
    [59.4,-48.5,1.57,2.3,1],[61,-51.9,1.2,4.4],[60.1,-40,1.42,0.37],
    [65.5,-40.1,1.29,5.3,1],[66.4,-48,1.37,5],[69.2,-49.5,0.94,1.5],
    [70.6,-47.9,1.18,3.88],[74,-47.7,1.34,4.2,1],[80,-51,1.28,3.8],
    [85.4,-45,1.17,3.8],[90,-53.9,1.19,4.2],[96.5,-50.3,1.09,4.9],
    [99.2,-46.7,1.59,1.1,1],[63,-33.1,1.23,0.2],[66.7,-36.8,1.19,5.3],
    [68.7,-39,1.2,4.8],[70.1,-33,1.44,5.3,1],[74.4,-35.2,0.8,1.1],
    [67.75,-25.7,1.54,.83,1],[70.3,-21.5,1.01,0.66],[73.8,-29.6,1.03,1],
    [78.2,-26.8,1.29,4.16],[77.4,-31,1.5,2.1],[80.7,-24.2,1.4,1,1],
    [76.4,-17,1.1,0],[81.4,-20.7,0.99,2.66],[85.2,-23.3,1,1],
    [86.7,-34,1.22,4.5],[87.2,-37.2,1.12,2.38],[89.1,-19.6,1.27,4.26,1],
    [87,-15.1,1.12,4.81],[93,-8.2,1.5,3.43,1],[84,-6,1.4,3.3],
    [79,-11,0.9,0.7],[80.9,-7.4,1.08,2.3]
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
        positions[j]+=.72*nx*lift
        positions[j+2]+=.72*nz*lift
        positions[j+1]+=.54*lift+.42*weight
      }
    })
    trunks.push([x,z,size*.29])
    // Snow below a bough catches a loose downwind scatter of petals.
    for(let i=0;i<27;i++){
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
    const y=x===71?8.63:islandHeight(x,z)-.1
    leaningPine(art,x,y,z,size,angle,rng,true)
    trunks.push([x,z,.38*size])
  }
  for(const [x,z,size] of [[63.9,-46.93,1.14],[79.3,-44.1,.9],[93.6,-41.4,1],[90.8,-16.5,1.01],[74.7,-22.1,.9]]){
    beacon(art,x,islandHeight(x,z)-.07,z,size)
    trunks.push([x,z,.26*size])
  }
}

// Sections of the same tilted bed have split apart. Broad feet, fissures
// and snowy ledges give the stack a different outline from each shore.
function bluff({stones,rng},x,y,z,width,rise,depth,dx,dz) {
  const layers=[[0,1],[.19,.91],[.41,.8],[.49,.68],[.52,.72],[.71,.59],
    [.78,.59],[.813,.46],[.938,.36],[.987,.31],[1,.16],[1.01,0]]
  const sides=13, offset=rng()*PI
  const face=Array.from({length:sides},()=>.82+.33*rng())
  const colour=basalt.clone().lerp(shale,.73*rng())
  for(let j=0;j<layers.length;j++){
    const [t,scale]=layers[j]
    for(let i=0;i<=sides;i++){
      const a=offset+i*2*PI/sides
      const f=face[i%sides]*(1+.09*sin(a*4+8*t)+.058*cos(a*3-t*19))
      const u=scale*f*cos(a),v=scale*f*sin(a)
      const h=t+(.037*u+.043*v+.017*scale*sin(a*5+t))*(1+.56*sin(12*t))
      const exposure=.79+.23*cos(a*3)+.11*sin(a*5+4*t)+.092*t
      const paint=colour.clone().multiplyScalar(exposure*(j===3?.38:.67))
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
    [109,-12,4.75,15.43,3.56,2.62,-4.68],[106.1,-13.8,2.7,8.45,2.46,3,-1.52],
    [110,-9.7,3.6,8.23,2.79,1.5,-1.36],[111,-16.3,3.91,6.3,2.31,1.81,-.56],
    [116.66,-20.2,3.1,3.8,1.97,1.09,-1.24],[105.6,-9.37,2.56,4.83,2.27,1.19,-.62],
    [75,-53.8,5.5,15.75,4.24,1.6,.74],[72.2,-55,3.77,11.1,5.8,.14,-1.49],
    [80.3,-56.55,5.74,12.35,4.21,-.46,.32],[69.1,-52,3.77,8.91,4.1,-.92,-.36],
    [66.2,-53.6,3.7,6.83,3.6,.25,.69],[83.6,-40,4.91,8.45,3.32,.81,-.99],
    [81.6,-38.1,3.14,5.98,3.26,1.54,-.56],[105,-51.5,3.45,6.9,3.44,1.23,.94],
    [109.1,-50.3,2.54,5.08,2.9,.61,.54]
  ]){
    bluff(art,x,-.87,z,w,h,d,dx,dz)
    trunks.push([x,z,min(w,d)*.86])
  }
  // A pair of half submerged ledges hold the pearl in the open tidal pool.
  for(const [x,z,w,h,d] of [
    [98.8,-10.53,1.34,1.55,.85],[98.5,-13.55,1.39,1.77,.884],
    [99.15,-12,.87,.56,1.26],[97.85,-10.2,.77,.83,.95],[99.1,-14.48,.99,1.27,.86],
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
  for(const [x,y,z,size] of [[111.9,14.56,-16.78,1.12],[111,14.51,-16.5,.87],
    [108.88,7.36,-15.14,.84],[109.33,7.2,-15.7,.71],[109.11,7.16,-15.16,.82]]){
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
        const id=art.litter.point(x+dx,y-.08,z+dz,root)
        art.litter.point(x+dx+.018,y-.08,z+dz+.023,root)
        art.litter.point(x+dx*1.92+.088,y+height*(.54+.57*joint()),z+dz*1.92,tip)
        art.litter.indices.push(id,id+1,id+2)
      }
    }
  }
  // Break up the narrow lip of snow with groups of tide-darkened stones.
  // The middle of the beach stays sandy.
  for(let i=0;i<1500;i++){
    const x=56+56*rng(),z=-65+67*rng()
    const d=shoreWidth(x,z)
    if(d< -1.78 || d>1.31 || beach(x,z)>.28 || hypot(x-98,z+12)<5.3)continue
    if(abs(z+45)<2.15 && x<63 || nearestPath(x,z).distance<2.75)continue
    const scale=.38+1.57*rng()**2
    for(let j=0;j<3;j++){
      const r=scale*(j?.27+.34*rng():1)
      const at=x+j*scale*(rng()-.5)*1.88,az=z+j*scale*(rng()-.5)*1.48
      const h=r*(.27+.65*rng())
      rock(stones,rng,at,-.04,az,r,h,r*(.68+.51*rng()),basalt,h>.32,r>.95?10:6)
      if(h>.68 && islandHeight(at,az)>.05)trunks.push([at,az,r*.77])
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
  // All the island's rocks use world-projected stone. Negative UVs are
  // reserved for the separate exposed-bark markings on the old lake.
  for(let i=1;i<art.stones.uv.length;i+=2)art.stones.uv[i]=0
  peachValley(art)
  blossomTips(group,art.pink,[],rgb(0xffbed1))
  for(const name of names){
    const mesh=art[name].mesh(group)
    if(!mesh)continue
    mesh.userData.inlet=true
    if(name==='drift')mesh.userData.boughs=true
  }
}
