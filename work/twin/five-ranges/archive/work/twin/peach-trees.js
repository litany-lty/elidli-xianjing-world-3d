import {CatmullRomCurve3} from 'three'
import {vec,seed,rgb,tau,rock} from './sculpt.js'
import {branchSnow} from './west-trees.js'
import {islandHeight,nearestPath} from './taohua-ground.js'

const {cos,sin,floor,max}=Math
const bark=rgb(0x50322a)
const spur=rgb(0x6c423a)
const basalt=rgb(0x534f4b)

// Orient the trunk and its upper fan independently. The ferry tree bends
// with the wind over the water, the valley tree rises over the trail.
function ancientPeach(art,sprays,x,z,sign,scale,lift,density){
  const rng=seed(floor(200*x))
  const y=islandHeight(x,z)
  const at=([u,h,v])=>vec(x+scale*v,y+scale*(h+lift*max(0,u-1)),z+sign*scale*u)

  function wood(knots){
    const line=new CatmullRomCurve3(knots.map(at),false,'catmullrom',.38)
    const detail=knots[0][3]>.39?4:2
    const path=line.getPoints(detail*(knots.length-1))
    const radii=path.map((p,i)=>{
      const j=floor(i/detail),t=i/detail-j
      return scale*(knots[j][3]*(1-t)+(knots[j+1]?.[3]??0)*t)
    })
    art.trunk.tube(path,radii,bark,detail===4?13:7)
    branchSnow(art.drift,path,radii,rng)
  }
  const main=[[0,-.48,0,.68],[-.25,.24,.04,.55],[-.24,.89,.19,.5],[.18,1.39,.12,.5],
    [.74,1.76,-.13,.436],[.98,2.22,-.14,.377],[1.57,2.61,.08,.315],
    [2.42,2.73,.06,.262],[3.21,3.04,.18,.217],[4.3,3.07,-.04,.178],
    [5.25,3.22,-.23,.144],[6.11,3.34,-.06,.112],[6.86,3.71,.09,.072],[7.52,3.68,.16,.026]]
  wood(main)
  wood([main[4].slice(0,3).concat(.283),[.16,2.43,.17,.25],[-.14,2.91,.32,.184],
    [-.07,3.49,.56,.141],[-.48,3.88,.66,.087],[-.92,4.32,.72,.034]])
  wood([[1.55,2.59,.06,.228],[2,3.25,.33,.172],[2.13,3.62,.38,.142],
    [2.86,4.02,.6,.106],[3.08,4.53,.52,.076],[3.82,4.83,.38,.017]])
  wood([[4.28,3.07,-.04,.111],[4.76,3.33,.3,.095],[5.01,3.82,.57,.069],
    [5.56,4.19,.46,.042],[5.8,4.26,.36,.012]])
  for(let j=0;j<7;j++){
    const a=j*tau/7
    const end=at([(1.14+.23*sin(a*4))*cos(a)-.21,0,1.03*sin(a)])
    end.y=islandHeight(end.x,end.z)-.17
    const knee=at([.62*cos(a)-.21,.15,.57*sin(a)])
    const heel=at([-.24+.17*cos(a),.47,.17*sin(a)+.1])
    art.trunk.tube([at(main[2]),heel,knee,end],[.167,.229,.124,.052].map(r=>r*scale),bark,7)
    if(nearestPath(end.x,end.z).distance>1.51){
      const size=.31+.53*rng()
      rock(art.stones,rng,end.x,end.y+.07,end.z,size,size*.72,size*.86,basalt,true,7)
    }
  }
  art.trunks.push([x,z,.71*scale])

  // Alternate short flowering spurs with bare twigs. The thin tips share
  // the same instanced blossom geometry as the rest of the orchard.
  function fan(start,angle,rise,reach){
    const v=(a,r,h)=>vec(sin(a)*r*scale,h*scale,sign*cos(a)*r*scale)
    const elbow=start.clone().add(v(angle+.31,reach*.36,rise*.52))
    const fork=elbow.clone().add(v(angle-.27,reach*.35,rise*.21))
    const tip=fork.clone().add(v(angle+.09,reach*.34,rise*.27))
    const path=[start,elbow,fork,tip]
    const sizes=[.096,.065,.046,.014].map(r=>r*scale)
    art.trunk.tube(path,sizes,bark,5)
    if(reach>1.3)branchSnow(art.drift,path,sizes,rng)
    for(let j=0;j<7;j++){
      const a=angle+(j%2?-1:1)*(.36+1.45*rng())
      const foot=path[j<2?1:j<4?2:3]
      const len=.46+.52*rng()
      const mid=foot.clone().add(v(a,len*.59,.42*rng()-.1))
      const end=mid.clone().add(v(a-.44,len*.5,.13+.41*rng()))
      art.trunk.tube([foot,mid,end],[.032,.016,.003],spur,3)
      for(let k=0;k<4;k++){
        const point=mid.clone().lerp(end,k/3)
        if(k===1||k===3){
          point.add(v(a+1.71,.235+.21*rng(),.21*rng()))
          art.trunk.tube([k===1?mid:end,point],[.012,.003],spur,3)
        }
        if(rng()<density)sprays.push({point,size:(.38+.39*rng())*scale})
      }
    }
  }
  for(const [u,h,v] of [[-.15,2.95,.34],[-.47,3.87,.66],[-.92,4.32,.72],
    [2.16,3.66,.42],[2.92,4.06,.56],[3.82,4.83,.38],[5,3.81,.57],
    [5.8,4.26,.36],[5.22,3.22,-.22],[6.1,3.35,-.06],[6.84,3.7,.09],[7.51,3.68,.16]]){
    const a=u<1?2.63:.8*rng()-.4
    fan(at([u,h,v]),a+1.18,.53+rng()*.94,1.18+.76*rng())
    fan(at([u,h,v]),a-.75,.27+rng()*.76,.76+.93*rng())
  }
  // Small pendulous shoots carry scattered blossom below the main arch.
  for(const index of [6,8,9,10,12]){
    const base=at(main[index])
    const dir=index%2===0?1:-1
    const curve=vec(-.51,.18,sign*dir*.36).multiplyScalar(scale).add(base)
    const end=vec(-.95,-.27,sign*dir*1.06).multiplyScalar(scale).add(base)
    art.trunk.tube([base,curve,end],[.046,.032,.009],spur,5)
    for(let i=0;i<4;i++){
      const bud=curve.clone().lerp(end,i/3)
      const tip=bud.clone().add(vec(-.42*rng(),.41*rng()-.19,sign*(.51*rng()-.21)))
      art.trunk.tube([bud,tip],[.011,.003],spur,3)
      sprays.push({point:tip,size:.54+.37*rng()})
    }
  }
}

export function archingPeaches(art){
  const sprays=[]
  ancientPeach(art,sprays,59.4,-40.1,-1,1.08,.011,.47)
  ancientPeach(art,sprays,85,-15.1,1,1.13,.11,.78)
  ancientPeach(art,sprays,95,-8.2,-1,.815,.094,.48)
  return sprays
}
