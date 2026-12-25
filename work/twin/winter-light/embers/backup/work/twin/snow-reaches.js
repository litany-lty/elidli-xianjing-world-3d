import {Surface,seed,rgb,vec,rock,tau} from './sculpt.js'
import {Frame,skiff} from './west-architecture.js'
import {leaningPine} from './snow-garden.js'
import {marshWalk,fallWalk,eastWalk,trailAt,reachVertex,reachBed,cellSize} from './reach-ground.js'
import {reedBeds} from './reed-beds.js'
import {frozenFall} from './icefall.js'
import {gorge} from './gorge.js'

const {sin,cos,min,max,abs}=Math
const slate=rgb(0x535858),chalk=rgb(0xecf3fc),cedar=rgb(0x5f4433)
const ash=rgb(0x927159),basalt=rgb(0x545866)
const point=(p,r,y)=>[p.x+p.nx*r,y,p.z+p.nz*r]
const sawnEdge=p=>.016*sin(8.26*p.s)

function marshTerrain(mesh){
  const [west,east,back,front]=[-60,49,51,106]
  const nx=(east-west)/cellSize,nz=(front-back)/cellSize
  // Only retain quads touching dry land. Adjacent triangles share normals,
  // and the diagonal matches the character's ground interpolation.
  const grid=new Array(nx+1)
  for(let j=0;j<=nz;j++){
    const z=back+j*cellSize
    let prev
    for(let i=0;i<=nx;i++){
      const x=west+i*cellSize
      const y=reachVertex(x,z)
      const corner={x,y,z}
      const last=grid[i]
      if(i && j && max(prev.y,last.y,grid[i-1].y,y)>-.08){
        mesh.quad(vertex(prev),vertex(grid[i-1]),vertex(corner),vertex(last))
      }
      prev=last
      grid[i]=corner
    }
  }
  function vertex(p){
    if(p.id!==undefined)return p.id
    const {x,y,z}=p
    const lift=.78+.11*sin(x*.574+z*.419)+.15*sin(.424*x-z*.651)+.092*cos(2*x+z)
    const frost=min(1,max(0,(y+.028)*2))
    const tone=rgb(0x716153).lerp(chalk,frost).multiplyScalar(.84+.21*lift)
    p.id=mesh.point(x,y,z,tone)
    return p.id
  }
}

// Shared joint lines keep the river from showing through the floor. The
// centre line and height samples are also used by the walking controller.
function endOfBoard(p,side,y,edge=0){
  const shift=.024*sin(5.37*p.s)+side*.018*sin(9.13*p.s)
  const [x,,z]=point(p,side*(p.half+edge),y)
  return [x-p.nz*shift,y,z+p.nx*shift]
}

// The drift crosses several risers. Its crest follows the higher of the
// two adjoining treads, while the narrow inner edge melts into the stone.
function stairBank(path,i,first,last,side,drift){
  const p=path[i]
  const rise=.5*(max(path[max(i-1,first)].y,path[min(i+1,last)].y)-p.y)
  const taper=min(1,.61*(i-first),.61*(last-i))
  // A pocket on one side spills over two or three stone corners. Where
  // it thins out, take the crest back over the cut face into the scree.
  const gust=.5+.32*sin(2.28*p.s+1.19*side)+.18*cos(5.36*p.s-2.4*side)
  const t=min(1,max(0,1.1*(drift+.21*(gust-.5)+.015)))
  const fill=t*t*(3-2*t)
  const width=.256+.226*fill+.092*gust
  const crest=.069-.189*fill-.065*gust
  const rim=.147+.137*gust+.041*fill
  const depth=rise*(.45+.64*fill)+.154*fill+.042*gust-.034
  const lift=(depth+.14)*taper-.14
  return [[-width,-.079-rise],[-width*(.54+.18*fill),.69*lift-.027],[crest,lift],
    [rim,.55*lift-.044],[rim+.153+.052*fill,-.19]]
}

