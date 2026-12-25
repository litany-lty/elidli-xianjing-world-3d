import {Surface,seed,rgb,vec,rock,tau} from './sculpt.js'
import {Frame,lantern,skiff} from './west-architecture.js'
import {leaningPine} from './snow-garden.js'
import {marshWalk,fallWalk,eastWalk,trailAt,reachVertex,reachBed,cellSize} from './reach-ground.js'
import {reedBeds} from './reed-beds.js'
import {frozenFall} from './icefall.js'
import {gorge} from './gorge.js'

const {sin,cos,min,max,abs}=Math
const slate=rgb(0x535858),chalk=rgb(0xecf3fc),cedar=rgb(0x5f4433)
const ash=rgb(0x927159),basalt=rgb(0x545866)
const point=(p,r,y)=>[p.x+p.nx*r,y,p.z+p.nz*r]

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

// The timber follows the true width of each bend. Narrow reveals and
// individual risers catch sunlight on the weathered edges of the treads.
function walkway(art,path){
  const {timber,snowWalk,stones,rng,snow}=art
  const south=path===marshWalk
  let lastPost=-4
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    const wood=south || a.s<14 || (path===fallWalk && a.s>20 && a.s<34)
    const material=wood?timber:stones
    const top=wood?timber:snowWalk
    const ha=wood?a.y:(a.y+b.y)*.5
    const hb=wood?b.y:ha
    const edge=rng()*.035-.015
    const tone=(wood?ash:slate).clone().multiplyScalar(.7+rng()*.5)
    const bottom=wood?.146:.36
    const c=point(a,-a.half-edge,ha),d=point(b,-b.half-edge,hb)
    const e=point(b,b.half+edge,hb),f=point(a,a.half+edge,ha)
    // Pull both ends away from the seam by half a centimetre.
    for(const [from,to] of [[c,d],[f,e]]){
      for(const k of [0,2]){
        const gap=(to[k]-from[k])*.016
        from[k]+=gap
        to[k]-=gap
      }
    }
    const base=top.point(...c,tone,-1,0)
    top.point(...d,tone,-1,1)
    top.point(...e,tone,1,1)
    top.point(...f,tone,1,0)
    top.quad(base,base+1,base+2,base+3)
    const low=([x,y,z])=>[x,y-bottom,z]
    const tint=wood?cedar:basalt
    for(const [left,right] of [[f,c],[c,d],[d,e],[e,f]]){
      material.face([left,low(left),low(right),right],tint)
    }
    if(wood){
      for(const side of [-1,1]){
        const p=point(a,side*(a.half-.19),ha-.12)
        const q=point(b,side*(b.half-.19),hb-.12)
        timber.face([p,low(p),low(q),q],cedar)
      }
      timber.face([low(c),low(f),low(e),low(d)],cedar)
    }
    const steep=!south && reachBed(b.x,b.z)<b.y-1
    if(!wood && !steep || b.s-lastPost<(steep?1.94:3.44))continue
    lastPost=b.s
    for(const side of [-1,1]){
      const [x,y,z]=point(b,side*(b.half-.065),b.y)
      const h=steep?.71:south?.329+.14*rng():.45
      const yaw=Math.atan2(-b.nz,b.nx)
      timber.box(x,(y+h-.46)*.5,z,.149,y+h+.46,.149,cedar,yaw)
      timber.box(x,y+h-.083,z,.188,.066,.188,slate,yaw)
      rock(snow,rng,x,y+h,z,.123,.067,.116,chalk,false,6)
    }
  }
}

function lights(art,path,locations){
  for(const [s,side] of locations){
    const p=path.find(p=>p.s>=s)
    const [x,y,z]=point(p,side*(p.half+.097),p.y)
    const frame=new Frame(art,x,y,z,1,Math.atan2(-p.nz,p.nx))
    frame.box(art.timber,0,.023,0,.168,2.26,.168,cedar)
    frame.box(art.timber,0,1.138,0,.288,.115,.288,cedar)
    lantern(frame.at(0,1.384,0),.96)
    frame.box(art.timber,0,1.63,0,.48,.087,.48,slate)
    rock(art.snow,art.rng,x,y+1.689,z,.301,.104,.29,chalk,false,7)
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
        mesh.userData.deck=name==='timber'
        mesh.userData.crags=build===pass && name==='stones'
      }
    }
  }
}
