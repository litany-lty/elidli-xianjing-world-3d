import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {Surface,seed,tau,rgb,vec} from './sculpt.js'
import {rockShelves,raisedBeds} from './rock-shelves.js'
import {openLake} from './lake-ground.js'

// Every fork and tier has its own direction in world space. The two
// wings of a shoot share the bow down its centre, from the stem to its
// raised tip. Only the fine edge of the needles comes from the pine map.
function winterWood(batch){
  const rng=seed(209974)
  const detail=seed(4691)
  const {sin,cos,min,max}=Math
  function limb(foot,end,radius,tone,knee){
    // One quantisation step across the whole lake is about 11 mm.
    // Keep the three corners of even the smallest fork distinct.
    const girth=max(.012,radius)
    const tip=batch.point(end.x,end.y,end.z,tone,-1,1)
    const axis=end.clone().sub(foot).normalize()
    const right=vec(axis.y,-axis.x,0).normalize()
    const across=vec().crossVectors(axis,right)
    for(let i=0;i<3;i++){
      const ray=right.clone().multiplyScalar(girth*cos(i*tau/3)).addScaledVector(across,girth*sin(i*tau/3))
      const p=foot.clone().add(ray)
      batch.point(p.x,p.y,p.z,tone,-1,0)
      if(knee){
        const mid=knee.clone().addScaledVector(ray,.59)
        batch.point(mid.x,mid.y,mid.z,tone,-1,.51)
        const a=tip+1+2*i,b=tip+1+2*((i+1)%3)
        batch.quad(a,b,b+1,a+1)
        batch.indices.push(tip,a+1,b+1)
      }
    }
    if(!knee)batch.indices.push(tip,tip+1,tip+2,tip,tip+2,tip+3,tip,tip+3,tip+1)
  }

  // The snow gathers on a bowed central rib. Both margins hang lower
  // than this rib, with darker needles protruding under the curled lip.
  function spray(p,a,length,width,fall,tone,full){
    const dx=cos(a),dz=sin(a)
    const root=batch.point(p.x,p.y,p.z,tone,.5,0)
    const bud=batch.point(p.x+dx*length,p.y-fall+width*.12,p.z+dz*length,tone,.5,1.16)
    const shaded={r:tone.r,g:.68*tone.g,b:.59*tone.b}
    const drift=(detail()-.5)*width*.29
    const ridge=full || length>1.13
    const crest=ridge?batch.point(p.x+.63*dx*length-dz*drift,p.y-.59*fall+width*(.16+.16*detail()),
                                  p.z+.63*dz*length+dx*drift,tone,.5,.72):bud
    for(const side of [-1,1]){
      const edge=(t,span,sag,u,v)=>{
        const reach=length*t,wing=width*side*span
        return batch.point(p.x+dx*reach-dz*wing,p.y-t*fall-width*sag,p.z+dz*reach+dx*wing,
                           shaded,.5+u*side,v)
      }
      const wing=edge(.55+.19*detail(),.81+.35*detail(),.16+.29*detail(),.446,.72)
      if(full){
        const heel=edge(.29,.33+.23*detail(),.075+.11*detail(),.21,.35)
        const tip=edge(.91,.32+.23*detail(),.083+.14*detail(),.196,1.01)
        if(side<0)batch.indices.push(root,heel,crest, heel,wing,crest, wing,tip,crest, tip,bud,crest)
        else batch.indices.push(root,crest,heel, heel,crest,wing, wing,crest,tip, tip,crest,bud)
      }else{
        if(side<0)batch.indices.push(root,wing,crest)
        else batch.indices.push(root,crest,wing)
        if(ridge){
          if(side<0)batch.indices.push(crest,wing,bud)
          else batch.indices.push(crest,bud,wing)
        }
      }
    }
  }
  return function tree(p,h,range,species,exposure){
    const a=rng()*tau
    const island=range===0
    const bare=species<(island?.13:.055)
    const spreading=species>.8
    const spire=species<.47
    const lean=(spreading?.115:.029)+.084*rng()
    const foot=vec(p.x,p.y-.08*h,p.z)
    // Wind runs east along the lake. Low fans take a permanent set on
    // exposed shoulders. Keep the young firs in a hollow almost upright.
    const bend=exposure*(spreading?.235:.093)
    const tip=vec(p.x+(cos(a)*lean+bend)*h,p.y+h,p.z+(sin(a)*lean+.259*bend)*h)
    // Packed as range, sky exposure and frost retention. These vary at
    // different scales, from an entire slope down to one shaded tier.
    const frost=.20+.64*rng()+.14*(1-exposure)
    const tone={r:.5*range,g:.17,b:frost}
    // A pine growing into the wind straightens above its first fork.
    const crooked=spreading || (island && !spire)
    const knee=crooked?foot.clone().lerp(tip,.48).add(vec(.078*h,0,.053*h*sin(a))):null
    const jointAt=t=>{
      if(!knee)return foot.clone().lerp(tip,t)
      if(t<.48)return foot.clone().lerp(knee,t/.48)
      return knee.clone().lerp(tip,(t-.48)/.52)
    }
    limb(foot,tip,(bare || spreading?.029:.022)*h,tone,knee)
    if(bare){
      const count=island?9:5
      for(let j=0;j<count;j++){
        const t=(j+rng())/count
        const angle=a+j*2.4+rng()*.49
        const start=jointAt(.29+.62*t)
        const reach=(.28+.16*rng())*(1-.72*t)*h
        const end=start.clone().add(vec(cos(angle),.49+.76*rng(),sin(angle)).multiplyScalar(reach))
        tone.g=.4+.4*t
        limb(start,end,h*(.014-.008*t),tone)
        if(island){
          for(const side of [-1,1]){
            const fork=start.clone().lerp(end,.4+.32*rng())
            const turn=angle+side*(.41+.86*rng())
            const bud=fork.clone().add(vec(cos(turn),1.17+rng(),sin(turn)).multiplyScalar(.45*reach))
            limb(fork,bud,.006*h,tone)
          }
        }
      }
      return
    }
    const crown=spreading?.41+.18*rng():spire?.265+.12*rng():.35+.144*rng()
    const skirt=spreading?.43+.23*rng():spire?.14+.14*rng():.21+.16*rng()
    const count=(island?17:range===1?11:8)+Math.floor(5*rng())
    for(let j=0;j<count;j++){
      const t=(j+.82*rng())/count
      const direction=a+j*2.4+.61*rng()
      const deck=spreading?t+.045*sin(6*Math.PI*t):t+.021*sin(8*Math.PI*t)
      const joint=jointAt(skirt+deck*(1-skirt))
      const taper=spreading?.69+.31*sin(t*3.84):1-(spire?.81:.65)*t
      const lee=cos(direction-.253)
      const reach=h*crown*taper*(1+bend*1.45*lee)*(.77+.4*rng())
      // Short upper fans overlap to protect the leader in a snowstorm.
      const width=reach*(island?.61+.31*rng()+.25*t:.81+.42*rng()+.12*t)
      const drop=reach*(spreading?-.21+.29*rng():(spire?.31:.17)+.29*rng())
      tone.g=Math.round(16*min(1,.123+.81*t+.128*rng()))/16
      tone.b=Math.round(16*min(1,max(0,frost+.16*lee+.25*(rng()-.5))))/16
      // The two fans fork from a common wooden support. The older
      // pines keep open windows below the long windward branches.
      if(island && reach>1.04){
        const dir=vec(cos(direction),-drop/reach,sin(direction))
        const fork=joint.clone().addScaledVector(dir,(spreading?.43:.26)*reach)
        const end=joint.clone().addScaledVector(dir,.74*reach)
        limb(joint,end,.012*h*(1-.47*t),tone)
        const start=joint.clone().lerp(fork,.52)
        spray(start,direction,reach*.89,width*.86,drop*.84,tone,true)
        const side=rng()<.5?-1:1
        spray(fork,direction+side*(.69+.67*rng()),reach*.64,width*.72,drop*.72,tone,false)
      }else spray(joint,direction,reach,width,drop,tone,island && reach>.45)
    }
  }
}

