import {rgb,seed,rock,vec,tau} from './sculpt.js'
import {courts} from './yue-ground.js'

const {abs,min,ceil,cos,sin,hypot,pow,floor,PI}=Math
const tint=(base,v)=>base.clone().multiplyScalar(v)
const stone=rgb(0xb9ad96),mortar=rgb(0x584e46),earth=rgb(0x665d4b)
const cedar=rgb(0x965135),iron=rgb(0x473d34),brass=rgb(0xd8a35a)
const lichen=rgb(0x737345)
const sides=[-1,1]
function at(p,lateral,y=0,along=0){
  return vec(p.x-p.dz*lateral+p.dx*along,p.y+y,p.z+p.dx*lateral+p.dz*along)
}
function beam(surface,a,b,r,c,sides=6){
  surface.tube([a,b],[r,r],c,sides)
}

export function platform(art,key,rect,rng){
  const [x0,x1,z0,z1,y]=rect
  const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0
  art.slate.box(x,y-.41,z,w+.12,.715,d+.12,mortar)
  // Stagger the short joints in neighbouring stone courses.
  const rows=ceil(d/1.03),pitch=d/rows
  for(let i=0;i<rows;i++){
    let u=x0
    const depth=pitch-.014,center=z0+(i+.5)*pitch
    while(u<x1-.001){
      let width=min(x1-u,(u===x0?.56:1.43)+rng()*1.08)
      if(x1-u-width<.71)width=x1-u
      const value=(.72+.28*rng())*(key==='song'?.89:1)
      art.steps.box(u+width*.5,y-.069+rng()*.012,center,width-.014,.124,depth,tint(stone,value))
      u+=width
    }
  }
  // A crumbling plinth projects from the living rock, just under the copings.
  for(const side of sides){
    for(const axis of [0,1]){
      const length=axis?w:d
      const n=ceil(length/1.65)
      for(let i=0;i<n;i++){
        const f=(i+.5)/n-.5
        const cx=x+(axis?f:side*.5)*w,cz=z+(axis?side*.5:f)*d
        const mouth=axis && side===1 && abs(cx-x)<4 && key!=='watch'
        rock(art.granite,rng,cx,y-(mouth?2.1:.94)-rng()*.55,cz,1+rng()*.72,.48+rng()*.51,1+rng()*.65,tint(earth,.68+rng()*.7),false,7)
      }
    }
  }
}

// A small hand-cut arris catches the glancing light at each riser.
// Share the edge positions at joins, even where a turn widens a tread.
export function tread(batch,a,b,l,r,h,base,rng,plank){
  const cut=plank?.005:.012+rng()*.014
  const chamfer=plank?.009:.017+rng()*.015
  const edge=(p,f,s,delta)=>at(p,p.w*f,h-p.y,s*delta)
  const top=[edge(a,l,1,cut),edge(a,r,1,cut),edge(b,r,-1,cut),edge(b,l,-1,cut)]
  if(plank){
    batch.face(top.map(p=>p.toArray()),base)
  }else{
    const lift=rng()*.008
    top[1].y+=lift
    top[2].y+=lift
    // The centre is rubbed pale. Narrow single-slab steps wear almost
    // edge to edge, with a darker margin beneath the handrails.
    const wash=.083*sin(.41*a.x+.33*a.z)
    const worn=t=>base.clone().lerp(lichen,.39*t*t).multiplyScalar(1.36-.61*abs(t+wash))
    const scale=r-l>1.6?.38:1
    const left=worn(scale*l),right=worn(scale*r)
    const k=batch.point(...top[0].toArray(),left)
    batch.point(...top[1].toArray(),right)
    batch.point(...top[2].toArray(),right)
    batch.point(...top[3].toArray(),left)
    batch.quad(k,k+1,k+2,k+3)
  }
  const fall=plank?.142:.27
  for(let j=0;j<4;j++){
    const left=top[j],right=top[(j+1)%4]
    const foot=p=>[p.x,h-fall,p.z]
    const shade=tint(base,j===0?.64:.58)
    if(j===0 && !plank){
      const lip=p=>[p.x-chamfer*a.dx,h-chamfer,p.z-chamfer*a.dz]
      batch.face([lip(left),lip(right),right.toArray(),left.toArray()],tint(base,1.08))
      batch.face([foot(left),foot(right),lip(right),lip(left)],shade)
    }else batch.face([foot(left),foot(right),right.toArray(),left.toArray()],shade)
  }
  if(plank)batch.face(top.map(p=>[p.x,h-fall,p.z]).reverse(),tint(base,.59))
}

