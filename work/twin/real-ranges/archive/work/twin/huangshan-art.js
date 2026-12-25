import {CatmullRomCurve3} from 'three'
import {seed,vec,rgb,tau,rock} from './sculpt.js'
import {ridge,station,stepAt,stepLength,top,ridgeWidth} from './summit-ground.js'

const {max,min,abs,cos,sin}=Math

function ledgeStone(batch,rng,x,y,z,w,h,d,tilt,detail=11){
  const phase=rng()*tau
  const mineral=rgb(0x726961).lerp(rgb(0x989087),rng())
  const moss=rgb(0x424527).lerp(rgb(0x706833),rng())
  const skew=(rng()-.5)*.43
  const radii=Array.from({length:detail},()=>.76+rng()*.31)
  const profile=[[-1,.17],[-.72,.79],[-.18,1],[.41,.95],[.76,.78],[.94,.53],[1,.13]]
  const index=batch.positions.length/3
  const angular=t=>Math.sign(t)*abs(t)**.67
  for(let k=0;k<profile.length;k++){
    const [t,r]=profile[k]
    for(let j=0;j<detail;j++){
      const a=tau*j/detail
      const joint=.23*max(0,sin(5*a+.58*k+phase)-.64)
      const f=radii[j]*r*(1+.079*sin(3*a+k+phase)-joint)
      const u=angular(cos(a))*f
      const v=angular(sin(a))*f
      const height=t+skew*u+.12*v+(rng()-.5)*r*.188
      const lichen=min(1,max(0,1.79*(height-.61)+.56*sin(a*3+phase)+rng()*.61-.22))
      const color=mineral.clone().lerp(moss,lichen).multiplyScalar(.52+height*.32+.39*rng()-joint*2.44)
      const id=batch.point(x+w*(u+tilt*t),y+h*height,z+d*(v+.136*t),color,w*u,h*t)
      if(k){
        const next=j===detail-1?id-detail+1:id+1
        batch.quad(id-detail,id,next,next-detail)
      }
    }
  }
  const cap=batch.point(x+tilt*w,y+h,z+.136*d,moss)
  for(let j=0;j<detail;j++)batch.indices.push(cap,cap-detail+(j+1)%detail,cap-detail+j)
  if(detail<12)return
  // Close cracks follow actual edges of the chipped upper faces. The
  // secondary ridge on each lip tapers down into the stone at both ends.
  const point=(k,j)=>vec().fromArray(batch.positions,3*(index+k*detail+(j+detail)%detail))
  const fissure=rgb(0x302c22)
  for(let i=0;i<3;i++){
    const j=Math.floor(i*detail/3+phase)
    const k=i%2+2
    const lip=[point(k,j),point(k+1,j),point(k+2,j+1),point(k+3,j+1)]
    batch.tube(lip,[.001,.012,.009,.001],fissure,3)
    if(i%2)continue
    const patch=point(5,j)
    const sprout=point(6,j)
    patch.lerp(sprout,.13)
    batch.tube([point(5,j),patch,sprout],[.019,.051,.007],moss,4)
  }
}

