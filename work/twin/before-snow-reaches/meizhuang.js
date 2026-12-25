import {Surface,rgb,vec,rock,seed,tau} from './sculpt.js'
import {Frame,hippedRoof,lantern} from './west-architecture.js'
import {leaningPine} from './snow-garden.js'
import {plumGrove} from './mei-plum.js'
import {
  spurX,gateX,doorZ,entryY,courtY,studyY,moonX,gallery,music,plumBase,gardenWalls,
  pathZ,wayY,roadWidth,gardenHeight,gardenVertex,gardenEdge
} from './mei-ground.js'

const {min,max,ceil,abs,cos,sin,PI,hypot}=Math
const sides=[-1,1]
const chalk=rgb(0xded9ca), tile=rgb(0x27313a), ink=rgb(0x212128)
const cedar=rgb(0x543128), oak=rgb(0x794739), cinnabar=rgb(0x993421)
const brass=rgb(0xda9951), paper=rgb(0xffd598)
const granite=rgb(0x514f51), ashlar=rgb(0x8e9094), snow=rgb(0xf6f8ff)

function snowBank(art){
  const {rng}=art
  let above=[]
  for(let j=0;j<=94;j++){
    const z=j/2-72
    const row=[]
    for(let i=0;i<=172;i++){
      const x=i/2-98
      const y=gardenVertex(x,z)
      if(y< -1 || x>spurX+.5)continue
      const damp=.24+.11*sin(x*2.41-z*.67)+.086*cos(z*3.58-x*.29)
      const white=min(1,max(0,(y-damp)*3.45))
      const tint=granite.clone().lerp(snow,white).multiplyScalar(.903+.071*rng()+.044*sin(z+x*1.26))
      const p=row[i]=art.snow.point(x,y,z,tint)
      if(above[i-1]!=null && above[i]!=null && row[i-1]!=null)
        art.snow.quad(above[i-1],row[i-1],p,above[i])
    }
    above=row
  }
  // Let the exposed foot of each headland run out into smaller, wet rocks.
  for(let j=0;j<740;j++){
    const x=-96+rng()*80,z=-70+43*rng()
    const edge=gardenEdge(x,z)
    if(edge< -1.52 || edge>1.18 || x> -39 && rng()<.6)continue
    if(abs(z-pathZ(x))<2.87)continue
    const r=(x> -39?.49:1.53)*(.23+rng()**2)
    const y=gardenHeight(x,z)
    const h=r*(.45+.64*rng())
    rock(art.stones,rng,x,max(-.24,y-.38),z,r,h,r*(.67+.55*rng()),granite,h>.39,7)
    if(h>.9 && y>.26)art.trunks.push([x,z,r*.73])
    rock(art.stones,rng,x+r*1.11,.02,z-r*.66,r*.54,r*.34,r*.43,ashlar,r>.7,5)
  }
  for(const [x,z,w,h,d] of [
    [-58.8,-39.6,1.12,.56,.71],[-60.1,-37.8,1.25,1.06,.96],
    [-61.53,-37.73,1.4,1.22,1.13],[-62.78,-37.8,1.52,.76,1.3],
    [-56,-45.68,1.11,.93,.92],[-52,-42.76,1.22,.72,.9],[-53.1,-37.09,.87,.51,.67],
    [-80.85,-58.4,2.7,2.91,2.7],[-89,-53,2.7,2.23,2],
    [-66,-60,2.2,2.7,1.9],[-48.66,-45.53,.72,.61,.8]
  ]){
    rock(art.stones,rng,x,gardenHeight(x,z)-.14,z,w,h,d,granite,true,10)
    art.trunks.push([x,z,w*.77])
  }
}