function verge(art,id,line,rng){
  // The flanks of a path descend past the cloud layer. The ridge narrows
  // at Huashan. Forested lower passes have long, irregular shoulders.
  const steep=id==='hua',wall=id==='tai'
  const base=rgb(steep?0xc0b4a4:wall?0x897a67:0x766957)
  for(const side of sides){
    let previous
    for(let i=0;i<line.length;i++){
      const p=line[i]
      if(p.mode!=='stone' && (i===0 || line[i-1].mode!=='stone')){previous=null;continue}
      const room=(steep?.43:wall?1.8:3.12)*(.99+.27*sin(i*.15+side)+.21*cos(i*.081)+.13*rng())
      const shift=.2*sin(i*.44)+.19*cos(i*.27)+.097*rng()
      const row=[]
      const levels=[[.94*p.w,-.091],[p.w+.68*room,-.34+shift*.54],
        [p.w+room,-1.47+shift*1.25],[p.w+1.6*room,-5.6+shift*3.4],
        [p.w+room*2.25,-12+2*shift],[p.w+3*room+3,-p.y-24]]
      for(const [j,[v,drop]] of levels.entries()){
        const q=at(p,side*v,drop)
        const c=tint(base,(.96+.13*sin(i*.34)+rng()*.18)*(1-j*.072))
        row.push(art.granite.point(q.x,q.y,q.z,c))
        if(previous && j){
          const corners=[previous[j-1],previous[j],row[j],row[j-1]]
          art.granite.quad(...(side>0?corners:corners.reverse()))
        }
      }
      previous=row
      if(i%3===0 && rng()>.21){
        const scale=steep?.49:1
        const q=at(p,side*(p.w+.18+.53*rng()),-.46)
        rock(art.granite,rng,q.x,q.y,q.z,scale*(.42+rng()),.26+.39*rng(),.46+scale*rng(),tint(base,.59+rng()*.38),false,7)
      }
    }
  }
}

function pennant(art,anchor,rng,side){
  // Two silk ends tied at a brass lock. Their lengths and folds vary.
  const red=rgb(rng()<.56?0xcc2e1c:0x9d1918)
  art.plaster.box(anchor.x,anchor.y-.058,anchor.z,.074,.131,.067,brass)
  for(const s of sides){
    const length=.23+.63*rng(),phase=rng()*tau
    let prev
    for(let j=0;j<6;j++){
      const t=j/5
      const x=anchor.x+t*side*(.14+.19*length)+.055*sin(phase+t*7)*t
      const y=anchor.y-t*length*.81+.12*sin(phase+t*3)*t
      const z=anchor.z+t*(s*.12-.2)+.04*cos(t*7+phase)
      const c=tint(red,.84+.36*sin(phase+5*t))
      const n=art.plaster.point(x-.026,y,z-.023,c)
      art.plaster.point(x+.026,y+.008,z+.023,c)
      if(j)art.plaster.quad(prev,prev+1,n+1,n)
      prev=n
    }
  }
}

