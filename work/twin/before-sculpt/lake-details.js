import {Surface, seed, rgb, vec, tau} from './sculpt.js'
import {dike, laneX, laneWidth, pier, pierWidth} from './extension-ground.js'
import {islandBed} from './island-ground.js'
import {blossomTips} from './lake-cherry.js'
import {lakeExtension} from './lake-extension.js'
import {towerIsland} from './tower-island.js'
import {willow, peach} from './west-trees.js'
import {pleasureBoat, skiff} from './west-architecture.js'
import {moonLamps} from './lake-lights.js'

function willowBanks(art){
  // Alternate water-side and outer trees, leaving clear sight lines at the
  // crests. Rotate the natural lean of the willows out over the water.
  for(const side of [-1,1]){
    const stops=side<0?[-16.8,-19.6,-48.03,-47.5,-71.4,-75.7,-98.9]:
      [-16.2,-20,-43.6,-47.1,-70.8,-75.3,-99.1]
    stops.forEach((z,i)=>{
      const drooping=(i+(side>0?1:0))%2===0
      const facing=side*([0,3,4,6].includes(i)?-1:1)
      const x=laneX(z,side)+facing*Math.min(2.72,laneWidth(z,side)-.46)
      const scale=drooping?.93+.18*art.rng():1.17+.33*art.rng()
      const yaw=(facing>0?Math.PI:0)+1.17*(art.rng()-.5)
      const plant=drooping?willow:peach
      plant(art,x,dike(x,z)-.03,z,scale,yaw,i===0?2:1)
      art.trunks.push([x,z,scale*(drooping?.46:.23)])
    })
  }
}

function landing({timber,roof,snow,wick,lamps}){
  const rng=seed(9834)
  const oak=rgb(0x795548), cedar=rgb(0x49352e), brass=rgb(0xb49155)
  const frost=rgb(0xecedf6), light=rgb(0xffbe70)
  const {start,end,z,level}=pier
  const count=29
  const pitch=(end-start)/count
  for(let i=0;i<count;i++){
    const x=start+pitch*(i+.5)
    const width=pierWidth(x)
    const tone=oak.clone().multiplyScalar(.8+rng()*.41)
    timber.box(x,level-.087,z,pitch-.01,.171,2*width,tone)
    for(const side of [-1,1]){
      const cap=(.09+.25*rng())*(.69+.35*Math.sin(i*.6+side))
      snow.box(x,level-.014,z+side*(width-cap*.5),pitch+.004,.055+.035*rng(),cap,frost)
    }
  }
  for(const side of [-1,1]){
    timber.box((start+end)/2,level-.247,z+side*.77,end-start,.166,.16,cedar)
    for(const x of [-14.4,-12.53,-9.63]){
      const v=z+side*(pierWidth(x)-.14)
      timber.box(x,.4,v,.19,1.68,.19,cedar)
      timber.box(x,1.148,v,.215,.05,.215,brass)
      if(x< -10){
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

function stoneLanterns({stones,wick}){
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
    for(let i=0;i<5;i++){
      const angle=tau*i/5
      const p=(rad,h,a=angle)=>vec(x+rad*Math.sin(a),h,z+rad*Math.cos(a))
      const amber=rgb(0xffbd65)
      const center=wick.point(...p(.456,.739).toArray(),amber)
      const rim=[]
      for(let j=0;j<=14;j++){
        const t=j*tau/14
        const q=p(.448,.739+.103*Math.sin(t),angle+.234*Math.cos(t))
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
  blossomTips(group,art.pink)
  landing(art)
  pleasureBoat(art,3.38,.012,10.85,.603,-.31)
  skiff(art,-7,.015,-25,.92,-.69)
  pleasureBoat(art,7,.014,-69,.83,.62)
  skiff(art,-27,.018,-88,.8,.46)
  stoneLanterns(art)
  for(const name of names){
    const mesh=art[name].mesh(group)
    if(mesh)mesh.userData.inlet=true
  }
  return {expanded:true,gridRadius:166,inletLamps:art.lamps}
}
