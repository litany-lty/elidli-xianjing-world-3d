import {Surface,rgb,vec,seed,tau,pavilion} from './sculpt.js'
import {station,top,stepAt} from './summit-ground.js'
import {summitPath} from './huangshan-art.js'

const {abs,sin,cos,max,min,sign,pow}=Math
const forward=vec(-sin(.23),0,-cos(.23))
const right=vec(cos(.23),0,-sin(.23))

// The crest is laid out in the view of the overlook, at independently chosen
// depths. All of the geometry, including the far ridges, is in world space.
function landmark(u,v,d){
  const t=(470.5-v)*.80805/941
  const distance=d/(cos(.155)+sin(.155)*t)
  const h=10.25+distance*(cos(.155)*t-sin(.155))
  return vec(0,h,17).addScaledVector(forward,d).addScaledVector(right,(u-836)*distance*.80805/941)
}

function mountainRange(peaks,trees,wood){
  const rng=seed(318627)
  const fissures=seed(71625)
  const forest=seed(3064)
  const strata=seed(39627)
  const random=()=>rng()-.5
  const tint=(value,amount)=>rgb(value).multiplyScalar(amount)
  function pine(p,size){
    const card=trees[Number(rng()<.28)]
    const yaw=random()*1.46
    const color=tint(0xc6c9ae,.66+rng()*.52)
    if(forest()<.41)return
    const center=p.clone()
    center.y+=.178*size
    if(size>.54){
      const trunk=vec(p.x,p.y-.21*size,p.z)
      const top=vec(p.x,p.y+.38*size,p.z)
      wood.tube([trunk,top],[.054*size,.021*size],rgb(0x433227),4)
    }
    card.card(center,size,size*.87,yaw,random()*.14,random()*.37,color)
    card.card(center,size*.81,size*.89,yaw+1.57,.06,random()*.31,color)
  }

  // Broad sheets of exfoliating stone interlock across the lower faces.
  // Follow a different set of joints for each sweep so rock fans out into
  // the valley instead of continuing down as isolated vertical shafts.
  function apron(anchors,w,lean){
    const controls=anchors.map(([x,y,z])=>landmark(x,y,z))
    const row=[]
    for(let i=1;i<controls.length;i++){
      const a=controls[i-1],b=controls[i]
      const n=max(2,Math.round(a.distanceTo(b)*3.14))
      for(let j=0;j<n;j++)row.push(a.clone().lerp(b,j/n))
    }
    row.push(controls.at(-1))
    const levels=23
    const phase=tau*strata()
    const mineral=rgb(0x998c7e).lerp(rgb(0x887f72),strata())
    const patina=rgb(0x454733)
    const seam=rgb(0x393331)
    for(let i=0;i<row.length;i++){
      const u=i/(row.length-1)
      const section=min(1,6*u,6-6*u)
      const origin=row[i]
      const n=i*.23+phase
      const hummock=.34*sin(n)+.19*cos(n*2.7)+.21*strata()
      const joint=strata()<.17?.26*strata():.041*strata()
      const plane=.83+.11*cos(n*3.1)+.36*strata()
      for(let j=0;j<=levels;j++){
        const v=j/levels
        const h=v**1.54*w*9.6
        const vein=n+.22*v+1.7*sin(v*7+phase)
        const erosion=joint+.07*strata()+.055*cos(vein*4)
        const lower=.61+min(1.46,h/(2.35*w))+.11*sin(.87*h+vein)
        const ledge=(lower+hummock*.57-erosion)*min(1,v*8)*section
        const drop=h+w*(.47+hummock*.72+.26*sin(vein*1.67)+.15*strata())
        const spread=lean*drop*.61+(.54*sin(vein+.34*h)+1.79*(u-.5))*w*v
        const p=origin.clone().addScaledVector(forward,-w*(ledge-.14)).addScaledVector(right,spread)
        p.y-=drop
        const gully=min(1,max(0,erosion*3.6))
        const moss=min(1,max(0,1.08-j*.157+.42*sin(vein*1.13)+.36*strata()))
        const c=mineral.clone().lerp(patina,moss).lerp(seam,gully).multiplyScalar(plane*(.62+.37*strata()))
        const id=peaks.point(p.x,p.y,p.z,c,p.x*.23,p.y*.21)
        if(i&&j)peaks.quad(id-levels-2,id-levels-1,id,id-1)
        if(j>=2 && j<=6 && moss>.54 && strata()<.24){
          const card=Number(strata()<.27)
          const size=.35+strata()*.56
          p.y+=size*.085
          const tint=rgb(0x9b9862)
          const angle=strata()*tau
          const batch=trees[card]
          batch.card(p,size,size*.66,angle,0,.14*sin(vein),tint)
          batch.card(p,size*.85,size*.62,angle+1.52,.07,0,tint)
        }
      }
    }
  }
  const granite=()=>rgb(0x897f77).lerp(rgb(0xb1a99a),rng())
  const grove=rgb(0x494d35)
  const shadow=rgb(0x46403c)

  // A ridge section runs from the front talus over the tree line and back
  // down the other face. Adjacent sections share a broken vertical joint.
  function fold(anchors,wide,lean,detail){
    const spine=anchors.map(([x,y,z])=>landmark(x,y,z))
    const n=detail===2?13:detail?8:5
    const slices=[]
    for(let i=1;i<spine.length;i++){
      const a=spine[i-1],b=spine[i]
      const count=Math.ceil(a.distanceTo(b)/(detail===2?.49:detail?.78:2.2))
      for(let j=0;j<count;j++)slices.push(a.clone().lerp(b,j/count))
    }
    slices.push(spine.at(-1))
    const phase=tau*rng()
    const base=granite().multiplyScalar(.72)
    const stride=2*n+1
    for(let i=0;i<slices.length;i++){
      const p=slices[i]
      const u=i/(slices.length-1)
      const width=wide*min(1,.12+7*u,.12+7*(1-u))*(.88+.13*sin(i*.32+phase)+random()*.18)
      const rise=wide*(.036*sin(i*.64)+.095*random())
      const relief=.078*sin(i*.52+phase)+.155*random()
      for(let j=-n;j<=n;j++){
        const v=abs(j)/n
        const drop=(p.y+35)*v**2.37
        const reach=width*(.76*min(1,v*2.76)+v*.74+v*v*.64)
        const lurch=wide*(relief+.04*random()+.063*sin(v*13+phase))
        const dz=sign(j)*(reach+lurch)+drop*.05
        const dx=lean*drop+.1*wide*sin(v*7+phase)*v+wide*.032*random()
        const height=p.y+rise-drop+wide*.026*random()
        const vegetation=min(1,max(0,.87-2.63*v+random()*.61+.24*sin(i*.37)))
        const c=base.clone().lerp(grove,vegetation).multiplyScalar(.69+relief*1.83+.27*rng())
        const pos=p.clone().addScaledVector(forward,dz).addScaledVector(right,dx)
        const id=peaks.point(pos.x,height,pos.z,c,pos.x*.19,height*.091)
        if(j>-n && i)peaks.quad(id-stride-1,id-1,id,id-stride)
        if(detail && v<.26 && rng()<(v===0?.58:.25)){
          const tree=vec(pos.x,height-.038,pos.z)
          pine(tree,(.52+rng()*.98)*min(1.13,wide*.32))
        }
      }
    }
  }

  // Granite split along two intersecting joint systems forms slabs with
  // broad flat facets, vertical fissures and sloping broken-off summits.
  function buttress(anchor,w,d,lean,depth,detail,crown=true){
    const sides=detail===2?24:detail?15:9
    const levels=detail===2?19:detail?11:6
    const phase=tau*rng()
    const yaw=1.14*random()
    const base=granite().multiplyScalar(.46+.63*rng())
    const slant=random()*1.76
    const rake=random()*.78
    const groove=Array.from({length:sides},()=>rng()<.27?.54+rng()*.23:.96+random()*.23)
    const angular=value=>sign(value)*pow(abs(value),.43)
    const ledges=Array.from({length:5},()=>[w*(.76+fissures()*8.6),fissures()*.22+.051])
    const summit=[]
    const bevel=.21+rng()*.36
    for(let k=0;k<=levels;k++){
      const v=1-k/levels
      const fall=(anchor.y+36)*v**2.61
      const shoulder=min(1,pow(fall/(w*.94),bevel))
      const radial=(.42+.58*shoulder)*(1+fall*.019+.117*sin(phase+fall*1.4))
      const translate=lean*fall+.178*w*sin(fall*.81+phase)
      const slip=depth*fall+.147*d*sin(phase+fall*.89)
      for(let j=0;j<sides;j++){
        const a=tau*j/sides
        const seam=ledges.reduce((s,[start,width])=>s+max(0,width-.36*abs(fall/w-start/w+.53*cos(a))),0)
        const cut=groove[j]+.061*sin(k*2+phase+j)+.098*random()-seam
        const across=angular(cos(a))*cut
        const along=angular(sin(a))*cut
        const dx=(across*w*cos(yaw)+along*d*sin(yaw))*radial
        const dz=(along*d*cos(yaw)-across*w*sin(yaw))*radial
        const p=anchor.clone().addScaledVector(right,translate+dx).addScaledVector(forward,slip-dz)
        p.y+=-fall+slant*dx+rake*dz+random()*.194*w
        const edge=max(0,min(1,(.956-cut)*3.8))
        const moss=max(0,min(.92,.79-fall/(1.13*w)+random()*.71+.29*sin(3*a+phase)))
        const mineral=base.clone().lerp(shadow,edge).lerp(grove,moss)
        const color=mineral.multiplyScalar(.81+.21*cos(a*4+phase)+.43*random()-min(.39,seam*2))
        const id=peaks.point(p.x,p.y,p.z,color,dx*.22,p.y*.16)
        if(k){
          const next=j===sides-1?id-sides+1:id+1
          peaks.quad(id-sides,id,next,next-sides)
        }
        if(k===levels)summit.push(p)
        if(crown && k>=levels-2 && rng()<.035)pine(p,.5+rng()*.79)
      }
    }
    const cap=summit.reduce((p,q)=>p.add(q),vec(0,0,0)).multiplyScalar(1/sides)
    const id=peaks.point(cap.x,cap.y+.07*w,cap.z,grove)
    for(let j=0;j<sides;j++){
      peaks.indices.push(id,id-sides+(j+1)%sides,id-sides+j)
    }
    if(crown && rng()<.68)pine(cap,.65+rng()*1.05)
  }
  function crest(anchors,w,lean,detail,side=0){
    const rockStart=peaks.positions.length
    const woodStart=wood.positions.length
    const treeStart=trees.map(tree=>tree.positions.length)
    fold(anchors,w,lean,detail)
    for(let i=1;i<anchors.length;i++){
      const [x,y,z]=anchors[i-1]
      const [bx,by,bz]=anchors[i]
      const n=max(1,Math.round(abs(bx-x)/(detail===2?21:29)))
      for(let k=0;k<n;k++){
        const t=(k+.29+.28*rng())/n
        const d=z+(bz-z)*t
        const p=landmark(x+(bx-x)*t,y+(by-y)*t+10+44*rng(),d)
        const width=w*(.09+.23*rng())
        p.addScaledVector(forward,-w*(.53+rng()*.53))
        buttress(p,width,width*(1.05+rng()*.93),lean+.27*random(),-.126*rng(),detail)
        if(detail===2){
          p.y-=width*(.67+rng()*1.9)
          p.addScaledVector(forward,-width*.87).addScaledVector(right,width*.67)
          buttress(p,width*.59,width*.87,lean+.13*random(),-.13,1)
        }
      }
    }
    if(detail===2)apron(anchors,w,lean)
    if(side){
      function carve(points,start){
        for(let i=start;i<points.length;i+=3){
          const x=points[i],y=points[i+1],z=points[i+2]-17
          const d=x*forward.x+z*forward.z
          const center=-.05*d+.139*(y-5)
          const wall=.208+max(0,6.26-y)*.412+max(0,y-6.26)*.093
          const distance=side*(x*right.x+z*right.z-center)
          const breakage=.124*sin(1.78*y+z*.59)+.067*sin(4.3*y-x*2.9)
          const excess=wall+breakage-distance
          // Ease the last half metre of each joint around the inside wall
          // of the notch and recess the tallest fins behind the front edge.
          const retreat=min(1,max(0,1+excess*.22))*max(0,59-d)*.91
          const cut=side*.39*Math.log1p(Math.exp(excess/.39))-.05*retreat
          points[i]+=right.x*cut+forward.x*retreat
          points[i+2]+=right.z*cut+forward.z*retreat
        }
      }
      carve(peaks.positions,rockStart)
      carve(wood.positions,woodStart)
      trees.forEach((tree,i)=>carve(tree.positions,treeStart[i]))
    }
  }
  // The shoulders flare away from the cleft below the two upper teeth.
  crest([[457,465,72],[495,377,69],[518,370,68],[539,396,68],[568,353,67],
    [605,326,67],[640,300,65],[670,266,64],[705,258,63],[740,245,62],
    [769,256,61],[790,277,60],[796,346,60],[775,383,60]],4.5,-.206,2,-1)
  crest([[789,376,62],[808,322,61],[837,308,62],[857,288,62],[880,281,62],
    [898,260,61],[937,244,61],[963,247,62],[998,268,62],[1032,287,64],[1074,304,66],
    [1110,334,67],[1155,345,70],[1204,377,72],[1310,427,80]],5.45,.144,2,1)
  crest([[927,443,50],[948,371,51],[982,333,51],[1000,339,50],[1027,414,48],
    [1060,399,48],[1094,384,48],[1152,416,49],[1220,490,49]],3.53,.141,2)
  crest([[196,586,41],[267,514,41],[300,500,42],[327,465,43],[382,439,43],[409,446,42],
    [445,466,42],[481,498,41],[520,545,40]],3.34,-.115,2)
  crest([[388,659,36],[467,535,36],[517,478,35],[564,450,34],[594,453,33],[616,485,33],
    [639,491,33],[666,547,33],[701,572,34],[749,647,34],[811,768,35]],2.66,.164,2)
  crest([[-80,629,25],[17,581,24],[61,574,24],[112,610,24],[135,667,23],[186,654,23],
    [212,695,24],[275,780,25]],2.06,-.121,2)
  crest([[218,832,28],[280,770,28],[341,703,27],[369,702,27],[397,736,27],
    [437,794,27],[465,812,26],[571,916,26]],1.92,.114,2)
  crest([[17,458,100],[108,415,101],[175,363,101],[207,346,99],[236,359,98],
    [268,343,97],[324,375,98],[401,423,100]],6,.034,1)
  crest([[1177,437,91],[1264,381,89],[1346,369,91],[1460,424,92]],5.2,.04,1)
  // Peaks continue outside the opening vista for the reverse view in flight.
  for(let i=0;i<25;i++){
    const a=tau*i/25
    if(cos(a)<-.22 && sin(a)<.68)continue
    const distance=53+80*rng()
    const height=9+rng()*24
    const p=vec(distance*sin(a),height,distance*cos(a))
    const size=6+rng()*12
    for(let j=0;j<9;j++){
      const pt=p.clone().add(vec(size*random()*1.8,-size*rng(),size*random()*1.78))
      buttress(pt,size*(.17+.34*rng()),size*.4,.3*random(),.19*random(),1)
    }
    buttress(p,size*.53,size*.56,.22*random(),.08,1)
  }
}

export function summitMap(group){
  const peaks=new Surface('granite')
  const ledge=new Surface('slate')
  const steps=new Surface('steps')
  const wood=new Surface('trunk')
  const foliage=new Surface('needles')
  const grass=new Surface('dryGrass')
  const trees=[new Surface('pine'),new Surface('pine2')]
  const timber=new Surface('timber')
  const roof=new Surface('roof')
  mountainRange(peaks,trees,wood)
  const trunks=summitPath({ledge,steps,wood,grass,foliage,trees},landmark)
  const {x,z}=station(-28)
  pavilion(ledge,timber,roof,vec(x,top(stepAt(-28))-.067,z),.83,false)
  for(const surface of [peaks,ledge,steps,wood,foliage,grass,...trees,timber,roof])surface.mesh(group)
  return {id:'huangshan',spawn:[0,10.66,-.23,-.155],gate:[-.62,9.13,3.65],radius:1.77,lamps:[],trunks}
}
