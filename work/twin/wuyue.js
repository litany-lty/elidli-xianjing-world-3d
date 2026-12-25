import {Surface,rgb,vec,seed,rock,tau} from './sculpt.js'
import {courts,peaks,survey} from './yue-ground.js'
import {buildPaths} from './yue-paths.js'
import {buildHeritage,plaques} from './yue-heritage.js'
import {autumnTree,mountainPine} from './yue-trees.js'
import {cliffSeepage} from './weathering.js'

const {abs,max,min,hypot,pow,sign,cos,sin,PI,floor}=Math
const tint=(color,s)=>color.clone().multiplyScalar(s)
const mix=(a,b,t)=>a+(b-a)*t
const fit=v=>min(1,max(v,0))
const shape=(v,n)=>sign(v)*pow(abs(v),n)

// Query only nearby parts of the trail survey when cutting a pass. The
// carved margins also keep wild trees off steps, bridges and sight lines.
function trailCut(paths){
  const cells=new Map()
  for(const {line} of paths){
    for(const p of line){
      const x=floor(p.x/8),z=floor(p.z/8)
      for(let a=x-1;a<=x+1;a++)for(let b=z-1;b<=z+1;b++){
        const key=a*128+b
        if(!cells.has(key))cells.set(key,[])
        cells.get(key).push(p)
      }
    }
  }
  const platforms=Object.values(courts)
  return (x,z)=>{
    let gap=20,level=99
    for(const [left,right,back,front,y] of platforms){
      const delta=hypot(max(left-x,x-right,0),max(back-z,z-front,0))
      if(delta<gap){gap=delta;level=y}
    }
    const points=cells.get(floor(x/8)*128+floor(z/8))
    if(points)for(const p of points){
      const delta=hypot(x-p.x,z-p.z)-p.w
      if(delta<gap){gap=delta;level=p.y}
    }
    return {gap,level}
  }
}

