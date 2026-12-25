import {MathUtils} from 'three'
import {fabricMotion} from '../game/fabric.js'

const {lerp,smoothstep}=MathUtils
const {abs,sin,cos}=Math

// Local angles in radians. The body channels are offsets from the existing
// sword salute. The arms specify complete poses in the same shoulder frame.
// Body: chest XYZ, neck XYZ, soften sword fingers.
// Arm: shoulder XYZ, elbow flexion, wrist XYZ.
// The last left-arm channel folds the forearm across the small of the
// back. Keep the elbow clear of the ribs and the hand below the hair.
const hover={
  body:[.085,.16,.014, -.057,-.148,-.021, 0],
  left:[-.66,-.043,-.433, -.31, -.169,.537,.45, 1.48],
  right:[.12,.52,.43, 1.76, .61,-.31,.22]
}
const guide={
  body:[.066,.098,.014, -.012,-.103,-.026, 0],
  left:[-.64,-.048,-.418, -.319, -.19,.548,.448, 1.44],
  right:[.67,.245,.5, 1.05, .25,-.258,.144]
}
const unfurl={
  body:[.029,.014,.039, .035,.003,-.046, .08],
  left:[-.598,-.038,-.395, -.305, -.225,.513,.535, 1.34],
  right:[.289,.483,.571, 1.49, .27,-.304,.21]
}
const rush={
  body:[-.143,.070,.032, .122,-.061,-.027, 0],
  left:[-.554,.048,-.414, -.317, -.297,.454,.574, 1.30],
  right:[.92,.26,.373, .814, .086,-.244,.06]
}
const skim={
  body:[-.204,-.121,.062, .178,.147,-.055, .25],
  left:[-.54,.051,-.403, -.292, -.327,.378,.57, 1.277],
  right:[.24,.24,.424, 1.47, .19,-.12,.08]
}
const climb={
  body:[.135,.007,.055, .153,-.026,-.051, 0],
  left:[-.684,-.031,-.438, -.316, -.18,.521,.441, 1.487],
  right:[1.086,.433,.41, .941, .108,-.415,.104]
}
const descend={
  body:[-.14,.103,-.027, -.014,-.059,.016, .16],
  left:[-.57,.066,-.417, -.314, -.321,.414,.564, 1.29],
  right:[.49,.083,.69, .62, .185,-.131,.06]
}

// The right arm balances the outside of a left arc. Over the right edge
// it leads the turn with two fingers, keeping the elbow short of lock.
const openSleeve=[.13,-.22,1.18, .47, .32,-.26,.18]
const leadTurn=[.93,-.21,.78, .525, .18,-.17,.11]

