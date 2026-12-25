// Front of the gown in pelvis space, sampled every 5 cm. Each row stores
// (centre, forward reach) for both legs. The cords share the same support.
import * as T from 'three'
import {fabricMotion} from '../game/fabric.js'

const {min,max,hypot,exp,sin}=Math
const clip=t=>min(1,max(0,t))
function join(a,b){
  const edge=max(0,.056-Math.abs(a-b))
  return max(a,b)+edge*edge/.224
}

export function shapeSkirt(rows,contact,dt){
  const memory=dt?exp(-dt*21):0
  for(let leg=0;leg<2;leg++){
    const knee=contact[4*leg],ankle=contact[4*leg+1]
    const hip=leg===0?-.074:.074
    const shin=max(.084,knee.y-ankle.y)
    const waist=max(.154,.973-knee.y)
    const span=max(0,-knee.z-.04)/(hypot(waist,.086)-.086)
    for(let i=0;i<23;i++){
      const j=4*i+2*leg
      const y=.05*i
      const high=max(0,y-knee.y)
      const low=max(0,knee.y-y)
      const above=clip(high/waist)
      const below=clip(low/shin)
      const perch=knee.x+above*(hip-knee.x)+below*(ankle.x-knee.x)
      // The taut upper piece turns over the knee; below it gravity
      // carries the fabric away from the retreating shin.
      const crown=.085-knee.z-span*(hypot(high,.086)-.086)-1.46*low*low
      const calf=.061-knee.z+below*(knee.z-ankle.z)-.56*high-1.95*high*high
      const boot=.061-ankle.z-2.55*max(0,y-ankle.y)**2-.18*max(0,y-ankle.y)
      const front=join(crown,join(calf,boot))
      // Contact pushes out at once. Release the cloth over several
      // frames when the leg leaves.
      const trail=min(.114,max(0,rows[j+1]-front)*memory)
      rows[j]=perch
      rows[j+1]=front+trail
    }
  }
}

// The same B-spline as leadingFold, evaluated on the two suspended cords.
// Work with positive depth towards the front of the garment.
function robeDepth(rows,x,y,response){
  const row=min(20.999,max(1,20*y))
  const index=Math.floor(row)
  const t=row-index,s=1-t
  const a=s*s*s/6,b=(4-6*t*t+3*t*t*t)/6
  const c=(4-6*s*s+3*s*s*s)/6,d=t*t*t/6
  function sample(i){
    return a*rows[i-4]+b*rows[i]+c*rows[i+4]+d*rows[i+8]
  }
  const j=4*index
  const left=sample(j+1)-4.24*(x-sample(j))**2
  const right=sample(j+3)-4.24*(x-sample(j+2))**2
  const front=max(left,right)+max(0,.085-Math.abs(left-right))**2/.34
  const free=1-T.MathUtils.smoothstep(y,.071,1.067)
  const u=x-free*response.x
  const rest=.134+.096*(1.043-y)-3.61*u*u
  const depth=rest-free*response.y
  const gap=front-depth+.52*(rest-.127-.038*free)
  const push=.5*(gap+hypot(gap,.05))*T.MathUtils.smoothstep(free,0,.361)
  return max(depth+push,front-.007)
}