// Let the outer lake reach three overlapping shorelines. The east is open
// water, while wooded fingers break up the steeper foothills to the west.
function lakeHills(group){
  const bank=new Surface('islands')
  const pines=new Surface('islands')
  const tree=winterWood(pines)
  const rng=seed(9851)
  const outcrop=rockShelves(bank)
  const bed=raisedBeds(bank)
  const geology=seed(434173)
  const regrowth=seed(93850)
  const drainage=seed(67957)
  const young=[]
  const stands=new SimplexNoise({random:seed(35813)})
  const {sin,cos,max,min,floor}=Math

  // Sample the actual split of bank.quad, including both sides of the
  // crest. A smooth height approximation leaves the smaller roots aloft.
  function ground(first,rows,steps,u,v){
    const i=floor(u),j=floor(v)
    const a=first+i*rows+j
    const b=first+((i+1)%steps)*rows+j
    const x=u-i,y=v-j
    const point=id=>vec().fromArray(bank.positions,id*3)
    const p=point(a).multiplyScalar(1-max(x,y))
    p.addScaledVector(point(b+1),min(x,y))
    return p.addScaledVector(point(x>y?b:a+1),Math.abs(x-y))
  }
  // Convert metre offsets along and down each bed into local terrain
  // samples. The width of a grid cell varies towards the island tips.
  function strata(first,rows,steps,roots,start,beds){
    const feet=roots.map(root=>root.p)
    for(let i=start;i<young.length;i++)feet.push(young[i][0])
    const sample=(u,v)=>ground(first,rows,steps,max(0,min(steps-1.001,u)),max(0,min(rows-1.001,v)))
    for(const [u,v,down,span] of beds){
      const along=sample(u+.5,v).sub(sample(u-.5,v))
      const cross=sample(u,v+.5).sub(sample(u,v-.5))
      const dx=max(.42,Math.hypot(along.x,along.z))
      const dz=max(.42,Math.hypot(cross.x,cross.z))
      bed((x,z)=>sample(u+x/dx,v+down*z/dz),feet,span,first,rows*steps)
    }
  }
  function saplings(first,rows,steps,island){
    const count=island?Math.ceil(steps*.42):687
    for(let i=0;i<count;i++){
      const u=steps*(i+regrowth())/count
      const v=(rows-2)*(island?.11+.84*regrowth():.066+.52*regrowth())
      const p=ground(first,rows,steps,u,v)
      if(p.y<.24)continue
      const patch=stands.noise(.094*p.x,.094*p.z)
      if(patch<-.09)continue
      const height=(island?.57+1.46*regrowth():1.15+1.95*regrowth())*(1+.38*patch)
      young.push([p,height,1,.23+.77*regrowth(),.71])
    }
  }
  function growthAt(p,density,height){
    if(p.y<.31)return
    const patch=stands.noise(.028*p.x,.028*p.z)
    const glade=stands.noise(.114*p.x,.114*p.z)
    const cover=density+.65*patch+.39*glade
    if(rng()>cover)return
    const mature=min(1,max(.1,cover))
    const growth=.41+.41*mature+.18*glade+.41*rng()
    const hollow=stands.noise(.052*p.x-9,.037*p.z)
    const exposure=min(1,max(0,.52-.55*hollow+.19*glade))
    const h=height*growth*(.91+.41*hollow+.19*patch)
    if(h<1.12)return
    const kind=.27*stands.noise(.043*p.x+18,.043*p.z)+rng()
    return {h,kind,exposure}
  }
  function plant(roots,p,range,{h,kind,exposure}){
    if(range<2){
      // Leave the thinner stems room under neighbouring crowns but avoid
      // drawing two mature trees out of the same fissure.
      const spacing=range===0?.064:.146
      if(roots.some(root=>root.p.distanceToSquared(p)<(spacing*(h+root.height))**2))return
      roots.push({p,height:h})
    }
    tree(p,h,range,kind,exposure)
  }
  // Measure local exposure once. Snow directly beneath a dense stand
  // gets less sky light, even outside the traveller's shadow frustum.
  function shade(first,roots,radius){
    const point=vec()
    for(let id=first;id<bank.positions.length/3;id++){
      point.fromArray(bank.positions,3*id)
      let sky=1
      for(const {p,height} of roots){
        const d=point.distanceToSquared(p)/(radius*height)**2
        if(d<1)sky*=1-.77*(1-d)**2
      }
      bank.uv[2*id+1]=sky
    }
  }

  // Heights in metres along the three skylines, in clockwise bearings
  // from north. Keep a still inlet behind the pass. Let a single distant
  // peak emerge beyond the shoulders of a lower wooded ridge at a time.
  const summits=[
    [[0,3],[9,13],[20,3],[24,.9],[36,13],[54,5],[89,1.5],[104,4],[132,11],
     [142,3],[169,12],[178,3],[195,6],[203,15],[224,2],[251,10],[264,4],
     [285,13],[304,3],[314,9],[327,7],[335,2],[346,12],[360,3]],
    [[0,12],[6,8],[14,18],[21,12],[34,27],[43,16],[56,28],
     [71,9],[94,4],[119,20],[127,13],[145,29],[157,19],[175,6],
     [186,18],[198,10],[219,28],[244,8],[260,20],[271,7],[286,15],
     [296,26],[316,12],[326,23],[334,17],[339,12],[347,19],[354,9],[360,12]],
    [[0,20],[7,24],[16,14],[23,28],[27,32],[29,41],[33,23],[39,29],[43,49],[51,42],[61,23],
     [84,13],[106,29],[119,15],[137,38],[154,22],[162,49],[169,33],[178,18],
     [184,13],[195,41],[203,24],[214,31],[219,56],[229,41],[251,23],[266,36],
     [278,19],[287,42],[298,24],[310,49],[315,24],[319,33],[324,19],
     [329,35],[331,31],[334,39],[335.8,50],[337,43],[338,44],[341,29],[345,16],[349,22],[357,13],[360,20]]
  ]
  function skyline(layer,degrees){
    const knots=summits[layer]
    const i=knots.findIndex(([a])=>a>degrees)
    const [lo,foot]=knots[i-1],[hi,peak]=knots[i]
    const u=(degrees-lo)/(hi-lo)
    const eased=u*u*(3-2*u)
    const t=eased+(.13+.19*layer)*(u-eased)
    return foot+(peak-foot)*t
  }

  function ridge(layer,span,colour,steps){
    const base=rgb(colour)
    const rock=new SimplexNoise({random:seed(3203+741*layer)})
    const rows=[7,11,16][layer]
    const first=bank.positions.length/3
    let previous
    for(let i=0;i<steps;i++){
      const a=tau*i/steps
      const sx=sin(a),sz=-cos(a)
      // Sample around a circle to keep the seam closed. Both the scale
      // and direction of erosion change along and down the watershed.
      const field=(freq,shift=0)=>rock.noise(sx*freq+shift,sz*freq-.53*shift)
      const bend=field(2.41)
      const fold=field(8.9,.34*bend)
      const spur=field(21.7,.24*fold)
      const flake=field(46.1,.32*spur)
      const tooth=field(113.31,.17*flake)
      const top=skyline(layer,360*i/steps)
      const rockiness=.34+.014*top+.18*layer
      const erosion=.57*field(79.4,.14*spur)+.31*field(202.4,.19*tooth)
      const relief=2.27*fold+1.48*spur+.92*flake+.49*tooth+erosion*(.4+.45*layer)
      const seam=.49+.31*fold+.21*spur
      const escarpment=max(0,Math.abs(seam)-.36)
      const toothLine=field(54.2,.65*(fold+.3*spur))
      const escarp=escarpment*(1.19*toothLine+.72*tooth-.67*Math.abs(erosion))
      const height=max(.71,top+rockiness*relief+min(1,top/8)*escarp*(.68+.63*layer))
      const range=span-48+18*bend+10*field(4.98)+2.6*fold
      const depth=39+.83*height+8*field(3.1,2.6)
      const sweep=.056*sin(3*a+layer)+.034*cos(5*a-.6*layer)+.023*sin(11*a)
      const stride=bank.positions.length/3
      for(let j=0;j<rows;j++){
        const t=j/(rows-2)
        const back=j===rows-1
        const up=back?0:t**(layer===0?.81:1.29)
        const slope=1-t
        const stream=field(9.31,(.51+.23*fold)*slope)
        const gully=field(28.2,.16*stream+.83*slope)
        const channel=Math.abs(stream)+.43*Math.abs(gully)
        const ledge=field(68.3,2.01*slope+.12*stream)
        const angleBreak=escarpment*max(0,1-Math.abs(.74-up)*3.2)
        const knuckle=angleBreak*min(1,top/11)*(3.1+4.33*toothLine)
        const r=back?range+32:range-slope*depth+rockiness*(6.2*(channel-.61)+1.21*ledge)-knuckle
        // Offset drainage fans from their peaks. Gullies run diagonally
        // down the face, widening into long spurs in the mist.
        const bearing=back?a:a+sweep*slope*(.26+.42*layer)
        const x=openLake.x+sin(bearing)*(openLake.width+r)
        const z=openLake.z-cos(bearing)*(openLake.depth+r)
        const cut=(.62-channel)*.62+.047*ledge+.22*fold
        const fan=field(41.7,.2*ledge+2.9*slope+.71*stream)
        const gash=field(112.1,.37*fan+5.1*slope+fold)
        const scar=(.073*fan+.041*gash)*layer
        const chute=layer===0?.57*fan+.31*gash:.47*gash
        const y=height*up*(1+(cut+scar)*slope)-.78+up*(1-up)*(3.41*chute+1.86*knuckle)
        const tone=.83+.17*up+.14*fold+.19*stream+.07*gully
        const tint=base.clone().multiplyScalar(tone)
        const v=bank.point(x,y,z,tint,layer+1,up)
        if(i && j)bank.quad(previous+j-1,previous+j,v,v-1)
      }
      previous=stride
    }
    for(let j=1;j<rows;j++)bank.quad(previous+j-1,previous+j,first+j,first+j-1)
    if(layer===2)return
    const roots=[]
    const count=layer===0?3650:1120
    for(let i=0;i<count;i++){
      const u=steps*(i+rng())/count
      const bearing=tau*u/steps
      // Stands follow the gullies down to the lake in wide lobes. The
      // uncluttered crests between them read from the opposite shore.
      const grove=stands.noise(14.3*sin(bearing),14.3*cos(bearing))
      const t=1-.88*rng()**(1.97+.96*grove)
      const p=ground(first,rows,steps,u,t*(rows-2))
      const density=(layer===0?.54:.24)+.17*t+.215*grove
      const height=(layer===0?4.9:2.6)*min(1,.28+.135*p.y)
      const growth=growthAt(p,density,height)
      if(!growth)continue
      if(layer===1){
        plant(roots,p,2,growth)
        continue
      }
      // Drainage runs obliquely across the snow. Exposed ribs carry a
      // few short, gnarled trees. The taller groves run down into the
      // sheltered channels instead of tracing the entire skyline.
      const channel=stands.noise(17.2*sin(bearing)+.41*t,17.2*cos(bearing)+.66*t)
      if(channel<-.39 && drainage()<.54)continue
      const run=min(.84,max(0,.31+.68*channel))
      const down=t*(1-run*drainage()**1.49)
      const q=ground(first,rows,steps,u,down*(rows-2))
      if(q.y<.42)continue
      growth.h*=min(1.15,.71+q.y*.15)*(.96+.23*channel)
      plant(roots,q,1,growth)
    }
    if(layer===0){
      const start=young.length
      saplings(first,rows,steps,false)
      shade(first,roots,1.03)
      // Break up the waterline only where a rocky spur meets the lake.
      // Use a separate generator so trees keep their original seed.
      for(let u=0;u<steps;u+=2.1+6.39*geology()){
        let lower=0,upper=rows-2
        for(let k=0;k<8;k++){
          const mid=(lower+upper)*.5
          if(ground(first,rows,steps,u,mid).y<0)lower=mid
          else upper=mid
        }
        const p=ground(first,rows,steps,u,upper)
        if(p.y<-.08 || stands.noise(p.x*.041,p.z*.043)<-.43)continue
        const a=tau*u/steps
        outcrop(p,a,-1,.91+1.71*geology(),geology()>.66)
      }
      // Bearing, row up from the lake, and half-width in metres. Low
      // breaks on the eastern shore step down from the high headland.
      const beds=[
        [39,1.53,3.7],[42.1,2.1,2.3],[73,.98,2.9],[109.1,1.43,3.1],
        [114.3,1.26,4.8],[115.8,1.54,2.4],[119.6,.9,2.8],[122.1,1.83,3.7],
        [128.5,1.3,2.9],[130.6,1.8,4.3],[132,1.39,3.1],[136.7,1.17,2.6],
        [169.2,1.4,3.1],[193.3,1.29,2.9],[211,.96,3.7],[285.1,1.86,3.4],
        [296.6,1.49,4.6],[309.8,2.2,3.6],[311.2,1.52,2.4],[321.5,1.39,4.2],
        [322.8,2.1,2.8],[328.4,1.24,3.8],[331,1.05,2.3],[345.7,1.55,3.1]
      ]
      strata(first,rows,steps,roots,start,beds.map(([a,v,r])=>[a*steps/360,v,-1,r]))
    }
  }

  ridge(0,146,0x243e49,1040)
  ridge(1,199,0x354e61,1260)
  ridge(2,258,0x526984,1640)

  // The rock shelves are embedded in the shore at the zero crossing.
  const stones=seed(7253)
  function shelf(p,size){
    const base=rgb(0x44505b).multiplyScalar(.78+.49*stones())
    const height=size*(.19+.61*stones())
    const phase=tau*stones()
    const top=bank.point(p.x,p.y+height,p.z,base,0,1)
    for(let i=0;i<6;i++){
      const angle=phase+i*tau/6
      const r=size*(.68+.51*stones())
      const dx=cos(angle)*r,dz=sin(angle)*r*.81
      const shoulder=.56+.29*stones()
      const a=bank.point(p.x+dx*shoulder,p.y+height*(.57+.34*stones()),p.z+dz*shoulder,base,0,.92)
      bank.point(p.x+dx,min(-.08,p.y-.3*size),p.z+dz,base,0,.47)
      const next=top+1+2*((i+1)%6)
      bank.indices.push(top,next,a)
      bank.quad(a,next,next+1,a+1)
    }
  }

  // Low, irregular islets provide parallax between the playable shore and
  // the mountains. Store them in the same opaque batch as the foothills.
  function islet(cx,cz,length,depth,rise,angle,beds){
    const ca=cos(angle),sa=sin(angle),tint=rgb(0x344b50)
    const first=bank.positions.length/3
    const steps=Math.round(length*3.6)
    const phase=tau*rng()
    for(let i=0;i<=steps;i++){
      const u=i/steps
      const along=length*(2*u-1)
      const cap=sin(Math.PI*u)**.63
      const spur=sin(u*14+phase)+.4*cos(29*u-phase)
      const mass=cap*(.65+.21*spur+.17*sin(8*u))
      const x=cx+ca*along,z=cz+sa*along
      const width=depth*max(.05,cap)*(1.07+.21*spur)
      for(let k=-6;k<=6;k++){
        const t=k/6
        const cross=width*(t+.14*sin(9*u))
        const px=x-sa*cross,pz=z+ca*cross
        const shoulder=stands.noise(.24*px,.24*pz)
        const scarp=stands.noise(.67*px,.67*pz)
        const bed=stands.noise(.097*px,.084*pz)
        const throat=1-Math.abs(t)**(1.62+.58*bed)
        const fold=cap*throat*max(0,.79*shoulder+.28*scarp+.83*bed)
        const y=rise*(mass*throat+.28*fold)+cap*(.91*shoulder+.37*scarp)-.62
        const tone=tint.clone().multiplyScalar(.88+.22*shoulder+.23*scarp)
        const v=bank.point(px,k===-6 || k===6?-.81:y,pz,tone)
        if(i && k>-6)bank.quad(v-14,v-13,v,v-1)
      }
    }
    const trees=floor(length*depth*.62)
    const roots=[]
    for(let i=0;i<trees;i++){
      const p=ground(first,13,steps+1,steps*(i+rng())/trees,1+10*rng())
      const growth=min(1,.38+.137*p.y)
      const stem=growthAt(p,.72,5.86*growth)
      if(stem)plant(roots,p,0,stem)
    }
    const start=young.length
    saplings(first,13,steps,true)
    shade(first,roots,.51)
    strata(first,13,steps+1,roots,start,beds.map(([u,v,r])=>[u*steps,6+v,Math.sign(v),r]))
    for(const side of [-1,1]){
      for(let u=1;u<steps-1;u+=.62+4.18*stones()){
        const sample=v=>ground(first,13,steps+1,u,6+side*v)
        let inner=0,outer=5.99
        for(let j=0;j<6;j++){
          const mid=.5*(inner+outer)
          if(sample(mid).y>0)inner=mid
          else outer=mid
        }
        if(!inner)continue
        const p=sample(inner)
        const size=.45+1.74*stones()**2
        const exposure=stands.noise(.098*p.x,.071*p.z)
        if(exposure>-.09 && size>.69){
          const bluff=exposure>.22 && size>1.05
          const span=min(depth*.34,.91*size+.4*exposure)
          outcrop(p,angle,side,span,bluff)
        }else shelf(p,size*.63)
        if(stones()<.74){
          p.x+=size*(1.84*stones()-.92)
          p.z+=size*(1.84*stones()-.92)
          shelf(p,size*(.19+.32*stones()))
        }
      }
    }
  }
  // Leave the long camera arm clear when looking back from the edge
  // of the flight ellipse, including the dragon's sweep on arrival.
  // Each bed uses a station along the spine, a signed row from the
  // watershed, and a half-width. Keep open snowfields between outcrops.
  islet(-205,-115,35,10,8.6,1.52,[
    [.13,-2.7,.81],[.29,-4.62,1.67],[.367,-4.53,1.14],[.414,-4.2,2.21],
    [.51,-2.61,1.55],[.622,-3,.97],[.665,-3.82,1.63],[.693,-3.19,1.88],
    [.741,-4.74,1.41],[.81,-3.86,.81],[.88,-2.8,1.1]
  ])
  islet(-181,-162,16,4,4,1.16,[[.22,-3.63,.96],[.56,-3.3,1.32]])
  islet(139,-239,32,8,9,.32,[[.32,3.58,1.87],[.56,3.1,1.31],[.64,4.26,1.74],[.77,3.21,1.53]])
  islet(171,-217,14,4,3.6,.17,[[.34,2.83,1.11]])
  islet(215,81,23,8,5.7,-1.14,[[.23,-3.6,1.12],[.47,-3.4,1.64],[.56,-3.2,.81],[.76,-2,1.33]])
  islet(-55,162,37,9,9,.31,[
    [.162,-3.2,1.31],[.228,-2.19,2.62],[.271,-3.21,1.75],[.304,-2.76,2.17],
    [.351,-3.68,1.8],[.379,-3.94,.91],[.47,-2.29,1.15],[.708,-3.79,1.2],[.825,-2.42,1.34]
  ])
  for(const sapling of young)tree(...sapling)
  bank.mesh(group)
  pines.mesh(group).userData.boughs=true
}

