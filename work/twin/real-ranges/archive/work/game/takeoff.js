import {MathUtils} from 'three'

const {smoothstep,lerp}=MathUtils
export const releaseTime=1.32
export const revealEnd=2.96
export const dismountDuration=1.25

// One clock drives the dancer, the camera and the floating platform. Heights
// are measured from the last planted foot until both feet are aboard.
export function sampleTakeoff(time) {
  const ease=(start,end)=>smoothstep(time,start,end)
  const pulse=(start,peak,end)=>ease(start,peak)-ease(peak,end)
  const gather=pulse(0,.24,.57)
  const call=pulse(.11,.47,.87)
  const coil=pulse(.36,.625,.77)
  const vault=pulse(.66,.9,1.13)
  const touch=pulse(1.055,1.175,1.45)
  const balance=pulse(.52,.91,1.8)
  const lift=ease(.665,1.01)
  const rise=lift*.92-.27*ease(.974,1.175)+.045*ease(1.175,releaseTime)
  const flight=ease(.685,1.108)
  return {time,gather,call,coil,vault,touch,balance,rise,flight,
    spread:ease(.115,.44)-ease(1.11,1.75),
    gatherLight:ease(.06,.34)-ease(.69,1.08),
    spark:pulse(.94,1.094,1.51),
    climb:ease(releaseTime,1.99),
    closeup:ease(.01,.72)-ease(1.18,2.20),
    arc:ease(.02,1.04)-ease(1.44,revealEnd),
    trail:ease(1.09,1.51)
  }
}

// The hand leads the blade, the blade levels before the leading foot lands,
// and the trailing ankle closes as the knees absorb the load.
export function sampleDismount(time) {
  const ease=(a,b)=>smoothstep(time,a,b)
  const pulse=(a,b,c)=>ease(a,b)-ease(b,c)
  const appear=ease(.17,.49)
  const approach=ease(.23,.72)
  const catchUp=ease(.47,.91)
  const touch=pulse(.895,1.016,dismountDuration)
  return {
    time,dismount:true,appear,approach,catchUp,touch,
    coast:1-Math.max(0,1-time/dismountDuration)**3,
    lift:ease(.118,.552),
    height:1.14*pulse(.136,.507,.961)-.132*touch,
    gather:.65*pulse(0,.136,.32),
    coil:.83*pulse(0,.143,.295),
    call:.69*pulse(.12,.365,.665),
    vault:pulse(.17,.46,.856),
    balance:.85*(ease(.205,.523)-ease(.76,dismountDuration)),
    spread:ease(.175,.455)-ease(.78,dismountDuration),
    leading:pulse(.155,.49,.916),
    trailing:pulse(.198,.56,1.028),
    gatherLight:.54*pulse(.155,.362,.714),
    spark:.52*pulse(.73,.931,1.182),
    trail:ease(.246,.665)
  }
}

function receiveRider(sword,pose) {
  const {appear,approach,catchUp}=pose
  const arc=1-approach
  const bank=1-catchUp
  sword.visible=appear>0
  // Come up from behind the outside shoulder. The hilt travels further
  // than the tip as the edge turns flat underneath the rider.
  sword.position.set(1.36*bank+.83*arc,-.037-.57*bank-.82*arc,3.06*arc+.18*bank)
  sword.rotation.set(.275*arc-.065*bank,.425*bank-.17*arc,-.74*arc-.13*bank,'YXZ')
  sword.scale.set(appear,appear,Math.sqrt(appear))
}

export function animateMount(sword,flight,launch) {
  if(launch?.dismount)return receiveRider(sword,launch)
  if(!launch || launch.time>=1.09) {
    sword.visible=flight>.002
    sword.scale.setScalar(smoothstep(flight,.002,.69))
    sword.position.set(0,-.037-(1-flight)*.16,0)
    sword.rotation.set(0,0,0)
    return
  }
  const {time,rise}=launch
  const appear=smoothstep(time,.175,.48)
  const draw=smoothstep(time,.18,.615)
  const sweep=smoothstep(time,.505,.90)
  const seat=smoothstep(time,.742,1.017)
  const settle=smoothstep(time,.951,1.09)
  const x=lerp(1.66,.785,draw)*(1-seat)
  const y=.875+.302*draw-.694*sweep+.251*seat
  const z=1.26-1.49*draw+.23*seat
  sword.visible=appear>0
  sword.position.set(x,lerp(y-rise,-.037,settle),z)
  sword.rotation.set(.27+.21*draw-.545*sweep+.065*seat,
    -.99+.85*draw+.14*seat,-.88+.63*draw+.25*seat,'YXZ')
  sword.scale.set(appear,appear,Math.sqrt(appear))
}