function relief(art,paths){
  const rng=seed(809276),trees=seed(12855),soft=seed(152019)
  const cut=trailCut(paths)
  const slab=art.granite
  const moss=rgb(0x62613b),shade=rgb(0x4c4645)
  function forest(x,y,z,size,warm){
    const tree=trees()>.65?art.pine2:art.pine
    const angle=trees()*tau
    const color=tint(rgb(warm?0xff9b46:0xcfd9a3),.85+1.35*trees())
    const center=vec(x,y+size*.216,z)
    tree.card(center,size*1.21,size,angle,.04*trees(),.23*(trees()-.5),color)
    tree.card(center,size,size*.97,angle+1.56,-.09,.24*(trees()-.5),color)
  }

  // Each contour is a section of a continuous rock mass. Offsets follow
  // the same joint up a face. Cross beds break the verticals at eroded seams.
  const types={
    song:[0x948675,.49,.14,.42],
    hua:[0xc4bbad,.67,.19,.26],
    tai:[0x938174,.74,.41,.67],
    zhu:[0x888360,.93,.73,1],
    heng:[0xaa775a,.51,.27,.27],
    foot:[0x887869,.41,.15,.21],
    far:[0x84746e,.83,.48,.28]
  }
  function massif(kind,x,z,top,rx,rz,lean=0,yaw=0,detail=1){
    const [paint,round,slope,wood]=types[kind]
    const base=tint(rgb(paint),.91+.22*rng())
    const phase=tau*rng(),bend=.55+rng()*.78
    const around=detail===2?58:detail?36:27
    const bands=detail===2?29:detail?18:14
    const height=top+23
    const squareness=round+.063*(rng()-.5)
    const crest=kind==='foot'?.83:kind==='zhu'?.19:.38+rng()*.42
    const joint=Array.from({length:around},()=>pow(rng(),6))
    const ridge=kind==='song'||kind==='hua'
    for(let j=0;j<=bands;j++){
      const u=j/bands
      const t=1-(1-u)**1.5
      const distance=height*(1-t)
      const crown=ridge?.862:kind==='foot'?.879:.729
      const cap=fit((t-crown)/(1-crown))
      const depth=pow(1-t,.71)
      const radius=(1+slope*depth*1.37)*pow(max(0,1-pow(cap,crest*2.9)),.46)
      const cross=sin(phase+t*19)+.53*sin(32*t+phase)
      for(let i=0;i<=around;i++){
        const a=i/around*tau
        const d=a+phase+.17*t+.085*cross
        const plane=.63*sin(3*d)+.38*cos(5*d-.69*t)+.26*sin(9*a+phase+2*t)
        const groove=joint[i%around]
        const bed=sin(a*5+phase+distance*.51)+.54*cos(distance*1.21+phase+.8*plane)
        const serration=.046*sin(13*a+phase+t*4)+.017*cos(24*a+.42*bed)
        const edge=1+.17*plane+serration-.092*groove+.038*bed
        const r=radius*edge
        const across=rx*shape(cos(a),squareness)*r
        const forward=rz*shape(sin(a),squareness)*r
        const px=x+cos(yaw)*across+sin(yaw)*forward+lean*depth+.47*cross*depth
        const pz=z-sin(yaw)*across+cos(yaw)*forward+depth*rx*.29*sin(phase+t*bend)
        const waver=(plane*.19+.039*bed+.04*sin(a*21+t))*min(rx,10)
        const offset=radius*(waver+mix(.16,.63,depth)*sin(phase+i*2.11+j*1.29))
        let y=top-distance+offset
        const {gap,level}=cut(px,pz)
        if(gap<6)y=min(y,level-.72+max(0,gap-1.86)**2*1.78)
        const green=fit((t-.59)*1.84+.23*bed+.17*plane-.37*groove)*wood
        const fall=fit(groove*.73-.21*bed+.14*plane)
        const c=tint(base,.67+.34*t+.126*bed-.24*groove+.095*plane+.09*rng())
          .lerp(shade,.39*fall).lerp(moss,.78*green)
        const n=slab.point(px,y,pz,c)
        if(i && j)slab.quad(n-around-2,n-1,n,n-around-1)
        if(i===around || y<.25 || gap<2 || j===bands || kind==='foot')continue
        const density=(.035+.106*green+.29*wood*fit((t-.75)*5))*(detail===2?.72:1)
        if(trees()<density && (!ridge || groove<.54)){
          const scale=(kind==='zhu'?4.18:2.75)*(.34+.86*trees())*(.68+green*.68)
          forest(px,y-.02,pz,scale,kind!=='zhu' && trees()>.87)
        }
      }
    }
  }

  // The upper storeys of Xuankong Si hang beneath a concave brow. The
  // recess stays shallow at the timber sockets and deepens below the deck.
  function redCliff(){
    const columns=169,levels=83
    const iron=rgb(0xab7355),sand=rgb(0xcea37a),shale=rgb(0x66483a)
    const ledges=Array.from({length:levels+1},()=>soft())
    const splits=Array.from({length:columns+1},()=>pow(soft(),8))
    for(let j=0;j<=levels;j++){
      const t=j/levels
      for(let i=0;i<=columns;i++){
        const x=-23+i*63/columns
        const wave=1.42*sin(.134*x)+.51*sin(.446*x)+.092*cos(1.73*x)
        const shoulder=fit((abs(x-9)-15)/13)
        const rim=52+3.74*sin(.3*x)+wave-shoulder*8
        const y=mix(-19,rim,t)+wave*(1-t)+sin(x*.74+t*8)*.26
        const contact=fit((abs(y-25)-8.1)/7+shoulder)
        const rockFace=.12*sin(x*1.12+y*.17)+.14*cos(x*2.17+.7*sin(.38*y))
        const bed=sin(y*1.4-wave*.89+x*.11)+.51*sin(y*.67+wave)
        const crack=splits[i]
        const brow=fit((y-31)/9)*fit((rim-y)/7)
        const protrusion=contact*(1.37*sin(.39*x+t*3)+.76*bed+.53*wave+1.01*ledges[j]-crack*1.45)
        const z=-115+rockFace+.063*bed+protrusion+2.3*brow-3.6*shoulder-fit((18-y)*.139)*1.58
        const colour=tint(iron,.87+.27*ledges[j]-.18*crack+.064*soft())
          .lerp(sand,fit(bed*.55+.19)).lerp(shale,fit(.28-.37*bed+.39*crack))
        const id=slab.point(x,y,z,colour)
        if(i && j)slab.quad(id-columns-2,id-columns-1,id,id-1)
        if((j===levels || contact>.91 && ledges[j]>.88 && y>1) && soft()<.21)forest(x,y,z,1.03+soft()*2.54,false)
        if(j===levels){
          const backZ=-134
          const a=[x,y,z],b=[x,y-3,backZ]
          if(i){
            const v=(id-1)*3
            const left=slab.positions.slice(v,v+3)
            // Accumulate the cap separately so the face grid stays indexed.
            art.slate.face([left,a,b,[left[0],left[1]-3,backZ]],tint(moss,.82))
            art.slate.face([b,[x,-19,backZ],[left[0],-19,backZ],[left[0],left[1]-3,backZ]],iron)
          }
        }
      }
    }
    // Bands of split sandstone shade the niches just above the roofline.
    for(let i=0;i<79;i++){
      const x=-14+soft()*46,y=33.4+soft()*8.8+1.65*sin(.21*x)
      rock(slab,soft,x,y,-114.38,1.3+soft()*3.76,.31+soft()*.99,.88+soft()*1.48,
        tint(iron,.65+.47*soft()),false,8)
    }
  }

  for(const [name,[a,b,c,d,y]] of Object.entries(courts)){
    if(name==='gallery')continue
    massif('foot',(a+b)*.5,(c+d)*.5,y-.24,(b-a)*.72,(d-c)*.73,-1,0,2)
  }
  // Folded beds and detached leaves of the Shaoshi ridge behind the pagodas.
  const folded=[[-17,-26,27,6,7],[-12,-32,35,5,9],[-9,-23,29,3,6],[-4,-29,37,5,7],
    [2,-29,42,4.4,7],[6,-24,39,4.1,7.5],[9,-21,36,3,6],[16,-27,43,4.6,8],
    [21,-25,41,4,7],[23,-31,45,5,8],[31,-28,29,9,8],[37,-19,23,8,6]]
  for(const [x,z,y,a,b] of folded)massif('song',x,z,y,a,b,5+rng()*4,-.31,2)
  for(let i=0;i<21;i++){
    const x=-14+rng()*38
    massif('song',x,-17-rng()*3,16+rng()*17,1+rng()*1.88,2.65,5,-.36)
  }
  // East: flanking cliffs open towards a high saddle. The last run of
  // steps is visible between them from well below the gate.
  for(const [x,z,y,a,b,lean] of [
    [95,-20,37,9,12,-2],[102,-5,30,5,9,-4],[103,6,25,4.2,6,-3],
    [97,14,21,6,7,-3],[120,5,27,5,7,4],[126,-8,36,8,7,5],[133,-22,38,10,13,2],
    [112,-31,31,10,9,5],[87,-17,34,8,10,-5],[86,6,23,5,6,-7],[129,21,21,9,10,3]
  ])massif('tai',x,z,y,a,b,lean,.19,2)
  // West: a pale granite petal, the split fin and dark, very steep ravines.
  for(const [x,z,y,a,b,lean,turn] of [
    [-125,-27,34,5.4,9,-8,-.63],[-113,-25,36.1,7,8,3,.29],[-104,-17,41,4.4,7,3,.2],
    [-99,-23,48,6.4,9,6,.31],[-91,-23,51,5.7,8,5,.36],[-86,-31,46,8,9,2,.49],
    [-89,-6,37,8,7,9,.23],[-133,-39,28,7,6,-4,.47],[-146,-51,32,6,11,-3,.61],
    [-142,-6,21,5.4,7,-5,.44],[-147,-22,24,5,7,-2,.56],[-127,-4,19.3,4.2,5,-3,.91],
    [-106,5,21,4,7,5,.52],[-135,10,18,4,7,-6,-.24],[-112,36,24,5,6,-2,-.67]
  ])massif('hua',x,z,y,a,b,lean,turn,2)
  for(let i=0;i<12;i++){
    const span=i/11
    massif('hua',-95+9*span,-14-rng()*6,36+rng()*11,1.13+rng()*2,2.7,4+rng()*6,.31)
  }
  // South: softer tree-covered hills, repeated shoulders rising behind
  // the stone hall. A low pass on the left keeps the cloud sea in view.
  for(const [x,z,y,a,b,lean] of [
    [-10,104,20,8,11,-9],[2,115,23,5,8,-3],[23,118,24,5,7,5],[33,103,28,7,9,5],
    [23,93,30,7,8,-6],[6,88,26,10,10,-2],[-21,81,28,9,14,-6],[-35,92,35,10,9,-6],
    [43,79,36,12,12,4],[49,113,26,9,15,4],[11,73,23,8,7,-2],[-8,135,18,7,9,-3]
  ])massif('zhu',x,z,y,a,b,lean,-.35,2)
  // North: keep the valley in front of the temple clear to the cloud deck.
  redCliff()
  for(const [x,z,y,a,b,lean] of [
    [-25,-97,29,6.5,14,-2],[-20,-87,23,5.6,6,-1],[-23,-114,43,6,11,-3],
    [-20,-127,48,10,11,4],[40,-124,49,12,12,4],[40,-103,41,7,9,5],
    [31,-96,32,7,7,6],[25,-81,24,7,7,3],[4,-140,53,17,11,-1],[26,-142,59,10,8,5]
  ])massif('heng',x,z,y,a,b,lean,.05,2)
  // Satellite spurs, grouped in arcs instead of a repeating belt.
  for(const [x,z,h,w] of [[-66,-78,35,25],[-85,-99,38,26],[75,-53,32,26],
    [103,-82,26,38],[61,55,25,24],[-56,64,29,28],[-84,94,31,26],
    [-119,82,24,37],[94,91,32,39],[-45,-13,21,13],[-23,33,19,12]]){
    for(let i=0;i<9;i++){
      const f=i/8,angle=PI*f
      const height=6+(h-6)*sin(.3+.81*angle)*(.68+.46*rng())
      massif('far',x+(f-.5)*w*1.5,z+5*sin(2*angle)+rng()*14,height,
        2.7+7*rng(),3+9*rng(),rng()*9-3,.7*rng(),0)
    }
  }
}