function windrow(mesh,path,first,last,side,wood){
  for(let i=first;i<=last;i++){
    const p=path[i],s=p.s+side*3.01
    const drift=.49+.31*sin(1.49*s)+.13*cos(4.67*s)+.19*sin(.51*s)
    const lift=.058*drift-.017
    const width=.091+.193*drift
    const rim=min(.012,lift-.011)
    const section=wood?[[-width,-.022],[-width*.57,lift*.78],[-.041,lift],
      [rim,lift*.61-.009],[rim-.031,-.043]]:stairBank(path,i,first,last,side,drift)
    for(const [j,[r,h]] of section.entries()){
      // Turn the thin crust back inside the fascia when it drops below
      // deck level. Its outer profile follows the very same cut as the wood.
      const pos=wood?endOfBoard(p,side,p.y+h,sawnEdge(p)+r):point(p,side*(p.half+r),p.y+h)
      const a=mesh.point(...pos,chalk)
      if(i>first && j>0){
        if(side>0)mesh.quad(a-6,a-1,a,a-5)
        else mesh.quad(a-5,a,a-1,a-6)
      }
    }
  }
}

function landing(mesh,p){
  // The old timber ended on a flat vertical cut above the bank. Curl a
  // low ridge of packed snow over the lip, with deeper pockets at the posts.
  const n=30
  for(let i=0;i<=n;i++){
    const u=2*i/n-1
    const rim=Math.exp(-22*(abs(u)-.68)**2)
    const depth=.006*sin(i*2.2)+.011*cos(i*1.1)+rim*.056-.013
    const reach=.21+.134*cos(i*.91)+rim*.29
    const [x,,z]=point(p,u*(p.half+.48),p.y)
    const falloff=.34*max(0,(abs(u)-.66)/.34)**2
    const tail=1.08+.32*sin(5*u)+.26*cos(13*u)
    const section=[[-tail,-.255],[-tail*.53,-.076],[-.15,.018],[.013,.028],[reach*.6,.012],[reach,-.048]]
    for(const [j,[along,h]] of section.entries()){
      const id=mesh.point(x-along*p.nz,p.y+h+depth-falloff,z+along*p.nx,chalk)
      if(i && j>0)mesh.quad(id-7,id-6,id,id-1)
    }
  }
}

function board(batch,a,b,tone){
  const first=sawnEdge(a),last=sawnEdge(b)
  const c=endOfBoard(a,-1,a.y,first),d=endOfBoard(b,-1,b.y,last)
  const e=endOfBoard(b,1,b.y,last),f=endOfBoard(a,1,a.y,first)
  // The V interval [2,3] is reserved for the upper face of one board.
  const id=batch.point(...c,tone,-1,2)
  batch.point(...d,tone,-1,3)
  batch.point(...e,tone,1,3)
  batch.point(...f,tone,1,2)
  batch.quad(id,id+1,id+2,id+3)
  return [c,d,e,f]
}

