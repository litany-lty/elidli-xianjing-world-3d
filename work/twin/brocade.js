import * as T from 'three'
import {flowerClasp,pendantSway} from './filigree.js'
import {articulatePalm} from './palm.js'
import {trailingMotion} from './trailing.js'
import {shapeSkirt,dressingCords} from './drape.js'
import {attachSash} from './sash.js'

// Fit the sleeves and cut the folds in the bind pose once. All seams,
// including split UVs, use the same positions on both sides of a cut.
function fitCloth(position,normal,part){
  const {abs,atan2,cos,sin,hypot,sign,round}=Math
  const smooth=T.MathUtils.smoothstep
  for(let i=0;i<position.length;i+=3){
    const x=position[i],y=position[i+1],z=position[i+2]
    const side=sign(x),reach=abs(x)
    if(part[i]>=2)continue
    // Add ease across the shoulder cap. Taper to zero before the neck,
    // the back hair, the clasp and the underarm seam.
    const cap=smooth(reach,.086,.174)*smooth(y,1.145,1.321)*(1-smooth(y,1.396,1.459))
    position[i]+=.003*side*cap
    // Preserve the two coincident rows of the armhole. Ease only
    // the crown above the shared stitching.
    position[i+1]-=(.010+.008*smooth(y,1.269,1.348))*cap
    // Soften the upper shoulder crown into a natural sloping shoulder line
    // above the shared armhole stitching, moving both layers identically.
    const slopeDrop=smooth(reach,.072,.166)*smooth(y,1.268,1.356)*(1-smooth(y,1.412,1.460))
    position[i+1]-=.010*slopeDrop
    // The cap ends in two very short rows where the scan was unpicked.
    // Carry the outer fold over that cut, sharing the same slope on both
    // copies of the seam. Leave the inset lining and shoulder joint alone.
    if(reach>.162 && y>1.02 && y<1.407){
      const top=smooth(y,1.036,1.157)*(1-smooth(y,1.185,1.353))
      const roundSleeve=smooth(reach,.162,.219)
      const ease=.008*top*roundSleeve
      position[i]+=side*ease
      const cut=1-smooth(abs(y-1.266),.004,.033)
      const radius=smooth(reach,.178,.209)
      const outer=Math.min(1,Math.max(-1,(z-.016)*10.8))
      const roll=cut*radius*(1-smooth(abs(z-.016),.041,.081))
      const a=normal[i]*(1-roll)+side*127*Math.sqrt(1-outer*outer)*roll
      const b=normal[i+1]*(1-roll)+14*roll
      const c=normal[i+2]*(1-roll)+127*outer*roll
      const scale=127/Math.max(1,hypot(a,b,c))
      normal[i]=round(a*scale)
      normal[i+1]=round(b*scale)
      normal[i+2]=round(c*scale)
    }
    // The scan joined both elbows to the belt. Ease the hidden inner
    // sleeve away from the waist without moving its outer silhouette.
    const waist=smooth(y,.89,1.037)*(1-smooth(y,1.133,1.221))
    if(part[i]===1){
      const room=waist*(1-smooth(reach,.153,.227))*(1-smooth(abs(z),.063,.124))
      const gathered=(side<0?.122:.134)-reach
      const join=side<0 ? 1-smooth(abs(y-1.079),.007,.022):0
      const inside=(.215+.163*join)*(gathered+hypot(gathered,.004))
      position[i]+=side*(inside+(side<0?-.006:.006))*room
      // Narrow the hidden side of the undersleeve so the outer layer
      // can turn back between the wrist and the skirt.
      const thumb=smooth(z+(side<0 ? .063 : .049),-.015,.003)
      const lining=smooth(part[i+2],58,230)*Math.max(thumb,smooth(y,.805,.823))
      position[i]+=side*lining*(.21-reach)*(.267-.185*smooth(reach,.20,.242))
      // Fold the hanging panel back on itself. Use a common rest-space
      // phase on either side of the lining and turn the normal by the
      // slope of the folds, so the light rolls along the swinging edge.
      const turnback=smooth(z,.028,.119)*(1-smooth(y,.78,.93))
      const fluted=smooth(reach,.206,.29)*(1-smooth(y,.949,1.213))
      const roll=108*(y-.79)-43*z+.55*side
      const pleat=66*z+12*(y-.89)+1.1*side
      const tuck=.0037*turnback
      const drape=.0032*fluted
      position[i]+=side*(tuck*sin(roll)+drape*sin(pleat))
      const heightSlope=side*(108*tuck*cos(roll)+12*drape*cos(pleat))
      const depthSlope=side*(66*drape*cos(pleat)-43*tuck*cos(roll))
      const a=normal[i],b=normal[i+1]-heightSlope*a,c=normal[i+2]-depthSlope*a
      const scale=127/Math.max(1,hypot(a,b,c))
      normal[i]=round(a*scale)
      normal[i+1]=round(b*scale)
      normal[i+2]=round(c*scale)
      continue
    }
    const cinchY=smooth(y,.93,1.065)*(1-smooth(y,1.115,1.225))
    position[i]*=1-.085*cinchY
    const cinchZ=smooth(y,.95,1.065)*(1-smooth(y,1.115,1.165))
    position[i+2]*=1-.035*cinchZ
    const belt=waist*smooth(reach,.089,.13)*(1-smooth(abs(z),.042,.109))
    position[i]-=.003*side*belt
    if(y>1.043)continue
    const radius=hypot(x,z)
    const bottom=1-smooth(y,.244,.914)
    const lining=1-smooth(y,.164,.236)
    const support=smooth(radius,.118,.159)*(1-smooth(y,.412,.672))
    // Radial pleats have a single continuous phase around the hem.
    // The external embroidery keeps broad folds, the lining is finer.
    const angle=atan2(x,z)
    const phase=17*angle+.57*sin(5*angle+y*4)+.79*y
    const flute=31*angle+1.12*sin(6*angle)+1.9*y
    const coarse=(.0017+.0032*bottom)*(1-.46*lining)
    const fine=.0031*lining+.00063*bottom
    const through=support/(radius+.00001)
    const fold=through*(coarse*sin(phase)+fine*sin(flute))
    const fall=support*(.026*bottom+.018*lining)
    position[i]+=x*(fall+fold)
    position[i+2]+=z*fold
    position[i+1]+=.0033*support*bottom*(sin(phase)+.51*sin(flute))
    // Tilt the existing smoothed normal by the analytic slope so the
    // low relief catches the actual key light through a turn.
    const dx=through*(coarse*cos(phase)*(17+2.85*cos(5*angle+y*4))+
      fine*cos(flute)*(31+6.72*cos(6*angle)))
    const turn=-Math.atan(dx)*.75
    const a=normal[i],b=normal[i+2]
    normal[i]=T.MathUtils.clamp(round(a*cos(turn)+b*sin(turn)),-127,127)
    normal[i+2]=T.MathUtils.clamp(round(b*cos(turn)-a*sin(turn)),-127,127)
  }
}

// The scan has long thin triangles at the lining and under the cuffs.
// Project the few compressed ones back onto their rest-plane area
// constraint. Share a correction with every UV copy of the same vertex.
function protectPleats(rest,position,xyz,index,part){
  const welded=new Uint32Array(position.length/3)
  const origins=new Map()
  for(let i=0;i<welded.length;i++){
    const k=3*i
    // Spot-weld only the cloth. The shoe and lining share scan samples
    // but are bound in different local frames.
    if(part[k]>=2){
      welded[i]=k
      continue
    }
    const key=xyz[k]+65536*(xyz[k+1]+65536*(xyz[k+2]+65536*part[k]))
    if(!origins.has(key))origins.set(key,k)
    welded[i]=origins.get(key)
  }
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  const n=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3()
  const da=new T.Vector3(),db=new T.Vector3(),dc=new T.Vector3()
  for(let pass=0;pass<6;pass++){
    let edits=0
    for(let i=0;i<index.length;i+=3){
      const j=welded[index[i]],k=welded[index[i+1]],l=welded[index[i+2]]
      if(part[j]>=2)continue
      a.fromArray(rest,j)
      b.fromArray(rest,k)
      c.fromArray(rest,l)
      n.crossVectors(b.sub(a),c.sub(a))
      const area2=n.length()
      if(area2<1.e-10)continue
      n.multiplyScalar(1/area2)
      a.fromArray(position,j)
      b.fromArray(position,k)
      c.fromArray(position,l)
      ab.subVectors(b,a)
      ac.subVectors(c,a)
      const area=da.crossVectors(ab,ac).dot(n)
      if(area>.48*area2 && area<1.93*area2)continue
      da.subVectors(b,c).cross(n)
      db.crossVectors(ac,n)
      dc.crossVectors(n,ab)
      const norm=da.lengthSq()+db.lengthSq()+dc.lengthSq()
      const shift=(area2-area)/Math.max(1.e-13,norm)
      a.addScaledVector(da,shift).toArray(position,j)
      b.addScaledVector(db,shift).toArray(position,k)
      c.addScaledVector(dc,shift).toArray(position,l)
      edits++
    }
    if(!edits)break
  }
  for(let i=0;i<welded.length;i++){
    if(welded[i]!==3*i)a.fromArray(position,welded[i]).toArray(position,3*i)
  }
}

// The long locks are independent of the silk under them. Each guide carries
// sixteen centres and radii. Bend the section normals across its width and
// keep the strand coordinates attached through the swinging motion.
function looseEnds(geometry,source){
  const stations=16
  const guides=new Float32Array(source)
  const points=guides.length/4
  const first=geometry.attributes.position.count
  const index=geometry.index.array
  if(points%stations || first+points*2>65535)throw Error('Invalid long hair data')
  // Comb each back lock once in bind space so the normals, flyaways
  // and spring ribbons share the same taper and the same moving roots.
  for(let k=0;k<guides.length;k+=4){
    if(guides[k+2]<=0)continue
    const x=guides[k]/16000,y=guides[k+1]/16000
    const length=T.MathUtils.clamp((1.472-y)/.44,0,1)
    const release=T.MathUtils.smoothstep(length,0,.62)
    const side=(x+.006)/.076
    // Group the tips by where the section leaves the nape. The few
    // single hairs outside the main silhouette keep their own reach.
    const guide=k-k%(4*stations)+4*9
    const section=source[guide]/1160
    const wave=Math.sin(6.9*length+1.66*section-.55)
    const tip=T.MathUtils.smoothstep(length,.53,1)
    const loose=source[k+3]<0
    const fan=side*(.011+.005*wave+(loose ? .009 : -.007*tip))
    const curl=Math.sin(8.3*section-2.1*length)
    guides[k]+=16000*release*(fan+.018*wave+tip*(.007+.006*curl))
    guides[k+1]+=16000*tip*(.016*section*section-.012-.009*curl)
    guides[k+2]+=16000*release*(.010+.005*wave+tip*(.005+.005*curl))
  }
  function extend(key){
    const old=geometry.attributes[key]
    const values=new old.array.constructor((first+points*2)*old.itemSize)
    values.set(old.array)
    geometry.setAttribute(key,new T.BufferAttribute(values,old.itemSize,old.normalized))
    return values
  }
  const position=extend('position'),normal=extend('normal')
  const part=extend('part'),color=extend('color'),uv=extend('uv')
  const fall=new Int8Array(position.length)
  const expanded=new Uint16Array(index.length+6*(points-points/stations))
  expanded.set(index)
  const down=new T.Vector3(),across=new T.Vector3(),out=new T.Vector3()
  // Negative widths identify the loose fibres. The very ends of thick
  // locks share their coverage pass too. A subpixel strip in the opaque
  // pass writes a whole depth sample on top of the embroidery.
  const tips=new Uint16Array(expanded.length-index.length)
  let cursor=index.length,soft=0
  for(let i=0;i<points;i++){
    const k=4*i,v=first+2*i
    const rear=guides[k+2]>0
    const thin=guides[k+3]<0
    const radius=Math.abs(guides[k+3])*1.e-6
    const row=i%stations,lock=Math.floor(i/stations)
    const seed=(lock*.618033989)%1
    const x=guides[k]/16000
    const y=guides[k+1]/16000
    const z=guides[k+2]/16000
    const a=row===0?k:k-4,b=row===stations-1?k:k+4
    down.set(guides[b]-guides[a],guides[b+1]-guides[a+1],guides[b+2]-guides[a+2]).normalize()
    const flank=rear ? (x+.006)/.071 : (x+.083)/.018
    const slope=-.38*flank-2.75*Math.sign(flank)*T.MathUtils.smoothstep(Math.abs(flank),.77,1.03)
    across.set(1,0,slope+.59*(seed-.5)+.128*Math.sin(row*.48+lock)).normalize()
    out.crossVectors(down,across).normalize()
    if(!rear)out.negate()
    const tint=.0061+.0053*seed
    for(let edge=0;edge<2;edge++){
      const j=3*(v+edge)
      const u=edge*2-1
      position[j]=x+u*radius*across.x
      position[j+1]=y
      position[j+2]=z+u*radius*across.z
      normal[j]=Math.round(103*out.x+56*u*across.x)
      normal[j+1]=Math.round(103*out.y)
      normal[j+2]=Math.round(103*out.z+56*u*across.z)
      fall[j]=Math.round(127*down.x)
      fall[j+1]=Math.round(127*down.y)
      fall[j+2]=Math.round(127*down.z)
      part[j]=rear ? 4:5
      part[j+1]=255
      color[j]=tint
      color[j+1]=tint*.95
      color[j+2]=tint*.84
      uv[2*(v+edge)]=edge*65535
      uv[2*(v+edge)+1]=Math.round(row*65535/(stations-1))
    }
    if(row===stations-1)continue
    const triangle=rear ? [v,v+2,v+1,v+1,v+2,v+3]:[v,v+1,v+2,v+1,v+3,v+2]
    if(thin || (row>=9 && radius<=.00152)){
      tips.set(triangle,soft)
      soft+=6
    }else{
      expanded.set(triangle,cursor)
      cursor+=6
    }
  }
  expanded.set(tips.subarray(0,soft),cursor)
  geometry.setAttribute('fall',new T.BufferAttribute(fall,3,true))
  geometry.setIndex(new T.BufferAttribute(expanded,1))
  geometry.setDrawRange(0,cursor)
}

// The two halves of the same cut were encoded at 1/16 and 1/128
// resolution. Match across the cut once, before skinning. Keep UV splits
// and normals, including the second copy used by the distant head.
function joinCollar(upper,lower){
  const rows=new Map()
  const tolerance=.000061
  for(let i=0;i<lower.length;i+=3){
    if(lower[i+1]<1.464)continue
    const cell=Math.floor(1000*lower[i])
    if(!rows.has(cell))rows.set(cell,[])
    rows.get(cell).push(i)
  }
  const seam=[]
  for(let j=0;j<upper.length;j+=3){
    if(upper[j+1]>1.469)continue
    const x=upper[j],y=upper[j+1],z=upper[j+2]
    const last=Math.floor(1000*(x+tolerance))
    for(let cell=Math.floor(1000*(x-tolerance));cell<=last;cell++){
      const vertices=rows.get(cell)
      if(!vertices)continue
      for(const i of vertices){
        const dx=lower[i]-x,dy=lower[i+1]-y,dz=lower[i+2]-z
        if(dx*dx+dy*dy+dz*dz>tolerance*tolerance)continue
        // Bias toward the finer sample to preserve the thinnest faces
        // on both sides. Defer writes until every copy is accounted for.
        seam.push([i,j,x+.25*dx,y+.25*dy,z+.25*dz])
      }
    }
  }
  for(const [i,j,x,y,z] of seam){
    upper[j]=lower[i]=x
    upper[j+1]=lower[i+1]=y
    upper[j+2]=lower[i+2]=z
  }
}

// A ridge from the original scan straddles the cut between head and robe.
// Fit the nape once after welding the seam. Transform both sides of the cut,
// the guide ribbons and the short flyaways with the same rest-space curve.
function fitNape(geometry){
  const {position,normal,closedNormal,fall,along}=geometry.attributes
  const smooth=T.MathUtils.smoothstep
  const vector=new T.Vector3()
  function width(x,y,z){
    const back=smooth(z,.033,.076)*(1-smooth(Math.abs(x),.09,.161))
    const height=smooth(y,1.354,1.469)*(1-smooth(y,1.484,1.557))
    // Draw the standing collar inward around the scaled neck equally on
    // both sides of the joined collar seam so the V-neck wraps cleanly.
    const collarH=smooth(y,1.375,1.438)*(1-smooth(y,1.468,1.490))
    const collarF=(1-smooth(z,.012,.055))*(1-smooth(Math.abs(x),.078,.135))
    return -.115*x*back*height-.125*x*collarH*collarF
  }
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)
    if(y<1.354||y>1.557)continue
    const x=position.getX(i),z=position.getZ(i)
    const shift=width(x,y,z)
    if(!shift)continue
    position.setX(i,x+shift)
    const step=.00025
    const dx=1+(width(x+step,y,z)-width(x-step,y,z))/(2*step)
    const dy=(width(x,y+step,z)-width(x,y-step,z))/(2*step)
    const dz=(width(x,y,z+step)-width(x,y,z-step))/(2*step)
    if(normal){
      vector.fromBufferAttribute(normal,i)
      vector.x/=dx
      vector.y-=vector.x*dy
      vector.z-=vector.x*dz
      vector.normalize()
      normal.setXYZ(i,vector.x,vector.y,vector.z)
      if(closedNormal)closedNormal.setXYZ(i,vector.x,vector.y,vector.z)
    }
    const tangent=fall||along
    if(tangent){
      vector.fromBufferAttribute(tangent,i)
      vector.x=vector.x*dx+vector.y*dy+vector.z*dz
      if(fall)vector.normalize()
      tangent.setXYZ(i,vector.x,vector.y,vector.z)
    }
  }
}

// Store the lining's bottom, overhang and pleat depth alongside the
// vertices. The hair tangent slot is free on the skirt. All three follow
// the bind pose, so the trim remains continuous through a step or turn.
function measureHem({position,part,fall}){
  const bins=128
  const edge=new Float32Array(bins).fill(.134)
  const cover=new Float32Array(bins).fill(.24)
  const radius=new Float32Array(bins)
  function sector(i){
    const angle=Math.atan2(position.getX(i),position.getZ(i))
    return Math.round(angle*bins/(2*Math.PI)) & (bins-1)
  }
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)
    if(y>.24 || part.getX(i)!==0)continue
    const k=sector(i)
    const r=Math.hypot(position.getX(i),position.getZ(i))
    edge[k]=Math.min(edge[k],y)
    if(y>.199)cover[k]=Math.min(cover[k],y)
    if(y>.1 && y<.177)radius[k]=Math.max(radius[k],r)
  }
  const profile=new Float32Array(bins)
  for(let k=0;k<bins;k++){
    let mean=0
    for(let j=-4;j<=4;j++)mean+=radius[(k+j)&(bins-1)]
    profile[k]=T.MathUtils.clamp((radius[k]-mean/9)/.017,-1,1)
  }
  for(let i=0;i<position.count;i++){
    if(position.getY(i)>.32 || part.getX(i)!==0)continue
    const k=sector(i)
    const left=(k+bins-1)%bins,right=(k+1)%bins
    const bottom=(edge[left]+2*edge[k]+edge[right])*.25
    const top=(cover[left]+2*cover[k]+cover[right])*.25
    fall.setXYZ(i,(bottom-.11)/.04,(top-.215)/.05,profile[k])
  }
}

