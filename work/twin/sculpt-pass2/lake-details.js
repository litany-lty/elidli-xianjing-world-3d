import {Surface, seed, rgb, vec, tau} from './sculpt.js'
import {dike, laneX, laneWidth, pier, pierWidth} from './extension-ground.js'
import {islandBed} from './island-ground.js'
import {blossomTips} from './lake-cherry.js'
import {lakeExtension} from './lake-extension.js'
import {towerIsland} from './tower-island.js'
import {willow, peach} from './west-trees.js'
import {pleasureBoat, skiff} from './west-architecture.js'
import {moonLamps} from './lake-lights.js'

// Scale, lean and setbacks follow the two different spits of land.
// Keep the lane clear through the gate, first landing and stone arches.
function willowBanks(art){
  const groups=[
    // side, station, signed distance from path towards lake, size, turn, species
    [-1,-14.65,3.1,1.62,2.84,peach],
    [-1,-25.7,-3.9,1.07,3.57,willow], [-1,-26.6,3.4,1.11,3.82,peach],
    [-1,-51.5,2.76,1.8,3.43,peach], [-1,-54.6,5.37,1.49,3,peach],
    [-1,-50.7,-2.94,1.43,2.31,peach], [-1,-77.3,4.24,1.67,3.18,peach],
    [-1,-79.5,-2.75,1.26,2.81,peach], [-1,-100.8,2.62,1.07,3.3,willow],
    [1,-18.2,-3.25,1.78,.74,peach], [1,-24.3,2.89,.98,-.17,willow],
    [1,-26.25,-2.67,1.81,2.56,peach], [1,-28.2,2.41,.78,.45,willow],
    [1,-46.9,-3.2,1.37,1.12,peach], [1,-49.2,7.83,1.28,.22,willow],
    [1,-51.2,4.54,2.06,-.66,peach], [1,-54.2,3.31,1.65,1.17,peach],
    [1,-74.4,5.13,1.17,-.26,willow], [1,-77.1,2.78,1.69,.79,peach],
    [1,-100.7,2.56,1.45,-.11,peach]
  ]
  for(const [side,z,setback,scale,yaw,plant] of groups){
    const facing=-side*Math.sign(setback)
    const radius=Math.min(Math.abs(setback),laneWidth(z,side,facing)-.54)
    const x=laneX(z,side)+facing*radius
    plant(art,x,dike(x,z)-.09,z,scale,yaw,z< -72?0:1)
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
  const base=dike(x,z)-.13
  trunks.push([x,z,.66])
  const stem=[
    [x,base-.28,z,.83],[x+.16,base+.55,z,.68],[x-.34,2.55,z-.23,.54],
    [x+.12,4.34,z+.19,.56],[x-.38,5.37,z+.29,.48],[x-.17,6.87,z-.18,.39],
    [x-1.23,8.27,z+.48,.37],[16.4,9.16,-13.17,.33],[14.46,10.57,-13.38,.28],
    [13.14,11.37,-13.62,.26],[11.57,11.65,-13.34,.19],
    [10.26,12.34,-13.12,.14],[8.53,12.18,-12.77,.097],[6.47,11.56,-12.46,.014]
  ]
  const limb=stem.map(([a,b,c])=>vec(a,b,c))
  trunk.tube(limb,stem.map(p=>p[3]),bark,10,true)
  for(let i=0;i<7;i++){
    const a=i*tau/7
    const root=(r,h)=>vec(x+r*Math.cos(a),base+h,z+r*Math.sin(a))
    trunk.tube([limb[2],root(.56,.57),root(1.05,.16),root(1.38,-.16)],
      [.19,.24,.13,.019],bark,6)
  }
  // Offset the forks in depth to let individual silhouettes slide apart
  // when crossing the bridge. The lowest cluster hangs below the sun.
  function branch(root,end,radius){
    const elbow=root.clone().lerp(end,.36).add(vec(.21,.3,.43))
    const bend=root.clone().lerp(end,.74).add(vec(-.15,-.22,.29))
    const path=[root,elbow,bend,end]
    trunk.tube(path,[radius,radius*.83,radius*.47,.017],bark,7,true)
    for(let j=0;j<10;j++){
      const phase=j*.212
      const i=Math.min(1,Math.floor(phase))
      const start=path[i+1].clone().lerp(path[i+2],phase-i)
      const a=j*2.4+.51*rng(), r=.73+1.55*rng()
      const p=start.clone().add(vec(r*Math.sin(a),1.87*rng()-1.04,r*Math.cos(a)))
      const knee=start.clone().lerp(p,.45).add(vec(.05,.25,-.12))
      trunk.tube([start,knee,p],[.042,.026,.009],bark,5)
      for(let k=0;k<5;k++){
        const tip=knee.clone().lerp(p,k*.24)
        const bud=tip.clone().add(vec(rng()-.52,.67*rng()-.51,rng()-.5))
        trunk.tube([tip,bud],[.014,.004],bark,4)
        sprays.push({point:bud,size:.5+.52*rng()})
      }
    }
  }
  branch(limb[2],vec(x+2.18,5.74,z-2.15),.31)
  branch(limb[3],vec(x+3.35,7.67,z-2),.27)
  branch(limb[4],vec(x+2.95,8.37,z+.74),.27)
  branch(limb[5],vec(x+.53,11.3,z-3.79),.29)
  branch(limb[5],vec(x+2.73,10.91,z+2.26),.17)
  branch(limb[6],vec(15.6,10.11,-8.74),.23)
  branch(limb[7],vec(14.51,13.87,-17.32),.19)
  branch(limb[8],vec(11.4,9.39,-13.58),.15)
  branch(limb[9],vec(11.94,11.35,-10.6),.13)
  branch(limb[10],vec(10.08,13.87,-16.13),.14)
  branch(limb[11],vec(8.55,12.11,-11.6),.097)
  branch(limb[12],vec(5.33,11.47,-13.17),.061)
  branch(limb[13],vec(4.71,11.21,-13.24),.032)
  return sprays
}

function landing({timber,roof,snow,wick,lamps}){
  const rng=seed(9834)
  const oak=rgb(0x795548), cedar=rgb(0x49352e), brass=rgb(0xb49155)
  const frost=rgb(0xecedf6), light=rgb(0xffbe70)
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
      if(x<end-.5){
        snow.box(x,1.253,v,.214,.049,.208,frost)
        continue
      }
      timber.box(x,1.247,v,.32,.065,.32,cedar)
      wick.box(x,1.402,v,.174,.25,.174,light)
      for(const u of [-.102,.102])for(const w of [-.102,.102]){
        timber.box(x+u,1.406,v+w,.03,.263,.03,cedar)
      }
      roof.box(x,1.555,v,.367,.069,.367,cedar)
      snow.box(x,1.6,v,.33,.045,.34,frost)
      lamps.push([x,1.4,v])
    }
  }
}