function trailDetails(ledge,grass){
  const rng=seed(2109321)
  for(let i=0;i<16;i++){
    const s=1.78+.28*i
    const {x,z}=station(s,1.42+.13*rng())
    const rise=.22+min(1,(s-1.78)*.42)*(.81+rng()*.96)
    const h=1.17+rise
    ledgeStone(ledge,rng,x,top(s)-1.18,z,.58+rng()*.28,h,.55+rng()*.19,.226,15)
  }
  for(let i=0;i<22;i++){
    const s=.39+.29*i
    const {x,z}=station(s,-1.28-.32*rng())
    const h=.36+.61*rng()
    ledgeStone(ledge,rng,x,top(stepAt(s))-h+.16*rng(),z,.4,h,.56,.34,12)
  }
  const stem=rgb(0x635335)
  for(let i=0;i<101;i++){
    const s=-1.22+rng()*8.16
    const side=rng()<.5?-1:1
    const lateral=side*(ridgeWidth(s)-rng()**2*.29)
    const {x,z}=station(s,lateral)
    const y=top(stepAt(s))
    const width=.021+rng()**2*.097
    rock(ledge,rng,x,y+.005,z,width,width*.44,width*.72,rgb(0x817566),false,5)
    if(rng()<.36)continue
    const size=.074+rng()*.21
    for(let j=0;j<7;j++){
      const a=j*2.4
      const h=size*rng()
      const start=vec(x+cos(a)*.043,y-.029,z+sin(a)*.047)
      const middle=start.clone().add(vec(cos(a)*.074,h*.71,sin(a)*.071))
      const tip=middle.clone().add(vec(cos(a)*.073-.039,h*.36,sin(a)*.047))
      const c=rgb(0x857036).lerp(rgb(0xd7b16a),rng())
      grass.tube([start,middle,tip],[.006,.004,.001],stem,3)
      const blade=tip.clone().sub(middle).multiplyScalar(.48)
      const edge=vec(-sin(a),.4,cos(a)).multiplyScalar(.015)
      grass.face([tip.clone().sub(edge).toArray(),tip.clone().add(blade).toArray(),
        tip.clone().add(edge).toArray(),tip.clone().sub(blade).toArray()],c)
    }
  }
}

