import * as T from 'three'
import {createEmberMount} from '../../../ember-mount.js'
import {createTraveler} from '../../../../game/traveler.js'
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(960,540)
const camera=new T.PerspectiveCamera(37,960/540,.03,70)
document.body.append(renderer.domElement)
const scene=new T.Scene()
scene.background=new T.Color(0x778b99)
const key=new T.DirectionalLight(0xffdbb5,3.51)
key.position.set(16,14,-50)
const fill=new T.DirectionalLight(0xffecd8,.48)
fill.position.set(7,11,16)
scene.add(new T.HemisphereLight(0xd7eaff,0x899bb1,1.86),key,fill)
const {root,update}=createEmberMount()
const hero=createTraveler()
scene.add(root,hero.root)
window.draw=(view,phase=1)=>{
  const [from,to,fov,rider=true]=view
  let state
  for(let i=0;i<=24;i++){
    const input={time:i/24,dt:1/24,speed:phase===1?0:16,turn:phase===3?.61:0,pitch:0,amount:phase===0?.46:1}
    state=update(input)
    hero.update({...input,ride:1,flight:1,mount:state,distance:0})
  }
  hero.root.visible=rider
  camera.position.set(...from)
  camera.fov=fov
  camera.lookAt(...to)
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
  return renderer.info.render.calls
}

