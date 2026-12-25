import {CatmullRomCurve3} from 'three'
import {Surface, seed, rgb, vec, tau} from './sculpt.js'
import {laneX, pier, pierWidth, bankSnow} from './extension-ground.js'
import {blossomTips} from './lake-cherry.js'
import {lakeExtension} from './lake-extension.js'
import {winterGarden} from './snow-garden.js'
import {buildTaohua} from './taohua.js'
import {buildManor} from './meizhuang.js'
import {buildReaches} from './snow-reaches.js'
import {snowBoats} from './snow-boats.js'
import {towerIsland} from './tower-island.js'
import {willow, peach} from './west-trees.js'
import {lanternScale, moonLamps} from './lake-lights.js'

// Clusters turn away from the road. The old peach at the bend has two
// younger stems behind it, with an open view between the two headlands.
function headlandTrees(art){
  function stand(plant,side,trees){
    for(const [z,offset,scale,yaw,detail] of trees){
      const x=laneX(z,side)+offset
      plant(art,x,bankSnow(x,z)-.11,z,scale,yaw,detail)
      art.trunks.push([x,z,scale*(plant===willow?.46:.29)])
    }
  }
  stand(peach,-1,[
    [-19.85,-6.83,1.18,.2,1], [-23.57,-5.76,1.31,-.42,0],
    [-26.61,4.28,1.02,3.08,1],
    [-55.37,-4.83,1.46,1.06,1], [-58.7,-7.34,1.22,-.18,0],
    [-60.87,-4.23,.84,-.83,0], [-53.2,5.16,.89,3.64,0],
    [-78.58,5.22,1.21,2.68,1], [-80.83,4.52,.78,3.75,0]
  ])
  stand(willow,1,[
    [-19.86,-4.84,.92,.91,1], [-17.65,4.71,.76,3.28,1]
  ])
}