// Layered, wooded islands on the lake and long eroded ridges on the horizon.
// Built with the map so a crossing never has to synthesise terrain on the GPU.
export function horizons(group,lake){
  if(lake)return lakeHills(group)
  const beach=new Surface('islands')
  const rng=seed(18231)
  const {cos,sin,abs,pow,max}=Math
  const samples=3280
  for(let j=0;j<3;j++){
    const span=[262,354,454][j]
    const phase=5.1*j
    const base=rgb([0x886f74,0xa38a8a,0xc89d8e][j])
    for(let i=0;i<=samples;i++){
      const a=tau*i/samples
      const mass=.44+.26*sin(a*13+phase)+.238*cos(a*7-phase)+.105*cos(a*22+phase)+.076*sin(a*51+phase)
      const rough=.019*sin(a*97+phase)+.01*cos(a*173-phase)+.015*sin(a*341+phase)+.028*rng()
      const hill=1+pow(abs(mass),.86)*.79+rough*3.
      const top=14+span*(.082*hill-.101+.014*j)
      const depth=span*(.92+mass*.07+.13*cos(a*6-phase))
      // Give neighbouring samples the same sun-facing shoulder. Independent
      // random tints here used to stretch from each crest to the cloud floor.
      const shoulder=.085+.048*sin(a*37+phase)+.027*cos(a*79-phase)
      for(let v=0;v<3;v++){
        const r=depth+(v-1)*span*.18
        const d=v===1?top:-16
        const tint=base.clone().multiplyScalar((v===1?.89:.62)+shoulder+.012*(rng()-.5)+.11*mass)
        const n=beach.point(sin(a)*r,d,-cos(a)*r,tint,a,d)
        if(v && i)beach.quad(n-4,n-3,n,n-1)
      }
    }
  }
  beach.mesh(group)
}