// A knotted strip on the windward side of the ridge. The signed UV marks
// separate the silk from the blades of grass in the same small-detail batch.
function silkKnot(art,anchor,along,out,rng){
  const cloth=art.dryGrass
  const red=rgb(rng()<.56?0xd12418:0xae1415)
  const knot=anchor.clone().addScaledVector(out,.027)
  art.plaster.tube([anchor.clone().addScaledVector(along,-.049),anchor.clone().addScaledVector(along,.051)],
    [.057,.049],red,7)
  for(const side of sides){
    const length=.36+.38*rng(),phase=rng()*tau
    for(let i=0;i<=9;i++){
      const t=i/9
      const drape=side*t*.103+.042*t*sin(phase+5*t)
      const lift=t*(.14+.29*length+.073*sin(4*t+phase))
      const axis=knot.clone().addScaledVector(out,lift).addScaledVector(along,drape)
      axis.y-=t*length*(.83+.086*sin(5*t+phase))
      const twist=.71*sin(phase+6*t)+.39*side
      for(const j of [-1,0,1]){
        const p=axis.clone().addScaledVector(along,.037*j*cos(twist)).addScaledVector(out,.036*j*sin(twist)+(j?0:.008))
        p.y+=j?.006*j:-.014*t
        const tone=.91+.29*sin(5*t+phase+.82*j)
        const k=cloth.point(p.x,p.y,p.z,tint(red,tone),-4+.5*j,t)
        if(j>-1 && i)cloth.quad(k-4,k-3,k,k-1)
      }
    }
  }
}

// A projecting stone cornice and a smaller raised seat. Their two
// horizontal shoulders retain the footprint and height of the original cap.
const coping=[
  [.833,.109,.113,tint(stone,.55)],[.872,.136,.135,tint(stone,.82)],
  [.943,.136,.135,tint(stone,1.29)],[.943,.081,.085,tint(stone,.65)],
  [.979,.071,.072,tint(stone,.73)],[1.0175,.081,.085,tint(stone,1.09)]
]
function postHead(batch,q,yaw){
  const first=batch.positions.length/3
  const c=cos(yaw),s=sin(yaw)
  for(const [h,w,d,paint] of coping){
    const ring=batch.positions.length/3
    for(let i=0;i<4;i++){
      const x=i===0 || i===3 ? -w : w,z=i<2 ? d : -d
      batch.point(q.x+c*x+s*z,q.y+h,q.z+c*z-s*x,paint)
      const next=ring+(i+1)%4
      if(ring>first)batch.quad(ring+i-4,next-4,next,ring+i)
    }
  }
  const top=batch.positions.length/3-4
  batch.quad(top,top+1,top+2,top+3)
}

// Close the seven-sided sleeve with a dark peened rivet. It joins the
// small non-solid ornaments in the ribbon batch, inside the original rim.
function rivet(art,q){
  const detail=art.dryGrass
  const rim=art.plaster.positions
  const centre=detail.point(q.x,q.y+1.06,q.z,tint(brass,.37))
  for(let j=0;j<7;j++){
    const i=rim.length-3*(8-j)
    const k=detail.point(rim[i],rim[i+1],rim[i+2],brass)
    detail.indices.push(centre,k,centre+1+(j+1)%7)
  }
}

