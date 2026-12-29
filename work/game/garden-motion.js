import * as T from 'three'
import {rise as lifting, settle as lowering, turnTo, turnFrom} from './qingling-forms.js'
import {VRMSpringBoneJoint} from '@pixiv/three-vrm-springbone'

const {clamp, damp, smoothstep} = T.MathUtils
const {cos, sin} = Math

// Only the sword hand changes shape. Follow each knuckle along its arc so
// that even half a gesture preserves finger length and the nails stay seated.
function bindSwordHand(geometry, fingers, thumb) {
  const {position, normal} = geometry.attributes
  const rest = position.array.slice()
  const normals = normal.array.slice()
  let previous = 0
  return sign => {
    const amount = smoothstep(sign, 0, 1)
    if (amount === previous) return
    previous = amount
    for (let digit = 0; digit < fingers.length; digit++) {
      const {start, profile} = fingers[digit]
      const end = fingers[digit + 1]?.start ?? thumb
      const curl = smoothstep(amount, digit * .043, .84 + digit * .043)
      let x = profile[0][5], y = profile[0][0]
      for (let row = 1; row < profile.length; row++) {
        const ring = profile[row], prior = profile[row - 1]
        const dx = ring[5] - prior[5], dy = ring[0] - prior[0]
        const fraction = row / (profile.length - 1)
        // Extend the first two fingers as the ring and little fingers fold.
        const angle = curl * (digit < 2 ? Math.atan2(-dx, -dy) * .94 : -.22 - 1.71 * fraction)
        const c = cos(angle), s = sin(angle)
        x += c * dx - s * dy
        y += s * dx + c * dy
        const ringStart = start + row * 8
        for (let vertex = ringStart; vertex < ringStart + 8; vertex++) rotate(vertex)
        if (row === 6) {
          for (let vertex = start + profile.length * 8; vertex < end; vertex++) rotate(vertex)
        }
        function rotate(vertex) {
          const i = vertex * 3
          const u = rest[i] - ring[5], v = rest[i + 1] - ring[0]
          position.setXY(vertex, x + c * u - s * v, y + s * u + c * v)
          normal.setXY(vertex, c * normals[i] - s * normals[i + 1], s * normals[i] + c * normals[i + 1])
        }
      }
    }
    const tuck = smoothstep(amount, .18, 1)
    const c = cos(-.59 * tuck), s = sin(-.59 * tuck)
    for (let vertex = thumb; vertex < position.count; vertex++) {
      const i = vertex * 3
      const y = rest[i + 1] - .899, z = rest[i + 2] + .125
      position.setXYZ(vertex, rest[i] - .013 * tuck * smoothstep(-y, 0, .05),
        .899 + c * y - s * z, -.125 + s * y + c * z)
      normal.setXYZ(vertex, normals[i], c * normals[i + 1] - s * normals[i + 2],
        s * normals[i + 1] + c * normals[i + 2])
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}

// The silk unfurls by more than a metre in flight. Solve directions in
// the attachment frame, then apply the changing length of the silk pattern.
// The VRM integrator damps per step, so always advance at a fixed frequency.
function silkJoint(frequency, damping) {
  const h = 1 / 120
  const pivot = new T.Object3D(), tip = new T.Object3D()
  tip.position.set(0, -1, 0)
  pivot.add(tip)
  const joint = new VRMSpringBoneJoint(pivot, tip, {
    stiffness: 0,
    gravityPower: frequency * frequency * h,
    dragForce: 1 - Math.exp(-2 * damping * frequency * h)
  })
  const last = new T.Vector3(), current = new T.Vector3(), reach = new T.Vector3()
  const previousWind = new T.Vector3(), wind = new T.Vector3()
  let length, elapsed, previousLength
  return (step, x, y, z) => {
    const target = wind.set(x, y, z).length()
    wind.normalize()
    if (!step) {
      elapsed = 0
      length = target
      last.copy(wind)
      current.copy(wind)
      pivot.quaternion.setFromUnitVectors(tip.position, wind)
      pivot.updateMatrix()
      pivot.updateMatrixWorld(true)
      joint.setInitState()
    } else {
      length = damp(length, .5 * (target + previousLength), frequency * .77, step)
      elapsed += step
      while (elapsed >= h) {
        // Interpolate through a long frame rather than applying its final
        // force to the entire interval before the turn actually happened.
        elapsed -= h
        joint.settings.gravityDir.lerpVectors(previousWind, wind, 1 - elapsed / step).normalize()
        last.copy(current)
        joint.update(h)
        current.copy(tip.position).applyQuaternion(pivot.quaternion)
      }
    }
    previousWind.copy(wind)
    previousLength = target
    return reach.lerpVectors(last, current, elapsed / h).setLength(length)
  }
}

function hairRibbon(side) {
  const base = silkJoint(23 - side, .8)
  const end = silkJoint(14 - side, .58)
  const path = {tangent: new T.Vector3(), bend: new T.Vector3()}
  return (step, drive, wind, turn, lift) => {
    const flow = wind + drive * .49
    const spread = side * (.132 + flow * .216)
    const drop = .726 + .06 * side + (.278 + .11 * side) * wind - .02 * drive
    const trail = .091 + .72 * drive + (1.91 + side * .074) * wind
    const inner = base(step, spread - .19 * turn * flow, -drop - .05 * lift, trail + .04)
    const outer = end(step, spread - .89 * turn * flow, -drop - .21 * lift, trail - .04)
    // Integrate a changing tangent from pin to hem. Keep the return arc
    // behind the back when the player brakes or lands from a steep descent.
    inner.z = Math.max(.131, inner.z)
    outer.z = Math.max(.051, outer.z)
    path.tangent.copy(inner)
    path.bend.subVectors(outer, inner).multiplyScalar(.5)
    return path
  }
}

export function createGardenMotion() {
  // The mixer owns only additive channels. The existing arm solver consumes
  // them before draping its sleeves, and the gait still owns all foot contacts.
  const driver = new T.Object3D()
  const pose = driver.userData
  const mixer = new T.AnimationMixer(driver)
  function layer(name, times, channels) {
    const tracks = Object.entries(channels).map(([key, values]) => {
      pose[key] = 0
      return new T.NumberKeyframeTrack('.userData[' + key + ']', times, values, T.InterpolateSmooth)
    })
    const clip = new T.AnimationClip(name, -1, tracks, T.AdditiveAnimationBlendMode)
    const action = mixer.clipAction(clip)
    // Sample at the travel state, including a reversal part-way through.
    action.paused = true
    return action.play()
  }
  // Both directions share the held pose. Scrub each take on its own
  // normalized clock so a slow landing doesn't replay the cast backwards.
  const times = lifting.poise.map((_, i, a) => i / (a.length - 1))
  const rise = layer('起剑', times, lifting)
  const settle = layer('收势', times, lowering)
  const glance = layer('看景', [0, 1.7, 1.98, 2.61, 3.62, 4.39, 6, 8.1, 8.44, 9.2, 10.5, 11.2, 13], {
    eyeX:    [0, 0, .39, .21, .13, 0, 0, 0,-.46,-.17,-.1, 0, 0],
    eyeY:    [0, 0, .18, .12, .03, 0, 0, 0,-.11,-.09, .1, 0, 0],
    headYaw: [0, 0,-.03,-.19,-.15, 0, 0, 0, .03, .24, .15, 0, 0],
    pitch:   [0, 0, .01, .07, .03, 0, 0, 0,-.01,-.048, .034, 0, 0],
    chestYaw:[0, 0, 0,-.035,-.04, 0, 0, 0, 0, .055, .042, 0, 0]
  })
  function glanceTrack(name, take) {
    return layer(name, times, {
      eyeX: take.eyes,
      headYaw: take.neck.map(x => -.477 * x),
      chestYaw: take.shoulder.map(x => -.166 * x),
      pitch: take.neck.map((x, i) => .054 * x - .049 * take.dip[i]),
      tilt: take.lean.map(x => -.046 * x)
    })
  }
  const lookBack = glanceTrack('回眸', turnTo)
  const lookAhead = glanceTrack('回望归身', turnFrom)
  const left = hairRibbon(-1), right = hairRibbon(1)
  const tassel = silkJoint(19, .6)
  let airborne = 0, ascending = 1, reverseTime = 0, looking = 1, reverseWalk = 0
  function update({time, step, walk, run, turn, mount, flight, ride, launch, ritual, reverse, speed, travel}) {
    if (!step) {
      airborne = mount
      ascending = 1
      reverseTime = reverseWalk = 0
      looking = 1
    } else {
      // Altitude controls the destination, not the speed of the wrists.
      // Crossfade on reversal, including a tap before the hand has risen.
      const distance = mount - airborne
      if (Math.abs(distance) > .002) ascending = damp(ascending, Number(distance > 0), 9, step)
      airborne += clamp(distance, -step / 1.08, step / 1.20)
      reverseTime = clamp(reverseTime + step * (reverse ? 1.21 : -1.47), 0, 1)
      looking = damp(looking, Number(reverse), 12, step)
    }
    const free = launch || ritual ? 0 : 1 - smoothstep(ride, 0, .68)
    const sword = free * (1 - walk)
    rise.time = settle.time = airborne
    rise.weight = sword * ascending
    settle.weight = sword * (1 - ascending)
    glance.time = time % 13
    glance.weight = sword * (1 - Math.max(mount, airborne)) * (1 - reverseTime)
    lookBack.time = lookAhead.time = reverseTime
    // Hand the turn over to the root as the first stride settles.
    const reserve = 1 - smoothstep(turn, 0, .30)
    reverseWalk = reverseTime > 0 && !mount && reserve > 0 ? damp(reverseWalk, walk, 10 / reserve, step) : walk
    const glanceWeight = free * (1 - .57 * reverseWalk - .67 * mount)
    lookBack.weight = glanceWeight * looking
    lookAhead.weight = glanceWeight * (1 - looking)
    mixer.update(0)

    const drive = walk * (.58 + .42 * run)
    const lift = step ? mount * Math.tanh(travel.y / (7 * step)) : 0
    pose.left = left(step, drive, flight, turn, lift)
    pose.right = right(step, drive, flight, turn, lift)
    const wind = smoothstep(Math.abs(speed), 0, 16)
    pose.tassel = tassel(step, -.38 * turn * mount, -.92 + .64 * wind - .12 * lift, .21 + .72 * wind)
    return pose
  }
  return {bindSwordHand, update}
}