// The wardrobe is the original full-length sculpt, divided at the hidden
// underarm seams. The two new inner surfaces share the same sleeve rim.
export function readWardrobe(data,unit,eyeHeight,guides,head,strands){
  const [count,length]=new Uint32Array(data,0,2)
  const xyz=new Int16Array(data,8,count*3)
  const uv=new Uint16Array(data,8+count*6,count*2)
  const index=new Uint16Array(data,8+count*10,length)
  const start=index.byteOffset+index.byteLength
  const normal=new Int8Array(data,start,3*count)
  const pigment=new Uint8Array(data,start+3*count,3*count)
  const part=new Uint8Array(data,start+6*count,3*count)
  const position=new Float32Array(3*count)
  const color=new Float32Array(3*count)
  for(let i=1;i<length;i++)index[i]+=index[i-1]
  for(let i=0;i<position.length;i+=3){
    const x=xyz[i]/16,h=-xyz[i+1]/16,z=xyz[i+2]/16
    if(part[i]===2 || part[i]===3){
      // The sole and toe align with the existing contact solver.
      const offset=part[i]===2?44:-62
      position[i]=(offset-x)*unit
      position[i+1]=(1434-h)*unit
      position[i+2]=(-z-19)*unit*1.17
    }else{
      const torso=T.MathUtils.smoothstep(h,122,357)
      position[i]=(2.35-x+torso*(-12+.062*z))*unit
      position[i+1]=eyeHeight-h*unit
      position[i+2]=(-z+.062*x*torso)*unit
    }
    normal[i]*=-1
    normal[i+2]*=-1
    for(let k=i;k<i+3;k++)color[k]=(pigment[k]/255)**2
  }
  const rest=position.slice()
  fitCloth(position,normal,part)
  protectPleats(rest,position,xyz,index,part)
  // On the inner return, the two faces of the last pleat were rounded
  // to the same depth by the 1/16-unit scan. Separate them by less than
  // one quantization step, along the facing of the pressed silk.
  for(let i=0;i<position.length;i+=3){
    if(part[i]!==1 || Math.abs(position[i+1]-1.102)>.009)continue
    const distance=Math.hypot((position[i]-.137)/.006,(position[i+1]-1.102)/.008,(position[i+2]-.011)/.008)
    const fold=.000022*(1-T.MathUtils.smoothstep(distance,.63,1.2))/127
    position[i]-=normal[i]*fold
    position[i+2]-=normal[i+2]*fold
  }
  if(head)joinCollar(head.attributes.position.array,position)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(position,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  geo.setAttribute('color',new T.BufferAttribute(color,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2,true))
  geo.setAttribute('part',new T.BufferAttribute(part,3))
  geo.setIndex(new T.BufferAttribute(index,1))
  looseEnds(geo,guides)
  fitNape(geo)
  measureHem(geo.attributes)
  if(head)fitNape(head)
  if(strands)fitNape(strands)
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,.91,0),1.34)
  return geo
}

// The two layers use exactly the same rest-space spring field. Flyaways
// have a round cross-section even when a broad lock turns edge on.
const hairMotion=`
  uniform vec4 stride,response;
  uniform vec3 locks[24];
  uniform vec4 wake;
  uniform mat4 headPose;
  vec3 trail(vec3 p,out vec3 slope){
    float row=clamp((1.457-p.y)*16.12,0.,6.9999);
    float across=clamp(p.x/.075,-1.,1.);
    int mid=8+int(row);
    int flank=mid+(across<0.?-8:8);
    vec3 spine=mix(locks[mid],locks[mid+1],fract(row));
    vec3 side=mix(locks[flank],locks[flank+1],fract(row));
    slope=mix(locks[mid+1]-locks[mid],locks[flank+1]-locks[flank],abs(across))*16.12;
    return mix(spine,side,abs(across));
  }
  // Surface strands turn first. The denser layer against the robe follows
  // later. Apply a small rotation about the spine plus lift from the airflow.
  // The contact shadow uses the same deflection as the inner locks.
  vec2 sweep(vec3 p,float layer){
    float yaw=mix(wake.y,wake.x,layer);
    float air=mix(wake.w,wake.z,layer);
    vec2 motion=vec2(p.z,-p.x)*yaw-.5*yaw*yaw*p.xz;
    motion.y+=air*(layer-.19)+(wake.z-wake.w)*.39;
    return motion;
  }
  vec3 swing(vec3 rest,bool front,float t,float tint,out vec3 bend){
    float free=smoothstep(.02,.39,t);
    float phase=tint*2780.+t*3.1;
    vec3 slope;
    vec3 drift=trail(rest,slope);
    if(front){
      drift=vec3(-.34*drift.x,.43*drift.y,-.12*drift.z);
      drift.x+=.39*response.w*t;
      drift*=free*(.94+.105*sin(phase));
      drift.x+=free*t*t*.0016*sin(phase+stride.x*2.71);
      // The rising sleeve brushes the outside of the chest lock in a sprint.
      float brushed=smoothstep(.092,.119,abs(rest.x))*smoothstep(.70,1.,t);
      drift.x-=sign(rest.x)*.006*stride.z*brushed;
      bend=drift*5.4;
    }else{
      float depth=rest.z+1.36*rest.x*rest.x;
      float layer=smoothstep(.113,.159,depth);
      layer=.78*layer+.11+.11*sin(tint*2780.);
      float roll=sin(phase);
      float stretch=free*(.953+.064*roll);
      drift*=stretch;
      vec2 slip=sweep(rest,layer);
      float drop=clamp((1.408-rest.y)*2.57,0.,1.);
      float weight=drop*drop*(2.-drop);
      vec2 released=drift.xz+slip*weight;
      released.x+=t*t*free*.0017*sin(phase+stride.x*2.71);
      released.y=max(0.,released.y);
      // The robe supports the inner locks beside the raised nape.
      // Keep them on that shoulder until they pass the fold.
      float supported=smoothstep(1.310,1.400,rest.y)*(1.-smoothstep(1.410,1.470,rest.y));
      supported*=smoothstep(.038,.070,abs(rest.x))*(1.-smoothstep(.124,.158,rest.z));
      released.x*=1.-.90*supported;
      // Lift by the loss in vertical reach. Tilt reflections according to
      // the local change across adjacent spring rows.
      float lift=dot(released-drift.xz,released+drift.xz);
      drift.y=max(0.,drift.y+1.76*lift);
      drift.xz=released;
      bend=slope*stretch;
      bend.xz+=slip*(2.57*drop*(4.-3.*drop));
      bend.y=max(0.,bend.y+6.*lift);
      bend.x*=1.-.90*supported;
      if(released.y==0.)bend.z=0.;
    }
    // Use the same pivot and neck weight as the scalp until the lock
    // reaches the collar. A head turn must not expose its buried root.
    float root=smoothstep(1.476,1.543,rest.y);
    if(root>0.)rest=mix(rest,(headPose*vec4(rest,1.)).xyz,root);
    return rest+drift;
  }
`

