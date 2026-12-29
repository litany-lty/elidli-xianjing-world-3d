import {Surface,seed,rgb,vec,rock,tau} from './sculpt.js'
import {Frame,lantern,skiff} from './west-architecture.js'
import {leaningPine} from './snow-garden.js'
import {marshWalk,fallWalk,eastWalk,trailAt,reachVertex,reachBed,cellSize} from './reach-ground.js'
import {reedBeds} from './reed-beds.js'
import {frozenFall} from './icefall.js'

const {sin,cos,min,max,abs}=Math
const slate=rgb(0x535858),chalk=rgb(0xecf3fc),cedar=rgb(0x5f4433)
const ash=rgb(0x927159),basalt=rgb(0x545866)
const point=(p,r,y)=>[p.x+p.nx*r,y,p.z+p.nz*r]

function terrain(art,north){
  const mesh=north?art.stones:art.snow
  const [west,east,back,front]=north?[-56,72,-208,-140]:[-60,49,51,106]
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
    let tone
    if(north){
      const snow=min(1,max(0,(y-2)*.024+.074*lift))
      tone=basalt.clone().lerp(rgb(0x99aaba),snow).multiplyScalar(.72+.34*lift)
    }else{
      const frost=min(1,max(0,(y+.028)*2))
      tone=rgb(0x716153).lerp(chalk,frost).multiplyScalar(.84+.21*lift)
    }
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
  terrain(art,false)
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

// Granite splits along two joint planes. Erode the foot further than
// the crown and leave a short, snow-catching bench at the break.
function buttress(stones,rng,x,y,z,w,h){
  const angle=.43*sin(x*.43+z*.15)+(x>11?-.59:.44)
  const across=.48+.61*rng()
  const lean=(x>11?-.14:.19)+.59*(rng()-.5)
  const pitch=.06+.48*rng()
  const sides=8
  const corner=Array.from({length:sides},(_,j)=>{
    const a=tau*(j+.39+.18*rng())/sides
    const r=.75+.41*rng()
    return {u:cos(a)*r,v:sin(a)*r,tint:.68+.48*rng(),notch:rng()-.5}
  })
  const bench=.14+.53*rng(),tip=.074+.36*rng()
  const levels=[[-1.34,.74],[-.36,1.19],[bench,1],[bench+.072,.76],[.86,tip+.29],[.976,tip]]
  for(const [k,[t,r]] of levels.entries()){
    for(let j=0;j<sides;j++){
      const {u,v,notch,tint}=corner[j]
      const depth=r*w*(1+.205*sin(2*k+5*j))
      const a=u*depth*across,b=v*depth
      const dx=a*cos(angle)-b*sin(angle)
      const dz=b*cos(angle)+a*sin(angle)
      const px=x+dx+w*lean*t
      const pz=z+dz-w*t*pitch
      const py=y+h*t+.38*dx-.45*dz+notch*r*w*.57
      const c=basalt.clone().multiplyScalar(tint*(k===3?.51:.9+.17*t))
      const p=stones.point(px,py,pz,c)
      const left=j?p-1:p+sides-1
      if(k)stones.quad(left-sides,left,p,p-sides)
    }
  }
  const cap=stones.point(x+w*lean,y+h*1.021,z-w*pitch,basalt)
  for(let j=0;j<sides;j++){
    const first=cap-sides
    stones.indices.push(first+j,cap,first+(j+1)%sides)
  }
  return cap
}

// Fractured slivers follow the exposed shoulders instead of filling the
// whole slope with boulders. Let a few wide ones carry a curled snow lip.
function spurs(stones,snow){
  const rng=seed(89027)
  for(const [x,z,w,h] of [
    [-10.6,-184.7,3.8,9.4],[-7.8,-184.1,2.4,7.4],[-3.6,-179.8,1.48,5.6],
    [-16,-189,4.6,4.3],[27.8,-186.7,5.1,6.9],[34,-190.9,4.65,4.9],
    [21.5,-184.1,1.95,5.4],[20.4,-180,2.4,4.5],[24.9,-167.3,4,2.4],
    [-4.3,-162,3.6,2.4],[39.8,-184.9,4.2,4.3]
  ]){
    for(let j=0;j<17;j++){
      const px=x+w*(2*rng()-1),pz=z+w*(rng()-.36)
      const width=.24+w*(.09+.21*rng())
      if(trailAt(px,pz).distance<2.28+width*1.63)continue
      const y=reachBed(px,pz)
      if(y<1)continue
      const rise=.41+min(h*(.24+.82*rng()),width*4.78)
      const cap=buttress(stones,rng,px,y-.38*rise,pz,width,rise)
      if(j%3===0 && y+rise<23){
        const r=width*(.23+.35*rng())
        const [cx,cy,cz]=stones.positions.slice(3*cap,3*cap+3)
        rock(snow,rng,cx,cy-.061,cz,r*.87,.129+.078*rng(),r*.79,chalk,false,7)
      }
    }
  }
}

function crags({stones,snow}){
  const rng=seed(72931)
  for(let i=0;i<1250;i++){
    const x=-49+113*rng(),z=-201+54*rng()
    const y=reachBed(x,z)
    if(y<-.33 || (x>4 && x<18) || (x> -10 && x<6 && z< -180 && z> -193))continue
    const w=.44+rng()*min(2.64,.83+.18*y)
    if(trailAt(x,z).distance<1.94+w*1.65)continue
    const h=y>3?w*(1.03+1.49*rng()):w*(.43+.47*rng())
    if(y>2.4){
      buttress(stones,rng,x,y-h*.38,z,w,h)
    }else{
      const tint=slate.clone().lerp(rgb(0x798699),rng()*.74)
      rock(stones,rng,x,y-h*.34,z,w,h,w*(.61+.4*rng()),tint,false,7)
    }
  }
  // The long wedges at the two shoulders are visible from across the lake.
  // Heights are absolute so an extra fold cannot push the peak out of view.
  for(const [x,z,w,top] of [
    [-16,-190,3.8,34.7],[-12,-189,3.5,32.4],[-20,-191,3.6,30.8],[-22,-186,2.5,27],
    [-11,-185.4,3.3,27.2],[-8,-184,2.3,25.2],[-6.7,-182.8,1.9,22],[-3.6,-179,1.8,16.3],
    [34,-193,4.1,34.6],[37,-191,3.5,31.4],[31,-189,3.2,30.8],[27,-187,3.1,26.6],
    [24,-186,2.6,23.3],[21,-184,2.35,17.8],[40,-190,3.4,26.7],[52,-179,3.24,22.1]
  ]){
    const root=min(top-4,reachBed(x,z)-2)
    buttress(stones,rng,x,root,z,w,top-root)
    for(const side of [-1,1]){
      buttress(stones,rng,x+side*.46*w,root-1,z+.63*w,w*(.47+.23*rng()),(top-root)*(.48+.46*rng()))
    }
  }
  spurs(stones,snow)
}
function firs(art){
  const {grove,rng}=art
  const roots=seed(5345)
  const stands=[[-40,-172,10,27],[-29,-184,11,29],[-12,-166,8,17],[-4,-161,7,14],
    [27,-154,9,22],[39,-161,11,33],[24,-182,11,22],[51,-176,10,35],[42,-189,7,17],[-20,-192,9,14]]
  for(const [cx,cz,r,n] of stands){
    for(let j=0;j<n;j++){
      const a=tau*rng(),d=r*Math.sqrt(rng()),x=cx+d*cos(a),z=cz+d*sin(a)
      const y=reachBed(x,z),h=1.91+3.31*rng()
      if(y<.51 || trailAt(x,z).distance<2.07+h*.34 || (x>2 && x<19))continue
      const c=rgb(0xa5babc).multiplyScalar(.72+rng()*.4)
      const p=vec(x,y+h*.34,z)
      for(let k=0;k<3;k++)grove.card(p,h*(.91+.26*rng()),1.23*h,a+k*tau/6,.13*rng(),.18*rng()-.09,c)
    }
  }
  for(const [x,z,size,yaw] of [[-12,-154.5,.78,.39],[-28.4,-173,1.02,-.7],[-16,-176.8,.71,-.6],
    [.27,-164.7,.79,3.49],[27,-151.5,.75,.35],[40.93,-169.3,.97,.53],[22.47,-179.29,.77,.91]]){
    const y=reachBed(x,z)
    if(y<.2 || trailAt(x,z).distance<2.1)continue
    // The pines grow from outcrops. Anchor the downhill half of the
    // trunk as well as the uphill half on the steepest faces.
    rock(art.stones,roots,x,y-.79,z,1.12*size,1.05,.98*size,slate,true,10)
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

function scree({stones},path,rng){
  // Keep the combined ridges and scree within a 16-bit index buffer.
  for(const p of path){
    if(p.y<2 || rng()>.119)continue
    const side=rng()<.5?1:-1
    for(let i=0;i<3;i++){
      const radius=.125+.51*rng()
      const across=side*(p.half+.19+radius*1.34+rng()*1.3)
      const along=1.98*(rng()-.5)
      const x=p.x+p.nx*across-p.nz*along
      const z=p.z+p.nz*across+p.nx*along
      const y=reachBed(x,z)
      if(y<.3 || trailAt(x,z).distance<1.32+radius*1.34)continue
      rock(stones,rng,x,y-.19*radius,z,radius,radius*(.54+.67*rng()),.77*radius,slate,true,6)
    }
  }
}

function pass(art){
  terrain(art,true)
  crags(art)
  firs(art)
  const rng=seed(9275)
  scree(art,fallWalk,rng)
  scree(art,eastWalk,rng)
  frozenFall(art)
  walkway(art,fallWalk)
  walkway(art,eastWalk)
  lights(art,fallWalk,[[6,-1],[29,1],[68,-1]])
  lights(art,eastWalk,[[9,1],[39,-1],[75,1]])
}

export function buildReaches(group,main){
  for(const build of [marsh,pass]){
    const art={lamps:main.lamps,trunks:main.trunks,rng:seed(build===marsh?25710:9151)}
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