// Share the cut between adjacent slabs, even where the stairs turn over
// the ridge. The riser itself rolls into the tread, with no box behind it.
function stairJoint({snowWalk,stones},p,y,tone,edge,previous,end=false){
  const before=previous?previous.y:p.y
  const up=y>before?1:-1
  const rise=abs(y-before),s=p.s
  const joint={y,top:[],sides:[]}
  const boundary=!previous || end
  const outerLow=(!previous && up>0) || (end && up<0)
  let last
  for(let j=0;j<=5;j++){
    const side=j===0 || j===5
    const u=2*j/5-1+(side?0:.105*sin(4.27*s+j*2.18))
    const fracture=.5+.29*sin(s*7.39+j*1.52)+.21*cos(4.62*s+2.6*j)
    const chip=fracture**3
    const frost=.5+.31*sin(2.13*s+3.6*u)+.19*cos(4.48*s-7.3*u)
    const roll=.021+.036*frost+.058*chip
    const width=boundary?sawnEdge(p):.015-.083*chip
    const wear=boundary?0:.012*cos(5.74*s+3*u)-.022*chip+.023*u*u*frost
    // Meet the exact cut of the adjoining board, whether it meets the
    // foot or the crest of the stair.
    const shift=boundary?(outerLow?0:-up*roll):edge*u+.063*(chip-.21)
    const foot=endOfBoard(p,u,min(y,before)+wear,width)
    foot[0]-=p.nz*shift
    foot[2]+=p.nx*shift
    const high=foot[1]+rise
    const cut=min(.76*rise,.013+.052*chip+.019*frost)
    const along=d=>[foot[0]-p.nz*up*d,foot[2]+p.nx*up*d]
    const [x,z]=along(.18*roll)
    const [tx,tz]=along(roll)
    const bevel=[x,high-cut,z],crest=[tx,high,tz]

    // Split the normal at the foot. V below zero lets the wind scour
    // the riser independently of the snow settling on the lower tread.
    const track=u+.086*sin(1.56*s+u*2.1)
    const toe=snowWalk.point(...foot,basalt,track,-.155)
    const lip=snowWalk.point(...bevel,tone,track,.124*frost-.077)
    const top=snowWalk.point(...crest,tone,track,.075+.129*chip)
    const heel=outerLow?toe:snowWalk.point(...foot,tone,track,.83+.154*frost)
    const near=up>0?heel:top
    const start=up>0?toe:top,finish=up>0?top:toe
    joint.top.push(up>0?top:heel)
    if(last){
      snowWalk.quad(last.start,last.lip,lip,start)
      snowWalk.quad(last.lip,last.finish,finish,lip)
      if(previous)snowWalk.quad(previous.top[j-1],last.near,near,previous.top[j])
    }
    last={start,lip,finish,near}
    if(!side)continue

    // Close both cheeks against the same broken outline as the snow.
    const base=stones.point(foot[0],p.y-.36,foot[2],basalt)
    const low=stones.point(...foot,basalt)
    const mid=stones.point(...bevel,basalt)
    const rim=stones.point(...crest,basalt)
    if(u*up<0)stones.quad(base,rim,mid,low)
    else stones.quad(base,low,mid,rim)
    const front=up>0?low:rim
    joint.sides[j]={base,back:up>0?rim:low}
    if(previous){
      const prev=previous.sides[j]
      if(u<0)stones.quad(prev.back,prev.base,base,front)
      else stones.quad(prev.back,front,base,prev.base)
    }
  }
  return joint
}

function postSnow(frame,rng){
  const {snow}=frame.art
  const height=.042+.037*rng(),tilt=rng()-.5
  const gust=Array.from({length:6},()=>rng()-.5)
  for(let i=0;i<=12;i++){
    const angle=i*tau/12
    const x=sin(angle),z=cos(angle)
    const r=.105/(x**6+z**6)**(1/6)+.012*gust[i%6]
    const section=[[.88,-.023],[1,.004],[.83,height*.61],[.45,height*.94],[0,height]]
    for(const [j,[k,h]] of section.entries()){
      const y=h+k*(.021*x*tilt+.017*gust[i%6])
      const id=snow.point(...frame.point(x*r*k,y,z*r*k),chalk)
      if(i && j>0)snow.quad(id-6,id-1,id,id-5)
    }
  }
}