function attachFlyaways(outfit,upper,headPose,locks,stride,response,wake){
  const source=outfit.geometry
  const start=source.drawRange.count
  if(start>=source.index.count)return
  const first=source.index.getX(start)
  const {position,fall,uv,color}=source.attributes
  const count=position.count-first
  const centres=new Float32Array(3*count)
  const spans=new Float32Array(3*count)
  for(let i=0;i<count;i+=2){
    const a=first+i,b=a+1
    const x=position.getX(a),y=position.getY(a),z=position.getZ(a)
    const dx=position.getX(b)-x,dz=position.getZ(b)-z
    for(let j=i;j<i+2;j++){
      centres[3*j]=x+.5*dx
      centres[3*j+1]=y
      centres[3*j+2]=z+.5*dz
      spans[3*j]=.5*dx
      spans[3*j+2]=.5*dz
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(centres,3))
  geo.setAttribute('halfSpan',new T.BufferAttribute(spans,3))
  for(const [key,att] of Object.entries({fall,uv,color})){
    geo.setAttribute(key,new T.BufferAttribute(att.array.subarray(first*att.itemSize),att.itemSize,att.normalized))
  }
  const indices=source.index.array.slice(start)
  for(let i=0;i<indices.length;i++)indices[i]-=first
  geo.setIndex(new T.BufferAttribute(indices,1))
  geo.boundingSphere=source.boundingSphere
  const viewport=new T.Vector4()
  const material=new T.ShaderMaterial({
    lights:true,side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      upper:{value:upper},headPose:{value:headPose},locks:{value:locks},wake:{value:wake},viewport:{value:viewport},
      stride:{value:stride},response:{value:response}
    },
    vertexShader:hairMotion+`
      attribute vec3 fall;
      attribute vec3 halfSpan;
      uniform mat4 upper;
      uniform vec4 viewport;
      varying vec2 coverage;
      varying vec4 fibre;
      void main(){
        vec3 bend;
        vec3 point=swing(position,position.z<0.,uv.y,color.r,bend);
        vec4 eye=modelViewMatrix*upper*vec4(point,1.);
        vec4 clip=projectionMatrix*eye;
        vec3 axis=mat3(modelViewMatrix)*mat3(upper)*(fall+bend);
        vec2 slope=axis.xy+axis.z*eye.xy/max(.001,-eye.z);
        vec2 crosswise=vec2(-slope.y,slope.x)*inversesqrt(max(1.e-12,dot(slope,slope)));
        float scale=.5*viewport.w*projectionMatrix[1][1]/max(.001,clip.w);
        vec3 span=mat3(modelViewMatrix)*mat3(upper)*halfSpan;
        vec2 projected=span.xy+span.z*eye.xy/max(.001,-eye.z);
        float crossSection=abs(dot(projected,crosswise));
        float across=length(halfSpan);
        float r=max(crossSection,across*(1.-.53*smoothstep(.00067,.00139,across)))*scale;
        coverage=vec2((uv.x*2.-1.)*(r+.72),r);
        clip.xy+=coverage.x*crosswise*clip.w*2./viewport.zw;
        gl_Position=clip;
        vec3 sky=mat3(viewMatrix)*vec3(0.,1.,0.);
        float arc=dot(normalize(axis),normalize(-eye.xyz)+.31*sky)+.08*sin(uv.y*8.+color.r*3100.);
        float sheen=exp2(-14.*arc*arc);
        float fade=1.-smoothstep(1.33,3.25,-eye.z/projectionMatrix[1][1]);
        float density=mix(.75,1.,smoothstep(.00033,.0015,across));
        float rear=step(0.,position.z);
        vec3 skyLight=mix(vec3(.016,.016,.013),vec3(.014,.0138,.0119),rear);
        vec3 wire=color*(.69-.22*rear)+skyLight*sheen;
        fibre=vec4(wire,density*fade);
      }
    `,
    fragmentShader:`
      #include <common>
      #include <lights_pars_begin>
      varying vec2 coverage;
      varying vec4 fibre;
      void main(){
        float radius=coverage.y;
        float weight=clamp(min(2.*radius,radius+.5-abs(coverage.x)),0.,1.);
        float light=.64;
        #if NUM_DIR_LIGHTS > 0
          light=clamp(.64+.17*directionalLights[0].color.g,.45,1.25);
        #endif
        gl_FragColor=vec4(fibre.rgb*light,weight*fibre.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  material.forceSinglePass=true
  const strands=new T.Mesh(geo,material)
  strands.name='清灵 · 披发细丝'
  strands.onBeforeRender=renderer=>renderer.getCurrentViewport(viewport)
  outfit.add(strands)
}

// The V ends on an actual fold 5 mm above the fitted neckline. Let the
// joined rows down together before skinning. Bind coordinates still carry
// the dyed edges. Fade out below the first row that can turn with the jaw.
export const settleFacing=`
  void easeNeckline(inout vec3 p,inout vec3 normal){
    if(p.y<=1.424 || p.y>=1.469 || abs(p.x)>=.042 || p.z>=-.022 || p.z<=-.078)return;
    vec3 q=p-vec3(0.,1.461,-.05);
    vec3 span=vec3(.042,q.y<0. ? .037 : .008,.028);
    vec3 t=q/span;
    vec3 w=1.-t*t;
    vec3 area=w*w;
    float fall=.0053*area.x*area.y*area.z;
    vec3 slope=4.*.0053*t*w*area.yzx*area.zxy/span;
    p.y-=fall;
    normal.y/=1.+slope.y;
    normal.xz-=normal.y*slope.xz;
    normal=normalize(normal);
  }
`

const hemRadius=.185
const pattern=hairMotion+settleFacing+`
  attribute vec3 part,fall;
  varying vec3 vFall;
  uniform mat4 bones[9];
  uniform vec4 action,train;
  uniform vec2 hemLift;
  uniform mat3 hemSurface;
  uniform vec3 contact[8],sleeves[2];
  uniform vec4 resting;
  varying vec3 vThread;
  varying vec3 vRest;
  varying float vOcclusion,vInsert,vMend;
  float roundMax(float a,float b,float radius){
    float d=max(0.,radius-abs(a-b));
    return max(a,b)+d*d*(.25/radius);
  }
  // Evaluate a cubic B-spline and both its spatial derivatives. Use the
  // very same slope for the silk highlight and the edge of the fold.
  uniform vec4 skirting[23];
  vec3 leadingFold(vec3 p){
    float height=clamp(20.*p.y,1.,20.999);
    int index=int(height);
    float t=fract(height),s=1.-t;
    vec4 a=skirting[index-1],b=skirting[index];
    vec4 c=skirting[index+1],d=skirting[index+2];
    vec4 row=(s*s*s*a+(4.-6.*t*t+3.*t*t*t)*b+(4.-6.*s*s+3.*s*s*s)*c+t*t*t*d)/6.;
    vec4 slope=10.*(s*s*(b-a)+(1.+2.*s*t)*(c-b)+t*t*(d-c));
    vec2 across=p.xx-row.xz;
    vec2 depth=row.yw-4.24*across*across;
    vec2 dx=-8.48*across,dy=slope.yw-dx*slope.xz;
    if(action.x>0.){
      // Astride the saddle, continue the inside of each knee along
      // its tangent. Fade below the hanging cords, including the slope.
      vec2 inward=vec2(1.,-1.);
      vec2 span=max(vec2(0.),inward*across-.10);
      float h=clamp((p.y-.556)/.216,0.,1.);
      float pull=action.x*(1.-h*h*(3.-2.*h));
      vec2 tilt=8.48*pull*inward*span;
      depth+=4.24*pull*span*span;
      dx+=tilt;
      dy-=tilt*slope.xz+4.24*action.x*(6./.216)*h*(1.-h)*span*span;
    }
    float w=clamp(.5+.5*(depth.x-depth.y)/.085,0.,1.);
    return vec3(roundMax(depth.x,depth.y,.085),mix(dx.y,dx.x,w),mix(dy.y,dy.x,w));
  }
  // At a running stop the supporting foot can land outside the side fold.
  // Give the seam its width first so the knee can round the front panel.
  float sideClearance(vec3 point,float side){
    int leg=side<0.?0:4;
    vec3 knee=contact[leg],ankle=contact[leg+1];
    float shin=clamp((knee.y-point.y)/max(.075,knee.y-ankle.y),0.,1.);
    float thigh=clamp((point.y-knee.y)/max(.074,.91-knee.y),0.,1.);
    float centre=mix(side*mix(knee.x,ankle.x,shin),.074,thigh);
    float curve=smoothstep(.071,.124,side*knee.x)*(1.-smoothstep(.684,.765,point.y));
    return centre+.063+.016*thigh-.003*shin+.012*curve*smoothstep(.0,.36,thigh);
  }
  uniform vec3 cords[48];
  float cordShade(vec3 point,int start,int count){
    float high=cords[start].y,low=cords[start+count].y;
    float t=clamp((high-point.y)/max(.01,high-low),0.,.9999)*float(count);
    int i=start+int(t);
    vec3 centre=mix(cords[i],cords[i+1],fract(t));
    float fringe=smoothstep(float(count)-8.,float(count)-5.5,t);
    vec3 delta=point-centre;
    float gap=max(0.,delta.z);
    float radius=.010+.014*fringe+.27*gap;
    vec2 offset=delta.xy/vec2(radius,.037);
    float contact=1.-smoothstep(.008,.058,gap);
    return (.24+.15*fringe)*contact*exp(-dot(offset,offset));
  }
  float rearClearance(int offset,vec3 point){
    vec3 knee=contact[offset],ankle=contact[offset+1],shoe=contact[offset+2];
    float t=(knee.y+.052-point.y)/max(.13,knee.y-ankle.y+.089);
    vec3 shin=mix(knee,ankle,smoothstep(0.,1.,t));
    float side=point.x-shin.x;
    float high=max(0.,point.y-knee.y+.037);
    float calf=shin.z+.065-4.15*side*side-1.76*high*high-.27*high;
    // Keep the cloth tangent to a bending leg. A swinging heel can emerge
    // *below* the hem. It must not stretch the entire back panel out with it.
    float dx=point.x-shoe.x;
    float dy=max(0.,point.y-ankle.y);
    float ankleLine=ankle.z+.057-4.48*dx*dx-3.3*dy*dy-.217*dy;
    // Carry the back seam over the calf. Release any isolated kick
    // from the heel once it has cleared the lower edge of the lining.
    float lifted=smoothstep(.235,.51,ankle.z)*smoothstep(.191,.451,ankle.y);
    float behind=max(.0,point.y-shoe.y);
    float rear=shoe.z+.032-5.3*dx*dx-2.52*behind*behind-.43*behind;
    float shell=roundMax(calf-.028*lifted,ankleLine-.079*lifted,.093);
    return roundMax(shell,rear-.145*lifted,.082);
  }
  float rearThigh(vec3 knee,float hipX,vec3 p){
    float t=clamp((p.y-knee.y)/max(.07,.91-knee.y),0.,1.);
    float dx=p.x-mix(knee.x,hipX,t);
    float below=max(0.,knee.y-p.y);
    return knee.z*(1.-t)+.087-5.48*dx*dx-3.15*below*below;
  }
  float sweepHeight(float x){
    vec2 span=abs(vec2(x)-vec2(contact[2].x,contact[6].x));
    vec2 kick=hemLift*(1.-smoothstep(.038,.378,span));
    return max(kick.x,kick.y);
  }

  // Evaluate the moving shoe upper in pelvis space. Let the cloth ride
  // over the instep, toe and heel as the ankle rolls onto a higher stone.
  float shoeDrop(vec2 delta){
    // Leave the rounded last along a tangent. Continuing the parabola
    // down to the floor squeezes a whole pleat into a single ridge.
    float d=length(delta);
    float arc=min(.106,d);
    return 4.4*arc*(2.*d-arc);
  }
  float shoeLevel(mat4 shoe,vec2 point){
    vec3 toe=(shoe*vec4(0.,.064,-.157,1.)).xyz;
    vec3 throat=(shoe*vec4(0.,.134,-.053,1.)).xyz;
    vec3 cuff=(shoe*vec4(0.,.137,.023,1.)).xyz;
    vec2 dt=point-toe.xz,dm=point-throat.xz,dh=point-cuff.xz;
    float top=roundMax(throat.y-shoeDrop(dm),cuff.y-shoeDrop(dh),.027);
    return roundMax(top,toe.y-shoeDrop(dt),.028)+.029;
  }

  // A lifted edge reaches a higher section of the shin. Support it
  // against that section, including an ankle nearly level with the knee.
  float shinCover(int leg,vec3 point,float facing){
    vec3 ankle=contact[leg+1],axis=contact[leg]-ankle;
    float t=clamp((dot(point.xy-ankle.xy,axis.xy)+facing*axis.z/14.)/
                  max(.0018,dot(axis.xy,axis.xy)),0.,1.);
    vec3 centre=ankle+t*axis;
    vec2 gap=point.xy-centre.xy;
    return facing*centre.z+.064-7.*dot(gap,gap);
  }

  // The shoulder fabric slides over the ribs as the arm flexes. Read the
  // posed humerus in the chest frame, including the final wrist clearance.
  // The correction ends before the collar and the elbow hinge.
  void shoulderDrape(vec3 p,inout vec3 pos,inout vec3 normalNow){
    float reach=abs(p.x);
    float side=sign(p.x);
    mat3 chest=mat3(bones[0]);
    // The two lining panels used to overlap behind the sleeve seam.
    // Bend them towards opposite sides of one rounded armhole in the
    // chest frame. Release the constraint at the shared row on the cap.
    if(p.y>1.121 && p.y<1.25){
      vec3 u=clamp((p.y-vec3(1.121,1.220,1.112))/vec3(.036,.03,.128),0.,1.);
      vec3 k=u*u*(3.-2.*u);
      vec3 dk=6.*u*(1.-u)/vec3(.036,.03,.128);
      float gate=.667*k.x*(1.-k.y);
      float dg=.667*(dk.x*(1.-k.y)-k.x*dk.y);
      float role=2.*part.x-1.;
      float waist=(side<0.?.123:.131)+.022*k.z;
      float offset=role*(side*dot(pos-bones[0][3].xyz,chest[0])-waist)-.0092;
      float t=clamp(.5-offset/.051,0.,1.);
      float move=.0255*t*t+max(0.,-.0255-offset);
      pos+=chest[0]*(move*gate*side*role);
      float dx=gate*t;
      float dy=side*(role*dg*move+.022*dk.z*dx);
      normalNow+=(chest[0]*dx-chest[1]*dy)*(dot(chest[0],normalNow)/(1.-dx));
    }
    mat3 arm=mat3(bones[p.x<0.?1:4]);
    vec3 direction=(arm*vec3(.1644*side,-.9864,0.))*chest;
    float spread=clamp(1.27*(side*direction.x-.131),0.,1.);
    float swing=direction.z-.075;
    // Return the front of the armhole over the side seam. Shape both
    // layers with the same shear, preserving the space between them.
    if(p.y>1.066 && p.y<1.326){
      vec3 q=(pos-bones[0][3].xyz)*chest;
      vec2 uv=vec2(side*q.x,p.y);
      vec2 lo=clamp((uv-vec2(.079,1.066))/vec2(.049,.092),0.,1.);
      vec2 hi=clamp((uv-vec2(.172,1.228))/vec2(.071,.098),0.,1.);
      vec2 a=lo*lo*(3.-2.*lo);
      vec2 b=1.-hi*hi*(3.-2.*hi);
      vec2 grad=6.*lo*(1.-lo)*b/vec2(.049,.092)-6.*hi*(1.-hi)*a/vec2(.071,.098);
      vec2 support=a*b;
      float slope=(.176-.021*side)*(1.-.85*smoothstep(.06,.53,spread+.48*abs(swing)));
      float amount=slope*(q.z+.012);
      vec3 turn=vec3(grad*support.yx*amount,slope*support.x*support.y);
      turn.yz*=side;
      pos-=chest[0]*(side*amount*support.x*support.y);
      normalNow+=chest*turn*(dot(chest[0],normalNow)/(1.-turn.x));
    }
    float effort=smoothstep(.06,.78,abs(swing));
    float breath=sin(1.87*stride.x-.32)*(1.-stride.y);
    vec3 roll=vec3(0.,.015*spread+.006*effort+.0016*breath,.021*swing);
    vec2 t=clamp((vec2(reach,p.y)-vec2(.082,1.147))/vec2(.107,.223),0.,1.);
    vec2 gain=t*t*(3.-2.*t);
    vec2 gradient=6.*t*(1.-t)*gain.yx*vec2(side/.107,1./.223);
    vec3 offset=chest*roll;
    pos+=offset*gain.x*gain.y;
    normalNow-=chest*vec3(gradient,0.)*dot(normalNow,offset)/(1.+gradient.y*roll.y);

    // The two caps turn back into the armhole at the same height.
    // Round them away from each other on the inside of the stitched rim.
    if(p.y>1.198 && p.y<1.30){
      vec2 centre=vec2(.174-.006*side,.012);
      vec2 inner=(vec2(reach,p.z)-centre)/vec2(.034,.05-.006*side);
      float pocket=1.-smoothstep(.01,1.,dot(inner,inner));
      float depth=smoothstep(1.198,1.251,p.y)*(1.-smoothstep(1.27,1.30,p.y));
      pos+=chest[1]*((1.-2.*part.x)*.019*pocket*depth);
    }

    // A valley connects the top tuck to the seam at the armpit. Flexion
    // loads the front and back folds differently. Opening the arm releases
    // the fabric and lets sky light back into the valley.
    float back=smoothstep(-.034,.038,p.z);
    float rise=clamp((p.y-1.147)/.227,0.,1.);
    float crease=.141+.034*rise+.007*back-.004*side;
    crease+=.004*sin(20.*p.y+side)+.008*swing*(back-.5);
    float web=smoothstep(1.04,1.13,p.y)*(1.-smoothstep(1.237,1.357,p.y));
    float quiet=1.-smoothstep(.028,.48,spread+.64*abs(swing));
    float closing=mix(.34,1.,quiet);
    vec2 lip=(vec2(reach,p.z)-vec2(crease,.014))/vec2(.031,.11);
    float hollow=exp(-dot(lip,lip));
    vOcclusion+=(1.-vOcclusion)*web*closing*(.79*hollow+.145*exp(-lip.x*lip.x*.39));

    float tension=clamp(.77+(back-.5)*1.22*swing-.62*spread,.13,1.);
    float top=smoothstep(1.085,1.237,p.y)*(1.-smoothstep(1.337,1.429,p.y));
    float face=smoothstep(.008,.061,abs(p.z));
    float weight=face*top*tension;
    float axis=.181+.16*(1.34-p.y)+.008*back-.009*side;
    axis+=.005*sin(25.*p.y+side)+.011*swing;
    float flute=(reach-axis)/.014;
    float fan=(reach-axis-.034-.102*(1.32-p.y))/.021;
    float primary=exp(-flute*flute);
    float returnFold=exp(-fan*fan);
    float slope=weight*(.46*flute*primary+.31*fan*returnFold);
    float pull=weight*(.0032*primary+.0033*returnFold);
    pos-=chest[2]*(sign(p.z)*pull);
    vec2 tilt=vec2(side,.16-.125*cos(25.*p.y+side));
    normalNow-=chest*vec3(tilt,0.)*(slope*sign(p.z)*dot(normalNow,chest[2]));
    normalNow=normalize(normalNow);
    vOcclusion+=(1.-vOcclusion)*weight*(.36*primary+.24*returnFold);
  }

  // Carry the pull down and across the bias of the back panel. The
  // lining near the ankles trails less than the embroidered outer edge.
  void sweepTrain(vec3 rest,inout vec3 point,inout vec3 normal){
    vec3 t=clamp((vec3(.77-rest.y,rest.z+.094,rest.y-.085))/vec3(.62,.269,.15),0.,1.);
    vec3 f=t*t*(3.-2.*t);
    vec3 df=6.*t*(1.-t)/vec3(-.62,.269,.15);
    float edge=f.x;
    float cloth=f.y*(.48+.52*f.z);
    float weight=edge*cloth;
    float across=rest.x*3.9;
    float drift=mix(train.x,train.y,edge);
    float turn=train.y-train.w;
    vec3 crest=vec3(
      drift+.39*across*turn+.37*across*train.z,
      .21*train.z+across*(.31*drift+.18*train.w),
      train.z-across*(.59*train.x+.46*turn)
    );
    // A diagonal fold opens towards the supporting side and rolls out
    // with the delayed edge. No free-running oscillation while at rest.
    float bias=19.*rest.x+7.*rest.y;
    vec2 phase=vec2(sin(bias),cos(bias));
    vec3 pleat=vec3(.26,.67,1.)*.17;
    crest+=pleat*dot(phase,train.xy);
    float roll=weight*dot(normal,pleat)*dot(vec2(phase.y,-phase.x),train.xy);
    point+=weight*crest;
    // First order inverse transpose of the same shear, before fitting
    // the rear pleat around the calf and lifting it over the shoe.
    float slope=dot(normal,crest);
    float delay=weight*(train.y-train.x)*(normal.x+.31*across*normal.y);
    vec3 delta=vec3(.39*turn+.37*train.z,.31*drift+.18*train.w,-.59*train.x-.46*turn);
    normal.xy-=vec2(19.,7.)*roll;
    normal.x-=3.9*weight*dot(normal,delta);
    normal.y-=df.x*(cloth*slope+delay)+.52*df.z*edge*f.y*slope;
    normal.z-=df.y*edge*(.48+.52*f.z)*slope;
  }

  vec3 cloth(vec3 rest, inout vec3 N){
    vFall=part.x<.5 ? fall : vec3(0.);
    vThread=vec3(part.x,part.yz/255.);
    vRest=rest;
    vOcclusion=0.;
    vInsert=0.;
    // The body uses the third component for restored shirt and skirt panels. On the sleeves it controls the turned-in lining.
    vMend=part.x<.5?vThread.z:0.;
    if(part.x<.5)vThread.z=0.;
    if(part.x>3.5){
      vec3 bend;
      rest=swing(rest,part.x>4.5,uv.y,color.r,bend);
      vFall=normalMatrix*mat3(bones[0])*(fall+bend);
      N-=fall*dot(N,bend);
      N=mat3(bones[0])*N;
      return (bones[0]*vec4(rest,1.)).xyz;
    }
    if(part.x>1.5){
      mat4 shoe=part.x<2.5?bones[7]:bones[8];
      N=mat3(shoe)*N;
      return (shoe*vec4(rest,1.)).xyz;
    }
    easeNeckline(rest,N);
    float x=rest.x,y=rest.y,z=rest.z;
    float side=sign(x),reach=abs(x);
    if(y>1.035 && reach<.159){
      vec3 slope;
      vec3 drag=trail(rest,slope);
      float drop=clamp((1.408-y)*2.57,0.,1.);
      vec2 contactOffset=drag.xz+sweep(vec3(x,y,.134),.29)*drop*drop*(2.-drop);
      contactOffset.y=max(0.,contactOffset.y);
      float nape=smoothstep(.052,.117,z);
      float chest=1.-smoothstep(-.111,-.048,z);
      // Continuous contact across the original UV cuts at the nape.
      float roots=smoothstep(1.362,1.453,y);
      float tuft=1.-smoothstep(.011,.026,abs(x+.077));
      float fan=1.-smoothstep(.045,.081,abs(x+.002));
      float attached=mix(tuft,fan,step(0.,z));
      vThread.y=mix(vThread.y,roots*attached,vMend);
      // Ambient contact on the cloth recedes as the hair leaves the back.
      float lock=(x+.008-contactOffset.x)/(.071+.23*contactOffset.y);
      float shadow=nape*exp(-lock*lock)*smoothstep(1.035,1.169,y)*exp(-17.*contactOffset.y);
      float braid=(x+.085+.34*drag.x)/.021;
      float front=chest*exp(-braid*braid)*smoothstep(1.13,1.215,y);
      float collar=smoothstep(1.338,1.457,y)*(1.-smoothstep(.059,.127,reach));
      vOcclusion=.42*shadow+.42*front+.29*collar;
    }
    // The source scan contains a second raised fastener. Recover the
    // cloth plane from the slopes beside it, including the pin and links.
    if(part.x<.5 && y>1.093 && y<1.354 && reach<.068 && z<-.079){
      float drop=1.303-y;
      float badge=1.-smoothstep(.032,.047,length(vec2(x-.016,drop)));
      float plane=.116+.307*drop-1.06*drop*drop+.047*(x-.016);
      float relief=.94*badge*smoothstep(.089,.102,-z);
      rest.z+=relief*max(0.,-z-plane+.0012);
      N=normalize(mix(N,vec3(-.047,.307-2.12*drop,-1.),relief));
      float box=smoothstep(1.165,1.189,y)*(1.-smoothstep(1.228,1.263,y));
      float width=.011+.009*box;
      float panel=(1.-smoothstep(width,width+.012,abs(x-.01)))*
        smoothstep(1.111,1.138,y)*(1.-smoothstep(1.26,1.281,y))*smoothstep(.095,.115,-z);
      float facing=.123+clamp(.134*(1.275-y),0.,.016);
      rest.z+=.87*panel*max(0.,-rest.z-facing);
      N=normalize(mix(N,vec3(-.074,.131,-.989),.96*panel));
      vInsert=max(panel,relief);
    }
    float time=stride.x,pace=stride.y,run=stride.z,flight=stride.w;
    // Use the same shoulder blend above the seam on both sides of the cut.
    float crown=smoothstep(.092,.204,reach)*(1.-smoothstep(1.355,1.43,y));
    float sleeve=mix(part.x,crown,smoothstep(1.175,1.245,y));
    mat4 joint=bones[0];
    if(sleeve>.0001){
      int i=x<0.?1:4;
      float bend=1.-smoothstep(1.051,1.241,y);
      // The inner and outer cuffs turn together near the hand. The rear
      // corner hangs from the forearm and lags behind during the swing.
      float opening=(1.-smoothstep(.836,.942,y))*(1.-smoothstep(-.021,.097,z));
      float wrist=mix(.43*opening,.85,vThread.z);
      mat4 arm=bones[i]*(1.-bend)+bones[i+1]*bend;
      arm=arm*(1.-wrist)+bones[i+2]*wrist;
      joint=joint*(1.-sleeve)+arm*sleeve;
    }
    float upper=smoothstep(.966,1.158,y);
    float bound=mix(upper,1.,sleeve);
    N=normalize(mix(N,mat3(joint)*N,bound));
    vec3 pos=mix(rest,(joint*vec4(rest,1.)).xyz,bound);
    if(part.x>.5){
      // The cut runs from the cap to the thumb, opening into a broader
      // second fold over the forearm. The lining shares the same bend.
      int armIndex=x<0.?1:4;
      mat3 frame=mat3(joint);
      float curl=1.-dot(bones[armIndex][1].xyz,bones[armIndex+1][1].xyz);
      float drop=1.243-y;
      float arc=11.*drop+.78*side+.4*sign(z);
      float back=smoothstep(.014,.064,z);
      float grain=.076+.064*cos(arc)+.020*back;
      vFall=normalMatrix*frame*vec3(-side*grain,1.,-.068);
      if(y>.748 && y<1.243){
        float gathered=smoothstep(.008,.27,curl);
        float span=smoothstep(.801,.925,y)*(1.-smoothstep(1.17,1.243,y));
        float support=span*smoothstep(.135,.17,reach)*smoothstep(.018,.058,abs(z));
        float tuck=.163+.076*drop+.0058*sin(arc)+.002*side+.006*gathered;
        tuck+=back*(.010+.020*drop);
        vec2 width=vec2(.015,.025)+drop*vec2(.008,.019);
        vec2 along=(reach-tuck-vec2(0.,.047+.043*drop))/width;
        vec2 trough=exp(-along*along);
        vec2 cut=vec2(.0108+.0018*gathered+.0013*back,.0058)*support*trough;
        float offset=cut.x+cut.y;
        vec2 gradient=2.*along*cut/width;
        float slope=gradient.x+gradient.y;
        float rise=grain*slope+.043*gradient.y;
        pos-=frame[2]*(sign(z)*offset);
        N=normalize(N-frame*vec3(side*slope,rise,0.)*(dot(N,frame[2])*sign(z)));
        float valley=dot(trough,vec2(.75,.215));
        vOcclusion+=(1.-vOcclusion)*support*valley;
      }
      // The hanging section trails the wrist and settles vertically on a lift.
      float slack=smoothstep(-.009,.104,z)*(1.-smoothstep(.746,1.109,y));
      slack*=1.-vThread.z;
      vec3 lag=sleeves[x<0.?0:1];
      // Both faces of the return move as one at the tip. Driving the
      // fold independently here makes it turn through itself on a swing.
      float fold=sin(46.*y+19.*z+5.*side);
      pos+=lag*slack*.94;
      pos.y-=slack*.19*max(0.,pos.y-y);
      // Shape the opening around the moving wrist in pelvis space.
      // Both faces follow the same monotonic map, including the return.
      float weight=x<0.?resting.x:resting.y;
      if(weight>0. && pos.y<1.183){
        vec4 anchor=vec4(side*.224,.864,side<0.?-.063:-.049,1.);
        vec3 hand=(bones[x<0.?3:6]*anchor).xyz;
        float upperEdge=clamp((pos.y-1.072)/.111,0.,1.);
        float fall=weight*(1.-smoothstep(0.,1.,upperEdge));
        float rise=pos.y-hand.y;
        float front=hand.z-.035+.236*rise-pos.z;
        float rear=pos.z-hand.z-.052;
        float foldBack=.818*roundMax(0.,front,.045)-.24*roundMax(0.,rear,.041);
        float tip=.822-pos.y;
        // Draw the trailing corner down and let the hem lift over
        // the centre of the forearm. Preserve the inside of the cuff.
        float tilt=smoothstep(.065,.171,-z)*(1.-smoothstep(.847,.977,y));
        pos.z+=fall*foldBack;
        pos.y-=weight*(.058*roundMax(0.,tip,.049)+.042*tilt);
        // Apply the inverse transpose of the depth and height slopes.
        float tuck=.818*clamp(.5+front/.09,0.,1.);
        float squeeze=tuck+.24*clamp(.5+rear/.082,0.,1.);
        float ease=6.*upperEdge*(1.-upperEdge)*weight/.111;
        N.z/=1.-fall*squeeze;
        N.y-=N.z*(fall*tuck*.236-ease*foldBack);
        N.y/=1.+weight*.058*clamp(.5+tip/.098,0.,1.);
        // The return opens behind the wrist then turns back in. Let
        // the fabric nearest the skirt take the shallower fold.
        float span=clamp((pos.z+.023)/.097,0.,1.);
        float outside=clamp((abs(pos.x)-.19)/.109,0.,1.);
        float width=.7+.3*smoothstep(0.,1.,outside);
        float curtain=weight*smoothstep(0.,1.,span);
        vec2 layer=(pos.y-vec2(.826,.738))/.071;
        vec2 pleats=vec2(.018,-.003)*exp(-layer*layer);
        float turn=pleats.x+pleats.y;
        pos.z+=curtain*width*turn;
        N.z/=1.+turn*weight*width*6.*span*(1.-span)/.097;
        N.y+=N.z*curtain*width*2.*dot(pleats,layer)/.071;
        N.x-=N.z*curtain*turn*side*1.8*outside*(1.-outside)/.109;
        // The hand presses the folded panel against the hip. Balance both
        // sides so the hanging pipa pouches round symmetrically without a spike.
        float drop=weight*smoothstep(.004,.086,z)*(1.-smoothstep(.79,.97,pos.y));
        float press=drop*mix(.73,.88,smoothstep(.654,.828,pos.y));
        float pressGain=side>0.?.565:.420;
        float aboveHip=abs(pos.x)-.176;
        pos.x-=side*press*pressGain*roundMax(0.,aboveHip,.026);
        pos.z+=drop*(.005-.08*(abs(pos.x)-.211));
        float compression=pressGain*press*clamp(.5+aboveHip/.052,0.,1.);
        N.x=N.x/(1.-compression)+.08*side*drop*N.z;
        // Ease the high front outer-cuff bulge gently down and in so the wide
        // sleeve sweeps smoothly from sloping shoulder to cuff hem without thinning the back.
        float cuffEase=weight*(1.-vThread.z)*(1.-smoothstep(-.01,.055,pos.z))*
          smoothstep(.235,.325,abs(pos.x))*
          smoothstep(.825,.885,pos.y)*(1.-smoothstep(.925,1.035,pos.y));
        pos.x-=side*.011*cuffEase;
        pos.y-=.011*cuffEase;
        // Fold the bell in from the outside. Measure the limit from
        // the moving wrist so the return clears the hand on landing.
        float room=side*(pos.x-hand.x)-.046;
        vec2 u=clamp(vec2(room/.081,(pos.y-.851)/.204),0.,1.);
        vec2 g=u*u*(3.-2.*u);
        vec2 dg=6.*u*(1.-u)/vec2(.081,.204);
        float amount=.018*weight;
        pos.x-=side*amount*g.x*(1.-g.y);
        N.x/=1.-amount*dg.x*(1.-g.y);
        N.y-=side*amount*g.x*dg.y*N.x;
      }
      // The return drapes inward behind a moving wrist. Gather
      // the loose silk before resolving contact with the thigh.
      float carry=(x<0.?resting.z:resting.w)*(1.-smoothstep(.16,.64,vThread.z));
      if(carry>0. && pos.y<1.049){
        vec4 pivot=vec4(side*.224,.864,side<0.?-.063:-.049,1.);
        float wristDepth=(bones[x<0.?3:6]*pivot).z;
        vec2 u=clamp(vec2(1.049-pos.y,pos.z-wristDepth)/vec2(.215,.166),0.,1.);
        vec2 w=smoothstep(vec2(0.),vec2(1.),u);
        // The last fold can spread beneath the hand. Carry the tip
        // inward as one sheet instead of squeezing it to a point.
        float corner=clamp((.868-pos.y)/.186,0.,1.);
        float release=.72*smoothstep(0.,1.,corner);
        // Let the return open as the wrist swings forward. Behind
        // the hip it folds back in, leaving the fingers clear.
        float reach=1.-smoothstep(-.269,-.097,wristDepth);
        float gather=carry*(.782-run*(.096+.244*reach));
        float width=abs(pos.x)-.149;
        float room=mix(width,.107,release);
        float pinch=gather*roundMax(0.,room,.057);
        float slope=gather*w.x*w.y*clamp(.5+room/.114,0.,1.);
        pos.x-=side*pinch*w.x*w.y;
        N.x/=1.-slope*(1.-release);
        N.yz+=side*N.x*pinch*6.*u*(1.-u)*w.yx/vec2(-.215,.166);
        N.y+=side*N.x*slope*(width-.107)*.72*6.*corner*(1.-corner)/.186;
      }
      // On the saddle the knees spread apart. Let the back of the sleeve
      // rest on the sloping lap while the cuff stays with the wrist.
      if(action.x>0. && slack>0.){
        float lap=.841+.58*(.325-abs(pos.x));
        float support=action.x*slack;
        float gather=support*roundMax(0.,lap-pos.y,.044);
        // Retain depth between tucked layers as the knee lifts the hem.
        vec2 lift=vec2(.22*side,.68);
        pos.xy+=lift*gather;
        float slope=support*clamp(.5+(lap-pos.y)/.088,0.,1.);
        vec2 gradient=slope*vec2(.58*side,1.);
        N.xy+=gradient*dot(N.xy,lift)/(1.-dot(gradient,lift));
      }
      N=normalize(N+slack*fold*vec3(-.073*side,.036,.024));
      // Fold the loose fabric around the moving hip. The skirt widens
      // below the sash, then recedes on either side of the side seam.
      // Blend across the whole fold, including both sides of UV seams.
      float waist=1.-smoothstep(1.022,1.106-.022*weight,y);
      float sway=1.-smoothstep(.071,1.067,pos.y);
      float depth=pos.z-sway*response.y;
      // At speed the raised knee fills the side panel below the belt.
      // The loose sleeve must follow that flare on its forward swing.
      float flareSlope=.033*run*pace;
      float radius=.176-.118*(pos.y-.92)-.139*max(0.,pos.y-.91)-(side<0.?.009:.001)*smoothstep(.94,1.07,pos.y);
      radius+=flareSlope*max(0.,.922-pos.y);
      // When the loaded thigh opens into a turn, the hanging fold
      // passes outside the supporting leg before returning to the hip.
      float swingOut=smoothstep(.106,.17,side*contact[x<0.?0:4].x);
      float gather=1.-smoothstep(.727,.933,pos.y);
      float sideLoad=swingOut*gather;
      radius+=.026*sideLoad;
      // Only carry the sleeve forward when the other knee is crossing
      // towards the centre. Keep the fold soft over a widening panel.
      vec3 rising=contact[x<0.?4:0];
      float crossing=smoothstep(.13,.265,-rising.z)*(1.-smoothstep(.051,.079,-side*rising.x));
      float frontLoad=smoothstep(.058,.135,-depth)*crossing*run*pace;
      float curve=.92-.52*frontLoad*gather;
      float hip=radius-curve*depth*depth+side*sway*response.x;
      float into=hip-side*pos.x;
      float yieldCloth=waist*(1.-action.x)*(1.-flight);
      yieldCloth*=1.-smoothstep(.155,.211,abs(depth)-.058*frontLoad);
      // Leave the wrist enough space inside the fitted cuff when the
      // forearm swings across the front. Preserve a rounded inner fold.
      float pressure=(.87-.08*sideLoad)*roundMax(.0,into+.007,.029);
      float cuff=smoothstep(.37,.98,vThread.z);
      float release=mix(pressure,min(.0016,pressure),cuff);
      pos.x+=side*yieldCloth*release;
      float contactWeight=yieldCloth*smoothstep(-.018,.014,into);
      float taper=.118+.139*smoothstep(.894,.926,pos.y);
      taper+=flareSlope*(1.-smoothstep(.907,.937,pos.y));
      taper+=.126*sideLoad*4.*(1.-gather);
      N.yz+=N.x*side*contactWeight*vec2(taper,2.*curve*depth);
      vOcclusion+=.22*contactWeight;
      // Once clear of the skirt the lower fold settles along its
      // curved side. Rotate the return and its normal together.
      if(weight>0. && pos.y<.968 && z>.004){
        float drape=weight*smoothstep(.004,.082,z)*(1.-smoothstep(.782,.968,pos.y));
        float angle=.057*drape;
        float c=cos(angle),s=side*sin(angle);
        mat2 roll=mat2(c,s,-s,c);
        pos.xz=roll*pos.xz;
        pos.z+=.045*drape*(z-.119);
        N.xz=roll*N.xz;
        float flare=clamp((.772-pos.y)/.173,0.,1.);
        float edge=clamp((abs(pos.x)-.183)/.062,0.,1.);
        float fan=.006*drape*smoothstep(0.,1.,flare);
        float rim=smoothstep(0.,1.,edge)-.96*smoothstep(.044,.083,pos.z);
        pos.x+=side*rim*fan;
        pos.z+=.36*fan;
        N.x/=1.+fan*6.*edge*(1.-edge)/.062;
        N.y+=(N.x*side*rim+.36*N.z)*.006*drape*6.*flare*(1.-flare)/.173;
      }
      // Ease the wrist opening along the thumb and over the knuckles.
      // The lining follows the hand even while making the sword sign.
      if(vThread.z>0. && y<.872){
        float along=z+(side<0. ? .063 : .049);
        float corner=(1.-smoothstep(.188,.231,reach))*(1.-smoothstep(.799,.838,y));
        float thumb=corner*(1.-smoothstep(-.022,.024,along));
        float knuckle=(1.-smoothstep(.832,.872,y))*(1.-smoothstep(-.036,-.001,along));
        mat3 wrist=mat3(bones[x<0.?3:6]);
        vec3 ease=vec3(-side*.0056*thumb,0.,-.0025*thumb-(.0027+.007*weight)*knuckle);
        // The raised cuff slides back along the forearm. Give the two
        // curled fingertips space between the palm and the inner seam.
        if(x>0.){
          float reveal=action.z*(1.-smoothstep(.788,.872,y));
          ease.y+=.032*reveal;
          ease.x-=.007*reveal*(1.-smoothstep(.19,.224,x));
        }
        pos+=wrist*ease*vThread.z;
      }
      // Shade the turned lining from its own opening. Its inside face
      // gets reflected light from the palm and the lower flap.
      vec3 radial=rest-vec3(side*.224,y,side<0.?-.063:-.049);
      float inside=1.-smoothstep(-.025,.018,dot(radial,normal));
      float tucked=smoothstep(.803,.88,y);
      vOcclusion+=vThread.z*(.47*inside+.26*tucked);
      float shade=smoothstep(.817,.86,uv.y)*(1.-smoothstep(.915,.96,uv.y));
      float crease=smoothstep(.024,.081,z)*(1.-smoothstep(.793,.879,y));
      if(uv.x<.0008)vOcclusion+=(1.-vOcclusion)*shade*(.46+.15*crease);
      // The inside of the sleeve sees very little sky while it is
      // beside the ribs. Measure the gap after the elbow has rotated.
      vec3 upperLocal=pos-bones[0][3].xyz;
      float torsoGap=abs(dot(upperLocal,bones[0][0].xyz))-.129;
      float inset=(1.-smoothstep(.146,.182,reach))*(1.-smoothstep(.061,.097,abs(z)));
      float underarm=smoothstep(.967,1.108,y)*(1.-smoothstep(1.206,1.251,y));
      vOcclusion+=.36*inset*underarm*(1.-smoothstep(.006,.089,torsoGap));
    }else if(y<1.067){
      float free=1.-smoothstep(.071,1.067,y);
      float twist=response.z*free*.48;
      float wave=sin(time*2.6+z*16.+8.*y+11.*x);
      float breeze=free*(.004+.007*pace+.015*flight)*wave;
      float swing=sin(action.w-3.6*free+3.1*x);
      float curl=free*free*(.011*pace+.018*run+.024*flight);
      // The lower edge of the outer panel turns into the stream after
      // the hips. Let the underside keep its weight close to the shoe.
      float trailing=smoothstep(.018,.177,z)*free*free;
      float eddy=trailing*(.58*response.x-.19*response.z+.009*flight*wave);
      pos.x+=free*(response.x-.3*z*twist)+breeze+curl*swing+eddy;
      pos.z+=free*(response.y+x*twist+.029*flight)+.6*breeze+curl*wave+trailing*(.18*response.y+.014*flight);
      float rise=pace*(.039+.047*run+.016*cos(2.*action.w-1.8*free));
      pos.y+=free*(flight*(.104+.39*z)+free*(rise+(.0034+.0096*pace)*wave+.032*pace*max(0.,z*5.)));
      sweepTrain(rest,pos,N);
      float ride=action.x;
      pos.x*=1.+ride*free*1.74;
      pos.y+=ride*free*(.34-.72*reach);
      float back=smoothstep(-.072,.137,z);
      float trailLift=sweepHeight(x);
      pos.y+=trailLift*free*back*(1.-ride);
      float toeRise=smoothstep(.064,.102,max(contact[3].y,contact[7].y));
      float activeFold=max(toeRise,smoothstep(0.,.106,max(ride,max(3.2*flight,pace))));
      float ankleBand=1.-smoothstep(.218,.436,y);
      float seam=smoothstep(.055,.115-.018*ankleBand,reach);
      seam*=1.-smoothstep(.068,.145,abs(z)-.029*ankleBand);
      // Let the whole turned-in lining carry the pull of a heel. A
      // narrow mask concentrates the stretch in the last folded return.
      float flank=1.-smoothstep(.074,.215,abs(z));
      float spread=smoothstep(0.,.138,reach)*flank;
      float edge=sideClearance(pos,side);
      seam=mix(seam,spread,max(activeFold,smoothstep(.161,.231,edge))*ankleBand);
      // Let the lining spread below the knees, keeping the upper
      // panels supported against the outside of each leg.
      if(ride>0.){
        float t=min(1.,reach/.195);
        float skirtWidth=t*(1.25-.25*t*t*t*t);
        seam=mix(seam,skirtWidth*flank,ride*ankleBand);
      }
      seam*=1.-smoothstep(.827,.946,y);
      float room=edge-side*pos.x;
      pos.x+=side*seam*roundMax(0.,room,.042);
      // Transmit the pull across the seam. A resting side hangs free,
      // but a moving side shares the load of both legs over a full arc.
      vec3 guide=leadingFold(pos);
      float extent=roundMax(rearClearance(0,pos),rearClearance(4,pos),.083);
      float radius=.127+.038*free+.009*back;
      // A streaming hem also spans the two staggered feet on the sword.
      // Let the side pleats take a share of the pull from the leading foot.
      float walking=smoothstep(.012,.155,pace)*(1.-flight);
      float sailing=.95*smoothstep(.08,.91,action.z)*flight;
      float share=max(walking,sailing)*(1.-ride);
      // Turn the side panel at almost constant speed, easing just the
      // ends where the cloth wraps around the front and back of a leg.
      float width=.156+.024*ankleBand;
      float around=clamp(z/width,-1.,1.);
      float endEase=around*around*around*around;
      float u=.5+around*(.625-.125*endEase);
      float release=smoothstep(0.,.361,free);
      // Carry the side seam from the hip over the whole thigh. The
      // central panels still follow the support of the knee and cords.
      float drape=1.-smoothstep(.49,1.067,y);
      release=mix(release,drape,share*4.*u*(1.-u));
      float outward=smoothstep(0.,.108,abs(z))*release;
      float frontWeight=mix(z<0.?outward:0.,(1.-u)*release,share);
      float backWeight=mix(z>0.?outward:0.,u*release,share);
      float panels=smoothstep(.024,.102,abs(z))*(1.-smoothstep(.86,.943,y));
      float gap=guide.x-mix(radius-(pos.z-z),-pos.z,.48);
      float soft=sqrt(gap*gap+.0025);
      float fore=.5*(gap+soft);
      float aftGap=extent-(radius+(pos.z-z)*.83);
      float aft=.5*(aftGap+sqrt(aftGap*aftGap+.0036));
      float shift=frontWeight*fore-backWeight*aft;
      float support=frontWeight*.5*(1.+gap/soft);
      float wrap=smoothstep(0.,.126+.040*ankleBand,abs(z));
      if(z<0.){
        float front=mix(wrap,1.-2.*u,smoothstep(.56,.726,y));
        float press=mix(panels,front*(1.-smoothstep(.827,.946,y)),share);
        float near=press*max(0.,guide.x+pos.z-.011);
        shift=roundMax(shift,near-(1.-press)*backWeight*aft,.032*panels+.0001);
        support=max(support,press*smoothstep(0.,.018,near));
      }else{
        float thigh=max(rearThigh(contact[0],-.074,pos),rearThigh(contact[4],.074,pos));
        float turnedIn=(1.-smoothstep(.16,.239,y))*(1.-smoothstep(.123,.181,z));
        float pad=mix(panels,wrap*(1.-smoothstep(.86,.943,y)),share)*max(smoothstep(.44,.59,pos.y),.68*turnedIn);
        // A planted foot can stay behind while the hips pivot. Keep
        // the back pleat over that knee until it has turned in again.
        vec3 knee=side<0.?contact[0]:contact[4];
        float trailing=smoothstep(.093,.14,side*knee.x)*smoothstep(.018,.101,knee.z);
        float bend=1.-smoothstep(.038,.146,abs(pos.y-knee.y));
        pad=mix(pad,1.,.38*share*trailing*bend*smoothstep(.035,.112,z));
        float rear=pad*max(0.,roundMax(thigh,extent,.039)-pos.z);
        shift=-roundMax(-shift,rear-(1.-pad)*frontWeight*fore,.028*pad+.0001);
        N.y+=clamp((y-.435)*3.,-.58,.93)*abs(shift)*2.13*abs(N.z);
      }
      pos.z-=shift;
      float hem=free*free;
      pos.y+=abs(shift)*.096*hem;
      float roll=(.625/width)*(1.-endEase);
      N.z/=1.+share*release*roll*(fore+aft);
      N.xy-=vec2(.44,.82)*guide.yz*support*abs(N.z);
      // Lift the folds nearest a rising ankle. Broad spatial falloff keeps
      // the line continuous through the side seams, even on a stair.
      float lift0=contact[1].y-.095-4.1*pow(abs(x-contact[1].x),2.);
      float lift1=contact[5].y-.095-4.1*pow(abs(x-contact[5].x),2.);
      pos.y+=max(0.,max(lift0,lift1)-pos.y)*hem*(1.-ride)*(.62+.38*back);
      if(y<.61 && activeFold>0.){
        float base=pos.y-(y-.092)*.85;
        float top=roundMax(shoeLevel(bones[7],pos.xz),shoeLevel(bones[8],pos.xz),.04);
        float apron=1.-smoothstep(.112,.61,y);
        pos.y+=activeFold*apron*roundMax(0.,top-base,.034);
        float facing=sign(z);
        float shin=roundMax(shinCover(0,pos,facing),shinCover(4,pos,facing),.035);
        float guard=mix(smoothstep(.035,.108,abs(z)),smoothstep(0.,.155,abs(z)),share)*(1.-smoothstep(.3,.61,y));
        pos.z+=facing*guard*activeFold*(1.-ride)*roundMax(0.,shin-facing*pos.z,.028);
        // A folded-back shin can run almost level with the knee. Match
        // the lining to the nearest part of that segment after it lifts.
        int leg=side<0.?0:4;
        vec3 ankle=contact[leg+1],axis=contact[leg]-ankle;
        float along=clamp((dot(pos.yz-ankle.yz,axis.yz)+side*axis.x/11.)/
                          max(.002,dot(axis.yz,axis.yz)),0.,1.);
        vec3 centre=ankle+along*axis;
        vec2 delta=pos.yz-centre.yz;
        float cuffLoad=activeFold*spread*(1.-ride)*(1.-smoothstep(.217,.345,y));
        float load=cuffLoad*(1.-smoothstep(.063,.224,abs(axis.y)));
        float excess=side*(centre.x-pos.x)+.063-5.5*dot(delta,delta);
        pos.x+=side*load*roundMax(0.,excess,.028);
        N.yz+=N.x*side*load*smoothstep(-.028,.028,excess)*11.*delta;
      }
      if(z<-.044 && y>.415 && x<.102){
        vOcclusion+=cordShade(pos,0,23)+cordShade(pos,24,18);
      }
      pos.y=max(.022-action.y,pos.y);
      N.xz+=vec2(wave*.055,twist)*free;
      if(reach>.088 && y>.479){
        // Contact follows the actual hand in pelvis space. The shadow
        // releases as soon as the wrist swings away from the skirt.
        mat4 wrist=bones[x<0.?3:6];
        vec3 pivot=vec3(.224*side,.864,side<0.?-.063:-.049);
        vec3 local=(pos-(wrist*vec4(pivot,1.)).xyz)*mat3(wrist);
        vec3 finger=(local+vec3(.017*side,.092,.0))/vec3(.076,.107,.061);
        vec3 cuff=(local+vec3(.009*side,.016,.0))/vec3(.121,.095,.104);
        vOcclusion+=.27*exp(-dot(finger,finger))+.29*exp(-dot(cuff,cuff));
      }
    }
    if(y>1.036 && y<1.449 && reach>.083)shoulderDrape(rest,pos,N);
    // In repose the return behind each elbow hangs against the small of
    // the back. Bend the inside of the sleeve and the side of the belt
    // together. The same continuous map preserves the distance ordering.
    float armRest=x<0.?resting.x:resting.y;
    if(armRest>0. && pos.y>.875 && pos.y<1.203){
      vec3 local=vec3(abs(pos.x),pos.y,pos.z);
      vec3 a=clamp((local-vec3(.077,.894,-.019))/vec3(.079,.129,.102),0.,1.);
      vec2 b=clamp((local.xy-vec2(.159,1.109))/vec2(.076,.094),0.,1.);
      vec3 rise=a*a*(3.-2.*a);
      vec2 fall=1.-b*b*(3.-2.*b);
      vec3 weight=vec3(rise.xy*fall,rise.z);
      vec3 slope=6.*a*(1.-a)*vec3(fall,1.)/vec3(.079,.129,.102);
      slope.xy-=6.*b*(1.-b)*rise.xy/vec2(.076,.094);
      float fold=armRest*(side>0.?.022:.034);
      vec3 grad=fold*slope*weight.yzx*weight.zxy;
      pos.x-=side*fold*weight.x*weight.y*weight.z;
      N.x/=1.-grad.x;
      N.yz+=side*N.x*grad.yz;
      float shade=(1.-smoothstep(.125,.188,local.x))*(1.-smoothstep(.081,.143,abs(z)));
      vOcclusion+=(1.-vOcclusion)*.57*armRest*shade*weight.y*smoothstep(.079,.119,reach);
    }
    // The weight of the silk draws the rear of the sleeve around the hip.
    // Apply one continuous bend to both layers so the skirt also gives
    // under the fold. Use the same derivative for the highlight.
    if(pos.y>.51 && pos.y<1.03 && pos.z>.012 && abs(pos.x)>.072){
      // The gait can be nearly still while the trailing thigh is
      // still extended. Wait for it to come in before tucking the folds.
      float lean=x<0.?resting.x:resting.y;
      float trailing=smoothstep(.0,.123,contact[x<0.?0:4].z);
      lean*=1.-.62*trailing;
      vec3 at=vec3(abs(pos.x),pos.y,pos.z);
      vec3 u=clamp((at-vec3(.072,.51,.012))/vec3(.112,.156,.079),0.,1.);
      vec3 v=clamp((at-vec3(.19,.814,.16))/vec3(.079,.216,.102),0.,1.);
      vec3 rise=smoothstep(vec3(0.),vec3(1.),u);
      vec3 fall=vec3(1.)-vec3(.5,1.,1.)*smoothstep(vec3(0.),vec3(1.),v);
      vec3 slope=6.*u*(1.-u)/vec3(.112,.156,.079)*fall
        -6.*v*(1.-v)/vec3(.079,.216,.102)*vec3(.5,1.,1.)*rise;
      vec3 bend=rise*fall;
      float arc=.039*lean;
      // The loose panel shades the side of the skirt just inside
      // its return. Lift the shade with the sleeve as the arm swings.
      if(part.x<.5){
        float pocket=(abs(pos.x)-.167)/.046;
        float lip=smoothstep(.063,.121,pos.z)*(1.-smoothstep(.143,.216,pos.z));
        vOcclusion+=.44*lean*lip*exp(-pocket*pocket)*bend.y;
      }
      pos.x-=side*arc*bend.x*bend.y*bend.z;
      N.x/=1.-arc*slope.x*bend.y*bend.z;
      N.yz+=side*arc*N.x*bend.x*slope.yz*bend.zy;
    }
    // Round both hanging pipa sleeve pouches symmetrically past the wrists,
    // bringing the rear fold slightly closer to the wrist plane so front widens
    // smoothly while back stays compact and free of any right-side corner kink.
    if(part.x>.5 && armRest>0. && pos.y<.835){
      float edge=clamp((.835-pos.y)/.092,0.,1.);
      float fall=smoothstep(0.,1.,edge);
      float h=(pos.y-.712)/.092;
      float bell=armRest*(1.-vThread.z)*exp(-h*h);
      float lowTip=armRest*(1.-vThread.z)*exp(-pow((pos.y-.682)/.068,2.));
      float outGain=side>0.?(-.005-.10*max(0.,abs(pos.x)-.244)):(-.002);
      float tipGain=side>0.?.011:.024;
      float amount=bell*outGain+lowTip*tipGain;
      pos.x+=side*amount*fall;
      pos.z-=bell*fall*(side>0.?.018:.028);
      pos.y-=(bell*.008+lowTip*.018)*fall;
      N.y+=side*N.x*(bell*outGain*2.*h/.092+lowTip*tipGain*2.*(pos.y-.682)/(.068*.068))*fall;
    }
    // Open the lower robe into a graceful A-line below the hips and carry
    // that flare continuously through the translucent pleated underskirt.
    if(part.x<.5 && pos.y<.86){
      float a=clamp((.86-pos.y)/.78,0.,1.);
      float u=clamp((.24-pos.y)/.14,0.,1.);
      float flare=.042*(1.-action.x);
      float under=.042*(1.-action.x);
      float hem=1.+flare*a*a*(1.8-.8*a)+under*u*u*(3.-2.*u);
      float dhem=flare*a*(3.6-2.4*a)/.78+under*6.*u*(1.-u)/.14;
      N.x/=hem;
      N.y+=N.x*pos.x*dhem/hem;
      pos.x*=hem;
      if(u>0.){
        float hemZ=1.+.024*(1.-action.x)*u*u*(3.-2.*u);
        N.z/=hemZ;
        pos.z*=hemZ;
      }
      // Both layers ride the same bank. Compress only the last fold
      // and carry the inverse transpose of its bend into the silk.
      if(pos.y<.36){
        const float radius=${hemRadius};
        vec2 uv=clamp(pos.xz/radius,-1.,1.);
        vec3 weights=vec3(max(-uv.x,0.),1.-abs(uv.x),max(uv.x,0.));
        vec3 rows=weights*hemSurface;
        float soil=mix(rows.y,uv.y<0.?rows.x:rows.z,abs(uv.y));
        float press=soil+.042-pos.y;
        if(soil>0. && press>-.036){
          pos.y+=.72*roundMax(0.,press,.036);
          float load=.72*clamp(.5+press/.072,0.,1.);
          vec3 across=mix(hemSurface[1],uv.y<0.?hemSurface[0]:hemSurface[2],abs(uv.y));
          vec3 dx=uv.x<0.?vec3(-1.,1.,0.):vec3(0.,-1.,1.);
          vec3 dz=uv.y<0.?vec3(-1.,1.,0.):vec3(0.,-1.,1.);
          vec2 slope=vec2(dot(across,dx),dot(rows,dz))*(1.-step(vec2(1.),abs(uv)))/radius;
          N.y/=1.-load;
          N.xz-=load*N.y*slope;
        }
      }
    }
    return pos;
  }
`

// Keep the two satin edges, the underlap and the neckline continuous
// where the original scan is split between the head and the robe.
export const crossCollar=`
// Signed distance in the cut pattern. Positive is the silk underneath.
  vec3 satinEdge(vec3 ground, float s, float aa, float width, float light, float yarn){
    float t=-s/width;
    float w=aa/width;
    float top=smoothstep(-w,w,t);
    float roll=smoothstep(.01,.43,t)*(1.-smoothstep(.46,.75,t));
    float recess=1.-smoothstep(.02,.36+w,abs(t+.02));
    float thread=1.-smoothstep(.014,.041+w,abs(t-.537));
    float rim=1.-smoothstep(.002,.051+w,abs(t-.977));
    float bottom=smoothstep(.975-w,.975+w,t);
    vec3 lining=vec3(.040,.136,.118)*(.81+.26*roll);
    vec3 ribbon=mix(lining,vec3(.200,.423,.417),smoothstep(.54-w,.57+w,t));
    ribbon*=1.-.41*thread-.21*rim;
    ribbon=mix(ribbon,vec3(.102,.079,.068),thread);
    ribbon+=vec3(.106,.093,.083)*(1.-smoothstep(.004,.024+w,abs(t-.55)));
    ribbon+=vec3(.027,.056,.044)*(1.-smoothstep(.008,.092+w,abs(t-.066)));
    ribbon*=.84+.16*smoothstep(.072,.482,t);
    vec3 silk=mix(ground,ribbon*light*(1.+.091*yarn),top*(1.-bottom));
    silk*=1.-.51*recess*(1.-top)-.29*rim*bottom;
    return silk;
  }

  vec3 lapels(vec3 old,vec3 p,vec3 n,vec3 l,vec3 v,float noon,float blocked,vec2 sprig,float shadow){
    float x=p.x,y=p.y,z=p.z;
    float reach=abs(x);
    float high=smoothstep(1.29,1.41,y);
    float drop=max(0.,1.339-y);
    float sweep=.739*(1.43-y)+.006-.014*(1.-smoothstep(1.29,1.42,y))-2.05*drop*drop;
    float turn=.49*(1.-smoothstep(1.119,1.31,y));
    float offset=z+.101+.164*(y-1.22);
    float outer=(x-sweep)*sqrt(1.-turn*turn)+offset*turn;
    // The diagonal follows the three-dimensional ridge of the top pleat.
    float over=mix(outer+.003,x+.767*(y-1.434)+.0075,high);
    // Carry the welt over the ridge, keeping the reverse in the fold dark.
    float turnIn=smoothstep(-.071,-.053,z)*smoothstep(1.39,1.417,y)*(1.-smoothstep(1.423,1.452,y));
    over+=.006*turnIn*(1.-smoothstep(.016,.031,reach));
    float under=.017+.545*(y-1.43)-x;
    float across=smoothstep(.038,.076,reach)*smoothstep(-.011,.016,z);
    float nape=y-(1.496+.52*z-7.*z*z);
    over=mix(over,nape,across*step(x,0.));
    under=mix(under,nape,across*step(0.,x));
    float rise=max(0.,y-1.462);
    float arc=1.96*rise-1.16*max(0.,rise-.010);
    float inside=x+1.08*min(0.,y-1.462)+1.75*rise+.001;
    float lower=x-arc+.001;
    float width=mix(.021,.032,high);
    vec3 distances=vec3(over,under,inside);
    vec3 aa=max(vec3(.00029),.58*fwidth(distances));
    float face=smoothstep(1.13,1.152,y)*(1.-smoothstep(1.464,1.472,y));
    face*=1.-smoothstep(.143,.167,reach);
    float front=mix(.049,.004,smoothstep(1.32,1.454,y));
    face*=1.-smoothstep(-front,.014,z);
    face*=1.-smoothstep(.052,.079,reach)*smoothstep(1.449,1.482,y);
    // Keep the side of the collar on the original neckline, outside
    // the front opening. Its binding wraps higher behind the jaw.
    float throatFront=1.-smoothstep(-.047,-.027,z);
    face*=1.-blocked;
    // Filter thread spacing before a fold shrinks below a pixel.
    vec2 yarn=vec2(1922.*x+1524.*y-684.*z,1437.*x-1842.*y-311.*z);
    vec2 resolved=1.-smoothstep(vec2(1.04),vec2(3.02),fwidth(yarn));
    float twill=.139*dot(sin(yarn),resolved)+3.21*(sprig.g-.5);
    float edge=min(abs(over+width),abs(under+width));
    float facingSeam=over+.078;
    float lip=1.-smoothstep(.00013,.0034+aa.x,abs(facingSeam+.0007));
    float foldUnder=1.-smoothstep(.0007,.015+aa.x,abs(facingSeam+.006));
    if(face<=0.)return old;
    float lit=max(0.,dot(n,l));
    float facing=max(0.,dot(n,v));
    vec3 midway=(v+l)*inversesqrt(max(.0001,dot(v+l,v+l)));
    float crest=max(0.,dot(n,midway));
    vec3 vertical=mat3(viewMatrix)*vec3(0.,1.,0.);
    vec3 warp=vertical-n*dot(n,vertical);
    float along=dot(warp,midway)*inversesqrt(max(.00001,dot(warp,warp)));
    float gloss=crest*crest*(.47*crest*crest+.63*exp2(-15.*along*along));
    float level=(.121+.879*noon)*(.532+.34*lit+.14*facing+.24*gloss);
    float pressure=smoothstep(1.132,1.362,y);
    float exposed=level*(1.-.40*shadow*(1.-smoothstep(1.39,1.453,y)));
    // Continue undyed silk under the ribbon across the old painted edge.
    float broad=pressure*(1.-smoothstep(.037,.068,edge));
    float relief=.936+.089*sin(126.*over+21.*y)+.081*sin(73.*y+62.*x);
    float mend=smoothstep(1.384,1.417,y)*(1.-smoothstep(.075,.108,reach));
    float woven=max(.563*broad,.979*mend);
    vec3 silk=mix(old,vec3(.400,.442,.393)*exposed*relief,woven);
    silk+=vec3(.183,.16,.124)*sprig.r*exposed*(.48+1.07*gloss)*broad;
    float facingRoll=smoothstep(-.001,.004,facingSeam)*(1.-smoothstep(.002,.022,facingSeam));
    silk*=1.+broad*(.098*twill-.42*lip-.19*foldUnder+.135*facingRoll);
    // Crossed inner facing, softly recessed under the chin.
    float self=smoothstep(-aa.z,aa.z,inside);
    float seam=1.-smoothstep(.0002,.005+aa.z,abs(inside));
    float lipShade=1.-smoothstep(.0,.015,under);
    vec3 lining=mix(vec3(.069,.166,.134),vec3(.050,.119,.096),self);
    lining*=level*(1.-.405*seam-.35*lipShade)*(.99+.047*twill);
    float inner=smoothstep(1.392,1.414,y)*smoothstep(-.006,.0,under);
    vec3 underneath=mix(silk,lining,inner);
    vec3 tucked=satinEdge(underneath,under,aa.y,width,exposed*.61,twill);
    float fold=smoothstep(-aa.x,aa.x,over);
    float beneath=1.-smoothstep(0.,.011,over);
    tucked*=1.-.48*beneath;
    vec3 coat=satinEdge(mix(silk,tucked,fold),over,aa.x,width,exposed,twill);
    // Avoid the split across the scan by turning both sides in the
    // same bind coordinates. Gradually yield to the curved skin above.
    float neck=min(inside,-lower);
    float skin=throatFront*smoothstep(-.0006,.00067+aa.z,neck);
    float shade=(.23+.77*noon)*(.735+.162*lit+.052*facing);
    shade*=1.06-.36*smoothstep(1.466,1.479,y);
    vec3 throat=vec3(.519,.271,.176)*shade;
    throat*=.73+.27*smoothstep(0.,.0045,neck);
    coat=mix(coat,throat,skin);
    return mix(old,coat,face);
  }

`

// Both meshes meet on the same row below the neck. At the join, use the
// same light response and the original shared vertex dye on either side.
export const collarShade=`
    vec3 binding=.567*totalDiffuse+(.062+.241*noon)*base+.169*totalSpecular;
    binding*=vec3(.959,.994,1.026);
    float underChin=1.-smoothstep(.059,.127,abs(restPoint.x));
    binding*=1.-.21*underChin;
    // Both parts of the cut collar follow the same warp in bind space.
    float collarWarp=dot(restPoint,vec3(2230.,1873.,-462.));
    float pick=dot(restPoint,vec3(-1465.,1990.,336.));
    float warpMask=1.-smoothstep(.72,2.55,fwidth(collarWarp));
    float pickMask=1.-smoothstep(.72,2.55,fwidth(pick));
    float weave=.022*warpMask*sin(collarWarp)+.014*pickMask*sin(pick+.4*sin(collarWarp)*warpMask);
    float silkDye=1.-smoothstep(-.006,.018,base.r-base.g);
    binding*=1.+silkDye*weave*smoothstep(1.355,1.425,restPoint.y)*(1.-smoothstep(1.471,1.498,restPoint.y));
    // Roll the two narrow bindings around the nape in rest space. The same
    // distance on the head and robe keeps the cut below the ears continuous.
    float course=restPoint.z;
    float line=restPoint.y-(1.486+.52*course-7.*course*course);
    float sideFold=smoothstep(.017,.039,abs(restPoint.x))*(1.-smoothstep(.066,.085,abs(restPoint.x)));
    sideFold*=smoothstep(-.051,-.029,course)*(1.-smoothstep(.026,.054,course));
    float lineAA=max(.0004,.62*fwidth(line));
    float innerFacing=1.-smoothstep(.0004,.0035+lineAA,abs(line-.0017));
    float silkPiping=1.-smoothstep(.0014,.0048+lineAA,abs(line+.0062));
    float turnUnder=1.-smoothstep(.0002,.0021+lineAA,abs(line+.0104));
    float shadeFold=(.17+.83*noon)*(.57+.32*max(0.,dot(N,L))+.12*dot(N,V));
    float hem=sideFold*silkDye;
    binding*=1.-.25*hem*turnUnder;
    binding+=hem*shadeFold*(vec3(.012,.038,.036)*innerFacing+vec3(.075,.135,.128)*silkPiping)*(1.+2.*weave);
    vec3 boundHair=.41*totalDiffuse+(.26+.34*noon)*base+.16*totalSpecular;
`


// The cut at the nape runs through both parts of the scanned robe.
// Evaluate its two hair margins with a common coordinate system so
// triangle tips in the original dye do not stick out over the silk.
export const napeMargin=`
    float neckSide=smoothstep(.052,.069,abs(restPoint.x));
    float neckZone=neckSide*smoothstep(1.413,1.441,restPoint.y)*(1.-smoothstep(1.484,1.501,restPoint.y));
    float trailing=restPoint.x<0. ? .059-.33*(restPoint.y-1.466) : .042-.80*(restPoint.y-1.466);
    float swept=.027+.82*(restPoint.y-1.480);
    float backMargin=restPoint.z-trailing;
    float sideMargin=swept-restPoint.z;
    float margin=restPoint.x<0. ? max(backMargin,sideMargin) : backMargin;
    float combWidth=max(.00039,fwidth(margin));
    float stroke=sin(3548.*margin+119.*restPoint.y)*(1.-smoothstep(.54,2.46,3548.*combWidth));
    float strandMargin=smoothstep(-.0033-combWidth,.0028+combWidth,margin+.0013*stroke);
    float applyMargin=neckZone*(1.-smoothstep(.008,.018,abs(margin)));
    float parted=-.050+.397*(restPoint.y-1.470)-restPoint.x;
    float overLapel=(1.-smoothstep(-.023,-.009,restPoint.z))*(1.-smoothstep(.003,.009,abs(parted)));
    overLapel*=smoothstep(1.422,1.450,restPoint.y)*(1.-smoothstep(1.480,1.495,restPoint.y));
    float foldAtNeck=.49+.23*max(0.,dot(N,L));
    foldAtNeck*=1.-.52*smoothstep(1.462,1.497,restPoint.y);
    vec3 collarEdge=vec3(.252,.341,.318)*foldAtNeck*(.27+.80*noon);
    vec3 fallen=vec3(.0062,.0061,.0063)*(.50+.47*noon)*(.97+.24*stroke);
    outgoingLight=mix(outgoingLight,mix(collarEdge,fallen,strandMargin),applyMargin);
    vec3 foldedDye=vec3(.019,.064,.071)*(.24+.66*noon);
    float softHair=smoothstep(-.002,.003,parted);
    outgoingLight=mix(outgoingLight,mix(foldedDye,fallen,softHair),overLapel);
    float underLock=(1.-smoothstep(-.052,-.038,restPoint.x))*smoothstep(.022,.032,restPoint.z);
    underLock*=smoothstep(1.482,1.49,restPoint.y)*(1.-smoothstep(1.499,1.503,restPoint.y));
    outgoingLight=mix(outgoingLight,min(outgoingLight,foldedDye),underLock);
`

// One swatch wrapped around each sleeve before skinning. Stem and vein
// values store denser silver thread than the infill. No baked highlights.
function plumBrocade(clasp){
  const cloth=document.createElement('canvas')
  cloth.width=512
  cloth.height=640
  const pen=cloth.getContext('2d')
  pen.fillStyle='black'
  pen.fillRect(0,0,cloth.width,cloth.height)
  pen.fillStyle=pen.strokeStyle='white'
  pen.lineCap='round'
  function stitch(path,width,alpha){
    pen.lineWidth=width
    pen.globalAlpha=alpha
    pen.stroke(new Path2D(path))
  }
  function spray(x,y,angle,scale){
    pen.save()
    pen.translate(x,y)
    pen.rotate(angle)
    pen.scale(scale,scale)
    stitch('M-44 84 Q-10 65 -8 31 T22 -22 M-12 46 Q-2 32 22 33 T56 21',2.3,.76)
    stitch('M-24 68 Q-29 47 -42 34 M-6 22 Q-16 -8 -7 -17',1.1,.59)
    for(const [dx,dy,a,size] of [[4,37,1.1,1],[-22,66,-.71,.9],[-10,29,-1.06,1.1],
                                  [-1,8,.91,.71],[34,32,1.84,.76],[-36,40,.19,.72]]){
      pen.save()
      pen.translate(dx,dy)
      pen.rotate(a)
      pen.scale(size,size)
      const leaf=new Path2D('M0 0 Q-16 -17 4 -41 Q16 -11 0 0Z')
      pen.globalAlpha=.22
      pen.fill(leaf)
      pen.globalAlpha=.72
      pen.lineWidth=1.5
      pen.stroke(leaf)
      stitch('M0 -1 Q-4 -18 4 -40 M0 -15 L7 -23 M-1 -21 L-5 -27',1,.89)
      pen.restore()
    }
    for(const [dx,dy,size] of [[23,-28,1.1],[55,21,.64],[-8,-24,.41]]){
      pen.save()
      pen.translate(dx,dy)
      pen.scale(size,size)
      for(let i=0;i<5;i++){
        pen.rotate(1.257)
        const petal=new Path2D('M0 -2 C-22 -14 -8 -34 1 -28 C15 -31 17 -10 0 -2Z')
        pen.lineWidth=1.9
        pen.globalAlpha=.3
        pen.fill(petal)
        pen.globalAlpha=.87
        pen.stroke(petal)
        stitch('M0 -4 Q-6 -11 -6 -20 M0 -4 L0 -22 M2 -5 Q8 -12 7 -18',1.3,.64)
      }
      pen.restore()
    }
    pen.restore()
  }
  spray(170,123,-.36,.87)
  spray(328,87,.82,.69)
  spray(264,247,.69,.93)
  spray(96,305,-.1,.81)
  spray(385,335,-.55,.95)
  spray(214,431,-.54,1.14)
  spray(335,494,.47,.71)
  // The red channel holds the stitched plum sprigs. Store the yarn
  // variation alongside them so both use the same anisotropic filtering.
  const swatchPixels=pen.getImageData(0,0,cloth.width,cloth.height)
  const rgb=swatchPixels.data
  // Store a projection of the actual wirework in blue. The mip levels
  // give the cloth a soft contact shadow at different pendant heights.
  pen.fillStyle='black'
  pen.fillRect(0,0,cloth.width,cloth.height)
  pen.fillStyle='white'
  pen.setTransform(2500,0,0,2500,216,-2785)
  const pos=clasp.attributes.position.array
  const triangles=clasp.index.array
  pen.beginPath()
  for(let i=0;i<triangles.length;i+=3){
    const a=3*triangles[i],b=3*triangles[i+1],c=3*triangles[i+2]
    const x=pos[a],y=pos[a+1]
    // Only one winding, so overlapping strands form a single silhouette.
    if((pos[b]-x)*(pos[c+1]-y)>=(pos[c]-x)*(pos[b+1]-y))continue
    pen.moveTo(x,y)
    pen.lineTo(pos[b],pos[b+1])
    pen.lineTo(pos[c],pos[c+1])
    pen.closePath()
  }
  pen.fill()
  const wire=pen.getImageData(0,0,cloth.width,cloth.height).data
  // Mirror the cloud scroll about the seam of each shoe. Keep it in
  // the fourth channel of the brocade, independent of fabric colour.
  pen.resetTransform()
  pen.fillStyle='black'
  pen.fillRect(0,0,cloth.width,cloth.height)
  pen.fillStyle='white'
  pen.setTransform(5,0,0,-8,16,442)
  pen.lineJoin='round'
  const cloud=new Path2D('M1 31 C8 32 15 42 20 37 C25 32 18 27 15 31 C19 27 29 29 30 22 C32 16 27 14 23 14 C27 9 23 4 18 3 Q20 10 14 10 C5 10 7 24 1 25 Q8 24 11 18 C13 13 18 16 15 20 Q13 23 9 25 Q5 28 1 31Z')
  pen.globalAlpha=.36
  pen.fill(cloud)
  pen.globalAlpha=.95
  pen.lineWidth=1.76
  pen.stroke(cloud)
  stitch('M17 16 C24 13 29 23 22 25 Q17 26 20 21 M24 31 Q34 37 38 29 C44 17 34 14 32 20 Q31 24 35 23',1.84,.92)
  stitch('M34 28 C42 28 40 14 51 14 C61 14 61 28 54 27 C49 27 49 21 53 21 M57 17 Q64 13 67 23 Q72 33 80 23',1.7,.84)
  const shoe=pen.getImageData(0,0,cloth.width,cloth.height).data
  let seed=7547
  for(let i=0;i<rgb.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    rgb[i+1]=seed>>>24
    rgb[i+2]=wire[i]
    rgb[i+3]=shoe[i]
  }
  // A canvas upload would premultiply the plum and clasp by the shoe mask.
  const swatch=new T.DataTexture(new Uint8Array(rgb.buffer),cloth.width,cloth.height)
  swatch.generateMipmaps=true
  swatch.minFilter=T.LinearMipmapLinearFilter
  swatch.magFilter=T.LinearFilter
  swatch.needsUpdate=true
  swatch.wrapS=swatch.wrapT=T.RepeatWrapping
  swatch.anisotropy=4
  return swatch
}

const edging=`
  // A cord follows the whole sash. Its self-shadow sits just below
  // the round braid and fine plies disappear before the band does.
  vec3 braidedCord(vec3 ground,float distanceToCord,float phase,float pixel,float weight,float light){
    float radius=.00257;
    float edge=max(.00032,pixel);
    float strip=1.-smoothstep(radius-edge,radius+edge,abs(distanceToCord));
    float crosswise=clamp(distanceToCord/radius,-1.,1.);
    float profile=sqrt(max(0.,1.-crosswise*crosswise));
    float twist=sin(phase+2.41*crosswise)*weight;
    float ridge=1.-smoothstep(.07,.56,abs(crosswise-.35));
    float roll=.53+.38*profile+.16*crosswise+.25*twist;
    float shadow=1.-smoothstep(.001,.0047+edge,abs(distanceToCord+.0021));
    vec3 silk=vec3(.038,.131,.139)*roll+vec3(.048,.083,.074)*ridge*(1.+.52*twist);
    return mix(ground*(1.-.54*shadow),silk*light,strip*min(1.,radius/edge));
  }

  vec3 waistSilk(vec3 fabric,vec3 p,float light,float gloss,float pixel,float spin,float relief,float motif){
    float x=p.x,y=p.y,z=p.z;
    float front=1.-smoothstep(-.108,-.023,z);
    float across=smoothstep(.033,.117,abs(x));
    float buckle=1.-smoothstep(-.121,-.081,z);
    float mid=1.089+.004*front-.0018*across;
    float top=mid+.045-.0019*sin(x*21.);
    float foot=mid-.040+.0014*sin(x*38.);
    float aa=max(.00042,pixel);
    float distanceInside=min(top-y,y-foot);
    float band=smoothstep(-aa,aa,distanceInside);
    float press=1.-smoothstep(.0002,.0047+aa,abs(distanceInside+.0014));
    float lip=1.-smoothstep(.0,.0016+aa,abs(distanceInside-.0014));
    float roll=sin(134.*x+42.*z+32.*y)+.52*sin(193.*x-126.*z+10.*y);
    float thread=sin(374.*y+41.*z+2.6*roll);
    float sideLight=.79+.23*smoothstep(-.105,.092,x);
    vec3 ground=vec3(.012,.06,.068)*light*(sideLight+.069*roll+.041*thread+.55*motif);
    ground+=vec3(.032,.057,.055)*gloss+.013*lip*light;

    // Keep the carved toggle. The knot and drops now hang above the band.
    vec2 jade=vec2((x-.010)/.0245,(y-1.094)/.0205);
    float stone=length(jade);
    float disk=buckle*(1.-smoothstep(.94,1.08,stone));
    float drop=exp(-760.*(x+.054)*(x+.054));
    float crossing=mid+.0017*front-.009*front*drop;
    float space=.0028+.0049*across+.0022*front*smoothstep(.057,.106,abs(x));
    space*=1.-.43*front*drop;
    float yCord=y-crossing;
    float cordLight=light*(.772+.24*gloss+.16*sideLight);
    ground=braidedCord(ground,yCord+space+.0015,-spin,aa,relief,cordLight);
    ground=braidedCord(ground,yCord-space,spin,aa,relief,cordLight*1.11);

    float rim=1.-smoothstep(.92,1.05,stone);
    float carved=rim*smoothstep(.326,.495,stone);
    float edgeLight=.69+.21*jade.y+.19*smoothstep(.01,.61,jade.x);
    vec3 marble=light*vec3(.438,.503,.437)*edgeLight;
    vec3 gem=mix(fabric,marble,.56*carved);
    gem+=vec3(.041,.062,.045)*light*carved*exp2(-18.*(stone-.75)*(stone-.75));
    float eyelet=(1.-smoothstep(.31,.48,stone));
    gem*=1.-.41*eyelet;
    float shadow=buckle*(1.-smoothstep(.98,1.19,length(jade+vec2(.0,.085))));
    ground*=1.-.74*shadow;
    ground=mix(ground,gem,disk);
    // Return the shell fabric up to the crisp top and bottom of the band,
    // including the patch originally obscured by the other end of the hair.
    float seam=smoothstep(1.024,1.046,y)*(1.-smoothstep(1.147,1.166,y));
    float recover=seam*(1.-smoothstep(.033,.135,fabric.g));
    float gathered=sin(172.*x-61.*z+26.*y+.61*roll);
    vec3 satin=vec3(.244,.31,.28)*light*(.92+.095*roll+.084*gathered);
    vec3 shirt=mix(fabric,satin,recover)*(1.-.48*press);
    return mix(shirt,ground,band);
  }

`

const silk=`
  #if NUM_DIR_LIGHTS > 0
    vec3 L=directionalLights[0].direction;
    vec3 key=directionalLights[0].color;
    vec3 V=normalize(vViewPosition);
    vec3 N=normalize(nonPerturbedNormal);
    float facing=clamp(dot(N,V),0.,1.);
    float rim=pow(1.-facing,3.)*smoothstep(-.45,.46,dot(N,L));
    vec3 base=diffuseColor.rgb;
    float noon=smoothstep(.11,2.8,key.r);
    vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
    // On a raised arm the warp turns with the elbow. The other pieces
    // keep the vertical grain of the hanging robe.
    float sleeveFace=1.-step(.5,abs(vThread.x-1.));
    vec3 grain=mix(up,vFall,sleeveFace);
    vec3 warp=grain-N*dot(grain,N);
    warp*=inversesqrt(max(1.e-8,dot(warp,warp)));
    vec3 H=(L+V)*inversesqrt(max(.0001,dot(L+V,L+V)));
    float along=dot(H,warp);
    float reflectance=max(0.,dot(N,H));
    float satin=reflectance*reflectance*exp2(-18.*along*along);
    float lit=smoothstep(.01,.1,reflectedLight.directDiffuse.g);
    vec3 fabric=.567*totalDiffuse+(.062+.241*noon)*base+.169*totalSpecular;
    fabric*=vec3(.959,.994,1.026);
    // Keep a constant phase in bind space. Crossfade the resulting fabric
    // with the collar below, so the change of grain cannot bunch the threads.
    float weft=dot(vRest,vec3(391.,2990.,134.));
    float warpPhase=dot(vRest,vec3(3386.,-233.,-852.));
    float threadSize=1.-smoothstep(.72,2.55,fwidth(weft));
    float warpSize=1.-smoothstep(.72,2.55,fwidth(warpPhase));
    float crossThread=sin(weft)*threadSize;
    float warpThread=sin(warpPhase+.39*crossThread)*warpSize;
    float slub=sin(dot(vRest,vec3(1074.,-168.,224.))+.6*sin(weft*.13));
    slub*=1.-smoothstep(.99,2.9,fwidth(dot(vRest,vec3(1074.,-168.,224.))));
    float threadWeight=1.-max(vThread.z,step(1.5,vThread.x));
    fabric*=1.+threadWeight*(.031*crossThread+.021*warpThread+.012*slub);
    fabric*=1.-vOcclusion;
    vec3 restPoint=vRest;
    ${collarShade}
    fabric=mix(fabric,binding,smoothstep(1.414,1.459,vRest.y));
    // The underside of the sleeve has a broad silky return from
    // the sky, broken up by the actual folds rather than the old texture.
    float cap=smoothstep(.108,.165,abs(vRest.x))*smoothstep(.971,1.135,vRest.y)*
              (1.-smoothstep(1.228,1.355,vRest.y));
    fabric+=cap*(1.-vOcclusion)*(1.-vThread.y)*noon*vec3(.075,.069,.058)*satin;
    float shoulder=smoothstep(.061,.131,abs(vRest.x))*smoothstep(1.103,1.267,vRest.y);
    shoulder*=(1.-vThread.y)*(1.-smoothstep(1.382,1.461,vRest.y));
    float pearly=reflectance*exp2(-8.*along*along);
    float rolling=dot(warp,V+.42*up);
    float sheen=exp2(-7.*rolling*rolling);
    // Soft grazing return from fibres across the warp, attenuated in
    // the lee of the fold. Keep the satin highlight directional.
    float slopeLight=1.-reflectance*reflectance;
    float entry=max(0.,dot(N,L));
    float pile=slopeLight*slopeLight*entry/max(.16,entry+facing-entry*facing);
    fabric+=shoulder*(1.-vOcclusion)*noon*vec3(1.054,1.018,.936)*(.066*pearly+.023*sheen+.111*pile)*(.21+.79*lit);
    // On the sleeve the ridges see a long patch of sky. Across the
    // grain this narrows into a moving ribbon of reflected light.
    float hanging=sleeveFace*(1.-vThread.z)*(1.-smoothstep(1.156,1.264,vRest.y));
    vec3 weftDir=cross(warp,N);
    float crossLight=dot(weftDir,H);
    float skySlope=dot(weftDir,V+.37*up);
    float sky=exp2(-15.*skySlope*skySlope-2.8*rolling*rolling);
    float bounce=dot(weftDir,V-.34*up+.37*L);
    float softLight=exp2(-7.*bounce*bounce-2.7*along*along);
    float gloss=exp2(-24.*crossLight*crossLight-5.*along*along)*entry;
    float silkReturn=.202*sky+.152*gloss+.087*pile+.069*softLight;
    float clearSilk=hanging*noon*(1.-vOcclusion);
    fabric+=vec3(1.015,1.,.956)*clearSilk*silkReturn;
    // Reflected snow and warm sky share the shoulders with the long
    // sleeves. Exclude the belt, collar and lining.
    float backPanel=smoothstep(-.047,.078,vRest.z);
    float sash=smoothstep(.937,.984,vRest.y)*(1.-smoothstep(1.076,1.128,vRest.y));
    float openSilk=(1.-sash*(1.-sleeveFace))*(1.-vThread.y)*threadWeight;
    float pearl=backPanel*openSilk*noon*(1.-vOcclusion);
    float facet=clamp(.14+.74*facing+.22*dot(N,up),0.,1.);
    float backGlow=smoothstep(1.09,1.245,vRest.y)*(1.-smoothstep(1.356,1.435,vRest.y));
    vec3 skyTint=vec3(1.03,1.,.945);
    fabric+=pearl*(fabric*vec3(.235,.155,.107)+skyTint*facet*(.033+.044*pearly+.016*sheen));
    fabric+=skyTint*pearl*(.127*backGlow+.051*hanging)*(.83*sky+.47*softLight+.32*sheen);
    // Preserve the value change as one side of the bell rolls away from
    // the sun. Bias the sheltered fold towards the colour of the sky.
    float away=1.-smoothstep(-.93,.11,dot(N,L));
    float returnShade=backPanel*hanging*away;
    fabric*=1.-returnShade*vec3(.182,.14,.114);
    // Dyed silk and the pale, raised thread of the spray return different
    // highlights. Sample the same anti-aliased motif as the ground weave.
    float petal=jacquard*flowers*openSilk*(1.-vOcclusion);
    fabric+=vec3(.131,.116,.088)*noon*petal*(.37+.51*gloss+.62*sky);
    float y=vRest.y;
    vec2 facingUV=vec2(5.76*vRest.x-2.14*y,5.63*y+2.19*vRest.x+1.14*vRest.z);
    vec2 sprig=texture2D(embroidery,facingUV).rg;
    fabric=lapels(fabric,vRest,N,L,V,noon,max(vThread.y,step(.5,vThread.x)),sprig,vOcclusion);
    float pixel=.54*fwidth(y);
    // Light under the outer hem falls off with distance into the fold.
    // Deep valleys stay cooler. Raised faces return more of the open sky.
    if(vThread.x<.5 && y<.29){
      float edge=y-(.11+.04*vFall.x);
      float below=.215+.05*vFall.y-y;
      float ridge=vFall.z;
      float raised=.5+.5*ridge;
      float occlusion=smoothstep(.002,.081,below+.011*ridge);
      float shade=1.-smoothstep(-.18,.42,dot(N,L));
      float exposure=.41+.59*occlusion;
      float weave=.686+.468*ridge;
      vec3 returnLight=vec3(1.01,1.,.96)*noon*raised*(.059+.047*sheen+.046*pile);
      vec3 lining=(fabric*vec3(1.045,1.,.971)*weave+returnLight)*exposure;
      lining+=vec3(1.14,.99,.827)*noon*shade*(.022+.061*raised);
      // The lining at the side slits sees sky on both sides of the fold.
      float split=smoothstep(.131,.211,abs(vRest.x))*(1.-smoothstep(.035,.119,abs(vRest.z)));
      lining+=noon*split*(.022+.022*occlusion)*vec3(1.063,1.,.886);
      float seam=abs(edge-.016);
      float turn=1.-smoothstep(.004,.006+pixel,seam);
      float stitch=1.-smoothstep(.0005,.0016+pixel,abs(seam-.005));
      lining=mix(lining,lining*vec3(1.113,1.026,.964),turn);
      lining*=1.-.106*stitch;
      float reveal=smoothstep(-.014,.004,below);
      fabric=mix(fabric,lining,reveal);
    }
    float spin=166.*sashAngle;
    float plyWeight=1.-smoothstep(1.14,3.15,fwidth(spin));
    if(vThread.x<.5 && y>1.024 && y<1.166){
      float silkLight=(.30+.70*noon)*(.64+.24*lit+.21*reflectance);
      float gloss=satin*(.085+.915*noon)*(.18+.82*lit);
      fabric=waistSilk(fabric,vRest,silkLight,gloss,pixel,spin,plyWeight,blossom);
    }
    // Same 2500 texels/metre mapping as the clasp projection. Offset
    // the contact with the chain, even when it swings across the front.
    vec2 below=vRest.xy-vec2(.016+pendantShift(y,response.w),1.242);
    vec2 footprint=2500.*fwidth(below);
    if(vThread.x<.5 && vRest.z<-.076 && abs(below.x)<.063 && abs(below.y)<.126){
      float hang=1.-smoothstep(1.235,1.294,y);
      float lod=max(3.27+1.02*hang,log2(max(footprint.x,footprint.y)+.0001));
      vec2 uv=.5+2500.*(below+vec2(.0008,.002+.003*hang))/vec2(512.,640.);
      float contact=textureLod(embroidery,uv,lod).b;
      fabric*=1.-contact*(.69-.28*hang)*(1.-vThread.y);
    }
    vec3 locks=.41*totalDiffuse+(.26+.34*noon)*base+.20*totalSpecular;
    if(vThread.x>1.5 && vThread.x<3.5){
      // Cloud shoes. A recessed edge and turned welt separate the sole
      // from the embroidered upper, also in the shadow of the skirt.
      float toe=1.-smoothstep(-.137,-.072,vRest.z);
      float seam=.004+(2.5-vThread.x)*.21*max(0.,-vRest.z-.134);
      float across=abs(vRest.x-seam);
      float rimHeight=.053+.011*toe+.026*smoothstep(-.097,.047,vRest.z);
      float opening=y-rimHeight-.015*smoothstep(.003,.042,across);
      float sock=smoothstep(.001,.005+pixel,opening);
      float braid=1.-smoothstep(.001,.0037+pixel,abs(opening+.001));
      float sole=1.-smoothstep(.005,.009+pixel,y);
      float welt=1.-smoothstep(.002,.0058+pixel,abs(y-.014));
      vec3 upper=mix(fabric,base*(.22+.62*noon)+.23*totalDiffuse,.56);
      vec3 bounce=vec3(.164,.139,.122)*(.24+.76*noon);
      upper=upper*vec3(1.17,1.12,1.126)+bounce*(.69+.43*toe);
      // Unwrap the embroidery over the crown and down the sides.
      float height=1.43*(y-.042)+.37*clamp(vRest.z+.188,0.,.066);
      float flank=across+.63*max(0.,vRest.z+.161)*smoothstep(.018,.043,across);
      vec2 scroll=(vec2(16.,442.)+vec2(5000.*flank,-8000.*height))/vec2(512.,640.);
      float ink=texture2D(embroidery,clamp(scroll,.004,.996)).a;
      float thread=ink*(1.-smoothstep(-.121,-.064,vRest.z));
      upper*=1.-thread*vec3(.637,.462,.482);
      vec3 linen=fabric*vec3(.948,1.,1.161)+vec3(.225,.222,.232)*(.25+.75*noon);
      upper=mix(upper,linen,sock);
      upper=mix(upper,upper*vec3(.282,.466,.464),braid);
      float seamShade=1.-smoothstep(.0005,.0021+pixel,across);
      upper*=1.-.29*seamShade*toe*smoothstep(.016,.033,y);
      upper*=1.-.22*smoothstep(.064,.115,y);
      vec3 soleEdge=mix(upper,vec3(.54,.46,.386)*(.23+.77*noon),.78*welt);
      fabric=soleEdge*mix(vec3(1.),vec3(.318,.267,.246),sole);
    }
    locks+=key*(.00035+.003*rim)*smoothstep(-.25,.6,dot(N,L));
    locks+=key*vec3(.0055,.005,.0047)*exp2(-25.*along*along)*reflectance;
    float nape=smoothstep(1.383,1.464,vRest.y);
    locks*=1.-.22*nape;
    float seed=clamp((vColor.r-.0061)/.0053,0.,1.);
    float lockU=vMapUv.x,v=vMapUv.y;
    float band=6.28318*(2.6*lockU+seed)+.42*sin(12.*v+seed*39.);
    float fine=band*4.8+.71*sin(band*.56+seed*4.);
    float brush=sin(band)*(1.-smoothstep(1.3,3.6,fwidth(band)));
    float filament=sin(fine)*(1.-smoothstep(.9,3.1,fwidth(fine)));
    float group=vRest.x*279.+3.3*sin(vRest.y*13.+vRest.x*29.)+.94*sin(vRest.y*19.);
    float wave=sin(group)*(1.-smoothstep(1.1,3.3,fwidth(group)));
    if(vThread.x>3.5){
      vec3 tangent=normalize(vFall);
      float tilt=.38*(seed-.5)+.103*brush+.13*sin(v*10.+seed*19.)+.07*wave;
      float arc=dot(tangent,H)+tilt;
      float silkFlash=exp2(-19.*arc*arc);
      float rimFlash=exp2(-49.*(arc+.21)*(arc+.21));
      float surface=smoothstep(-.69,.48,dot(N,L));
      float halo=dot(tangent,V+.39*up)+.072*wave;
      float skyFlash=exp2(-9.*halo*halo);
      // A shallow bend across adjacent locks catches the open sky in
      // the middle of the back, between the bun and the free ends.
      float rear=1.-step(4.5,vThread.x);
      float curve=.25*sin(v*7.45-.81+vRest.x*11.)+.083*wave;
      float skyBand=dot(tangent,V+.24*up)+curve;
      float daylight=exp2(-20.*skyBand*skyBand);
      float lightReturn=.0028+.012*skyFlash+.005*rim+rear*(.0022+.0179*daylight);
      float shine=.019*silkFlash+.009*rimFlash;
      float fibre=max(.16,.61+.66*seed+.35*brush+.31*filament+.30*wave);
      float blend=.57+.59*smoothstep(1.086,1.364,vRest.y);
      vec3 bounce=vec3(1.115,1.045,.91)*lightReturn+vec3(1.06,1.,.93)*shine*(.4+.6*surface);
      locks=.39*locks+bounce*fibre*blend*noon;
      locks*=max(.29,.70+.28*facing+.14*brush+.18*filament+.18*wave);
      // Light passes between small groups. A few tilted bundles catch
      // the long sky reflection while the valleys retain their dark core.
      float ridge=dot(tangent,V+.23*up)+.16*wave+.085*brush;
      float stripe=exp2(-19.*ridge*ridge);
      float edgeLight=smoothstep(.35,.92,facing);
      float depthMask=smoothstep(1.057,1.188,vRest.y);
      float clear=.64+.15*wave+.12*brush+.19*seed;
      locks*=mix(1.,clear,rear);
      locks+=vec3(.019,.018,.017)*rear*noon*edgeLight*stripe*fibre*depthMask;
    }
    float tie=vThread.x>3.5?smoothstep(1.366,1.523,vRest.y+.026*(seed-.5)):smoothstep(1.414,1.459,vRest.y);
    locks=mix(locks,boundHair,tie);
    outgoingLight=mix(fabric,locks,vThread.y);
    if(vThread.x<.5 && vRest.y>1.412){
      ${napeMargin}
    }
    // The inside of the opening sees less sky below the outer fold.
    float depth=smoothstep(.798,.875,vRest.y);
    float grainShade=.94+.063*sin(119.*vRest.z+35.*vRest.x+13.*vRest.y);
    vec3 lining=vec3(.014,.063,.070)*(.31+.45*noon+.42*max(0.,dot(N,L)));
    float piping=1.-smoothstep(.0,.003+fwidth(vMapUv.y),abs(vMapUv.y-.967));
    lining+=vec3(.011,.033,.027)*piping;
    lining*=grainShade*(1.-.51*depth)*(1.-vOcclusion);
    lining+=vec3(.006,.019,.016)*noon*satin;
    outgoingLight=mix(outgoingLight,lining,vThread.z*.58);
    float lamp=.3*lantern.w+.7*max(0.,dot(N,mat3(viewMatrix)*lantern.xyz));
    outgoingLight+=vec3(1.04,.44,.159)*lamp*base;
  #endif
  #include <opaque_fragment>
`

// Each pair consists of a pivot and its inverse bind translation.
export function jointMatrix(matrix,pair,parent){
  pair.pivot.updateMatrix()
  pair.model.updateMatrix()
  matrix.multiplyMatrices(pair.pivot.matrix,pair.model.matrix)
  if(parent)matrix.premultiply(parent)
}

export function dressPlayer(rig,geometry,map,headPose,palm){
  const {hips,upper,head,legs,lantern,joint,poseArm}=rig
  const arms=[-1,1].map(side=>{
    const shoulder=joint(upper.model,side*.153,1.366)
    const elbow=joint(shoulder.model,side*.192,1.132,0)
    const wrist=joint(elbow.model,side*.224,.864,side<0 ? -.063 : -.049)
    // Fit the forearm to the robe, keeping the original inverse bind.
    // The same displacement then reaches the palm and the weighted cuff.
    wrist.pivot.position.y-=.014
    const fingers=articulatePalm(palm,wrist.pivot,side,lantern)
    return {side,shoulder,elbow,wrist,fingers,swing:new T.Vector3()}
  })
  const bones=Array.from({length:9},()=>new T.Matrix4())
  const inverse=new T.Matrix4()
  const stride=new T.Vector4(),action=new T.Vector4()
  const resting=new T.Vector4()
  const hemSurface=new T.Matrix3()
  const groundPoint=new T.Vector3()
  let overBank=false
  function followBank(sample,dt){
    const heights=hemSurface.elements
    if(!sample){
      heights.fill(0)
      overBank=false
      return
    }
    // Follow the actual pelvis transform so the height field turns
    // with the robe, including the lean during a change of direction.
    hips.updateWorldMatrix(true,false)
    const frame=hips.matrixWorld
    const continuous=overBank && dt>0
    const rise=continuous ? Math.exp(-dt/.014) : 0
    const fall=continuous ? Math.exp(-dt/.036) : 0
    overBank=true
    let index=0
    for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++){
      groundPoint.set(hemRadius*x,0,hemRadius*z).applyMatrix4(frame)
      const height=sample(groundPoint.x,groundPoint.z)
      const target=T.MathUtils.clamp((height-groundPoint.y)/frame.elements[5],0,.274)
      const lag=heights[index]-target
      heights[index++]=target+lag*(lag>0 ? fall : rise)
    }
  }
  const {advance,locks,sleeves,response,wake,train,lift}=trailingMotion()
  const clasp=flowerClasp(upper,response,lantern)
  const contact=legs.flatMap(leg=>[leg.knee,leg.ankle,new T.Vector3(),leg.toe])
  const skirting=new Float32Array(23*4)
  const ties=dressingCords(bones[0],skirting,response)
  attachSash(hips,bones[0],ties.points,lantern)
  const embroidery=plumBrocade(clasp)
  const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,vertexColors:true,roughness:.7})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{lantern,hemSurface:{value:hemSurface},embroidery:{value:embroidery},bones:{value:bones},contact:{value:contact},skirting:{value:skirting},
      cords:{value:ties.points},
      headPose:{value:headPose},locks:{value:locks},wake:{value:wake},sleeves:{value:sleeves},response:{value:response},
      train:{value:train},hemLift:{value:lift},
      stride:{value:stride},action:{value:action},resting:{value:resting}})
    shader.vertexShader=pattern+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vec3 dressed=cloth(position,objectNormal);')
      .replace('#include <begin_vertex>','vec3 transformed=dressed;')
    shader.fragmentShader=crossCollar+edging+pendantSway+'uniform vec4 response; uniform sampler2D embroidery; varying vec3 vThread,vRest,vFall; varying float vOcclusion,vInsert,vMend; uniform vec4 lantern;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 thread=texture2D(map,vMapUv).rgb;
        // A bright stripe from the edge of a neighbouring UV island ran
        // down the shoulder fold. Restrict the repair to that chart.
        vec2 crease=vMapUv*2048.-vec2(1533.6,953.);
        float ridgeUV=abs(crease.x+.18*crease.y);
        float sliver=1.-smoothstep(1.45,3.34,ridgeUV);
        sliver=max(sliver,(1.-smoothstep(.48,2.6,abs(crease.y+4.5+.20*crease.x)))*smoothstep(-.6,1.8,crease.x));
        sliver*=1.-smoothstep(8.,13.,abs(crease.y-2.));
        sliver*=1.-smoothstep(5.,8.,abs(crease.x));
        sliver*=smoothstep(.134,.145,vRest.x)*(1.-smoothstep(-.032,-.019,vRest.z));
        thread=mix(thread,min(thread,vec3(.109,.147,.135)),sliver);

        float woven=.965*step(.0008,vMapUv.x)*(1.-smoothstep(1.439,1.462,vRest.y));
        diffuseColor.rgb=mix(vColor.rgb,thread,woven);
        vec3 backing=vec3(.272,.335,.299)*(.97+.054*sin(vRest.y*129.+vRest.x*98.));
        float backingWeight=smoothstep(1.116,1.133,vRest.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,backing,backingWeight*vInsert);
        // The sleeve used to touch the bodice in the source scan. Its
        // inner panels carry pieces of the sash and the torso, while their
        // cut edges only have vertex dye. Reconstruct one continuous lining
        // on this side of the embroidered cuff, with a deeper armpit fold.
        float h=vRest.y;
        float reach=abs(vRest.x);
        float flank=smoothstep(.089,.137,reach)*(1.-smoothstep(.067,.139,abs(vRest.z)));
        float sideCut=flank*smoothstep(.921,1.047,h)*(1.-smoothstep(1.193,1.303,h));
        float sleeve=smoothstep(.153,.177,reach)*smoothstep(.899,1.007,h);
        float innerArm=smoothstep(.13,.161,reach)*smoothstep(.966,1.074,h);
        float arm=max(sleeve,innerArm)*(1.-smoothstep(1.218,1.342,h));
        float innerPanel=max(sideCut,arm)*(1.-vThread.y);
        float wrap=smoothstep(1.047,1.055,h)*(1.-smoothstep(1.137,1.145,h));
        wrap*=1.-step(.5,vThread.x);
        float weaveTone=.34+.66*smoothstep(.02,.125,abs(vRest.z));
        // Restore the longer ridges on the two faces of the sleeve.
        float lay=vRest.x*102.+vRest.z*35.+sin(14.*h+vRest.z*16.);
        float roll=sin(lay)*.11+.049*sin(2.38*lay+3.*h);
        vec3 mint=vec3(.332,.401,.372)*(.78+.22*weaveTone)*(1.+roll);
        float recessed=1.-smoothstep(.148,.227,reach);
        mint*=1.-.23*recessed*smoothstep(1.121,1.193,h);
        vec3 girdle=vec3(.011,.045,.055)*(1.-.21*smoothstep(1.098,1.135,h));
        float cord=h-1.096-.005*sin(22.*vRest.z);
        float braidWidth=max(.001,fwidth(h));
        float rope=1.-smoothstep(.001,.003+braidWidth,abs(abs(cord)-.0043));
        girdle+=vec3(.012,.026,.026)*rope;
        innerPanel=mix(innerPanel,smoothstep(.06,.115,reach),.83*max(0.,wrap));
        vec3 dyed=mix(mint,girdle,wrap);
        float restore=mix(.945,.995,smoothstep(.158,.207,reach));
        diffuseColor.rgb=mix(diffuseColor.rgb,dyed,restore*innerPanel);

        // Continue the cloth under the loose hair. This area was part
        // of the dark scan, including its old static shadow.
        // A woven fold runs from each side of the sash to the shoulder.
        float crossBack=vRest.x-.014*sin(9.*h)-.009;
        float pleat=128.*crossBack+1.15*sin(25.*vRest.x+.013*h);
        float gather=smoothstep(1.099,1.134,h)*(1.-smoothstep(1.137,1.273,h));
        float silkFold=.964+.058*sin(pleat)+.049*cos(pleat*.57+21.*h);
        silkFold+=gather*.135*sin(2.45*pleat+27.*h);
        float backBelt=smoothstep(1.105,1.115,h+.026*vRest.x);
        float beltWeave=.879+.14*sin(258.*h+13.*vRest.x);
        vec3 ground=mix(vec3(.006,.042,.051)*beltWeave,vec3(.262,.335,.295)*silkFold,backBelt);
        float flankLight=smoothstep(-.13,-.059,vRest.x);
        vec3 facingDye=mix(vec3(.184,.247,.239),vec3(.347,.391,.314),flankLight)*silkFold;
        ground=mix(facingDye,ground,step(0.,vRest.z));
        float stitchShade=1.-smoothstep(1.122,1.156,h);
        float welt=1.-smoothstep(.0,.005,abs(h+.026*vRest.x-1.108));
        ground*=1.-stitchShade*(.154+.41*welt);
        vec3 curtain=mix(ground,vec3(.0061,.0068,.0063),vThread.y);
        float insetPanel=(1.-smoothstep(1.045,1.057,h))*vMend;
        vec3 liningColour=mix(curtain,vColor.rgb,1.-smoothstep(1.045,1.057,h));
        diffuseColor.rgb=mix(diffuseColor.rgb,liningColour,smoothstep(.0,.99,vMend));
        if(vThread.x>3.5)diffuseColor.rgb=vColor.rgb;

        // Unroll around the upper arm. The seam lies inside the armpit
        // and the silver stitching fades to the original embroidered hem.
        float centre=.166+.164*clamp(1.35-h,0.,.54);
        float radial=reach-centre;
        float u=.5+.159155*atan(vRest.z,radial+.000001);
        float side=sign(vRest.x);
        vec2 motif=vec2(2.*u+.018*side-.027*sin(11.*h),(1.435-h)*2.67+.035*side);
        float flowers=texture2D(embroidery,motif).r;
        float twist=smoothstep(.022,.057,length(vec2(radial,vRest.z)));
        float jacquard=twist*smoothstep(.105,.176,reach)*smoothstep(.849,.946,h)*(1.-smoothstep(1.366,1.465,h));
        // A narrow slice of the scan repeats the teal border under the
        // raised edge. Carry the silk ground under that fold instead.
        // Restore the silk ground where the scan had a shadow baked into
        // the rear shoulder. The fold itself now responds to the pose.
        vec2 dart=(vRest.xy-vec2(-.158,1.325))/vec2(.033,.055);
        float oldFold=exp(-dot(dart,dart))*smoothstep(.052,.081,vRest.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,max(diffuseColor.rgb,vec3(.237,.318,.287)),.98*oldFold);
        // Keep a flowing bias cut on the chest. Down at the sash, the
        // facing curves around the side, shortening in projection.
        float heightDrop=max(0.,1.339-h);
        float sweep=.739*(1.43-h)+.006-.014*(1.-smoothstep(1.29,1.42,h));
        sweep-=2.05*heightDrop*heightDrop;
        float wrapSide=1.-smoothstep(1.119,1.31,h);
        float facingTurn=.49*wrapSide;
        float offset=vRest.z+.101+.164*(h-1.22);
        float outerSeam=(vRest.x-sweep)*sqrt(1.-facingTurn*facingTurn)+offset*facingTurn;
        float border=smoothstep(-.061,-.039,outerSeam)*(1.-smoothstep(-.018,-.009,outerSeam));
        float returnSide=smoothstep(.0,.008,outerSeam)*(1.-smoothstep(.013,.028,outerSeam));
        float backingBand=max(border,.81*returnSide);
        backingBand*=smoothstep(1.139,1.181,h)*(1.-smoothstep(1.405,1.454,h));
        backingBand*=(1.-smoothstep(-.045,-.02,vRest.z))*(1.-vThread.y);
        float relief=.962+.065*sin(126.*outerSeam+21.*h)+.09*sin(73.*h+62.*vRest.x);
        relief*=1.-.22*returnSide;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.299,.382,.332)*relief,.958*backingBand);
        float satinThread=sin(1912.*h-358.*vRest.x);
        float coverage=1.-smoothstep(.98,2.72,fwidth(1912.*h-358.*vRest.x));
        float silkSleeve=step(.5,vThread.x)*(1.-step(1.5,vThread.x))*(1.-smoothstep(1.17,1.249,h));
        diffuseColor.rgb+=vec3(.101,.089,.069)*flowers*jacquard*(1.+.925*silkSleeve)*(1.+.36*satinThread*coverage);
        // Continue the plum jacquard across the inserted panels.
        vec2 stem=vec2(3.48*vRest.x-.58*h+1.,(1.435-h)*2.84);
        // Unroll the waist along its own circumference.
        float inBelt=smoothstep(1.021,1.045,h)*(1.-smoothstep(1.14,1.17,h));
        float sashAngle=atan(vRest.x+1.e-6,-vRest.z-.023);
        vec2 twill=vec2(sashAngle*.795774715,5.4*h);
        float blossom=texture2D(embroidery,mix(stem,twill,inBelt)).r;
        float bib=(1.-smoothstep(.114,.172,reach))*(1.-smoothstep(1.367,1.435,h));
        float brocade=max(vMend,.78*bib)*(1.-vThread.y)*smoothstep(1.118,1.147,h);
        float replacement=(1.-step(.0008,vMapUv.x))*(1.-step(.5,vThread.x));
        replacement*=vMapUv.y*(1.-smoothstep(1.005,1.053,h));
        vec2 vine=vec2(4.75*vRest.x+.57*h,4.15*h);
        float leaf=texture2D(embroidery,vine).r;
        float motifThread=sin(1143.*vRest.x+585.*h)*coverage;
        float twine=sin(990.*vRest.x+461.*h+3.8*sin(312.*vRest.x-207.*h));
        float jacquardRelief=.072*leaf*(1.+.37*motifThread)+.006*twine+.012*motifThread;
        diffuseColor.rgb+=replacement*vec3(1.,.904,.773)*jacquardRelief;
        float cuff=1.-step(.0008,vMapUv.x);
        cuff*=(1.-smoothstep(.74,.83,vMapUv.y))*step(.5,vThread.x)*(1.-step(1.5,vThread.x));
        vec2 pattern=vec2(vRest.z*3.74+h*.48,3.95*h);
        float damask=texture2D(embroidery,pattern).r;
        // Carry the woven branches past the side opening. The piping
        // curves inward and disappears into the gathers below the sash.
        float distanceUp=clamp(h-.555,0.,.46);
        float slit=vRest.z+.012-.009*side+.033*distanceUp+.005*sin(11.*distanceUp);
        float trim=1.-smoothstep(.55,.849,h);
        float wash=abs(slit)-.017+.026*distanceUp;
        float dark=1.-smoothstep(.003,.011,abs(wash));
        float ridge=1.-smoothstep(.0,.002+fwidth(slit),abs(wash-.005));
        float stripes=144.*vRest.z+63.*h+1.56*sin(17.*h+17.*vRest.z);
        vec3 skirtSide=diffuseColor.rgb*(1.-trim*.28*dark);
        skirtSide*=.989+.078*sin(stripes)+.024*cos(2.25*stripes);
        skirtSide+=vec3(.113,.103,.091)*damask+trim*ridge*vec3(.089,.078,.065);
        diffuseColor.rgb=mix(diffuseColor.rgb,skirtSide,insetPanel);
        float innerSeam=abs(vMapUv.y-.722);
        float threadAA=fwidth(vMapUv.y);
        float floss=1.-smoothstep(.0005,.003+threadAA,innerSeam);
        vec3 returnFold=diffuseColor.rgb*(.968+.046*sin(lay+2.54*h));
        returnFold+=vec3(.097,.084,.071)*damask;
        returnFold+=vec3(.084,.071,.053)*floss;
        diffuseColor.rgb=mix(diffuseColor.rgb,returnFold,cuff);

        diffuseColor.rgb+=vec3(.068,.061,.042)*blossom*brocade;
      `)
      .replace('#include <color_fragment>','')
      .replace('#include <opaque_fragment>',silk)
  }
  // Keep the rim and hand together as the weight comes back onto a hip.
  // The upper arm has enough freedom to move both out of a side fold.
  const rim=new T.Vector3()
  function placeArm({shoulder,elbow,wrist},index){
    jointMatrix(bones[index],shoulder,bones[0])
    jointMatrix(bones[index+1],elbow,bones[index])
    jointMatrix(bones[index+2],wrist,bones[index+1])
  }
  function fitArm(arm,index,freedom,settle,run){
    placeArm(arm,index)
    if(freedom<=0)return
    const {side,shoulder}=arm
    rim.set(.171*side,.802,side<0 ? -.060:-.047).applyMatrix4(bones[index+2])
    const height=1-T.MathUtils.smoothstep(rim.y,.87,.986)
    const across=1-T.MathUtils.smoothstep(Math.abs(rim.z),.118,.197)
    // When the bent arm passes in front of the hip the fingertips still
    // have to clear the skirt, even after the rim has begun to rise.
    const forward=T.MathUtils.smoothstep(-rim.z,.071,.142)
    const inward=1-T.MathUtils.smoothstep(side*rim.x,.151,.187)
    // The flared thumb side reaches the back of the skirt first as
    // the elbow passes behind the hip. Keep a little space on that arc.
    const backswing=T.MathUtils.smoothstep(rim.z,.008,.086)
    // On an interrupted stride the wrist can settle before the loaded
    // knee. Open from the shoulder until the knee has cleared the cuff.
    const knee=contact[side<0 ? 0:4]
    const kneeLift=T.MathUtils.smoothstep(-knee.z,.12,.226)
    const closing=T.MathUtils.smoothstep(settle,.03,.46)
    const allowance=.009*forward*inward+.008*backswing+.008*closing*kneeLift
    // Let the wrist clear the trailing skirt as a turn comes to rest.
    // At cuff height the side seam carries about 18% of the hem drift.
    const drift=settle*Math.min(.004,Math.max(0,.18*side*response.x))
    const gap=.198-.002*settle+drift+allowance-.125*(rim.y-.8)-rim.z*rim.z-side*rim.x
    const hem=across*Math.min(.054+.028*settle,Math.max(0,gap)*1.86)
    // Carry the arc past the raised thigh while running. Ease toward the
    // body's centre again once the forearm is clear of the front fold.
    const reach=T.MathUtils.smoothstep(-rim.z,-.012,.155)
    const thigh=reach*(1-T.MathUtils.smoothstep(-rim.z,.161,.315))
    const angle=freedom*height*(hem+.058*run*thigh)
    if(angle>0){
      shoulder.pivot.rotation.z+=side*angle
      placeArm(arm,index)
    }
  }
  const outfit=new T.Mesh(geometry,material)
  outfit.name='清灵 · 柳纹交领与双流苏'
  outfit.receiveShadow=true
  attachFlyaways(outfit,bones[0],headPose,locks,stride,response,wake)
  hips.add(outfit)
  return (motion,glide,stance)=>{
    const {time,walk,run,flight,ride,gesture}=motion
    jointMatrix(bones[0],upper)
    jointMatrix(headPose,head)
    inverse.copy(hips.matrix).invert()
    // The resting forearm hangs forward of the side seam. Counter-rotate
    // the wrist as the elbow flexes so the fingers keep their weight.
    // Ease out of the hanging pose over the first gathering motion.
    const lift=motion.launch ? T.MathUtils.smoothstep(motion.launch.time,0,.186) : 0
    const grounded=(1-flight)*(1-ride)*(motion.ritual ? 0:1-lift)
    const quiet=(1-walk)*grounded
    const breath=Math.sin(time*1.87-.32)
    for(let i=0;i<2;i++){
      const {side,shoulder,elbow,wrist,fingers}=arms[i]
      poseArm(shoulder.pivot,elbow,wrist.pivot,side,null,motion)
      const hanging=side>0 ? grounded*Math.max(0,1-(gesture?.sign??0)) : grounded
      const settle=hanging*(1-walk)
      resting.setComponent(i,settle)
      resting.setComponent(i+2,hanging*walk)
      fingers(motion,hanging,glide*(1-stance.soften))
      // Give the backswing a little room to pass the raised thigh.
      const swingRoom=walk*(.028+.026*run)
      // Let the upper arm fall against the ribs. Offset at the elbow
      // keeps the hand just beyond the skirt as the forearm straightens.
      shoulder.pivot.rotation.z+=side*(.108+swingRoom+quiet*(.008+.006*breath)-.109*settle)
      // Leave the forward hand relaxed, the other closer to the seam.
      // The cuff and fingers still use the same wrist pivot.
      shoulder.pivot.rotation.z+=side*settle*(.025-.006*side)
      shoulder.pivot.rotation.x+=.018*side*settle
      elbow.pivot.rotation.x+=.043*settle
      wrist.pivot.rotation.x-=.039*settle
      shoulder.pivot.rotation.x+=(.065-.044*side)*settle-quiet*(.046+.007*side+.009*breath)
      elbow.pivot.rotation.z=side*settle*(.166-.031*T.MathUtils.smoothstep(hanging,.77,1))
      const flex=settle*(.019-.018*side+.014*Math.sin(time*.83+side))
      elbow.pivot.rotation.x+=quiet*(.084+.029*side+.014*breath)-.094*settle+flex
      wrist.pivot.rotation.x+=.123*settle-.51*flex
      wrist.pivot.rotation.y+=side*(quiet*(.15+.021*Math.sin(time*.73+side))+.032*settle)
      wrist.pivot.rotation.z+=side*(quiet*.011-.032*settle+walk*hanging*(.091+.091*run))
      if(motion.boarding){
        const {lead,follow}=motion.boarding
        const hover=motion.mount*(.82+.18*Math.sin(1.82*time+side))
        shoulder.pivot.rotation.z+=side*(.11*follow+.053*lead)+.058*hover
        elbow.pivot.rotation.x+=side>0 ? .29*hover+.13*lead : .09*follow
        wrist.pivot.rotation.x-=.053*hover+.087*follow
      }
      // Keep the sword hand forward and turned in, with the opposite
      // sleeve left behind as a counterweight. Yield at the elbow in a bank.
      if(glide>0){
        if(side>0){
          shoulder.pivot.rotation.x+=glide*(.155+.028*breath)
          shoulder.pivot.rotation.y+=.628*glide
          shoulder.pivot.rotation.z-=.214*glide
          elbow.pivot.rotation.x+=glide*(.982-.123*motion.lean)
          wrist.pivot.rotation.x+=.845*glide
          wrist.pivot.rotation.y+=.072*glide
          wrist.pivot.rotation.z+=.256*glide
        }else{
          shoulder.pivot.rotation.x-=glide*(.529-.058*breath)
          shoulder.pivot.rotation.z-=glide*(.301-.092*motion.lean)
          wrist.pivot.rotation.x+=.165*glide
          wrist.pivot.rotation.y+=.482*glide
          wrist.pivot.rotation.z+=.069*glide
        }
      }
      stance.poseArm(i,shoulder,elbow,wrist)
      // The walk/run mix can reverse in two frames during a sharp turn.
      // Let elbow flex and shoulder swing carry through the reversal.
      // Solve clearance on that final pose. Gestures use their own timing.
      const swing=arms[i].swing
      const free=walk>0 && !motion.mount && !motion.launch && !motion.ritual
      const lag=free && motion.step>0 ? Math.exp(-35*motion.step) : 0
      const rotation=shoulder.pivot.rotation
      rotation.x+=(swing.x-rotation.x)*lag
      rotation.y+=(swing.y-rotation.y)*lag
      elbow.pivot.rotation.x+=(swing.z-elbow.pivot.rotation.x)*lag
      swing.set(rotation.x,rotation.y,elbow.pivot.rotation.x)
      fitArm(arms[i],1+i*3,(1-flight)*(1-ride)*(1-(gesture?.sign??0)),settle,run)
      jointMatrix(bones[7+i],legs[i].foot,inverse)
      contact[4*i+2].set(-.009*side,.012,.071).applyMatrix4(bones[7+i])
    }
    stride.set(time,walk,run,flight)
    action.set(ride,motion.bob,glide,motion.phase)
    followBank(motion.hemAt,motion.step)
    shapeSkirt(skirting,contact,motion.step)
    const foldBack=T.MathUtils.smoothstep(arms[0].elbow.pivot.rotation.z,.30,1.08)
    const temple=advance(motion,rig,bones,contact,foldBack)
    ties.advance(motion)
    return temple
  }
}