export function parapet(art,line,id,mode,rng,measured=false){
  const tai=id==='tai',hua=id==='hua',stoneRail=tai || id==='zhu'
  const posts=[line[0]]
  const ties=measured && hua?seed(3731+Math.round(line[0].x*100)):null
  const spacing=tai?2.26:hua?1.74:2.05
  for(let i=1;i<line.length-1;i++){
    const p=line[i],last=posts.at(-1)
    if(hypot(last.x-p.x,last.z-p.z)>spacing && hypot(p.x-line.at(-1).x,p.z-line.at(-1).z)>.86)posts.push(p)
  }
  posts.push(line.at(-1))
  for(const side of sides){
    let previous
    for(const p of posts){
      const q=at(p,side*(p.w-.097))
      const front=vec(-p.dz,0,p.dx)
      const yaw=Math.atan2(-front.z,front.x)
      if(stoneRail){
        art.slate.box(q.x,p.y+.38,q.z,.218,.93,.225,stone,yaw)
        art.slate.box(q.x,p.y+.121,q.z,.325,.34,.33,mortar,yaw)
        postHead(art.slate,q,yaw)
      }else{
        const foot=at(p,side*(p.w-.097),-.21)
        beam(art.timber,foot,at(p,side*(p.w-.097),1.06),hua?.058:.077,hua?iron:cedar,7)
        beam(art.plaster,at(p,side*(p.w-.097),.967),at(p,side*(p.w-.097),1.055),.088,brass,7)
        if(hua)rivet(art,q)
        if(mode==='gallery'){
          // Crosspieces and raking struts run back into the western cliff.
          const tie=at(p,side*(p.w-.097),-.23)
          const wall=vec(-19,p.y-1.2,p.z)
          beam(art.timber,tie,wall,.115,cedar)
          beam(art.timber,tie,wall.clone().add(vec(0,-3,0)),.098,cedar)
        }
      }
      if(previous){
        const a=previous,b=q
        const left=a.clone().add(vec(0,-.21,0)),right=b.clone().add(vec(0,-.21,0))
        if(stoneRail){
          for(const h of [.11,.68]){
            beam(art.slate,a.clone().add(vec(0,h,0)),b.clone().add(vec(0,h,0)),.099,stone,6)
          }
          for(let j=1;j<4;j++){
            const t=a.clone().lerp(b,j/4)
            art.slate.box(t.x,t.y+.39,t.z,.12,.55,.11,tint(stone,.93),yaw)
          }
        }else{
          if(mode!=='stone')beam(art.timber,left,right,.115,cedar)
          for(const h of [.44,.91]){
            const path=[]
            for(let i=0;i<=6;i++){
              const t=i/6
              const dip=mode==='gallery'?0:(.151+.025*side)*sin(PI*t)
              path.push(a.clone().lerp(b,t).add(vec(0,h-dip,0)))
            }
            const r=mode==='gallery'?.059:hua?.026:.039
            art.timber.tube(path,path.map(()=>r),hua?iron:cedar,5)
            if(hua && h>.8 && (line.length<600 || rng()<.14)){
              for(let i=0;i<6;i++)if(rng()<.64)pennant(art,path[i],rng,side)
            }else if(ties && h>.8 && ties()<.27+.16*sin(.14*p.x)){
              const axis=b.clone().sub(a).normalize()
              const out=front.clone().multiplyScalar(side)
              silkKnot(art,path[1],axis,out,ties)
              if(ties()<.51)silkKnot(art,path[3],axis,out,ties)
            }
          }
        }
      }
      previous=q
    }
  }
}