function walkway(art,path){
  const {timber,rng,snow}=art
  const south=path===marshWalk
  const wooden=p=>south || p.s<14 || (path===fallWalk && p.s>20 && p.s<34)
  landing(snow,path[0])
  let lastPost=-4,start=0,joint
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    const wood=wooden(a)
    const edge=rng()*.084-.026
    const tone=(wood?ash:slate).clone().multiplyScalar(.82+rng()*.32)
    if(i===1 || wood!==wooden(path[i-2]))start=i-1
    const end=i===path.length-1 || wood!==wooden(b)
    if(wood){
      const [c,d,e,f]=board(timber,a,b,tone)
      const low=([x,y,z])=>[x,y-.146,z]
      const walls=[[c,d],[e,f]]
      if(start===i-1)walls.push([f,c])
      if(end)walls.push([d,e])
      for(const [left,right] of walls)timber.face([left,low(left),low(right),right],cedar)
      for(const side of [-1,1]){
        const p=point(a,side*(a.half-.19),a.y-.12)
        const q=point(b,side*(b.half-.19),b.y-.12)
        timber.face([p,low(p),low(q),q],cedar)
      }
      timber.face([low(c),low(f),low(e),low(d)],cedar)
    }else{
      joint=stairJoint(art,a,(a.y+b.y)*.5,tone,edge,joint)
      if(end){
        const floor=i===path.length-1?b.y-.256:b.y
        stairJoint(art,b,floor,tone,edge,joint,true)
        joint=undefined
      }
    }
    if(end){
      for(const side of [-1,1])windrow(snow,path,start,i,side,wood)
    }
    const steep=!south && reachBed(b.x,b.z)<b.y-1
    if(!wood && !steep || b.s-lastPost<(steep?1.94:3.44))continue
    lastPost=b.s
    for(const side of [-1,1]){
      const [x,y,z]=point(b,side*(b.half-.065),b.y)
      const h=steep?.71:south?.329+.14*rng():.45
      const yaw=Math.atan2(-b.nz,b.nx)
      const frame=new Frame(art,x,y+h,z,1,yaw)
      // The narrow bevel catches the winter sky along the post corners.
      const base=-y-h-.46
      for(let j=0;j<=8;j++){
        const a=tau*j/8+(j%2?.29:-.29)-tau/16
        const dx=.095*sin(a),dz=.095*cos(a)
        const col=cedar.clone().multiplyScalar(.92+.19*sin(j*tau/8+b.s))
        const id=timber.point(...frame.point(dx*1.18,base,dz*1.18),col)
        timber.point(...frame.point(dx,-.039,dz),col)
        if(j)timber.quad(id-2,id,id+1,id-1)
      }
      frame.box(timber,0,-.068,0,.165,.037,.165,bronze)
      frame.box(timber,0,-.031,0,.178,.052,.178,ash)
      postSnow(frame,rng)
    }
  }
}