function way({snowWalk,rng}){
  function tread(x,next){
    const cuts=[-1,-.31+(rng()-.5)*.43,.34+(rng()-.5)*.36,1]
    for(let i=1;i<cuts.length;i++){
      const start=snowWalk.positions.length/3
      const colour=rgb(0x78787b).multiplyScalar(.72+.43*rng())
      const bevel=ashlar.clone().multiplyScalar(.79+.34*rng())
      for(const [from,to,u,k] of [[x,next,cuts[i-1],1],[next,x,cuts[i-1],1],
        [next,x,cuts[i],-1],[x,next,cuts[i],-1]]){
        const w=roadWidth(from)
        const z=pathZ(from)+w*u
        const y=wayY(x> -51?from:(x+next)/2,z)
        const dx=Math.sign(to-from)
        const top=y+.004*rng()
        const v=from===x?0:1
        snowWalk.point(from+dx*.014,top,z+.012*k,colour,u,v)
        snowWalk.point(from+dx*.003,top-.025,z+.003*k,bevel,u,v)
        snowWalk.point(from,y-.29,z,granite,u,v)
      }
      snowWalk.quad(start,start+3,start+6,start+9)
      for(let k=0;k<4;k++){
        const a=start+3*k,b=start+3*((k+1)%4)
        snowWalk.quad(a,a+1,b+1,b)
        snowWalk.quad(a+1,a+2,b+2,b+1)
      }
    }
  }
  for(const [a,b,n] of [[spurX,-40,35],[-40,-51,18],[-51,-60,12],[-60,-62.55,4],[-62.55,-68.55,12]]){
    for(let i=0;i<n;i++)tread(a+(b-a)*i/n,a+(b-a)*(i+1)/n)
  }
}

// A tiled wall steps down as the plum court drops towards the pond.
function coping(frame,length,h){
  const {roof,snow:cap}=frame.art
  frame.box(roof,0,h,0,length+.06,.12,.64,tile)
  for(const side of sides){
    const edge=frame.at(0,h,0,side===1?0:PI)
    const n=ceil(length/.246)
    for(let i=0;i<=n;i++){
      const x=length*(i/n-.5)
      const height=.2+.018*sin(i*.7)
      for(const [offset,rise,shade] of [[0,0,i%2?tile:ink],[.049,.062+.026*sin(i*.53+side),snow]]){
        const batch=offset?cap:roof
        const z=.46-offset
        const y=height+rise
        const k=batch.point(...edge.point(x,y,0),shade)
        batch.point(...edge.point(x,.03+rise,z),shade)
        batch.point(...edge.point(x,-.047+rise,z),shade)
        if(i){
          batch.quad(k-3,k-2,k+1,k)
          batch.quad(k-2,k-1,k+2,k+1)
        }
      }
    }
  }
  frame.box(roof,0,h+.22,0,length+.12,.155,.18,tile)
}

function wall(frame,length,h){
  const {plaster,stones}=frame.art
  frame.box(plaster,0,h/2-1.18,0,length,h+2.36,.39,chalk)
  frame.box(stones,0,-.485,0,length,1.54,.48,granite)
  frame.box(stones,0,.302,0,length,.082,.49,ashlar)
  coping(frame,length,h)
}

function moonWindow(art){
  const {plaster,stones,roof}=art
  const frame=new Frame(art,moonX,courtY,doorZ,1,PI/2)
  const r=2.4,center=2.53,h=5.24
  // Continue the circle out to four straight edges. Each face shares the
  // silhouette of the reveal, so the distant lake is visible from both sides.
  for(let i=0;i<=80;i++){
    const a=(i/80+.125)*tau
    const u=cos(a),v=sin(a),d=2.72/max(abs(u),abs(v))
    const p=plaster.positions.length/3
    for(const side of sides){
      plaster.point(...frame.point(u*r,center+v*r,side*.223),chalk)
      plaster.point(...frame.point(u*d,center+v*d,side*.223),chalk)
    }
    if(i){
      plaster.quad(p-4,p-3,p+1,p)
      plaster.quad(p-2,p+2,p+3,p-1)
      plaster.quad(p-4,p,p+2,p-2)
    }
    const k=roof.positions.length/3
    for(const [radius,depth] of [[r+.069,-.246],[r-.043,-.251],[r-.043,.25],[r+.069,.246]]){
      roof.point(...frame.point(u*radius,center+v*radius,depth),tile)
    }
    if(i)for(let j=k;j<k+3;j++)roof.quad(j-4,j-3,j+1,j)
  }
  for(const side of sides){
    frame.box(plaster,side*4.71,h/2-.46,0,3.98,h+.92,.446,chalk)
    wall(frame.at(side*8.46,0,0),3.56,3.94)
  }
  frame.box(stones,0,-.188,0,13.48,.64,.546,granite)
  coping(frame,13.47,h)
}

