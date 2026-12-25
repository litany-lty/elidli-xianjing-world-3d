import * as T from 'three'
import {Surface,rgb,tau,vec} from './sculpt.js'
import {deckHeight} from './lake-skiff.js'

const {sin,cos,sqrt,max}=Math
const dark=rgb(0x202029), ink=rgb(0x243b47), blue=rgb(0x385666)
const straw=rgb(0x89613a), fibre=rgb(0xb78f55), scarf=rgb(0x9e3623)
const line=rgb(0x432b24), skin=rgb(0x995e3e), mitt=rgb(0x544039)
const cx=-2.284
const tint=(c,k)=>c.clone().multiplyScalar(k)

// Profiles are in boat space. The two flat soles follow the rise of the
// afterdeck. The skirt covers the hips while the shoulders follow the loom.
function clothing(surface){
  for(const side of [-1,1]){
    const x=cx+.182*side,z=.244+.026*side
    const sole=deckHeight(x)
    surface.tube([vec(x,sole+.049,z+.078),vec(x,sole+.047,z-.062),vec(x,sole+.044,z-.152)],
      [.062,.065,.034],dark,9)
    surface.tube([vec(x,sole+.04,z),vec(x,sole+.165,z),vec(x,.823,z-.061),
      vec(x,.889,z-.068),vec(cx+side*.12,1.215,.241)],[.06,.074,.086,.107,.115],ink,10)
    for(let i=0;i<3;i++){
      const y=sole+.076+i*.037
      surface.tube([vec(x,y,z-.008*i),vec(x,y+.024,z-.008*i)],[.077,.079],dark,10)
    }
  }
  // A row gives height, two radii, offset across the beam,
  // fabric colour and depth of the folds or ribs.
  function shell(count,rows,tilt=0){
    let previous
    for(const [y,rx,rz,z,c,fold=0] of rows){
      const first=surface.positions.length/3
      for(let i=0;i<count;i++){
        const a=tau*i/count
        const groove=.73*cos(7*a)+.27*sin(13*a)
        const r=1+fold*groove
        surface.point(cx+rx*r*cos(a),y+tilt*rz*sin(a),z+rz*r*sin(a),
          tint(c,1+fold*groove*2.2),i/count,y)
        if(previous!==undefined){
          const j=(i+1)%count
          surface.quad(previous+i,first+i,first+j,previous+j)
        }
      }
      previous=first
    }
  }
  shell(36,[
    [.865,.303,.188,.195,dark,.073],[.892,.307,.194,.195,blue,.069],
    [1.09,.261,.184,.204,ink,.116],[1.246,.189,.149,.206,blue,.05],
    [1.271,.184,.145,.195,line],[1.325,.19,.14,.19,line],
    [1.34,.187,.149,.183,ink],[1.479,.211,.163,.148,blue,.084],
    [1.604,.222,.133,.116,ink,.03],[1.684,.116,.092,.104,dark]
  ])
  // Bound collar, cross-over lapel and the loose end of the winter sash.
  const trim=rgb(0x778582), wine=rgb(0x702c28)
  for(const side of [-1,1]){
    const edge=[vec(cx+.131*side,1.681,.029),vec(cx+.103*side,1.55,-.027),
      vec(cx,1.425,-.006),vec(cx-.089*side,1.325,.042)]
    if(side<0)edge.pop()
    surface.tube(edge,edge.map(()=>.02),ink,7)
    surface.tube(edge.map(p=>vec(p.x,p.y,p.z-.015)),edge.map(()=>.006),trim,6)
  }
  shell(28,[[1.228,.198,.157,.204,line],[1.241,.201,.161,.201,wine],
    [1.296,.193,.156,.198,scarf,.027],[1.304,.194,.154,.195,line]])
  surface.tube([vec(cx+.132,1.284,.084),vec(cx+.156,1.19,.065),
    vec(cx+.187,1.023,.049),vec(cx+.235,.917,.073)],[.033,.037,.029,.036],wine,7)
  // A short split rain cape, tied above the elbow. Its uneven lower fringe
  // follows the shoulders instead of moving independently of the stroke.
  shell(42,[[1.488,.298,.205,.164,line,.044],[1.537,.301,.202,.15,straw,.05],
    [1.663,.235,.151,.113,fibre,.035],[1.717,.129,.119,.095,straw]],-.23)
  for(let i=0;i<63;i++){
    const a=tau*i/63,x=cos(a),z=sin(a)
    const tail=1.436-.159*z+.051*sin(14*a)+.021*cos(8*a)
    surface.tube([vec(cx+.196*x,1.686-.042*z,.112+.144*z),
      vec(cx+.298*x,1.558-.05*z,.145+.211*z),vec(cx+.322*x,tail,.16+.261*z)],
      [.01,.014,.005],tint(straw,.68+.42*cos(i*7.19)),5)
  }
  shell(28,[[1.672,.109,.105,.096,line],[1.721,.121,.131,.089,scarf,.077],
    [1.774,.114,.114,.071,scarf,.053],[1.792,.09,.096,.065,dark]])
  const head=surface.positions.length
  shell(24,[[1.749,.057,.075,.051,line],[1.791,.079,.092,.046,skin],
    [1.821,.091,.104,.052,skin],[1.854,.095,.108,.053,skin],
    [1.869,.096,.107,.058,tint(skin,.57)],[1.885,.096,.117,.061,line],
    [1.946,.101,.107,.065,dark],[1.989,.076,.085,.062,dark]])
  surface.tube([vec(cx,1.87,-.041),vec(cx,1.825,-.071),vec(cx,1.814,-.055)],
    [.011,.017,.014],skin,7)
  const grey=rgb(0x918575)
  for(let i=-9;i<=9;i++){
    const a=i*.138
    const beard=tint(grey,.49+.31*cos(7*i))
    surface.tube([vec(cx+.089*sin(a),1.807+.033*Math.abs(a),.041-.102*cos(a)),
      vec(cx+.076*sin(a),1.766,.014-.099*cos(a)),vec(cx+.037*sin(a),
        1.667+.063*Math.abs(a)+.014*cos(11*i),-.069-.047*cos(a))],[.01,.011,.004],beard,5)
  }
  for(const side of [-1,1]){
    surface.tube([vec(cx+side*.018,1.854,-.055),vec(cx+side*.036,1.857,-.05),
      vec(cx+side*.062,1.854,-.033)],[.002,.005,.002],dark,6)
    surface.tube([vec(cx+side*.017,1.868,-.055),vec(cx+side*.047,1.874,-.045),
      vec(cx+side*.069,1.87,-.026)],[.005,.008,.003],grey,5)
    surface.tube([vec(cx+side*.09,1.824,.074),vec(cx+side*.092,1.86,.069),
      vec(cx+side*.087,1.88,.069)],[.009,.021,.012],skin,8)
    surface.tube([vec(cx+side*.012,1.814,-.055),vec(cx+side*.037,1.8,-.063),
      vec(cx+side*.067,1.758,-.055)],[.01,.012,.004],grey,6)
    surface.tube([vec(cx+side*.09,1.917,.034),vec(cx+side*.079,1.778,.016),
      vec(cx,1.718,-.013)],[.007,.007,.005],line,5)
    surface.tube([vec(cx+side*.046,1.942,.112),vec(cx+side*.052,1.865,.141),
      vec(cx+side*.034,1.773,.136)],[.064,.059,.041],dark,9)
  }
  // The underside is darker than the split bamboo above it. Both rims
  // stay below the clear barrel of the arch even on the outside turn.
  const rake=.214
  shell(48,[[1.962,.086,.088,.042,dark],[1.921,.373,.37,.042,line],
    [1.942,.385,.382,.042,straw],[1.957,.38,.375,.042,fibre],
    [2.051,.204,.204,.042,straw],[2.139,.066,.066,.042,fibre],
    [2.151,.054,.054,.042,line],[2.169,.006,.006,.042,straw]],rake)
  for(let i=0;i<32;i++){
    const a=tau*i/32
    const point=(r,y)=>vec(cx+r*cos(a),y+r*sin(a)*rake,.042+r*sin(a))
    surface.tube([point(.065,2.141),point(.21,2.052),point(.376,1.959)],
      [.003,.004,.0044],i%4===0?line:fibre,4)
  }
  for(const [r,y] of [[.378,1.946],[.295,2.004],[.12,2.109]]){
    const rim=[]
    for(let j=0;j<=48;j++){
      const a=tau*j/48
      rim.push(vec(cx+r*cos(a),y+r*sin(a)*rake,.042+r*sin(a)))
    }
    surface.tube(rim,rim.map(()=>.0048),line,5)
  }
  // Look diagonally past the hood towards the bow.
  const turn=.82,c=cos(turn),s=sin(turn)
  for(let i=head;i<surface.positions.length;i+=3){
    const x=surface.positions[i]-cx,z=surface.positions[i+2]-.055
    surface.positions[i]=cx+.029+c*x-s*z
    surface.positions[i+2]=.029+s*x+c*z
  }
}

