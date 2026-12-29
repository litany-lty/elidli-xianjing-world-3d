import {rgb,seed,tau} from './sculpt.js'
import {mountainPine,groveTree} from './yue-trees.js'

const {sin,cos,abs,hypot,max,min}=Math
export const southPeakBearing=.99
const c=cos(southPeakBearing),s=sin(southPeakBearing)
const smooth=(lo,hi,x)=>{
  const t=min(1,max(0,(x-lo)/(hi-lo)))
  return t*t*(3-2*t)
}

// A pair of joints runs out from the South Peak. Cut the shallow saddles
// in the survey itself, before the flight surface, roots and sky are baked.
// The survey stone, chains and entire walking disk retain their old heights.
export function cutSouthPeak({summit,terrain:{xs,zs}},heights){
  const [,x,z]=summit
  for(let j=0;j<zs.length;j++){
    const dz=zs[j]-z
    if(abs(dz)>41)continue
    for(let i=0;i<xs.length;i++){
      const dx=xs[i]-x
      const radius=hypot(dx,dz)
      if(radius<=8.5 || radius>=41)continue
      const u=dx*c-dz*s,v=dx*s+dz*c
      const cross=u+.39*v+.7*sin(.35*v)
      const shoulder=smooth(2,11,abs(cross))
      const split=max(0,1-abs(cross-10)*.143)
      const lip=smooth(8.5,22,radius)*(1-smooth(20,41,radius))
      const facets=1.22*cos(.38*cross)+.89*sin(.53*v-.21*u)
      const cut=lip*(2.7+2.62*shoulder+2.9*split+facets)
      heights[j*xs.length+i]-=Math.round(20*cut)
    }
  }
}