function closeTrees(art,paths){
  const rng=seed(1024)
  const pine=(x,y,z,s,a)=>mountainPine(art,x,y,z,s,a,floor(rng()*6e4))
  const maple=(x,y,z,s,a,gold=false)=>autumnTree(art,x,y,z,s,a,floor(rng()*3e4)*2+Number(!gold))
  const path=(id,t,side,margin=.57)=>{
    const {line}=paths.find(route=>route.id===id)
    const p=line[Math.round(t*(line.length-1))]
    const v=side*(p.w+margin)
    const x=p.x-p.dz*v,z=p.z+p.dx*v
    rock(art.granite,rng,x,p.y-.64,z,1.16,.64,1.5,rgb(0x706456),false,10)
    return [x,p.y-.15,z]
  }
  pine(-9.8,14.96,9.85,1.07,-.68)
  maple(6.73,14.99,9.85,1.19,2.67)
  maple(-5.65,14.95,-4.73,1.43,.3,true)
  pine(11.7,15,-4.3,1.07,2.56)
  maple(-9.4,15,5.3,1.23,-.7)
  pine(...path('tai',.39,-1,1.33),1.14,2.04)
  maple(...path('tai',.101,1,1.06),.83,.38)
  pine(120.7,31.96,-10.7,1.1,2.31)
  pine(...path('hua',.137,1,.84),1.21,-.61)
  pine(-120.93,37.95,-10.21,1.03,-.35)
  pine(...path('zhu',.159,-1,1.36),1.12,2.26)
  maple(...path('zhu',.61,1),.89,-.84,true)
  pine(6.24,29,109.5,1.08,-.82)
  pine(21.76,29,108.7,1.39,2.97)
  pine(-5.43,15.97,-85.9,1.12,2.14)
  maple(12.95,16,-84.2,1.21,2.96,true)
  pine(...path('north',.34,-1),1.05,-.71)
  maple(...path('east',.267,-1),1.21,-.32,true)
  pine(...path('west',.684,1),1.13,1.67)
  maple(...path('song',.493,-1),1.23,.71)
}

export function yueMap(group){
  const names=['granite','slate','steps','timber','roof','plaster','wick','trunk','dryGrass','needles','pine','pine2','carvings','metalwork']
  const art={trunks:[],lamps:[]}
  for(const name of names)art[name]=new Surface(name==='metalwork' ? 'carvings' : name)
  const paths=survey()
  relief(art,paths)
  buildPaths(art,paths)
  buildHeritage(art)
  closeTrees(art,paths)
  for(const name of names){
    const part=art[name].mesh(group)
    if(name==='granite')cliffSeepage(part,art.dryGrass)
  }
  return {id:'wuyue',spawn:peaks[0].pose,gridRadius:184,ceiling:85,plaques,trunks:art.trunks,lamps:art.lamps}
}