function portal(art){
  const {timber,stones,roof}=art
  const front=new Frame(art,gateX,entryY,doorZ,1,PI/2)
  for(const side of sides){
    const span=side<0?3.47:8.36
    wall(front.at(side*(1.88+span/2),0,0),span,2.87)
    const post=front.at(side*1.93,0,0)
    post.box(stones,0,-.09,0,.67,.56,.72,granite)
    post.box(stones,0,.237,0,.62,.12,.62,ashlar)
    post.rod(timber,[[0,.27,0],[0,3.64,0]],[.222,.192],cinnabar,12)
    post.box(timber,0,3.39,0,.74,.21,1.85,cedar)
    post.box(timber,0,3.59,0,1.03,.18,2.51,cinnabar)
    for(const k of [-1,1]){
      post.rod(timber,[[0,2.96,0],[k*.26,3.14,.45],[k*.45,3.41,.7]],[.11,.075,.123],oak,6)
    }
    post.rod(timber,[[0,3.47,.77],[0,2.69,.77]],.026,brass)
    lantern(post.at(0,2.43,.77),1.54)
    // Recess the open doors. From the steps the eye can already find
    // the red canopy through the gap between the two door leaves.
    const leaf=post.at(-side*.292,0,-.085,-side*(PI/2-.087))
    leaf.box(timber,-side*.825,1.51,0,1.65,3,.137,cinnabar)
    for(const h of [.23,1.05,2.77])leaf.box(timber,-side*.825,h,.081,1.65,.114,.06,cedar)
    for(let j=0;j<6;j++)leaf.box(timber,-side*(.1+.282*j),1.53,.078,.023,2.91,.027,oak)
    leaf.box(timber,-side*1.41,1.26,.105,.12,.2,.045,brass)
    post.box(roof,0,3.77,0,.55,.184,2.87,ink)
  }
  front.box(timber,0,3.35,0,4.81,.69,.5,cedar)
  for(const h of [3.07,3.63])front.box(timber,0,h,0,5.22,.124,.653,cinnabar)
  front.box(timber,0,3.74,0,6.18,.22,2.66,cedar)
  for(let j=-10;j<=10;j++){
    front.box(timber,j*.287,3.724,0,.088,.147,3.21,oak)
  }
  hippedRoof(front,3.5,1.74,3.89,1.24,.52,.176)
  for(let j=-15;j<=15;j++){
    const u=j/15
    const lift=.52*abs(u)**3.6
    const end=1.74+.31*lift
    front.rod(roof,[[u*3.5,3.89+lift,end-.15],[u*3.5,3.87+lift,end+.1]],.081,tile,7)
    front.rod(roof,[[u*3.5,3.87+lift,end+.095],[u*3.5,3.87+lift,end+.108]],[.083,.027],ink,7)
  }
  front.box(timber,0,3.36,.367,1.76,.71,.115,oak)
  front.box(timber,0,3.36,.433,1.67,.625,.043,ink)
}

function screen(frame,width,height){
  const {timber,wick}=frame.art
  frame.box(wick,0,height*.5,0,width,height,.06,paper)
  const count=ceil(width/.21)
  for(let j=0;j<=count;j++){
    const post=j===0 || j===count
    frame.box(timber,width*(j/count-.5),height*.5,0,post?.107:.028,height,post?.2:.094,post?cedar:oak)
  }
  for(const h of [.08,.23,.32,.71,.8,1.23,1.67,2.11,2.57,2.65,2.88]){
    frame.box(timber,0,h,0,width,.039,.098,cedar)
  }
}

function pavilion(frame,width,depth){
  const {timber,stones,trunks}=frame.art
  frame.box(stones,0,-.42,0,width*2,.69,depth*2,granite)
  const count=ceil(2*depth/.35)
  const pitch=2*depth/count
  for(let i=0;i<count;i++){
    frame.box(timber,0,-.054,-depth+pitch*(i+.5),width*2,.106,pitch-.006,i%2?oak:cedar)
  }
  for(const side of sides){
    const row=frame.at(0,0,side*(depth-.176))
    for(const x of [-width+.2,-width*.39,width*.39,width-.2]){
      row.box(stones,x,.096,0,.361,.22,.362,ashlar)
      row.rod(timber,[[x,.18,0],[x,3.69,0]],[.144,.122],cedar,10)
      row.box(timber,x,3.27,0,.47,.19,.49,oak)
      row.box(timber,x,3.49,0,.6,.24,.74,cedar)
      const [px,,pz]=row.point(x,0,0)
      trunks.push([px,pz,.166])
    }
    row.box(timber,0,3.285,0,width*2,.161,.182,cedar)
    row.box(timber,0,3.59,0,width*2+.82,.228,.35,oak)
  }
  frame.box(timber,0,3.725,0,width*2+.61,.194,2*depth+.91,cedar)
  hippedRoof(frame,width+.92,depth+.85,3.87,1.39,.39,.14)
}

