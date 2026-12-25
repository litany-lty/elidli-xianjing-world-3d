import {CatmullRomCurve3} from 'three'
import {Surface,vec,rgb,seed,tau} from './sculpt.js'
import {branchSnow} from './west-trees.js'
import {blossomTips} from './lake-cherry.js'
import {gardenHeight,plumBase,wayY,pathZ} from './mei-ground.js'

const {cos,sin,PI,max}=Math
const bark=rgb(0x443430)
const petal=rgb(0xb62330)

export function plumGrove(art,group){
  const rng=seed(701232)
  const sprays=[]
  const {trunk,drift,litter,trunks}=art
  function wood(path,widths){
    const heavy=widths[0]>.105
    if(heavy){
      // Smooth large forks while retaining the sharp change of direction
      // at each knot. Snow and bark use the same interpolated spine.
      const curve=new CatmullRomCurve3(path,false,'catmullrom',.41)
      const count=widths[0]>.2?6:2
      path=curve.getPoints(count*(path.length-1))
      widths=path.map((p,i)=>{
        const j=Math.floor(i/count),f=i/count-j
        return widths[j]*(1-f)+(widths[j+1]??0)*f
      })
    }
    trunk.tube(path,widths,bark,heavy?12:5)
    if(widths[0]>.068)branchSnow(drift,path,widths.map(r=>r*.93),rng)
  }
  // The branch tips turn upwards in short alternate spurts. Leave the
  // inner forks bare so that the silhouette reads against white plaster.
  function spraysAt(root,angle,reach,scale,abundance,hero){
    const v=(a,r,h)=>vec(cos(a)*r,h,sin(a)*r).multiplyScalar(scale)
    const elbow=root.clone().add(v(angle,.38*reach,.14))
    const knee=elbow.clone().add(v(angle-.41,.27*reach,.22+.45*rng()))
    const tip=knee.clone().add(v(angle+.27,.4*reach,.17+.49*rng()))
    wood([root,elbow,knee,tip],[.094,.068,.044,.014].map(r=>r*scale))
    const n=hero?10:5
    for(let j=0;j<n;j++){
      const a=angle+(j%2?1:-1)*(.13+1.51*rng())
      const r=.4+.67*rng()
      const start=j<2?elbow:j<4?knee:tip
      const mid=start.clone().add(v(a,r*.58,.12+.29*rng()))
      const end=mid.clone().add(v(a-.34,r*.59,.16+.5*rng()))
      trunk.tube([start,mid,end],[.03*scale,.016*scale,.004],bark,3)
      for(let k=0;k<(hero?6:3);k++){
        const point=mid.clone().lerp(end,k/5)
        if(k===1 || k>=3){
          point.add(v(a+(k%2?1:-1),.17+.26*rng(),.08+.21*rng()))
          trunk.tube([k===1?mid:end,point],[.013,.003],bark,3)
        }
        if(rng()<abundance)sprays.push({point,size:(.32+.32*rng())*scale})
      }
    }
  }
  // The ancient tree reaches across the pond in two arcs. Design the
  // silhouette from the gallery, with the lower elbow inside the moon.
  const [x,z]=plumBase
  const at=(u,h,v)=>vec(x+v-.66*max(0,h)/3,gardenHeight(x,z)+h*.715,z-u)
  function oldBranch(knots){
    const path=knots.map(([u,h,v])=>at(u,h,v))
    wood(path,knots.map(q=>q[3]))
    return path
  }
  const high=oldBranch([[0,-.34,0,.51],[.21,.24,.13,.46],[.83,.71,.1,.36],
    [.66,1.26,-.12,.32],[.43,1.48,-.18,.294],[.76,1.78,-.19,.253],
    [1.45,1.93,-.13,.242],[1.93,2.49,.14,.211],[1.73,2.88,.07,.196],
    [2.28,3.13,0,.18],[2.44,3.79,-.1,.123],[2.9,4.14,-.34,.06]])
  const low=oldBranch([[.1,.22,.11,.31],[.98,.23,.04,.242],[1.77,.37,-.25,.201],
    [2.51,.29,-.28,.145],[3.07,.56,-.26,.147],[3.53,1.17,-.24,.119],
    [3.96,1.21,-.22,.088],[4.98,.98,-.03,.076],[5.61,1.05,.16,.059],[6.09,1.47,.07,.027]])
  const left=oldBranch([[.72,1.61,-.18,.161],[-.47,1.67,.04,.135],[-.89,1.52,.12,.118],
    [-1.25,1.71,.09,.092],[-1.96,1.77,.16,.067],[-2.37,2.23,.34,.03]])
  for(const [bough,node,turn,length] of [
    [high,7,2.21,1.49],[high,8,-.67,1.72],[high,9,1.74,1.3],[high,9,-2.08,1.38],
    [high,10,-1.42,1.58],[high,10,1.19,1.68],[high,11,2.86,1.62],[high,11,-.78,1.51],
    [high,11,-2.31,1.69],[low,6,-.84,1.11],[low,8,-2.67,.89],[low,9,-1.58,.83],
    [low,9,.11,1.14],[left,2,.46,1.05],[left,4,1.84,.94],[left,5,2.16,1.17],[left,5,.79,1.29]
  ])spraysAt(bough[node],turn,length,.81,.85,true)
  trunks.push([x,z,.53])

  function tree(cx,cz,scale,angle,colour,hero=false,heightScale=1){
    const y=gardenHeight(cx,cz)
    const pos=(dx,h,dz)=>vec(cx+(dx*cos(angle)-dz*sin(angle))*scale,y+h*scale*heightScale,
      cz+(dz*cos(angle)+dx*sin(angle))*scale)
    const bend=1.07*rng()-.52
    const stem=[[0,-.24,0],[.13,.66,-.05],[-.22,1.38,bend],[-.09,1.78,bend+.12],
      [.39,2.12,bend],[.83,2.76,.04],[.54,3.37,.09],[1.02,3.79,.32]].map(p=>pos(...p))
    wood(stem,[.36,.33,.271,.235,.187,.166,.101,.052].map(r=>r*scale))
    trunks.push([cx,cz,.36*scale])
    for(let j=0;j<(hero?10:6);j++){
      const a=angle+j*2.39+.46*rng()
      const rise=(j<3?.16:.53)+rng()*.77
      const len=(1.25+1.01*rng())*scale
      const node=stem[3+j%5]
      const knee=node.clone().add(vec(cos(a+.31)*len*.49,.4*rise*scale,sin(a+.31)*len*.49))
      const tip=node.clone().add(vec(cos(a)*len,rise*scale,sin(a)*len))
      wood([node,knee,tip],[.145*scale,.096*scale,.058*scale])
      spraysAt(tip,a,.84+rng()*.98,scale,colour,hero)
      if(hero)spraysAt(knee,a+1.04,1.12,scale,colour,false)
    }
  }
  for(const specimen of [
    [-56.4,-45.36,1.23,1.51,.09,true,1.31],[-62.22,-37.39,.89,.21,.65],
    [-48.68,-47.98,.97,1.34,.27],[-46.33,-40.02,1.01,2.49,.14],
    [-42.87,-51.39,.81,-.13,.08],[-53.1,-48.31,.75,.51,.51],
    [-58.47,-55.6,1.21,1.34,.43],[-62.8,-58.67,.95,.3,.22],
    [-67.4,-57.97,.68,2.17,.31],[-80.6,-36.14,1.05,3.61,.15],
    [-74.31,-31.95,.83,.91,.26],[-64.33,-40.47,.87,3.9,.41,true],
    [-65.26,-49.72,.67,2.87,.31],[-82.61,-54.58,.89,.86,.21]
  ])tree(...specimen)
  blossomTips(group,new Surface('pink'),sprays,rgb(0xf95956))
  for(let i=0;i<330;i++){
    const pool=i<195
    const x=pool?-74.7+(rng()-.5)*5.24:-52-rng()*11.71
    const z=pool?-42.97+(rng()-.5)*4.66:pathZ(x)+1.54*sin(i*2.2)+.41*rng()
    const y=pool?max(.015,gardenHeight(x,z)+.032):max(wayY(x),gardenHeight(x,z))+.028
    const r=.018+.047*rng()
    const angle=tau*rng()
    const tip=(a,lift)=>[x+r*cos(angle+a),y+lift,z+r*sin(angle+a)]
    litter.face([tip(0,.001),tip(PI*.42,.006),tip(PI,.01),tip(PI*1.67,.007)],petal)
  }
}