// A wind-trained cherry on the eastern abutment reaches over the lake.
// The fans share the grove's three-dimensional flower cups and wind phase.
function overlookCherry({trunk,trunks}){
  const z=-14.6
  const x=laneX(z,1)+2.25
  const rng=seed(94714)
  const sprays=[]
  const bark=rgb(0x574336)
  const base=bankSnow(x,z)-.13
  trunks.push([x,z,.52])
  const stem=[
    [x,base-.28,z,.61],[x+.16,base+.55,z-.24,.5],[x-.42,2.55,z-.54,.43],
    [x-.26,3.84,z+.09,.365],[x-.56,5.37,z+.21,.31],[x-1.13,6.64,z-.53,.26],
    [x-1.74,8.27,z+.36,.21],[15.4,9.16,-13.17,.18],[14.46,10.57,-13.38,.146],
    [13.14,11.37,-13.62,.102],[11.57,11.65,-13.34,.07],
    [10.74,11.54,-13.12,.042],[9.38,11.88,-12.77,.009]
  ]
  const limb=stem.map(([a,b,c])=>vec(a,b,c))
  const curve=new CatmullRomCurve3(limb,false,'catmullrom',.46)
  const trunkLine=curve.getPoints(4*(stem.length-1))
  const radii=trunkLine.map((_,i)=>{
    const k=Math.min(stem.length-2,Math.floor(i/4))
    return stem[k][3]+(stem[k+1][3]-stem[k][3])*(i/4-k)
  })
  trunk.tube(trunkLine,radii,bark,14,true)
  for(let i=0;i<7;i++){
    const a=i*tau/7
    const root=(r,h)=>vec(x+r*Math.cos(a),base+h,z+r*Math.sin(a))
    trunk.tube([limb[2],root(.56,.57),root(1.05,.16),root(1.38,-.16)],
      [.19,.24,.13,.019],bark,6)
  }
  // Keep the ends short on the lake side to leave the winter sun clear.
  function branch(root,end,radius,span=1){
    const elbow=root.clone().lerp(end,.36).add(vec(.21,.3,.43))
    const bend=root.clone().lerp(end,.74).add(vec(-.15,-.22,.29))
    const path=[root,elbow,bend,end]
    trunk.tube(path,[radius,radius*.83,radius*.47,.017],bark,7,true)
    for(let j=0;j<7;j++){
      const phase=j*.316
      const i=Math.min(1,Math.floor(phase))
      const start=path[i+1].clone().lerp(path[i+2],phase-i)
      const a=j*2.4+.51*rng(), r=span*(.34+1.06*rng())
      const p=start.clone().add(vec(r*Math.sin(a),span*(1.26*rng()-.67),r*Math.cos(a)))
      const knee=start.clone().lerp(p,.45).add(vec(.05,.25,-.12))
      trunk.tube([start,knee,p],[.042,.026,.009],bark,5)
      for(let k=0;k<4;k++){
        const tip=knee.clone().lerp(p,k/3)
        const bud=tip.clone().add(vec(.67*rng()-.33,.56*rng()-.39,.68*rng()-.34))
        trunk.tube([tip,bud],[.014,.004],bark,4)
        sprays.push({point:bud,size:.41+.37*rng()})
      }
    }
  }
  branch(limb[3],vec(x+2.31,7.67,z-2),.19)
  branch(limb[5],vec(x+.53,10.68,z-3.79),.17)
  branch(limb[6],vec(15.6,10.11,-9.74),.12)
  branch(limb[7],vec(14.51,12.87,-15.32),.11)
  branch(limb[8],vec(12.16,9.93,-13.58),.085)
  branch(limb[9],vec(11.94,11.35,-10.6),.066)
  branch(limb[10],vec(10.08,12.87,-14.13),.054)
  branch(limb[11],vec(9.55,11.13,-11.6),.036)
  branch(limb[2],vec(x-1.18,4.82,z-2.73),.144,.69)
  branch(limb[3],vec(x+1.02,5.94,z+1.94),.117,.66)
  branch(limb[4],vec(x-2.06,6.11,z-.95),.105,.58)
  branch(limb[5],vec(x+.67,8.35,z+1.43),.112,.74)
  // A short fork catches the light at the upper edge of the bridge view.
  branch(limb[10],vec(8.36,11.26,-14.48),.055,.81)
  branch(limb[11],vec(8.73,10.49,-13.95),.038,.71)
  return sprays
}

function landing({timber,snow,drift}){
  const rng=seed(9834)
  const oak=rgb(0x9d8070), cedar=rgb(0x49352e), brass=rgb(0xb49155)
  const frost=rgb(0xecedf6)
  const {start,end,z,level}=pier
  const count=29
  const pitch=(end-start)/count
  timber.box((start+end)*.5,level-.148,z,end-start,.083,2.13,cedar)
  for(let i=0;i<count;i++){
    const x=start+pitch*(i+.5)
    const width=pierWidth(x)
    const tone=oak.clone().multiplyScalar(.79+rng()*.4)
    const deck=level-.003+rng()*.008
    timber.box(x,deck-.084,z,pitch-.011,.168,2*width,tone)
    for(const side of [-1,1]){
      // Thin snow hangs over the planks, with intermittent stretches
      // of bare wood where feet have brushed against the outer edge.
      const cap=.38+.17*Math.sin(i*.48+side)+.077*Math.cos(1.32*i-side)
      for(let j=0;j<=4;j++){
        const px=x+pitch*(j/4-.5)
        const driftWidth=cap+.11*(rng()-.5)
        const height=.091+.053*Math.sin(2.47*px+side*2)+.023*(rng()-.5)
        for(const u of [-.14,0,.34,.72,1]){
          const depth=height*(1-u*u)-.009-(u<0?.082:0)
          const p=drift.point(px,deck+depth,z+side*(width-u*driftWidth),frost,depth,.016)
          if(j && u>-.14){
            if(side>0)drift.quad(p-6,p-1,p,p-5)
            else drift.quad(p-6,p-5,p,p-1)
          }
        }
      }
    }
  }
  for(const side of [-1,1]){
    timber.box((start+end)/2,level-.247,z+side*.77,end-start,.166,.16,cedar)
    for(const x of [start+1.34,start+3.42,-12.53,end-.25]){
      const v=z+side*(pierWidth(x)-.14)
      timber.box(x,.4,v,.19,1.68,.19,cedar)
      timber.box(x,1.148,v,.215,.05,.215,brass)
      const cap=.021+.022*rng()
      snow.tube([vec(x,1.228,v),vec(x,1.247,v),vec(x+.011,1.25+cap,v-.015)],
        [.123,.127,.068],frost,9)
      snow.face([[x-.061,1.25+cap,v-.082],[x-.061,1.25+cap,v+.052],
        [x+.077,1.25+cap,v+.052],[x+.077,1.25+cap,v-.082]],frost)
    }
  }
}