function stoneLanterns({stones,wick,snow}){
  const base=rgb(0x797772),lip=rgb(0x949285),finial=rgb(0x565251)
  for(const [x,,z] of moonLamps){
    const point=h=>vec(x,h,z)
    stones.tube([-.15,.17,.23,.29,.36,.42,.48].map(point),
      [.5,.5,.53,.47,.32,.34,.39],base,18)
    stones.tube([.46,.57,.72,.86,.99,1.06,1.15].map(point),
      [.38,.422,.438,.419,.348,.29,.47],base,20)
    stones.tube([1.14,1.19,1.25,1.31].map(point),[.47,.549,.526,.423],lip,20)
    stones.tube([1.3,1.36,1.51,1.56,1.63,1.74,1.93].map(point),
      [.442,.37,.134,.136,.195,.148,.024],finial,18)
    snow.tube([1.256,1.316,1.385,1.51].map(point),[.499,.485,.37,.156],rgb(0xe4ebf6),18)
    stones.tube([.501,.528,.546].map(point),[.389,.427,.393],lip,18)
    stones.tube([.937,.972,1.016].map(point),[.37,.393,.324],lip,18)
    for(let i=0;i<6;i++){
      const angle=tau*i/6
      const p=(rad,h,a=angle)=>vec(x+rad*Math.sin(a),h,z+rad*Math.cos(a))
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
      stones.tube(rim,rim.map(()=>.027),lip,5)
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
  for(const [x,z,size,yaw] of [[-15,-109,1.52,.4],[-9,-112,1.83,2.71],[-4,-114,1.41,-.92],
      [15.5,-112,1.6,2.34],[11,-106,1.38,2.61],[21,-126,1.31,.58]]){
    peach(art,x,islandBed(x,z)-.04,z,size,yaw,1)
    art.trunks.push([x,z,.23*size])
  }
  blossomTips(group,art.pink,overlookCherry(art))
  landing(art)
  pleasureBoat(art,3.38,.012,10.85,.603,-.31)
  skiff(art,16.6,.015,-69,.78,.39)
  pleasureBoat(art,-4.32,.014,-38,.696,.63)
  skiff(art,-27,.018,-88,.8,.46)
  stoneLanterns(art)
  for(const name of names){
    const mesh=art[name].mesh(group)
    if(mesh)mesh.userData.inlet=true
  }
  return {expanded:true,gridRadius:166,inletLamps:art.lamps}
}