export function swordStance({root,hips}){
  const body=new Float32Array(7)
  const arms=[new Float32Array(8),new Float32Array(7)]
  const silk=fabricMotion(22)
  const support=fabricMotion(7)
  const kneeGuide={open:0,turn:0}
  let age=0, course=0, strength=0
  let bank=0, edge=0, fan=0, pitch=0, release=0
  const stance={balance,advance,poseArm,soften:0}

  // Place the waist before the two leg solves. Sword and shoes share the
  // same roll about the deck. All other weight shifts belong to the hips.
  function balance(motion){
    const {step,mount,ride,ritual,launch,speed,travel}=motion
    if(!step || !mount || ride>=.68 || ritual || launch){
      if(age){
        root.rotation.x=0
        root.rotation.z=0
      }
      strength=age=course=0
      stance.soften=0
      return
    }
    const dt=age?step:0
    age+=step
    const move=smoothstep(speed,.5,8.8)
    const fast=smoothstep(speed,9.4,17)
    course+=step*(.60+.40*move+.19*fast)
    fan=smoothstep(-cos(.81*course+.29*sin(1.23*course)),-.48,.92)
    const rate=Math.atan2(travel.s,travel.c)/step
    const turn=move*Math.tanh(.67*rate)
    const load=turn*(.49+.51*fast)
    const weight=smoothstep(mount,.22,.94)*(1-smoothstep(ride,0,.68))
    support.row(dt,16,.84)
    bank=support.follow(0,turn)
    edge=support.follow(1,load)
    // Keep the knees soft when linking turns. The pressure changes sign
    // laterally, but the downward load does not vanish at the crossover.
    support.row(dt,11.6,.82)
    const shift=support.follow(2,load)
    const pressure=support.follow(3,abs(load))
    support.row(dt,8.7,.88)
    const drive=support.follow(4,.31*move+(.69+.35*fan)*fast)
    // Let the tip pick up a climb without pitching the camera. With no
    // forward motion the rider can rise vertically on a level sword.
    const slope=support.follow(5,move*Math.tanh(travel.y/(5.7*step)))
    // On a long arc, let the rider rise a little and draw her wrist in.
    // A reversal unloads the old side before the opposite arm cue arrives.
    support.row(dt,3.7,.86)
    const sustained=support.follow(6,load)
    release=smoothstep(sustained*edge,.19,.53)
    pitch=.119*slope*weight
    root.rotation.x=pitch
    root.rotation.z=-.235*edge*weight
    kneeGuide.open=.151*weight
    kneeGuide.turn=.094*shift*weight
    motion.kneeGuide=kneeGuide
    const roll=-.083*shift*weight
    const yaw=-.097*shift*weight
    const sink=(.023+.018*drive+.047*pressure-.009*release)*weight
    // The waist joint is authored in sole space. Rotate about the
    // anatomical pelvis, not the origin on the sword.
    const across=.91*sin(roll)
    hips.rotation.y+=yaw
    hips.rotation.z+=roll
    hips.position.x+=.039*shift*weight+across*cos(yaw)
    hips.position.y+=.91*(1-cos(roll))-sink
    hips.position.z+=(.024*shift-.013*drive+.018*slope)*weight-across*sin(yaw)
  }

  function advance(motion,glide,chest,head){
    if(!age)return
    const {step,mount,speed,travel}=motion
    // Let the cast lead. Keep a slow change of lead on long, straight
    // journeys. A turn, a climb or a change of pace takes priority.
    const move=smoothstep(speed,.35,8.1)
    const fast=smoothstep(speed,9.4,16.8)
    const rate=travel.y/step
    const lift=smoothstep(abs(rate),.92,5.75)
    const vertical=rate>0 ? climb:descend
    const dt=age>step?step:0
    const drift=sin(1.87*course-.35)
    const pass=fan*(1-.65*abs(bank))
    const arc=smoothstep(abs(edge),.025,.72)*(1-.76*lift)*(1-.52*release)
    const lead=edge<0 ? openSleeve:leadTurn
    const slide=move*(1-fast)
    const spread=.39*fan*(1-move)+slide*pass
    const reach=slide*(1-pass)
    const sweep=fast*pass
    strength=glide*smoothstep(mount,.34,.97)*smoothstep(age,.72,1.59)
    if(!strength && dt){
      stance.soften=0
      return
    }

    // Both endpoints are sampled from the current movement, including rapid
    // reversals. Damping the joint coordinates gives each joint its own lag.
    function blend(out,key,base){
      for(let i=0;i<out.length;i++){
        const rest=hover[key][i]
        let angle=rest+reach*(guide[key][i]-rest)+spread*(unfurl[key][i]-rest)
        angle+=fast*(rush[key][i]-rest)+sweep*(skim[key][i]-rush[key][i])
        angle=lerp(angle,vertical[key][i],lift)
        if(key==='right')angle=lerp(angle,lead[i],arc)
        out[i]=silk.follow(base+i,angle)
      }
    }
    silk.row(dt,10.5,.87)
    blend(body,'body',0)
    silk.row(dt,9.1,.84)
    blend(arms[1],'right',15)
    silk.row(dt,7.2,.81)
    blend(arms[0],'left',7)
    chest.x+=strength*(body[0]-.013*drift-.40*pitch)
    chest.y+=strength*(body[1]-.085*bank)
    chest.z+=strength*(body[2]-.058*bank)
    head.x+=strength*(body[3]+.009*drift-.39*pitch)
    head.y+=strength*(body[4]+.035*bank+.049*fan)
    head.z+=strength*(body[5]+.193*bank)
    stance.soften=strength*body[6]
    // The free elbow gives slightly in a bank while its hand stays close.
    const wave=.049*sin(1.87*course-.82)
    arms[0][2]-=.033*bank+.23*wave
    arms[1][2]+=.044*drift-.085*bank*(1-arc)
    arms[1][3]+=.056*drift
    arms[1][4]+=.081*sin(1.87*course-1.7)
    arms[0][4]+=.033*sin(1.87*course-1.3)
  }

  function poseArm(i,shoulder,elbow,wrist){
    if(!strength)return
    const target=arms[i]
    const a=shoulder.pivot.rotation
    const b=elbow.pivot.rotation
    const c=wrist.pivot.rotation
    a.set(lerp(a.x,target[0],strength),lerp(a.y,target[1],strength),lerp(a.z,target[2],strength))
    b.x=lerp(b.x,target[3],strength)
    if(i===0)b.z=lerp(b.z,target[7],strength)
    c.set(lerp(c.x,target[4],strength),lerp(c.y,target[5],strength),lerp(c.z,target[6],strength))
  }
  return stance
}