function stoneLanterns({stones,wick,snow}){
  const base=rgb(0x848489),lip=rgb(0x9f9d98),finial=rgb(0x676465)
  const scale=value=>value*lanternScale
  for(const [x,,z] of moonLamps){
    function course(surface,heights,radii,tone,sides){
      surface.tube(heights.map(h=>vec(x,scale(h),z)),radii.map(scale),tone,sides)
    }
    course(stones,[-.15,.17,.23,.29,.36,.42,.48],[.5,.5,.53,.47,.32,.34,.39],base,18)
    course(stones,[.46,.57,.72,.86,.99,1.06,1.15],[.38,.422,.438,.419,.348,.29,.47],base,20)
    course(stones,[1.14,1.19,1.25,1.31],[.47,.549,.526,.423],lip,20)
    course(stones,[1.3,1.36,1.51,1.56,1.63,1.74,1.93],[.442,.37,.134,.136,.195,.148,.024],finial,18)
    course(snow,[1.256,1.316,1.385,1.51],[.499,.485,.37,.156],rgb(0xe4ebf6),18)
    course(stones,[.501,.528,.546],[.389,.427,.393],lip,18)
    course(stones,[.937,.972,1.016],[.37,.393,.324],lip,18)
    for(let i=0;i<6;i++){
      const angle=tau*i/6
      const p=(rad,h,a=angle)=>vec(x+scale(rad)*Math.sin(a),scale(h),z+scale(rad)*Math.cos(a))
      const amber=rgb(0xffbd65)
      const center=wick.point(...p(.456,.739).toArray(),amber)
      const rim=[]
      for(let j=0;j<=14;j++){
        const t=j*tau/14
        const q=p(.448,.739+.127*Math.sin(t),angle+.253*Math.cos(t))
        rim.push(q)
        const k=wick.point(...q.toArray(),amber)
        if(j)wick.indices.push(center,k-1,k)
      }
      stones.tube(rim,rim.map(()=>scale(.027)),lip,5)
    }
  }
}

// Keep the original bank and tree buffers in their own quantisation boxes.
// New stonework uses the same world-space stone, snow and bark materials.
export function expandLake(group,main,settled){
  const names=['snow','snowWalk','litter','stones','causeStone','eastStone','trunk','leaf','pink',
    'meadow','grove','timber','roof','plaster','wick','sakura']
  const art={rng:seed(82552),lamps:[],trunks:main.trunks,drift:settled}
  for(const name of names)art[name]=new Surface(name.endsWith('Stone')?'stones':name)
  lakeExtension(art)
  art.rng=seed(1568)
  headlandTrees(art)
  art.rng=seed(20818)
  towerIsland(art)
  blossomTips(group,art.pink,overlookCherry(art))
  landing(art)
  stoneLanterns(art)
  snowBoats(art)
  winterGarden(art)
  for(const name of [...names,'drift']){
    const mesh=art[name].mesh(group)
    if(mesh)mesh.userData.inlet=true
  }
  buildTaohua(group,art)
  buildManor(group,art)
  buildReaches(group,art)
  return {expanded:true,taohua:true,manor:true,reaches:true,inletLamps:art.lamps}
}