const gilt=rgb(0xb67942),lacquer=rgb(0x784130),bronze=rgb(0x60402e)
function gardenLamp(frame){
  const {timber,wick,snow,rng,lamps}=frame.art
  // Radius, height and the amount of lamplight caught on the moulding.
  // Negative V marks the illuminated trim within the existing wood batch.
  function rings(profile,tint,n=16){
    for(let i=0;i<=n;i++){
      const a=tau*i/n,x=sin(a),z=cos(a)
      for(const [j,[r,h,light]] of profile.entries()){
        const id=timber.point(...frame.point(r*x,h,r*z),tint,light,-1)
        const prev=id-profile.length
        if(i && j>0)timber.quad(prev-1,id-1,id,prev)
      }
    }
  }
  frame.box(timber,0,-1.538,0,.141,2.332,.141,cedar)
  rings([[.085,-.39,0],[.104,-.375,.06],[.105,-.357,.08],[.082,-.34,.1],[.081,-.315,.11],
    [.124,-.269,.18],[.172,-.246,.32],[.17,-.227,.39],[.132,-.212,.32]],lacquer,8)
  rings([[.165,-.249,.2],[.185,-.238,.41],[.184,-.23,.63],[.151,-.224,.77]],gilt)
  rings([[.105,-.38,.03],[.109,-.373,.09],[.105,-.366,.1]],gilt,8)
  // Paper stretches over slender bowed ribs. Keep an independent UV chart
  // for each panel so the fibres and the cast shadows follow its curvature.
  const paper=[[.126,-.224],[.148,-.195],[.167,-.133],[.176,-.02],[.171,.116],[.156,.18],[.13,.215]]
  for(let i=0;i<8;i++){
    const a=tau*i/8,b=tau*(i+1)/8
    const rib=[]
    for(const [r,h] of paper){
      const v=(h+.224)/.439
      rib.push([(r+.002)*sin(a),h,(r+.002)*cos(a)])
      const id=wick.point(...frame.point(r*sin(a),h,r*cos(a)),chalk,0,v)
      wick.point(...frame.point(r*sin(b),h,r*cos(b)),chalk,1,v)
      if(v>0)wick.quad(id-2,id-1,id+1,id)
    }
    frame.rod(timber,rib,.0047,lacquer,4)
  }
  rings([[.128,.197,.56],[.165,.21,.45],[.167,.224,.26],[.136,.24,.17]],bronze,8)
  rings([[.153,.202,.69],[.17,.208,.66],[.169,.216,.3]],gilt,8)
  // A swept octagonal eave. Snow thins over the upturned corners. Keep
  // the ridge continuous as it wraps from the lit face into the shade.
  const tilt=rng()-.5,depth=.034+.021*rng()
  const drifts=Array.from({length:7},()=>rng()-.5)
  for(let i=0;i<=32;i++){
    const a=i*tau/32,x=sin(a),z=cos(a)
    const tip=.5+.5*cos(8*a)
    const r=.226+.027*tip
    const lip=.234+.022*tip
    const wind=.012*sin(3*a)+.009*cos(5*a)+tilt*.034*x+.012*drifts[(i%32)%7]
    const roof=[[.088,.213,.43],[r,lip,.16],[r,lip+.016,.04],[.148,.266,.02],[.045,.325,0]]
    for(const [j,[w,h,l]] of roof.entries()){
      const id=timber.point(...frame.point(w*x,h,w*z),bronze,l,-1)
      if(i && j>0)timber.quad(id-6,id-1,id,id-5)
    }
    const cap=[[r-.015,lip+.009],[r+.011+wind*.65,lip+.024+wind*.37],[r-.026,lip+.052+wind*.91],
      [.124,.277+depth+wind],[.051,.326+.61*depth+wind*.34],[.024,.347+.41*depth]]
    for(const [j,[w,h]] of cap.entries()){
      const id=snow.point(...frame.point(w*x,h,w*z),chalk)
      if(i && j>0)snow.quad(id-7,id-1,id,id-6)
    }
  }
  rings([[.046,.316,0],[.044,.363,.04],[.025,.377,.04],[.033,.403,.07],[.019,.423,.08],[0,.46,.04]],gilt,10)
  lamps.push(frame.point(0,0,0))
}

function lights(art,path,locations){
  for(const [s,side] of locations){
    const p=path.find(p=>p.s>=s)
    const [x,y,z]=point(p,side*(p.half+.097),p.y)
    gardenLamp(new Frame(art,x,y+1.384,z,1,Math.atan2(-p.nz,p.nx)))
  }
}

function marsh(art,group){
  const {stones,rng}=art
  marshTerrain(art.snow)
  walkway(art,marshWalk)
  lights(art,marshWalk,[[7,1],[46,-1],[78,1],[112,-1],[133,1]])
  skiff(art,-8,0,72,1.07,.32)
  for(let i=0;i<810;i++){
    const x=-55+99*rng(),z=53+49*rng()
    const y=reachBed(x,z)
    if(y<-.34 || y>.32 || trailAt(x,z).distance<2.35)continue
    const w=.32+.79*rng()
    rock(stones,rng,x,y-.11,z,w,w*(.31+.34*rng()),w*.78,slate,rng()<.31,7)
  }
  reedBeds(group)
}