function musicRoom(art){
  const {timber,stones}=art
  const viewing=new Frame(art,gallery.x,studyY,gallery.z,1,PI/2)
  pavilion(viewing,gallery.d,gallery.w)
  const room=new Frame(art,music.x,studyY,music.z,1,0)
  pavilion(room,music.w,music.d)
  for(let i=-2;i<=2;i++)screen(room.at(1.6*i,0,-2.04),1.59,3.29)
  screen(room.at(-3.94,0,.014,PI/2),3.91,3.29)
  for(const side of sides)screen(room.at(side*2.83,0,2.09),2.261,3.28)
  // A cypress table and seven silk strings against the edge of the pond.
  const table=room.at(.82,0,-.75)
  for(const side of sides)for(const k of sides)table.box(timber,1.17*side,.38,.325*k,.096,.76,.103,cedar)
  table.box(timber,0,.762,0,2.81,.095,.94,oak)
  table.box(timber,0,.861,0,1.82,.102,.347,ink)
  for(const x of [-.795,.731])table.box(timber,x,.935,0,.04,.061,.325,brass)
  for(let i=-3;i<=3;i++)table.box(timber,-.031,.974,i*.039,1.58,.006,.006,paper)
  const game=room.at(-2.48,0,0)
  for(const a of sides)for(const b of sides)game.box(timber,a*.43,.15,b*.43,.134,.32,.134,cedar)
  game.box(timber,0,.34,0,1.08,.155,1.08,cedar)
  game.box(timber,0,.526,0,1.37,.245,1.37,brass)
  for(let i=-9;i<=9;i++){
    const size=i%3?.006:.009
    game.box(timber,0,.657,i*.067,1.22,.005,size,ink)
    game.box(timber,i*.067,.657,0,size,.005,1.22,ink)
  }
  for(let i=0;i<24;i++){
    const x=.067*(Math.floor(i/4)-3),z=.067*(i%4-3+Math.floor(i/8))
    game.rod(stones,[[x,.659,z],[x,.674,z],[x,.687,z]],[.026,.03,.012],(i+Math.floor(i/4))%2?ink:snow,7)
  }
}

function courtyard(art){
  const {stones,trunks,rng}=art
  moonWindow(art)
  for(const [from,to,z,h] of gardenWalls){
    wall(new Frame(art,(from+to)*.5,courtY,z,1,0),to-from,h)
  }
  for(const side of sides){
    stones.box(-75,.073,-44.05+side*5.25,7.62,.75,.31,ashlar)
  }
  for(let i=0;i<48;i++){
    const a=i*2.4,r=1.26+.69*rng()
    const x=plumBase[0]+cos(a)*r*1.3,z=plumBase[1]+sin(a)*r
    const h=.12+.38*rng()
    rock(stones,rng,x,max(.038,gardenHeight(x,z)-.085),z,h*1.04,h*.84,h,granite,rng()>.38,6)
  }
  for(const [x,z,r,a] of [[-83.62,-55.1,1.48,1.93],[-87.55,-51.26,.83,5.51],
    [-67.51,-61.64,1.13,.352],[-53.13,-53.9,.87,2.1],[-78.1,-33.07,.84,-.46]]){
    leaningPine(art,x,gardenHeight(x,z),z,r,a,rng,true)
    trunks.push([x,z,.39*r])
  }
  musicRoom(art)
}

export function buildManor(group,shared){
  const art={rng:seed(27016),lamps:shared.lamps,trunks:shared.trunks}
  const names=['snow','stones','snowWalk','plaster','roof','timber','wick','trunk','drift','litter','grove']
  for(const name of names)art[name]=new Surface(name)
  snowBank(art)
  way(art)
  portal(art)
  courtyard(art)
  plumGrove(art,group)
  for(let i=1;i<art.stones.uv.length;i+=2)art.stones.uv[i]=0
  for(const name of names){
    const mesh=art[name].mesh(group)
    if(!mesh)continue
    mesh.userData.inlet=true
    mesh.userData.manor=true
    if(name==='drift')mesh.userData.boughs=true
  }
}
