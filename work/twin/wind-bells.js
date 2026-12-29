import * as T from 'three'
import {Frame} from './west-architecture.js'
import {roundProfile} from './gallery-detail.js'
import {Surface,rgb,tau} from './sculpt.js'
import {gustTime,interval} from './lake-wind.js'
import {tower,terraceY,towerScale,towerFloors,towerClear} from './island-ground.js'
import {gallery,studyY,doorZ,gateX,entryY} from './mei-ground.js'
import {retreat} from './taohua-ground.js'
import {pavilion} from './extension-ground.js'

const {sin,cos,PI}=Math
const {smoothstep,euclideanModulo}=T.MathUtils

function casting(tongue){
  const brass=rgb(0xefbb66),bronze=rgb(0xb07c37),inside=rgb(0x482f21)
  const jade=rgb(0x235b56),thread=rgb(0x9c251c)
  const shape=new Surface('eaves')
  const f=new Frame({},0,0,0,1,0)
  if(!tongue){
    f.rod(shape,[[0,.053,0],[0,-.204,0]],.009,bronze,6)
    roundProfile(f,shape,36,[
      [.011,-.436,inside],[.103,-.44,inside],[.122,-.47,inside],
      [.133,-.472,brass],[.133,-.454,bronze],[.115,-.439,brass],
      [.096,-.397,bronze,.003],[.091,-.317,bronze,.004],
      [.093,-.296,brass],[.087,-.277,jade],[.078,-.248,jade],
      [.056,-.229,bronze],[.03,-.224,brass],[.026,-.184,bronze],[.008,-.173,inside]
    ])
    for(let i=0;i<8;i++){
      const a=i*PI/4
      const rib=f.at(0,0,0,a)
      rib.rod(shape,[[0,-.302,.089],[0,-.391,.095],[0,-.447,.118]],.004,brass)
    }
  }
  const top=tongue?0:-.375
  f.rod(shape,[[0,top,0],[0,top-.292,0]],.007,thread)
  roundProfile(f,shape,12,[[.009,top-.211,inside],[.035,top-.184,brass],[.031,top-.146,bronze],[.007,top-.122,bronze]])
  // Thin fish-shaped sail below the clapper. Shell and tail use both
  // faces, so its silhouette narrows naturally as it twists in the wind.
  for(const sign of [-1,1]){
    const outline=[[0,.0],[.046,.045],[.066,.112],[.043,.18],[.017,.204],[.066,.274],[0,.248]]
    const point=([x,y])=>[sign*x,top-.25-y,.007*sin(y*13)]
    for(let j=1;j<outline.length;j++){
      const a=outline[j-1],b=outline[j]
      shape.face([point(a),point(b),point([0,b[1]]),point([0,a[1]])],j===2?brass:j<5?bronze:thread)
    }
    f.rod(shape,outline.map(point),.004,brass,4)
  }
  return shape
}

export function windBells(world,heard){
  const {x,z,base,scale}=pavilion
  const hooks=[
    [gallery.x-gallery.w+.176,studyY+3.245,doorZ-1.972,1.07],
    [gateX+.91,entryY+3.39,doorZ+2.246,.772],
    [retreat.x-1.21,retreat.y+2.58,retreat.z+1.48,.82],
    [x-2.032*scale,base+3.069*scale,z+.776*scale,1.025],
    [x-2.032*scale,base+3.069*scale,z-.776*scale,.892]
  ]
  const az=(7.77+.15)/cos(PI/8)*towerScale
  const chimes=Array.from({length:8},(_,i)=>{
    const a=i*tau/8-PI/8
    const hinge=terraceY+(towerFloors[0]+towerClear[0]-.12)*towerScale
    return [tower[0]+az*sin(a),hinge,tower[1]+az*cos(a),.661]
  })
  const bronze=new T.MeshStandardMaterial({vertexColors:true,metalness:.57,roughness:.318,side:T.DoubleSide})
  const node=new T.Object3D()
  let next=0
  function mount(locations,tongue){
    const mesh=casting(tongue).mesh(world.scene,locations.length)
    mesh.material.dispose()
    mesh.material=bronze
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const sites=locations.map(([x,y,z,s])=>({p:new T.Vector3(x,y,z),s,at:gustTime(x,z)}))
    return (t,camera,player)=>{
      let count=0
      for(const {p,s,at} of sites){
        if(camera.position.distanceToSquared(p)>43*43)continue
        const front=world.assets.daylight.weatherFront.value
        const phase=euclideanModulo(front.x-at+.64,interval)
        const gust=front.y*smoothstep(phase,0,.6)*Math.exp(-Math.max(0,phase-.6)*.787)
        const near=1-smoothstep(player.distanceToSquared(p),2.2,18.1)
        const arc=(.051+.08*near)*sin(t*4.15+p.z)+.56*gust*sin(phase*7.14)
        const roll=.076*cos(t*2.8+p.z)+.225*gust*cos(phase*6.24)
        const azimuth=.57*p.z+.7*sin(t*.94)+gust*sin(phase*4.05)
        node.position.copy(p)
        node.rotation.set(roll,azimuth,arc,'ZXY')
        node.scale.setScalar(s)
        node.updateMatrix()
        mesh.setMatrixAt(count++,node.matrix)
        if(t>=next && phase>.59 && phase<.79){
          if(heard('chime',p.x,p.y,p.z,24,.079*front.y,(tongue?.73:1.31)/s))next=t+5
        }
      }
      mesh.count=count
      mesh.visible=count>0
      if(count)mesh.instanceMatrix.needsUpdate=true
    }
  }
  const eaves=mount(hooks,false),pagoda=mount(chimes,true)
  return (t,camera,player)=>{
    eaves(t,camera,player)
    pagoda(t,camera,player)
  }
}
