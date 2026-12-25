import * as T from 'three'
import {Surface,geometryTemplate,rgb,tau,vec} from './sculpt.js'

const {sin,cos,sqrt,abs,PI}=Math
const {smoothstep,lerp}=T.MathUtils

// Distance along the spine, centre, height and half-beam. The tail stock
// pinches before it flares. The last three sections turn into the mouth.
const sections=[
  [-.247,.009,.019,.001],[-.231,.009,.031,.014],[-.203,.009,.034,.022],
  [-.174,.008,.044,.026],[-.138,.006,.063,.036],[-.104,.006,.078,.046],
  [-.061,.006,.092,.055],[-.019,.009,.102,.062],[.029,.012,.108,.067],
  [.062,.013,.111,.069],[.09,.012,.109,.069],[.121,.009,.102,.067],
  [.144,.006,.094,.064],[.167,.004,.087,.061],[.192,.002,.079,.056],
  [.216,.001,.07,.051],[.237,-.003,.06,.046],[.257,-.007,.05,.04],
  [.274,-.012,.039,.034],[.285,-.016,.03,.029],[.294,-.018,.021,.024],
  [.3,-.018,.016,.021],[.306,-.017,.014,.018],[.308,-.017,.009,.016],
  [.305,-.017,.006,.014],[.298,-.017,.001,.001]
]
const back=rgb(0x21343b),flank=rgb(0xab9467),belly=rgb(0xdcd6c2)
const russet=rgb(0x94462a),amber=rgb(0xcf8046),teal=rgb(0x45595a)

// Use the same cross-section for the gill plates, the eyes and the skin
// below them. The lids are shallow domes inset into the tapered skull.
function cheek(x,y){
  const i=sections.findIndex(r=>r[0]>=x)
  const a=sections[i-1],b=sections[i]
  const f=(x-a[0])/(b[0]-a[0])
  const v=(y-lerp(a[1],b[1],f))/lerp(a[2],b[2],f)
  return lerp(a[3],b[3],f)*sqrt(Math.max(0,1-v*v))
}

function head(fish,side){
  const rim=[[-.004,.004,0x684331],[0,.001,0x533b2b],[.003,.002,0xbd9856],
    [.01,.006,0xe1c780],[.027,.004,0xb6aa84],[.042,-.002,0x8e7950]]
  for(let j=0;j<=16;j++){
    const t=j/16
    const y=.059-.115*t
    const edge=.176-.036*sin(t*PI)+.006*t
    for(const [i,[width,lift,tint]] of rim.entries()){
      const x=edge+width*(.32+.68*sin(t*PI))
      const z=cheek(x,y)+lift*(.19+.81*sin(t*PI))
      const colour=rgb(tint).lerp(teal,.76*(1-smoothstep(t,0,.44))).lerp(belly,smoothstep(t,.65,1))
      const k=fish.point(x,y,side*z,colour)
      if(i && j)fish.quad(k-rim.length-1,k-rim.length,k,k-1)
    }
  }
  const whisker=[[.291,-.017,.021],[.283,-.024,.03],[.278,-.035,.036],
    [.264,-.044,.043],[.248,-.049,.047],[.24,-.053,.047]]
  fish.tube(whisker.map(([x,y,z])=>vec(x,y,z*side)),[.003,.0033,.0026,.0019,.001,.0003],rgb(0xb08757),6)
  const lip=[[.275,-.019],[.284,-.017],[.296,-.018],[.304,-.017]]
  fish.tube(lip.map(([x,y])=>vec(x,y,(cheek(x,y)+.0004)*side)),[.0005,.0018,.0018,.0005],rgb(0x603726),5)
}

function eye(fish,side){
  const iris=[[.019,-.001,0xa28854],[.016,.002,0x463627],[.014,.003,0xc1873b],
    [.011,.004,0xe0b767],[.0096,.005,0x493721],[.0092,.005,0x130e0a],
    [.005,.0064,0x0a1015],[.0001,.007,0x07121b]]
  const n=20
  for(const [j,[r,lift,hue]] of iris.entries()){
    for(let i=0;i<n;i++){
      const a=i*tau/n
      const x=.227+r*cos(a),y=.021+r*.94*sin(a)
      const tint=rgb(hue).multiplyScalar(.92-.39*sin(a))
      const k=fish.point(x,y,side*(cheek(x,y)+lift),tint)
      const next=k+1-(i===n-1?n:0)
      if(j)fish.quad(k-n,next-n,next,k)
    }
  }
}

