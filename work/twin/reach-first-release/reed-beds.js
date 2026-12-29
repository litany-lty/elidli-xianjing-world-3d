import {Matrix4} from 'three'
import {Surface,seed,vec,rgb,tau} from './sculpt.js'
import {trailAt,marshEdge,reachBed} from './reach-ground.js'

const {cos,sin,abs,min,max,hypot}=Math

// Each tuft has a coarse outer silhouette for the mirror and two more
// levels for walking among the reeds. All levels share a single draw.
function reeds(group,positions,variant){
  if(!positions.length)return
  const rng=seed(9278+variant)
  const reed=new Surface('reed')
  const stem=rgb(0x976442),root=rgb(0x4a3926),tip=rgb(0xf3d9b9)
  const stalks=[]
  function ribbon(a,b,w,r,angle,ca,cb,head=false){
    const u=cos(angle),v=sin(angle)
    const strip=(p,side,width,color,t)=>reed.point(p.x+side*width*u,p.y,p.z+side*width*v,
      color,head?side:0,t)
    const start=strip(a,-1,w,ca,0)
    strip(a,1,w,ca,0)
    strip(b,1,r,cb,1)
    strip(b,-1,r,cb,1)
    reed.quad(start,start+1,start+2,start+3)
  }
  for(let i=0;i<6;i++){
    const angle=i*2.4+rng()*.7
    const u=cos(angle),v=sin(angle)
    const r=.054+.205*rng(),h=.77+.49*rng()
    const foot=vec(r*u,-.15,r*v)
    const neck=vec(r*u*1.56+.11,h,r*v*1.56)
    const plume=neck.clone().add(vec(.054+.079*rng(),.24+.213*rng(),.071*v))
    const tone=tip.clone().lerp(rgb(0xaf7754),rng()*.89)
    const facing=angle+.91
    ribbon(foot,neck,.013,.005,facing,root,stem)
    ribbon(neck,plume,.054,.023,facing,stem,tone,true)
    ribbon(neck,plume,.05,.022,facing+1.57,stem,tone,true)
    ribbon(foot,neck,.009,.004,facing+1.57,root,stem)
    stalks.push({foot,neck,plume,tone,facing})
  }
  const core=reed.indices.length
  for(const {foot,neck,plume,tone,facing} of stalks){
    for(let j=0;j<3;j++){
      const a=facing+j*2.38
      const base=foot.clone().lerp(neck,.16+j*.127)
      const bend=base.clone().add(vec(.155*cos(a),.183,.155*sin(a)))
      const end=bend.clone().add(vec(.21*cos(a),.05-.31*rng(),.21*sin(a)))
      ribbon(base,bend,.006,.016,a+.87,root,stem)
      ribbon(bend,end,.016,.001,a+.87,stem,tip)
    }
    for(let j=0;j<5;j++){
      const start=neck.clone().lerp(plume,j*.147)
      const a=j*2.4+facing,r=.055-.005*j
      const end=start.clone().add(vec(r*cos(a)+.035,.082+rng()*.047,r*sin(a)))
      ribbon(start,end,.004,.0006,a,tone,tip)
    }
  }
  const full=reed.indices.length
  for(const {foot,neck,plume,tone,facing} of stalks){
    ribbon(foot,neck,.026,.01,facing,root,stem)
    ribbon(neck,plume,.062,.027,facing,stem,tone,true)
  }
  const outline=reed.indices.length-full
  for(const {foot,neck,plume,tone,facing} of stalks){
    ribbon(foot,neck,.018,.007,facing+1.57,root,stem)
    ribbon(neck,plume,.053,.027,facing+1.57,stem,tone,true)
  }
  const mesh=reed.mesh(group,positions.length)
  Object.assign(mesh.userData,{full,core,outline,inlet:true})
  const matrix=new Matrix4()
  for(const [i,[x,y,z,h]] of positions.entries()){
    matrix.makeRotationY((rng()-.5)*2.94)
    const spread=.62+.78*rng()
    matrix.scale(vec(spread,h,spread))
    matrix.setPosition(x,y,z)
    mesh.setMatrixAt(i,matrix)
    const sunlight=.61+.14*cos(.44*x+.19*z)+.09*sin(.75*z-.39*x)
    mesh.setColorAt(i,rgb(0xfff9ed).lerp(rgb(0xc59a7b),rng()*.73).multiplyScalar(sunlight+.31*rng()))
  }
}

export function reedBeds(group){
  const rng=seed(53917)
  const patches=new Map()
  for(let i=0;i<26200;i++){
    const x=-57+rng()*103,z=54+49*rng(),edge=marshEdge(x,z)
    if(edge< -1.85 || edge>5.6)continue
    const wind=.49*cos(.46*x+.73*z)+.37*sin(.27*z-.63*x)+.19*sin(1.6*x+.98*z)
    const density=.8-.134*abs(edge-.2)+.98*wind
    const trail=trailAt(x,z)
    if(rng()>density || trail.distance<trail.half+.48+.34*rng())continue
    if(hypot(x+8,z-72)<4.16 || (z<86 && z>72 && abs(x+6.9)<4.46+.64*wind))continue
    const key=Math.floor((x+60)/18)+8*Math.floor((z-54)/22)
    if(!patches.has(key))patches.set(key,[])
    const y=max(-.16,reachBed(x,z)-.035)
    const h=(.46+.54*rng())*(.86+.27*wind)*min(1,(edge+3)*.55)
    patches.get(key).push([x,y,z,h])
  }
  for(const [variant,positions] of patches)reeds(group,positions,variant)
}