function footpath(ledge,steps,grass,rng){
  // A strip parameterised by lateral distance keeps the rock shoulder close
  // to the tread at both inside and outside bends.
  const count=320,cross=24
  const earthGrain=seed(7832823)
  const earth=rgb(0x645845)
  for(let i=0;i<=count;i++){
    const s=(i-count*.5)*stepLength*.5
    for(let j=0;j<=cross;j++){
      const t=2*j/cross-1
      const lateral=t*(ridgeWidth(s)+3.1*abs(t)**3+5.6*abs(t)**7)
      const {x,z}=station(s,lateral)
      const y=ridge(s,lateral)-max(0,abs(s)-31.71)**2*23
      const tint=earth.clone().multiplyScalar(.49+earthGrain()*.55)
      const id=ledge.point(x,y,z,tint,x,z)
      if(i && j)ledge.quad(id-cross-2,id-cross-1,id,id-1)
    }
  }
  // Broken corners and a small chamfer catch grazing light on the noses.
  const joints=[[0,.12],[.05,.024],[.24,0],[.62,0],[.94,.016],[1,.07],
    [1,.37],[1,.87],[.94,.99],[.67,1],[.09,.986],[0,.93],[0,.65],[0,.29]]
  function tread(s,height,a,b,size){
    const base=rgb(0x796d64).lerp(rgb(0xb3a394),rng())
    const corners=joints.map(([u,t])=>[u+(rng()-.5)*.042,t+(rng()-.5)*.011])
    const n=corners.length
    for(let k=0;k<5;k++){
      const bevel=[-.009,-.005,.001,.014,.034][k]
      const dy=[-.328,-.068,-.027,-.005,0][k]
      for(let j=0;j<n;j++){
        const [u,t]=corners[j]
        const distance=s+size*(u-.5)+bevel*(1-2*u)
        const across=a+(b-a)*t
        const {x,z}=station(distance,ridgeWidth(distance)*across+bevel*(1-2*t))
        const c=base.clone().multiplyScalar([.19,.35,.59,.82,.98][k]*(.81+.27*rng())*(1-.46*abs(across)**5))
        const id=steps.point(x,height+dy+.019*rng(),z,c,x,z)
        if(k){
          const next=j===n-1?id-n+1:id+1
          steps.quad(id-n,id,next,next-n)
        }
      }
    }
    const {x,z}=station(s,(a+b)*.5*ridgeWidth(s))
    const cap=steps.point(x,height+.016,z,base,x,z)
    for(let j=0;j<n;j++)steps.indices.push(cap,cap-n+(j+1)%n,cap-n+j)
  }
  function tuft(x,y,z,h){
    const blade=rgb(0x827141).lerp(rgb(0xc09a54),rng())
    for(let i=0;i<16;i++){
      const a=tau*rng()
      const width=.003+rng()*.006
      const height=h*(.53+.64*rng())
      const reach=h*(.34+rng())
      for(let j=0;j<4;j++){
        const t=j/3
        const px=x+cos(a)*(t+.12)*reach
        const pz=z+sin(a)*(t+.12)*reach
        const py=y+height*t*(2.51-t*(1.38+reach/h*.5))
        const c=blade.clone().multiplyScalar(.14+.85*t+.18*rng())
        const u=width*(1-.96*t)
        const id=grass.point(px-sin(a)*u,py,pz+cos(a)*u,c)
        grass.point(px+sin(a)*u,py,pz-cos(a)*u,c)
        if(j)grass.quad(id-2,id-1,id+1,id)
      }
    }
  }
  for(let j=-80;j<80;j++){
    const s=(j+.5)*stepLength
    const height=top(s)
    const seam=(rng()-.5)*.77
    // Bedrock under the narrow joints supports chipped edges at the turns.
    for(let row=0;row<=2;row++){
      const distance=s+stepLength*(row-1)*.5
      for(const side of [-1,1]){
        const {x,z}=station(distance,side*ridgeWidth(distance)*.973)
        const id=steps.point(x,height-.043,z,earth,x,z)
        if(row&&side===1)steps.quad(id-3,id-2,id,id-1)
      }
    }
    if(j===-1 || j===1 || j===3){
      tread(s+stepLength*.5,height,-1,seam+.004,stepLength*2)
      tread(s+stepLength*.5,height,seam-.004,1,stepLength*2)
    }else if(j<0 || j>4 || j%2!==0){
      if(rng()<.48){
        tread(s,height,-1,seam+.005,stepLength)
        tread(s,height,seam-.005,1,stepLength)
      }else tread(s,height,-1,1,stepLength)
    }
    for(const side of [-1,1]){
      const nearby=abs(s)<8
      const bend=s>1.58 && s<7.8
      const width=(.4+rng()*.71)*(bend?.62:1)
      const h=.97+rng()*1.83
      const depth=(.56+rng()*.56)*(bend?.63:1)
      const {x,z}=station(s,side*(ridgeWidth(s)+depth*.84+.078))
      const lip=rng()**2*(side>0?.86:.21)
      ledgeStone(ledge,rng,x,height-h+lip,z,width,h,depth,(rng()-.5)*.36,nearby?14:8)
      if(nearby || rng()<.32){
        const count=nearby?3:1
        for(let k=0;k<count;k++){
          const stationId=s+(rng()-.5)*stepLength
          const p=station(stationId,side*(ridgeWidth(stationId)-.19+.29*rng()))
          tuft(p.x,height-.033,p.z,.071+rng()*.176)
          const w=.014+rng()**3*.094
          rock(ledge,rng,p.x,height+.002,p.z-side*rng()*.16,w,w*.49,w*.89,rgb(0x726655),false,6)
        }
      }
    }
  }
}

