import * as T from 'three'
import {fabricMotion} from '../game/fabric.js'

const clamp=T.MathUtils.clamp
const {exp,sqrt,tanh,max}=Math
const rows=8

// A short chain per section of the fan. Each row moves in garment space,
// with its neutral contact position taken from the fitted back of the robe.
export function trailingMotion(){
  const locks=Array.from({length:3*rows},()=>new T.Vector3())
  const sleeves=[new T.Vector3(),new T.Vector3()]
  const response=new T.Vector4()
  const strands=fabricMotion(locks.length*2)
  const secondary=fabricMotion(4)
  const wake=new T.Vector4()
  const cuffs=fabricMotion(6)
  const fabric=fabricMotion(4)
  const train=new T.Vector4()
  const folds=fabricMotion(6)
  const lift=new T.Vector2()
  const hairline=fabricMotion(1)
  const center=new T.Vector3()
  const corner=new T.Vector3()
  const previous=[new T.Vector3(),new T.Vector3()]
  let lastNeck=0
  let lastChest=0
  let lastShift=0

  function advance(motion,rig,bones,contact,foldBack){
    const {step,walk,run,breeze,brake,flight,pose,travel}=motion
    const neck=rig.head.pivot.rotation.y
    const chest=rig.upper.pivot.rotation.y+rig.hips.rotation.y
    const rootTurn=Math.atan2(travel.s,travel.c)
    const yawRate=step?tanh((rootTurn+lastChest-chest)*.36/step):0
    const turnHead=step?tanh((lastNeck-neck)*.35/step):0
    const lateral=step?tanh((lastShift-pose.shift)*1.7/step):0
    lastNeck=neck
    lastChest=chest
    lastShift=pose.shift
    const sway=.055*yawRate+.028*turnHead+.031*lateral+.48*breeze.x
    // At a hover the hair still falls under its own weight. Once under
    // way the fine outer locks spread before the ribbon at the spine.
    const stream=motion.mount*(1-motion.ride)*T.MathUtils.smoothstep(Math.abs(motion.speed),1,13)
    const air=.031*walk+.033*run+.101*flight+.108*stream+.38*breeze.z-.047*brake
    const spread=.013*walk+.007*run+.009*flight+.024*stream
    const crosswind=.22*breeze.x+.015*yawRate
    hairline.row(step,21,.57)
    const temple=hairline.follow(0,-.0035*turnHead+.00093*yawRate+.026*breeze.x)

    // Hair at the back keeps part of its old heading when the body turns.
    // The lighter surface catches air first. The inner locks have a longer
    // settling time. Work in the rotating torso frame, including side steps.
    const yaw=step?tanh(.29*rootTurn/step):0
    const slip=step?tanh(.52*travel.x/step):0
    const turn=.258*yaw+.058*turnHead-.073*slip
    const load=.012*walk+.014*run+.018*flight+.023*stream+.31*breeze.z-.009*brake
    secondary.row(step,17.8,.68)
    wake.x=secondary.follow(0,turn+.14*breeze.x)
    wake.z=secondary.follow(2,load)
    secondary.row(step,10.9,.61)
    wake.y=secondary.follow(1,turn-.033*lateral+.25*breeze.x)
    wake.w=secondary.follow(3,load)

    for(let column=0;column<3;column++){
      const side=column-1
      const edge=Math.abs(side)
      const depth=air*(.88+.20*edge)+side*crosswind
      const drift=sway*(.86+.33*edge)+side*spread
      let rise=0, deflection=0
      for(let row=1;row<rows;row++){
        const i=column*rows+row
        const follow=locks[i-1]
        const drop=row/(rows-1)
        // Solve displacements with the existing analytic damped spring.
        // Its response is stable across a missed frame or a short stop.
        strands.row(step,37-21*drop+edge*5+side*1.5,.72-.082*edge)
        const dx=strands.follow(2*i,.58*(follow.x-deflection)+drop*.52*drift)
        const dz=strands.follow(2*i+1,.57*follow.z+drop*drop*.63*depth)
        // Guide the loose ends over the free side of the back before
        // the closing forearm lifts. Preserve the nape and the outer wisps.
        deflection=foldBack*drop*drop*(.143-.02*side)
        const x=clamp(dx,-.076*drop,.076*drop)+deflection
        const z=clamp(dz,0,.237*drop)
        // Constrain a whole segment to the outside of its rest tangent
        // plane. The free tip rises as the strand bends.
        const bend=(x-follow.x)**2+(z-follow.z)**2
        rise+=.061-sqrt(max(.0015,.061**2-bend))
        locks[i].set(x,rise,z)
      }
    }

    for(let arm=0;arm<2;arm++){
      const side=2*arm-1
      const elbow=bones[2+3*arm]
      center.set(.213*side,.804,-.036).applyMatrix4(elbow)
      corner.set(.247*side,.662,.083).applyMatrix4(elbow).sub(center)
      const brace=arm===0 ? foldBack:0
      const open=.41+.23*flight+.054*brace
      const x=center.x*.57
      const y=center.y*.38
      const z=center.z*.37
      cuffs.row(step,12.9+side*.73,.71)
      const dx=cuffs.follow(arm*3,x+.034*side*walk+.57*breeze.x)-x
      const dy=cuffs.follow(arm*3+1,y+.019*flight)-y
      const dz=cuffs.follow(arm*3+2,z+.52*breeze.z+.043*walk+(.121*flight+.072*stream)*(1-.227*brace))-z
      sleeves[arm].set(
        clamp(dx+.58*(.034*side-corner.x),-.084,.084),
        clamp(dy-open*(.165+corner.y),-.158,.052),
        clamp(dz+.41*(.09-corner.z),-.113,.224)
      )
      // Use the actual rotated shoe heel, separate from the toe. Opening
      // is immediate. As the foot moves away the hem falls back more slowly.
      const heel=contact[arm*4+2]
      const prior=previous[arm]
      if(step && walk>.05 && prior.z>heel.z){
        const weight=exp(-step*(23+6*run))
        // Release the heel as the shin comes through. Do not keep the
        // height of the previous flying heel on a planted foot.
        heel.z+=(prior.z-heel.z)*weight
        heel.y+=Math.min(0,prior.y-heel.y)*weight*.28
      }
      prior.copy(heel)
      // Let the weight of the robe settle over the passing heel. The
      // shader still clears the current shoe and calf on the final fold.
      const ankle=contact[arm*4+1]
      const height=clamp(max(ankle.y-.168,heel.y-.083),0,.307)
      const kick=height*T.MathUtils.smoothstep(heel.z,.17,.495)
      folds.row(step,16.2+8*run,.78)
      const settle=folds.follow(4+arm,kick)
      lift.setComponent(arm,max(.81*kick,.52*kick+.48*settle,.82*settle))
    }
    fabric.row(step,10.5,.72)
    response.x=fabric.follow(0,.76*breeze.x+.047*yawRate+.034*lateral)
    response.y=fabric.follow(1,.51*breeze.z+.072*run+.182*flight+.083*stream+.030*walk-.035*brake)
    response.z=fabric.follow(2,breeze.twist+.34*yawRate)
    fabric.row(step,15,.52)
    response.w=fabric.follow(3,-.013*yawRate-.019*lateral-.07*pose.roll-.15*breeze.x)
    // The passing heel pulls the back panel first at the knee. The loose
    // edge follows the panel, even after the feet stop or reverse direction.
    const stride=tanh(3.4*(contact[2].z-contact[6].z))*walk
    const pull=.042*stride+.021*yawRate+.015*lateral
    folds.row(step,14.5+5*run,.75)
    train.x=folds.follow(0,pull)
    folds.row(step,8.6+3*run,.65)
    train.y=folds.follow(1,1.57*train.x-.006*stride+.014*yawRate)
    train.z=folds.follow(2,.054*walk+.012*run+.047*stream+.14*Math.abs(train.x)*walk)
    folds.row(step,7.1+2.6*run,.71)
    train.w=folds.follow(3,train.y)
    return temple
  }
  return {advance,locks,sleeves,response,wake,train,lift}
}