function undergrowth(art,paths){
  const rng=seed(4198021)
  const grass=art.dryGrass
  function tuft(x,y,z,h,summer){
    const base=rgb(summer?0x435437:0x675637)
    const top=rgb(summer?0xc4c87c:0xdcb463)
    for(let i=0;i<14;i++){
      const a=tau*rng(),w=.005+.012*rng(),height=h*(.38+.61*rng())
      const dx=cos(a)*height,dz=sin(a)*height
      const mid=tint(base,.89+rng()*.65),tip=tint(top,.65+.42*rng())
      const n=grass.point(x+.38*dx-w,y,z+.38*dz,mid)
      grass.point(x+.38*dx+w,y,z+.38*dz+w,mid)
      grass.point(x+.5*dx,y+.75*height,z+.5*dz-w,tip)
      grass.point(x+.5*dx-w,y+.74*height,z+.5*dz+w,tip)
      grass.point(x+dx,y+height,z+dz,top)
      grass.quad(n,n+1,n+2,n+3)
      grass.indices.push(n+3,n+2,n+4)
    }
  }
  function leaf(x,y,z){
    const a=tau*rng(),h=.042+rng()*.067
    const dx=h*cos(a),dz=h*sin(a)
    const c=tint(rgb(rng()<.59?0xd3481a:0xeab450),.58+rng()*.59)
    const n=grass.point(x-dx,y,z-dz,tint(c,.55))
    grass.point(x-.69*dz,y+.012,z+.69*dx,c)
    grass.point(x+dx,y+.015,z+dz,tint(c,1.33))
    grass.point(x+.56*dz,y+.005,z-.56*dx,c)
    grass.quad(n,n+1,n+2,n+3)
  }
  for(const {id,line} of paths){
    for(let j=0;j<line.length-1;j++){
      const p=line[j],q=line[j+1]
      if(p.mode!=='stone' || id==='song' && p.z<11)continue
      const summer=p.z>58
      for(const side of sides){
        if(id!=='hua' && rng()<(summer?.41:.186)){
          const pos=at(p,(p.w+.082)*side,-.18)
          tuft(pos.x,pos.y,pos.z,.25+.41*rng(),summer)
        }
        const cluster=id==='tai'||id==='zhu'||id==='song' && p.z<24
        if(rng()<(cluster?.77:.081)){
          const n=1+floor(rng()*5)
          for(let k=0;k<n;k++){
            const pos=at(p,p.w*side*(1-pow(rng(),1.84)),0,.092)
            leaf(pos.x,(p.y+q.y)*.5+.014,pos.z)
          }
        }
      }
    }
  }
  for(const [x,z,r] of [[6,9,6.6],[-9,5,4.7],[-5,-2.6,5.5],[11,-2,4.1]]){
    for(let j=0;j<305;j++){
      const a=rng()*tau,d=r*rng()**.68
      const px=x+d*sin(a),pz=z+d*cos(a)
      if(abs(px)<12.97 && pz> -5.86 && pz<10.94)leaf(px,15.011+rng()*.004,pz)
    }
  }
  for(const [x,z,y,scale] of [[-9.8,9.85,15,1],[6.73,9.85,15,.82],[-5.43,-85.9,16,.85],[12.95,-84.2,16,.81]]){
    for(let j=0;j<14;j++){
      const a=tau*rng(),r=.49+rng()*.85*scale
      const px=x+r*sin(a),pz=z+r*cos(a)
      if(pz<11 && px<13.9 && px> -11.5)tuft(px,y-.017,pz,.15+.21*rng(),false)
    }
  }
}

export function buildPaths(art,paths){
  undergrowth(art,paths)
  const rng=seed(685163)
  for(const [key,rect] of Object.entries(courts)){
    if(key!=='gallery')platform(art,key,rect,rng)
  }
  for(const {id,line} of paths){
    verge(art,id,line,rng)
    let start=0
    for(let i=0;i<line.length-1;i++){
      const a=line[i],b=line[i+1],plank=a.mode!=='stone'
      if(!plank && id==='song' && b.z<=11)continue
      const height=(a.y+b.y)/2
      if(plank){
        tread(art.timber,a,b,-1,1,height-.007+rng()*.012,tint(cedar,.75+.39*rng()),rng,true)
        art.timber.face([at(a,-a.w,-.105),at(a,a.w,-.105),at(b,b.w,-.105),at(b,-b.w,-.105)].map(v=>v.toArray()),iron)
      }else{
        const c=tint(stone,.76+.22*rng())
        const joints=a.w>1.55?[-1,-.34+.38*rng(),.27+.32*rng(),1]:[-1,.66*rng()-.33,1]
        for(let j=1;j<joints.length;j++){
          tread(art.steps,a,b,joints[j-1]+.003,joints[j]-.003,height,tint(c,.93+.122*rng()),rng,false)
        }
        // Continuous recessed mortar fills the seams at steep turns.
        art.slate.face([at(a,-a.w,-.117),at(a,a.w,-.117),at(b,b.w,-.117),at(b,-b.w,-.117)].map(v=>v.toArray()),mortar)
      }
      if(a.mode!==b.mode || i===line.length-2){
        if(plank || ['tai','hua','zhu'].includes(id))parapet(art,line.slice(start,i+2),id,a.mode,rng)
        start=i+1
      }
    }
  }
}