function welcomePine(wood,foliage,rng,view){
  const bark=rgb(0x584032)
  const gray=rgb(0x796955)
  const crevice=rgb(0x231a14)
  const grain=seed(730043)
  // Short overlapping scales break up the long ridges on the exposed trunk.
  function barkPlates(rows,grooves){
    const stripeCount=grooves>32?32:11
    for(let k=0;k<stripeCount;k++){
      let start=Math.floor(grain()*4)
      const offset=(k+grain()*.37)*grooves/stripeCount
      while(start<rows.length-4){
        const length=min(rows.length-start-1,3+Math.floor(grain()*5))
        const tone=rgb(0x6a5140).lerp(rgb(0x96856d),grain()).multiplyScalar(.62+.42*grain())
        const shift=(grain()-.5)*1.61
        for(let j=0;j<=length;j++){
          const row=rows[start+j]
          const u=j/length
          const taper=.21+.78*sin(u*Math.PI)**.54
          for(let m=0;m<3;m++){
            const angle=offset+shift*u+(m-1)*taper*.88+.29*grain()
            const index=Math.floor(angle)
            const a=row[(index+grooves)%grooves]
            const b=row[(index+1+grooves)%grooves]
            const p=a.p.clone().lerp(b.p,angle-index)
            const rise=(m===1?.076+.086*grain():-.027)*taper-.018
            p.addScaledVector(a.n,rise*a.r)
            const color=m===1?tone:crevice
            const id=wood.point(p.x,p.y,p.z,color,angle/grooves,(start+j)*.047)
            if(j&&m)wood.quad(id-4,id-3,id,id-1)
          }
        }
        start+=length
      }
    }
  }
  // Parallel transport keeps each ridge of bark continuous around a turn.
  function limb(path,radii,grooves){
    const curve=new CatmullRomCurve3(path)
    const samples=(path.length-1)*(grooves>20?7:3)
    const phase=rng()*tau
    const rows=[]
    let normal=vec(0,0,1)
    let length=0,previous=path[0]
    for(let i=0;i<=samples;i++){
      const t=i/samples
      const p=curve.getPoint(t)
      const along=curve.getTangent(t)
      const up=along.clone().cross(normal).normalize()
      normal=up.clone().cross(along).normalize()
      length+=p.distanceTo(previous)
      previous=p
      const f=t*(radii.length-1)
      const k=min(radii.length-2,Math.floor(f))
      const radius=radii[k]+(radii[k+1]-radii[k])*(f-k)
      const ring=[]
      for(let j=0;j<grooves;j++){
        const u=tau*j/grooves
        const a=u+1.42*t+.18*sin(phase+t*11+u*2)
        const ridge=.49+.28*sin(5*u+phase+t*4)+.24*sin(11*u+phase-t*8)+.185*sin(u*16+t*5)
        const flake=rng()-.5
        const w=radius*(.84+.37*ridge+.14*flake)
        const out=normal.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a))
        const point=p.clone().addScaledVector(out,w)
        if(grooves>=24)ring.push({p:point,n:out,r:radius})
        const color=bark.clone().lerp(gray,max(0,ridge-.25)).lerp(crevice,max(0,.54-ridge)*1.65)
        color.multiplyScalar(.86+ridge*.27+.31*flake+.12*out.y)
        const id=wood.point(point.x,point.y,point.z,color,j/grooves*max(.42,radii[0]*4.4),length*.72)
        if(i){
          const next=j===grooves-1?id-grooves+1:id+1
          wood.quad(id-grooves,next-grooves,next,id)
        }
      }
      if(grooves>=24)rows.push(ring)
    }
    if(grooves>=24)barkPlates(rows,grooves)
  }
  function pad(anchor,scale,side){
    const color=rgb(0x86955f).lerp(rgb(0xe4c87b),rng()*.87)
    for(let j=0;j<7;j++){
      const a=j*2.399+.37*rng()
      const size=scale*(.62+.58*rng())
      const tip=anchor.clone().addScaledVector(vec(cos(a),.14,sin(a)),scale*(.31+.54*rng()))
      tip.y+=scale*(.044+.33*rng())
      const joint=anchor.clone().lerp(tip,.58)
      joint.y-=scale*.08
      wood.tube([anchor,joint,tip],[.013,.009,.003],bark,4)
      for(let k=0;k<8;k++){
        const theta=k*2.4
        const spray=tip.clone().addScaledVector(vec(cos(theta),rng()*.33,sin(theta)),size*.32)
        const high=(spray.y-anchor.y)/size
        const c=color.clone().multiplyScalar(.51+.77*rng()+.62*high)
        const breadth=size*(.37+.61*rng())
        foliage.card(spray,breadth,breadth*(.54+rng()*.39),theta,1.63*(rng()-.5),side*.26+randomRoll(),c)
      }
    }
  }
  function randomRoll(){return .63*(rng()-.5)}
  function branch(coords,sides,sprouts=0){
    const path=coords.map(([u,v,d])=>view(u,v,d))
    limb(path,coords.map(q=>q[3]),sides)
    const curve=new CatmullRomCurve3(path)
    for(let i=0;i<sprouts;i++){
      const t=.22+.78*(i+rng())/sprouts
      const start=curve.getPoint(t)
      const side=coords.at(-1)[0]>coords[0][0]?1:-1
      const length=.12+rng()*.65
      const tip=start.clone().add(vec(side*length,.05+rng()**2*.268,(rng()-.47)*1.16))
      const elbow=start.clone().lerp(tip,.29)
      elbow.y-=.079*rng()
      const toe=elbow.clone().lerp(tip,.66)
      toe.x+=.079*side*(rng()-.52)
      toe.y+=.099*(rng()-.44)
      const branchlet=new CatmullRomCurve3([start,elbow,toe,tip]).getPoints(6)
      wood.tube(branchlet,[.036,.029,.021,.019,.013,.011,.006],bark,6)
      if(rng()>.063)pad(tip,.205+.269*rng(),side)
      for(let j=0;j<4;j++){
        const node=branchlet[1+j]
        const twig=node.clone().add(vec(side*(.11+rng()*.29),.18*(rng()-.43),.48*(rng()-.5)))
        const fork=node.clone().lerp(twig,.44)
        fork.y+=.065*(rng()-.5)
        const shoots=new CatmullRomCurve3([node,fork,twig]).getPoints(3)
        wood.tube(shoots,[.011,.008,.005,.001],bark,3)
        if(j===2 && rng()<.65)pad(twig,.133+rng()*.161,side)
      }
    }
  }
  branch([[1543,490,10.64,.6],[1531,398,10.51,.43],[1510,356,10.29,.39],[1461,307,10.33,.34],
    [1465,267,10.51,.319],[1482,217,10.62,.32],[1450,186,10.62,.293],[1372,163,10.66,.243],
    [1331,129,10.72,.18],[1243,111,10.66,.141],[1198,102,10.48,.116],[1142,135,10.42,.077],
    [1060,166,10.32,.048],[987,192,10.51,.028],[932,200,10.52,.005]],52,17)
  branch([[1410,169,10.65,.18],[1363,156,10.62,.144],[1303,167,10.47,.118],[1241,193,10.34,.081],
    [1182,221,10.2,.052],[1118,240,10.2,.036],[1034,282,10.22,.018],[990,286,10.12,.004]],26,13)
  branch([[1371,162,10.62,.151],[1391,111,10.69,.11],[1433,77,10.62,.089],[1421,60,10.81,.06],
    [1484,33,10.65,.038],[1562,-9,10.78,.004]],24,8)
  branch([[1440,187,10.65,.169],[1499,159,10.94,.113],[1532,148,11.1,.089],[1600,103,11.42,.061],
    [1644,91,11.22,.046],[1687,28,11.35,.004]],24,11)
  branch([[1456,291,10.4,.091],[1429,272,10.94,.078],[1374,292,11.19,.047],[1312,329,11.29,.004]],16,4)
  branch([[1252,113,10.64,.107],[1223,78,10.91,.063],[1278,70,11.22,.042],[1357,53,11.33,.006]],18,8)
  branch([[1517,364,10.41,.19],[1586,348,10.84,.098],[1620,309,11.4,.047],[1680,236,12.1,.004]],16,5)
  for(let i=0;i<11;i++){
    const a=tau*(i+rng()*.57)/11
    const direction=vec(cos(a),0,sin(a))
    const across=vec(-sin(a),0,cos(a))
    const root=view(1531,398,10.51)
    root.y+=.19*rng()-.19
    root.x-=.12*rng()
    const path=[root]
    for(let k=1;k<=6;k++){
      const t=k/6
      const point=root.clone().addScaledVector(direction,.13+t*1.46)
      point.addScaledVector(across,.17*sin(t*9+i))
      point.y-=.21+1.37*t**1.36+.099*sin(i+k*1.92)
      path.push(point)
    }
    limb(path,[.218,.18,.151,.119,.079,.049,.018],13)
  }
  branch([[1485,164,10.88,.116],[1544,170,10.84,.084],[1587,149,10.76,.071],
    [1640,145,10.58,.052],[1703,108,10.53,.009]],12,9)
  branch([[1432,87,10.72,.071],[1493,81,10.52,.059],[1527,59,10.57,.031],
    [1601,43,10.62,.008]],11,6)
  branch([[1224,113,10.54,.064],[1185,129,10.56,.055],[1118,143,10.41,.038],
    [1070,160,10.38,.018],[1000,182,10.26,.005]],11,7)
}

