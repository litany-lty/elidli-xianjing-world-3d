import {turnTo,turnFrom} from '../game/qingling-forms.js'

// Angles in the player's coordinates. +yaw looks towards -X. Timings are
// deliberately independent of global scene time and of the walking cycle.
const {exp,min,max,tanh,sin,abs}=Math
function ease(t){
  const x=min(1,max(0,t))
  return x*x*(3-2*x)
}
function ramp(t,start,duration){
  return ease((t-start)/duration)
}
function pulse(t,start,close,hold,open){
  return ramp(t,start,close)*(1-ramp(t,start+close+hold,open))
}

// A call in portrait mode plays the same head and shoulder arcs as C,
// but tracks a specific bearing and releases after the response.
function sample(track,t){
  const x=t*(track.length-1)
  const i=min(track.length-2,Math.floor(x))
  return track[i]+(track[i+1]-track[i])*(x-i)
}

function generator(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

export function attention(actor,eyeHeight){
  // Resetting a journey or resuming at a different refresh rate should not
  // change the choice of the next blink when a fixation is interrupted.
  const random=generator(6161)
  const eyelids=generator(1320)
  const state={yaw:0,elevation:0,pitch:0,neck:0,chest:0,tilt:0,lid:0,cheek:0,smile:0,focus:0,
    brow:0,squint:0,breath:0,asymmetry:0}
  let clock=0,nextBlink=2.95,lastBlink=-2,depth=1,rate=1,pair=false
  let fixation=0,tiny=0,focusX=0,focusY=0,driftX=0,driftY=0
  let lastPose=0,turnLag=0
  let cue=null,since=0,look=0,aim=0,nod=0

  // Wait for a nearby visitor to pause. Take one fixation, then return
  // to the landscape. A moving camera must not drag the eyes round.
  let dwell=0,bearing=0,level=0,convergence=0
  function notice(step,idle){
    const viewer=actor?.userData.observer
    if(!viewer || idle<=.86){
      dwell=0
      return 0
    }
    const x=viewer.x-actor.position.x
    const z=viewer.z-actor.position.z
    const y=viewer.y-actor.position.y-eyeHeight
    const range=Math.hypot(x,z)
    const angle=Math.atan2(-x,-z)-actor.rotation.y
    const yaw=Math.atan2(sin(angle),Math.cos(angle))
    if(range<=.51 || range>=3.8 || abs(yaw)>=.51 || abs(y)>=.32*range){
      dwell=0
      return 0
    }
    const pitch=Math.atan2(y,range)
    const drift=max(abs(yaw-bearing),abs(pitch-level))
    const pause=.28
    if(!dwell || (dwell<pause && drift>.055) || drift>.19){
      dwell=0
      bearing=yaw
      level=pitch
    }
    if(dwell<pause && dwell+step>=pause){
      bearing=yaw
      level=pitch
      convergence=.033/range
    }
    dwell+=step
    return pulse(dwell,pause,.098,1.86,.39)*(1-ease((abs(yaw)-.30)/.21))
  }

  // One look at a nearby flower on approach. Hold the fixation in the
  // world, then return to the path. A pause must not restart the gesture.
  let seen=null,watch=0,flowerYaw=0,flowerPitch=0
  function followFlower(motion,free){
    const point=actor?.userData.blossom
    if(!point || !motion.step){
      seen=null
      return 0
    }
    const x=point.x-actor.position.x,z=point.z-actor.position.z
    const range=Math.hypot(x,z)
    if(range>8.2)seen=null
    const angle=Math.atan2(-x,-z)-actor.rotation.y
    const yaw=Math.atan2(sin(angle),Math.cos(angle))
    const visible=free && range>1.4 && range<7.6 && abs(yaw)<.92
    if(point!==seen){
      if(!visible || motion.walk<.56 || motion.run>.46 || abs(motion.turn)>.27)return 0
      seen=point
      watch=0
    }
    if(!visible)watch=3
    watch+=motion.step
    if(watch>=2.42)return 0
    const strength=(1-ease((abs(yaw)-.61)/.31))*(1-ease(motion.run))
    flowerYaw=yaw
    flowerPitch=Math.atan2(point.y-actor.position.y-eyeHeight,range)
    return strength*pulse(watch,.058,.133,1.43,.71)
  }

  function closed(t){
    const full=pulse(t,0,.073,.022,.154)
    const second=pair ? .81*pulse(t,.305,.063,.016,.139):0
    return depth*max(full,second)
  }
  function advance(motion,request,baseYaw,basePitch){
    const {step,walk,turn,flight,ritual,gesture,ride}=motion
    clock+=step
    if(request!==cue){
      since=0
      cue=request
    }
    const delay=cue?.delay??0
    const starts=cue && since<=delay && since+step>delay
    since+=step
    const t=since-delay
    const idle=(1-walk)*(1-min(1,flight))*(ritual || ride || motion.launch ? 0:1)
    const shifting=starts && idle>.86 && abs(cue.yaw-baseYaw)>.32
    if(shifting && clock-lastBlink>1.05){
      // A short anticipatory closure masks the largest eye rotation.
      // Suppress an imminent spontaneous blink on the same cue.
      lastBlink=clock-t+.018
      pair=false
      depth=.82
      rate=.78
      nextBlink=max(nextBlink,lastBlink+1.67)
    }else if(clock>=nextBlink){
      lastBlink=clock
      rate=.88+.24*eyelids()
      depth=eyelids()<.17 && lastBlink>3 ? .54+.26*eyelids():1
      pair=depth===1 && eyelids()<.103
      nextBlink=lastBlink+2.09+4.11*eyelids()
    }
    if(clock>=fixation){
      fixation=clock+1.25+2.9*random()
      focusX=(random()-.5)*.17
      focusY=(random()-.56)*.073
    }
    if(clock>=tiny){
      tiny=clock+.27+.78*random()
      driftX=.011*(random()-.5)
      driftY=.008*(random()-.5)
    }

    // A discrete call targets a fixed point near the lens. The actor should
    // never spin to follow an orbit all the way around the back of her head.
    const response=cue?idle:0
    const weight=response*pulse(t,.024,.084,1.91,.52)
    const take=t<1.91 ? turnTo:turnFrom
    const u=min(1,max(0,t<1.91 ? (t-.066)/.93:(2.79-t)/.88))
    const neck=response*sample(take.neck,u)
    const shoulder=response*sample(take.shoulder,u)
    const dip=response*sample(take.dip,u)
    const lean=response*sample(take.lean,u)
    const yaw=cue?.yaw??0
    const pitch=cue?.pitch??0
    // The authored tracks use +X for a glance to the actor's right.
    // Here the fitted iris plane has +X along the negative model X axis.
    const directed=motion.reverse || (cue && t<3)
    const flower=followFlower(motion,!directed && !motion.mount && !motion.launch && !ritual && !ride)
    const toFlower=flower*(flowerYaw-baseYaw)
    const down=flower*(flowerPitch-basePitch)
    const glance=idle*(1-weight)*(1-flower)*focusX
    const eyes=idle*focusX-.156*turn-.105*(ritual?.track??0)-.147*(gesture?.eyeX??0)
    const lift=focusY*idle+.032*flight+.18*(ritual?.gaze??0)+.21*(gesture?.eyeY??0)
    const attending=response*pulse(t,.16,.32,.92,.99)
    const side=yaw>0 ? 1:-1
    // Shift focus across the listener, then return. Keep small fixational
    // movements present when the target is fully acquired.
    const inspect=weight*pulse(t,.591,.072,.31,.11)
    const settle=weight*pulse(t,1.195,.086,.375,.196)
    const inhale=idle*sin(clock*1.87-.45)
    const glanceUp=response*pulse(t,.053,.184,.053,.388)

    // The shoulder and the neck share the turn. Apply both on top of the
    // existing locomotion pose, leaving hip, knee and foot placement intact.
    const follow=step?1-exp(-8.7*step):1
    look+=(glance*.43+(yaw-baseYaw)*.59*neck+.60*toFlower*ramp(watch,.144,.31)-look)*follow
    aim+=((yaw-baseYaw)*.183*shoulder+.137*toFlower*ramp(watch,.26,.38)-aim)*follow
    nod+=((pitch-basePitch)*.61*neck+.014*neck-.041*dip
      +.013*settle+.47*down*ramp(watch,.154,.4)-nod)*follow
    // When walking out of a backward glance, the root can take most of
    // the turn in one step. Hold only the portion the shoulders and
    // head have yet to absorb, and give it back as the stride settles.
    const rotation=motion.travel?.angle??0
    const arc=abs(rotation)
    const twist=rotation+lastPose-baseYaw
    lastPose=baseYaw
    const decay=exp(-8.3*step)
    turnLag=step ? turnLag*decay:0
    if(step && motion.reverse && walk && !motion.mount && !ride && !motion.launch && !ritual && arc<Math.PI){
      const carry=max(-arc,min(arc,twist))
      const share=.80*ease(abs(turn)/.12)*(1-decay)/(8.3*step)
      turnLag=max(-.20,min(.20,turnLag+carry*share))
    }
    state.neck=look+turnLag
    state.chest=aim
    state.pitch=nod
    state.tilt+=(side*(.047*lean+.013*settle)-.078*toFlower-state.tilt)*follow
    const lag=1-exp(-step*48)
    // Stabilise the eyes on the same point as the head catches up.
    // C already directs the eyes ahead of the head and shoulders.
    // Let the passive camera fixation wait until the turn has finished.
    const contact=notice(step,directed || flower ? 0:idle)
    const horizontal=eyes*(1-weight-flower)+toFlower+(yaw-baseYaw)*weight-look-aim+driftX
      +side*(.017*inspect-.014*settle)
    const vertical=lift*(1-weight-flower)+down+(pitch-basePitch)*weight-nod+driftY
      +.008*inspect-.018*settle
    // Allow for the resting offset of the fitted iris planes. Keep small
    // fixational movements separate from the head's compensating motion.
    const target=horizontal+contact*(.82*bearing+.033-baseYaw-look-aim+driftX-horizontal)
    const elevation=vertical+contact*(.38*(level-basePitch-nod)+.015+driftY-vertical)
    state.yaw+=(.282*tanh(target/.282)-state.yaw)*lag
    state.elevation+=(.183*tanh(elevation/.183)-state.elevation)*lag
    state.focus+=((cue?.vergence??0)*weight+convergence*contact-state.focus)*lag
    const blink=(clock-lastBlink)/rate
    state.lid=closed(blink)
    state.cheek=closed(blink-.025)
    // Recognition starts at the brow. The cheek and the two mouth
    // corners arrive separately, then soften before the gaze releases.
    const warmth=response*pulse(t,.34,.604,.095,1.239)
    const smile=response*(.91*pulse(t,.463,.639,.075,1.274)+.19*pulse(t,1.65,.339,0,.83))
    state.smile+=(smile-state.smile)*follow
    state.squint+=(.73*warmth+.23*smile-state.squint)*follow
    state.brow+=(glanceUp+.24*warmth+.084*inhale-state.brow)*follow
    state.breath+=((.52+.48*inhale)*idle-.23*attending-state.breath)*follow
    state.asymmetry+=(side*(.23*warmth-.135*settle)-state.asymmetry)*follow
    return state
  }
  return advance
}