const count=24,link=.025
export function dressingCords(upper,rows,response){
  const root=new T.Vector3(-.055,1.085,-.1395)
  const knot=root.clone()
  const points=Array.from({length:2*count},()=>new T.Vector3())
  const motion=fabricMotion(5)
  const outline=new Float32Array(2*count)
  const across=new Float32Array(count)
  const hull=new Int32Array(count)
  const z=new Float32Array(count)
  const anchorWeight=T.MathUtils.smoothstep(root.y,.966,1.158)

  function hang(offset,dx,tip,pitch,release,seat){
    const side=offset===0?1:-1
    const origin=points[offset]
    origin.copy(knot)
    origin.x+=side*.0044
    origin.z-=side*.0018
    across[0]=origin.x
    z[0]=-origin.z
    hull[0]=0
    let last=0
    // A cord under tension spans hollows between contact points. Build
    // the upper hull from its pinned end, releasing vertically below a knee.
    for(let j=1;j<count;j++){
      const h=j*link
      const neck=side>0 ? .38 : .265
      const tail=max(0,h-neck)
      const spread=.0095*(1-exp(-13*h))+.0042*T.MathUtils.smoothstep(h,.25,.414)
      const flutter=tail*tip*T.MathUtils.smoothstep(tail,0,.119)
      const spreadTip=side*flutter
      const half=spread+.5*(spreadTip+hypot(spreadTip,.004))
      const x=origin.x+side*half-.065*h+h*dx
      // A swept bundle catches a pleat to either side of its axis.
      // Sample across the actual fan and allow for the bend at the knee.
      const y=origin.y-h
      const centre=robeDepth(rows,x,y,response)
      // A raised knee shortens the vertical drop. Use the chord from
      // the knot to the fold to locate the widening brush on that slope.
      const length=hypot(h,max(0,centre+origin.z))
      const fall=T.MathUtils.smoothstep(tail,0,.119)
      const flare=max(fall,T.MathUtils.smoothstep(length-neck,0,.185))
      const width=.003+.014*flare
      const depth=max(centre,robeDepth(rows,x-width,y,response),
                      robeDepth(rows,x+width,y,response))
      const tension=T.MathUtils.smoothstep(h,.07,.288)
      const radius=.007+.007*tension+.012*fall+.0035*flare
      const bend=T.MathUtils.smoothstep(depth,.209,.336)
      const support=.012*bend*T.MathUtils.smoothstep(h,.271,.405)
      const aim=depth+radius+support+seat*tension+h*pitch*(1.-.77*bend)
      const i=offset+j
      const trail=max(0,outline[i]-aim)
      outline[i]=aim+min(.097,release*trail)
      across[j]=x
      z[j]=max(z[j-1],outline[i])
      while(last>0){
        const a=hull[last-1],b=hull[last]
        if((z[b]-z[a])*(j-b)>(z[j]-z[b])*(b-a))break
        last--
      }
      hull[++last]=j
    }
    // Resample the supported arc at fixed material distances. The beads
    // rise with the swing rather than sliding down the thread.
    let edge=1,section=1,used=0
    for(let j=1;j<count;j++){
      let span=0,z1=0,z0=0
      while(section<count){
        if(section>hull[edge])edge++
        const a=hull[edge-1],b=hull[edge]
        const slope=(z[b]-z[a])/(b-a)
        z1=z[a]+slope*(section-a)
        z0=z1-slope
        span=hypot(link,across[section]-across[section-1],slope)
        if(used+span>=j*link||section===count-1)break
        used+=span
        section++
      }
      const t=(j*link-used)/span
      const left=across[section-1]
      points[offset+j].set(left+t*(across[section]-left),origin.y-(section-1+t)*link,-z0+t*(z0-z1))
    }
  }
  function advance({step,walk,run,brake,flight,phase,breeze,pose,ride}){
    knot.copy(root).applyMatrix4(upper).lerp(root,1-anchorWeight)
    const gait=walk*sin(phase-.56)
    const pendulum=3.94*response.w-.89*response.x+.097*gait-.53*pose.roll
    const out=.059*brake+.004*walk+.011*run+.005*flight
    motion.row(step,11.8,.52)
    const swing=T.MathUtils.clamp(motion.follow(0,pendulum),-.094,.161)
    const lift=max(0,motion.follow(1,out))
    motion.row(step,8.6,.49)
    const longTip=motion.follow(2,1.65*swing+.33*breeze.x+.094*gait)
    motion.row(step,12.6,.55)
    const shortTip=motion.follow(3,1.22*swing+.44*breeze.x-.078*gait)
    const turn=motion.follow(4,.006*gait+.017*pose.roll)
    const release=step?exp(-step*16.4):0
    // The lifted apron rolls forward until the knees straddle the saddle.
    const seat=.116*ride*(1-ride)
    // The broad sleeve sweeps past the left hip on the running stroke.
    // Guide both tapes inward together, before fitting the knee support,
    // so the ring and the free ends keep their separation and arc length.
    const drift=swing+.079*run
    hang(0,drift+turn,longTip,lift,release,seat)
    hang(count,drift-turn,shortTip,lift*.91,release*.96,seat)
  }
  return {points,advance}
}