function cliffPines(wood,foliage,view){
  const rng=seed(62206)
  const bark=rgb(0x594431)
  function pine(u,v,d,scale,lean){
    const p=view(u,v,d)
    p.y-=.25
    const branch=(x,y,z)=>p.clone().addScaledVector(vec(lean*x,y,z),scale)
    const trunk=[p,branch(.025,.35,0),branch(-.1,.61,-.11),branch(.042,.94,-.07),branch(.21,1.1,-.12)]
    wood.tube(trunk,[.116,.089,.061,.041,.025].map(r=>r*scale),bark,7)
    for(let i=0;i<7;i++){
      const sign=i%2===0?1:-1
      const elbow=trunk[i<2?2:i<5?3:4]
      const height=.75+i*.089+.11*rng()
      const length=(.82+.37*rng())*(1-i*.12)
      const tip=branch(sign*length+.24,height,(rng()-.5)*.82)
      const joint=elbow.clone().lerp(tip,.58)
      joint.y-=.087*scale
      wood.tube([elbow,joint,tip],[.041*scale,.026*scale,.009*scale],bark,5)
      const c=rgb(0x869357).lerp(rgb(0xb3a365),rng()*.67)
      for(let j=0;j<18;j++){
        const a=j*2.4
        const size=scale*(.28+rng()*.34)
        const q=tip.clone().addScaledVector(vec(cos(a),.14+.22*rng(),.64*sin(a)),scale*(.06+.36*rng()))
        foliage.card(q,size,size*.59,a,2*rng()-.86,.38*(rng()-.5),c)
      }
    }
  }
  pine(58,576,24,.99,1)
  pine(107,606,24,.78,1)
  pine(186,655,23,.82,-1)
  pine(369,703,27,.71,1)
  pine(437,794,27,.89,1)
  pine(380,443,43,.71,-1)
  pine(569,452,34,.81,1)
}