function form(detail){
  const fish=new Surface('winter-carp')
  // Keep one draw for all tissues. UV records rows of scales on the body
  // and ray number and distance from the hinge on each fin.
  const tissue=[]
  function mark(part){
    while(tissue.length<fish.positions.length/3)tissue.push(part)
  }
  const n=detail?36:10
  const profile=detail?sections:sections.filter((r,i)=>i%2===0 || i===sections.length-1)
  for(const [j,[x,y,h,w]] of profile.entries()){
    for(let i=0;i<n;i++){
      const a=i*tau/n,v=cos(a)
      const bronze=flank.clone().lerp(russet,.48*smoothstep(x,.018,.21)*smoothstep(v,.05,.83))
      const tint=bronze.lerp(back,smoothstep(v,.14,.91)).lerp(belly,1-smoothstep(v,-.88,-.095))
      tint.lerp(teal,.27*smoothstep(v,.09,.61)*(.5+.5*sin(51*x+7*v)))
      if(x>.286)tint.lerp(rgb(x>=.304?0xce8456:0xab6d47),.61)
      if(j>=profile.length-(detail?2:1))tint.set(0x4d2821)
      const k=fish.point(x,y+h*v,w*sin(a),tint,x*48,Math.asin(v)*(.8+46*h))
      const next=k+1-(i===n-1?n:0)
      if(j)fish.quad(k-n,next-n,next,k)
    }
  }
  mark(0)

  // Each fan is a curved membrane supported by flexing rays. Relief along
  // the rays is modelled at the near LOD so that side light catches it.
  function fan(rays,root,tip,bow,base,edge,paired=false){
    const steps=detail?5:2
    const spans=detail?rays*2:Math.ceil(rays*.43)
    for(let j=0;j<=spans;j++){
      const u=j/spans,a=root(u),b=tip(u)
      const rib=cos(tau*rays*u)
      for(let i=0;i<=steps;i++){
        const t=i/steps,arch=4*t*(1-t)
        const p=a.clone().lerp(b,t).addScaledVector(bow,arch)
        p.z+=t*(.008*sin(u*7)+.0013*rib)
        const tint=base.clone().lerp(edge,.11+.81*t).multiplyScalar(.66+.39*t+.091*rib)
        tint.lerp(teal,.28*t*t*(.64+.36*sin(u*23)))
        const k=fish.point(p.x,p.y,p.z,tint,u*rays,t)
        if(i && j)fish.quad(k-steps-2,k-steps-1,k,k-1)
      }
    }
    mark(paired?2:1)
  }
  function tailEdge(u){
    const v=2*u-1
    const lobe=abs(v)
    const cup=.024*sin(5*u+.2)-.042*sin(tau*u)*Math.max(0,-v)
    return vec(-.3-.124*lobe**1.45+.064*lobe**9,.009+v*(.122+.006*v),cup)
  }
  fan(22,u=>vec(-.22,.009+.057*(u-.5),0),tailEdge,
    vec(-.005,.006,.018),rgb(0x704032),rgb(0xd56e33))
  fan(17,u=>vec(.085-.25*u,.113-.079*u*u,0),u=>
    vec(.064-.254*u,.128+.058*smoothstep(u,0,.13)-.116*u-.023*u**5-.009*sin(PI*u*1.7),.005),
    vec(-.002,.006,.005),back,rgb(0x967148))
  fan(7,u=>vec(-.078-.083*u,-.061+.03*u,0),u=>
    vec(-.14-.057*u-.019*sin(PI*u),-.081+.035*u-.017*sin(PI*u),0),
    vec(.004,-.005,.006),russet,amber)
  for(const s of [-1,1]){
    fan(11,u=>vec(.133-.008*u,-.013-.028*u,.056*s),u=>
      vec(.004+.052*u-.043*sin(PI*u),-.051-.044*u-.011*sin(PI*u),s*(.113-.046*u+.02*sin(PI*u))),
      vec(0,-.001,.014*s),rgb(0x743a28),rgb(0xcf7540),true)
    fan(7,u=>vec(.013-.035*u,-.078,.03*s),u=>
      vec(-.052-.04*u-.016*sin(PI*u),-.122+.026*u-.011*sin(PI*u),s*(.066-.02*u)),
      vec(.004,-.005,.008*s),russet,amber)
  }
  if(detail){
    for(const s of [-1,1])head(fish,s)
    mark(3)
    for(const s of [-1,1])eye(fish,s)
    mark(4)
  }else{
    // The submerged pass also carries a small bow ring and the beads
    // released from the tail. Only the large carp emits them.
    for(let i=0;i<=16;i++){
      const end=tailEdge((.619*i+.031)%1)
      const {x,y,z}=end
      fish.face([[x,y,z],[x,y+.001,z],[x+.001,y+.001,z],[x+.001,y,z]],belly)
      mark(5+i)
    }
  }
  const geometry=fish.geometry()
  geometry.setAttribute('tissue',new T.Float32BufferAttribute(tissue,1))
  return geometry
}

export const leapingCarp=geometryTemplate(()=>form(true))
export const swimmingCarp=geometryTemplate(()=>form(false))

// Local +X points at the mouth. Rotate joints from the tail towards
// the head and rotate the normals with them to conserve the wet highlight.
export const swim=`
  attribute float tissue;
  mat2 hinge(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void bend(inout vec3 p,inout vec3 n,float x,float angle){
    mat2 turn=hinge(angle*smoothstep(0.,.063,x-position.x));
    p.xz=turn*(p.xz-vec2(x,0.))+vec2(x,0.);
    n.xz=turn*n.xz;
  }
  void stroke(inout vec3 p,inout vec3 n,vec2 beat){
    if(tissue==2.){
      float side=sign(p.z);
      vec2 root=vec2(-.019,.06*side);
      mat2 wave=hinge(.27*side*uv.y*sin(beat.x*.5-.8*uv.y));
      p.yz=wave*(p.yz-root)+root;
      n.yz=wave*n.yz;
    }
    bend(p,n,-.23,.31*beat.y*sin(beat.x-2.57));
    bend(p,n,-.114,.26*beat.y*sin(beat.x-1.65));
    bend(p,n,.009,.193*beat.y*sin(beat.x-.77));
    bend(p,n,.122,.124*beat.y*sin(beat.x));
  }
`