// Long tables fracture along the same two sets of joints. Each outcrop
// has a sloping crown, a chipped lip and a return buried in the land.
// The tops use the summit as their datum instead of copying the dome.
export function southPeak(art,settings,ground,point){
  const rng=seed(10631)
  const stone=art.granite
  const grey=rgb(0x918f8a),weathered=rgb(0x807969)
  const moss=rgb(0x4c4a34)
  const outline=[[-1,-.54],[-.71,-.95],[.35,-1],[.94,-.72],
    [1,.16],[.73,.88],[-.26,1],[-.9,.68]]
  function rib(x,z,width,depth,y,yaw,slope,across){
    const dx=cos(yaw),dz=sin(yaw)
    const tint=grey.clone().lerp(weathered,.59*rng()).multiplyScalar(.83+.25*rng())
    const base=ground(x,z)
    const height=max(.5,y-base)
    const taper=.26*sin(x*.62-z*.41)
    const corners=outline.map(([u,v])=>[u*(1-taper*v)+.32*(rng()-.5),v+.29*(rng()-.5)])
    const rim=[]
    for(let i=0;i<corners.length;i++){
      const [a,b]=corners[i],[p,q]=corners[(i+1)%corners.length]
      const count=1+Math.floor(hypot(width*(p-a),depth*(q-b))*.64)
      const tone=.93+.13*rng()
      for(let j=0;j<count;j++){
        const t=j/count
        const flake=j && rng()<.38?.085+.14*rng():0
        const u=width*(a+(p-a)*t)*(1-flake)
        const v=depth*(b+(q-b)*t)*(1-flake)
        rim.push({u:u*dx-v*dz,v:v*dx+u*dz,flake,
          wear:rng()-.5,tone:tone-1.52*flake+.09*rng()})
      }
    }
    let lower
    const bevel=min(.64,.14*width+.09)
    const skirt=min(2.25,height*.64)
    const leanX=.28*cos(.34*z)-.19,leanZ=.25+.31*sin(.71*x)
    for(const [radius,drop,tone] of [[1.19,1,.33],[1.11,.8,.47],[.947,.56,.53],
      [1.04,.5,.82],[.974,.31,.74],[.911,.127,.8],[.822,.034,1.08],[.742,0,1.1]]){
      const ring=rim.map(({u,v,flake,wear,tone:band})=>{
        const scale=radius+wear*(.125+.16*drop)+.041*sin(3.3*u+1.7*v+13*drop)
        const px=x+u*scale+leanX*skirt*drop,pz=z+v*scale+leanZ*skirt*drop
        const level=ground(px,pz)
        const crown=y+slope*(pz-z)+across*(px-x)+bevel*(wear-flake*2)
        const shoulder=smooth(4.55,11.4,hypot(px,pz))
        const top=min(-.32,crown,level-.41+shoulder*6.9)
        const heel=min(top-.64,level-1.24-.31*height)
        const py=top+(heel-top)*(drop+.163*drop*(1-drop)*sin(.31*u+.89*v))
        const buried=1-smooth(-.22,.81,py-level)
        const colour=tint.clone().lerp(moss,buried*.41)
        colour.multiplyScalar(tone*band*(1-.47*buried))
        return stone.point(px,py,pz,colour)
      })
      if(lower)for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length
        stone.quad(lower[i],ring[i],ring[j],lower[j])
      }
      lower=ring
    }
    const cap=stone.point(x,y+.065,z,tint.clone().multiplyScalar(1.09))
    for(let i=0;i<lower.length;i++)stone.indices.push(cap,lower[(i+1)%lower.length],lower[i])
  }

  // The main spur falls towards the observer's left. A broken second lip
  // across the saddle catches grazing light from the western sky.
  const tables=[
    [-7.1,5.1,3.45,6,-1.31,.43,-.138,.13],
    [-4.1,10.8,4.64,6.29,-1.72,.28,-.148,.072],
    [-9.3,14.6,4.13,5.13,-3.04,.71,-.27,.17],
    [-12.7,16.7,2.3,3.48,-5.14,.92,-.29,.14],
    [-12.4,7.1,2.36,5.22,-4.02,.47,-.19,.21],
    [-16.8,8.7,1.83,4.71,-6.3,.39,-.23,.25],
    [-15.7,-.2,3.18,5.57,-5.81,.55,-.18,.28],
    [-9.1,-3,2.91,4.29,-3.19,.38,.13,.21],
    [-4.3,-9.4,3.08,3.73,-3.78,.36,.09,.09],
    [-5.4,18.7,3.48,3.93,-5.54,.12,-.36,.036],
    [-1.4,17.5,1.99,4.05,-6.91,.21,-.29,.027],
    [1.13,8.45,2.65,4.08,-1.18,.53,-.35,-.019],
    [5.36,10.96,2.1,3.85,-3.8,.99,-.45,-.111],
    [2.63,15.2,2.43,3.27,-6.34,.84,-.37,-.26],
    [8.71,5.01,4.66,6.48,-1.86,.51,-.162,-.143],
    [13.73,5.6,2.42,5.68,-3.05,.13,-.18,-.28],
    [15.74,1.9,2.5,6.66,-4.81,.44,-.127,-.17],
    [10.89,13.4,2.96,4.42,-5.91,.24,-.44,-.17],
    [7.53,16.96,2.36,3.44,-7.87,.33,-.42,-.137],
    [17.4,9.5,2.78,3.14,-7.32,.57,-.35,-.13],
    [7.86,-5.18,2.59,4.43,-2.23,.26,.13,-.15],
    [3.62,-9.92,2.89,4.61,-3.82,.37,.16,-.15],
    [11.64,-9.21,3.2,5.63,-4.11,.41,.09,-.18]
  ]
  for(const parameters of tables)rib(...parameters)

  // Fallen slabs fan out from the cut, their dip increasing towards the
  // scree. They share the cliff material and the half-metre flight survey.
  const aprons=[[-15,14],[-9,20],[-1,21],[5,19],[14,13],[19,5],[-20,5]]
  for(const [x,z] of aprons){
    for(let i=0;i<4;i++){
      const u=x+3.6*(rng()-.5),v=z+3.1*(rng()-.5)
      const size=.38+1.19*rng()
      rib(u,v,size,size*(1+.52*rng()),ground(u,v)+size*.53,
        .7+1.79*(rng()-.5),-.33-.31*rng(),.74*(rng()-.5))
    }
  }

  const shelfTrees={...art,trunk:art.timber}
  mountainPine(shelfTrees,13.73,-3.27,5.6,1.23,.62,147)
  mountainPine(shelfTrees,-16.8,-6.46,8.7,1.38,2.86,391)
  for(const [x,z] of [[-17,14],[-12,20],[4,19],[15,15],[20,4],[-20,3]]){
    for(let i=0;i<4;i++){
      const u=x+3.47*(rng()-.5),v=z+2.54*(rng()-.5)
      groveTree(shelfTrees,u,ground(u,v)-.13,v,1.16+2.52*rng(),rng()*tau,i===2 && x>0,false)
    }
  }

  // Short pines in sheltered pockets share the existing grove templates,
  // wind, shadow bake and both tree detail levels. Stay off the bare lip.
  const pockets=[[-27,6,6.7,5],[-22,13,4.7,4],[-14,28,3.7,3],
    [-31,37,6.1,4],[7,25,3.4,3],[24,12,6.8,4],[23,25,5.6,4],
    [30,-2,8.3,5],[28,31,6.1,4],[35,13,5.8,6],[43,5,7.6,5],
    [-26,46,7.8,4],[-52,29,8.4,4],[13,48,6.8,4],[35,-19,6.4,4]]
  for(const [u,v,size,count] of pockets){
    for(let j=0;j<count;j++){
      const angle=j*2.4+.57*rng(),r=size*.46*Math.sqrt(j)
      const [x,z]=point(u+r*cos(angle),v+r*sin(angle))
      const height=size*(j?.32+.47*rng():1)
      const species=rng()<.17?1:0
      settings.terrain.stands.push([x,z,height,rng()*tau,species])
    }
  }
}