function firs(art,surface){
  const {grove}=art
  const rng=seed(9151)
  const roots=seed(5345)
  const ledges=seed(813)
  const stands=[[-40,-172,10,27],[-29,-184,11,29],[-12,-166,8,17],[-4,-161,7,14],
    [27,-154,9,22],[39,-161,11,33],[24,-182,11,22],[51,-176,10,35],[42,-189,7,17],[-20,-192,9,14]]
  for(const [cx,cz,r,n] of stands){
    for(let j=0;j<n;j++){
      const a=tau*rng(),d=r*Math.sqrt(rng()),x=cx+d*cos(a),z=cz+d*sin(a)
      const y=surface(x,z)
      // Wind keeps the firs on the western stair lip below the lantern.
      const exposed=x> -6 && x<0 && z> -165 && y>5
      const h=(1.91+3.31*rng())*(exposed?.43:1-.66*min(1,max(0,(y-8)/19)))
      if(y>31 || abs(y-surface(x+.23,z+.23))>.85 || abs(y-surface(x-.23,z-.23))>.85)continue
      if(y<.51 || trailAt(x,z).distance<2.07+h*.34 || (x>2 && x<19))continue
      const c=rgb(0xa5babc).multiplyScalar(.72+rng()*.4)
      const p=vec(x,y+h*.27,z)
      if(y>23 && h<.93)rock(art.stones,ledges,x,y-.26,z,.46,.42,.41,slate,false,9)
      for(let k=0;k<3;k++)grove.card(p,h*(.91+.26*rng()),1.23*h,a+k*tau/6,.13*rng(),.18*rng()-.09,c)
    }
  }
  for(const [x,z,size,yaw] of [[-12,-154.5,.78,.39],[-28.4,-173,1.02,-.7],[-16,-176.8,.71,-.6],
    [.6,-161.6,.84,3.49],[27,-151.5,.75,.35],[40.93,-169.3,.97,.53],[22.47,-179.29,.77,.91],
    [-5.55,-184.72,.337,-.51]]){
    const y=surface(x,z)
    if(y<.2 || trailAt(x,z).distance<2.1)continue
    // The pines grow from outcrops. Anchor the downhill half of the
    // trunk as well as the uphill half on the steepest faces.
    rock(art.stones,roots,x,y-.79,z,1.12*size,.79+.31*size,.98*size,slate,true,10)
    for(let j=0;j<5;j++){
      const a=yaw+j*tau/5
      const foot=vec(x,y+.53*size,z)
      const knee=vec(x+.43*size*cos(a),y+.21,z+.43*size*sin(a))
      const tip=vec(x+.81*size*cos(a),y-.4,z+.81*size*sin(a))
      art.trunk.tube([foot,knee,tip],[.156*size,.111*size,.034],rgb(0x483932),6,true)
    }
    leaningPine(art,x,y-.13,z,size,yaw,rng,true)
    art.trunks.push([x,z,.441*size])
  }
}

function scree({stones},path,rng,surface){
  for(const p of path){
    if(p.y<2 || rng()>.119)continue
    const side=rng()<.5?1:-1
    for(let i=0;i<3;i++){
      const radius=.125+.51*rng()
      const across=side*(p.half+.19+radius*1.34+rng()*1.3)
      const along=1.98*(rng()-.5)
      const x=p.x+p.nx*across-p.nz*along
      const z=p.z+p.nz*across+p.nx*along
      const y=surface(x,z)
      if(y<.3 || trailAt(x,z).distance<1.32+radius*1.34)continue
      rock(stones,rng,x,y-.19*radius,z,radius,radius*(.54+.67*rng()),.77*radius,slate,true,6)
    }
  }
}

function pass(art,group){
  const surface=gorge(group)
  firs(art,surface)
  const rng=seed(9275)
  scree(art,fallWalk,rng,surface)
  scree(art,eastWalk,rng,surface)
  frozenFall(art)
  walkway(art,fallWalk)
  walkway(art,eastWalk)
  lights(art,fallWalk,[[6,-1],[29,1],[68,-1]])
  lights(art,eastWalk,[[9,1],[39,-1],[75,1]])
}

export function buildReaches(group,main){
  for(const build of [marsh,pass]){
    // The old west stair started at this seed after the firs. Retain
    // those treads and lanterns as the rock and tree cover change.
    const art={lamps:main.lamps,trunks:main.trunks,rng:seed(build===marsh?25710:2131617831)}
    const names=['stones','snow','timber','roof','wick','snowWalk','trunk','grove','litter','icefall']
    for(const name of names)art[name]=new Surface(name)
    build(art,group)
    for(const name of names){
      const mesh=art[name].mesh(group)
      if(mesh){
        mesh.userData.inlet=true
        mesh.userData.deck=name==='timber' || name==='wick'
        mesh.userData.crags=build===pass && name==='stones'
      }
    }
  }
}