export function summitPath({ledge,steps,wood,grass,foliage,trees},view){
  const rng=seed(1710070426)
  footpath(ledge,steps,grass,rng)
  trailDetails(ledge,grass)
  const pineView=(u,v,d)=>view(u,v,d).add(vec(-.12,0,-.72))
  const base=pineView(1531,451,10.51)
  ledgeStone(ledge,rng,base.x,base.y-2.39,base.z,1.61,2.42,1.44,.09,22)
  for(let j=0;j<12;j++){
    const a=tau*j/12
    const x=base.x+cos(a)*1.31
    const z=base.z+sin(a)*1.31
    const h=1.3+rng()*.83
    ledgeStone(ledge,rng,x,base.y-h-.41-.37*rng(),z,.61+rng()*.5,h,.65,.23,12)
  }
  for(let j=0;j<19;j++){
    const s=4.42+rng()*5.95
    const {x,z}=station(s,2.34+rng()*1.92)
    const h=1.68+rng()*3.13
    ledgeStone(ledge,rng,x,top(s)-1.27,z,.94+rng(),h,1.11,.33,15)
  }
  welcomePine(wood,foliage,rng,pineView)
  cliffPines(wood,foliage,view)
  for(const s of [-23,-19,-14,10,13,18,22,25]){
    const {x,z}=station(s,-ridgeWidth(s)-.59)
    const p=vec(x,top(s)+1.59,z)
    for(let k=0;k<3;k++)trees[0].card(p,4.6,4.42,k*1.05,0,.09,rgb(0xb8b3a4))
  }
  return [[base.x,base.z,.57]]
}