// Both hands are evaluated from the rotating oar in the same update as
// the blade and wake. Bend each sleeve with a two-link elbow, keeping the
// grip on the handle when the boat slows, yields, pitches or turns.
export function boatman(boat,sweep,material){
  const cloth=new Surface('boatman')
  clothing(cloth)
  const coatCount=cloth.positions.length/3
  const arms=[]
  const sides=12
  for(const side of [-1,1]){
    const rings=[]
    for(const [t,r,c] of [[0,.087,ink],[.23,.1,blue],[.78,.107,ink],
      [1,.093,blue],[1.22,.103,ink],[1.56,.084,blue],[1.75,.063,ink],
      [1.78,.066,straw],[1.82,.065,dark],[1.87,.048,mitt],[2,.052,mitt],[2.11,.014,dark]]){
      const first=cloth.positions.length/3
      for(let i=0;i<sides;i++){
        cloth.point(cx,1,.25,tint(c,1+.13*sin(5.8*i)),i/sides,t)
        const j=(i+1)%sides
        if(rings.length)cloth.quad(first+i-sides,first+j-sides,first+j,first+i)
      }
      rings.push({t,r,first})
    }
    arms.push({rings,side,u:side>0?.567:.312})
  }
  const geometry=cloth.geometry()
  const pos=geometry.attributes.position
  geometry.setAttribute('finish',new T.Uint8BufferAttribute(new Uint8Array(pos.count).fill(4),1))
  pos.setUsage(T.DynamicDrawUsage)
  geometry.attributes.normal.setUsage(T.DynamicDrawUsage)
  const mesh=new T.Mesh(geometry,material)
  mesh.name='蓑衣艄公'
  mesh.receiveShadow=true
  boat.add(mesh)
  const shoulder=vec(),hand=vec(),elbow=vec(),bend=vec(),axis=vec()
  const centre=vec(),uAxis=vec(),vAxis=vec(),normal=vec()
  const rest=pos.array.slice()
  const weight=Float32Array.from({length:coatCount},(_,i)=>T.MathUtils.smoothstep(rest[3*i+1],.864,1.963))
  function row(close){
    const lean=-.29*sweep.rotation.y-.061
    const shift=.14*sweep.rotation.x
    const lift=.26*sweep.rotation.z
    for(let i=0;i<coatCount;i++){
      pos.array[3*i]=rest[3*i]+weight[i]*shift
      pos.array[3*i+1]=rest[3*i+1]+weight[i]*(lift+.17*lean*(rest[3*i+2]-.2))
      pos.array[3*i+2]=rest[3*i+2]+weight[i]*lean
    }
    for(const {rings,side,u} of arms){
      hand.set(u,u*.252/.652,0).applyQuaternion(sweep.quaternion).add(sweep.position)
      shoulder.set(cx+side*.193+.73*shift,1.58+.73*lift,.141+.73*lean)
      axis.subVectors(hand,shoulder)
      const length=axis.length()
      axis.normalize()
      bend.set(side*.88,0,.46)
      bend.addScaledVector(axis,-bend.dot(axis)).normalize()
      elbow.lerpVectors(shoulder,hand,.5).addScaledVector(bend,sqrt(max(.001,.349**2-.25*length**2)))
      for(const {t,r,first} of rings){
        if(t<=1)centre.lerpVectors(shoulder,elbow,t)
        else centre.lerpVectors(elbow,hand,t-1)
        normal.subVectors(elbow,shoulder).lerp(vAxis.subVectors(hand,elbow),T.MathUtils.smoothstep(t,.6,1.4)).normalize()
        uAxis.set(1,0,0).addScaledVector(normal,-normal.x).normalize()
        vAxis.crossVectors(normal,uAxis)
        for(let i=0;i<sides;i++){
          const a=tau*i/sides,dx=cos(a)*r,dz=sin(a)*r
          pos.setXYZ(first+i,centre.x+dx*uAxis.x+dz*vAxis.x,
            centre.y+dx*uAxis.y+dz*vAxis.y,centre.z+dx*uAxis.z+dz*vAxis.z)
        }
      }
    }
    pos.needsUpdate=true
    if(close)geometry.computeVertexNormals()
  }
  row(true)
  return row
}
