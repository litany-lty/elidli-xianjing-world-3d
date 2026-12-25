import {CatmullRomCurve3} from 'three'
import {Surface, seed, rgb, vec, tau} from './sculpt.js'
import {laneX, laneWidth, pier, pierWidth} from './extension-ground.js'
import {blossomTips} from './lake-cherry.js'
import {bankSnow, lakeExtension} from './lake-extension.js'
import {towerIsland} from './tower-island.js'
import {willow, peach} from './west-trees.js'
import {lanternScale, moonLamps} from './lake-lights.js'

// Scale, lean and setbacks follow the two different spits of land.
// Keep the lane clear through the gate, first landing and stone arches.
function willowBanks(art){
  const groups=[
    // side, station, signed distance from path towards lake, size, turn, species
    [-1,-25.7,-3.9,.86,3.57,willow],
    [-1,-53.9,-5.3,1.27,2.31,peach],
    [-1,-79.5,-3.45,.74,2.81,willow],
    [1,-24.8,-2.73,.91,.28,willow],
    [1,-48.7,-3.88,.97,1.12,peach],
    [1,-76.7,-4.29,.68,-.26,willow]
  ]
  for(const [side,z,setback,scale,yaw,plant] of groups){
    const facing=-side*Math.sign(setback)
    const radius=Math.min(Math.abs(setback),laneWidth(z,side,facing)-.54)
    const x=laneX(z,side)+facing*radius
    plant(art,x,bankSnow(x,z)-.09,z,scale,yaw,1)
    art.trunks.push([x,z,scale*(plant===willow?.46:.23)])
  }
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
  return sprays
}

function landing({timber,snow}){
  const rng=seed(9834)
  const oak=rgb(0x795548), cedar=rgb(0x49352e), brass=rgb(0xb49155)
  const frost=rgb(0xecedf6)
  const {start,end,z,level}=pier
  const count=29
  const pitch=(end-start)/count
  timber.box((start+end)*.5,level-.148,z,end-start,.083,2.13,cedar)
  for(let i=0;i<count;i++){
    const x=start+pitch*(i+.5)
    const width=pierWidth(x)
    const tone=oak.clone().multiplyScalar(.8+rng()*.41)
    timber.box(x,level-.087,z,pitch-.018,.171,2*width,tone)
    for(const side of [-1,1]){
      const cap=(.09+.25*rng())*(.69+.35*Math.sin(i*.6+side))
      snow.box(x,level-.014,z+side*(width-cap*.5),pitch+.004,.055+.035*rng(),cap,frost)
    }
  }
  for(const side of [-1,1]){
    timber.box((start+end)/2,level-.247,z+side*.77,end-start,.166,.16,cedar)
    for(const x of [start+1.34,start+3.42,-12.53,end-.25]){
      const v=z+side*(pierWidth(x)-.14)
      timber.box(x,.4,v,.19,1.68,.19,cedar)
      timber.box(x,1.148,v,.215,.05,.215,brass)
      snow.box(x,1.253,v,.214,.049,.208,frost)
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
export function expandLake(group,main){
  const names=['snow','snowWalk','litter','stones','causeStone','trunk','leaf','pink',
    'meadow','grove','timber','roof','plaster','wick']
  const art={rng:seed(82552),lamps:[],trunks:main.trunks}
  for(const name of names)art[name]=new Surface(name==='causeStone'?'stones':name)
  lakeExtension(art)
  art.rng=seed(1568)
  willowBanks(art)
  art.rng=seed(20818)
  towerIsland(art)
  blossomTips(group,art.pink,overlookCherry(art))
  landing(art)
  stoneLanterns(art)
  for(const name of names){
    const mesh=art[name].mesh(group)
    if(mesh)mesh.userData.inlet=true
  }
  return {expanded:true,gridRadius:166,inletLamps:art.lamps}
}
