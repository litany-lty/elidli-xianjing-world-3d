import {vec, rgb, tau} from './sculpt.js'
import {moonGate, wallZ} from './lake-ground.js'

const {sin, cos, abs, max, exp} = Math
const lampX = 15.92
const lampY = 3.85
const ink = 0x343841

function gardenWall(art, left, right, height) {
  const {plaster, roof, timber, snow, stones, rng} = art
  const width = right - left
  const mid = (left + right) / 2
  const yaw = -Math.atan(.12)
  const run = Math.hypot(width,.12 * width)
  const count = Math.round(width / .165)
  // Mottled limewash darkens below the dripping tiles. The lamp warms the
  // plaster itself, so its reflection remains attached to the wall.
  for (const side of [-1,1]) {
    for (let j = 0; j <= 19; j++) {
      const v = j / 19
      for (let k = 0; k <= count; k++) {
        const x = left + width * k / count
        const y = .65 + v * (height - .65)
        const stain = .74 * sin(x * 13.8) + .27 * cos(7.3 * x + .88 * y)
        const drip = max(0,stain) * v ** 5
        const shade = 1 - .46 * v ** 10 - .33 * (1 - v) ** 5 - .23 * drip
        const c = rgb(0xeee7e6).multiplyScalar(shade * (.94 + rng() * .071))
        const glow = exp(-((x - lampX) ** 2 + (y - lampY) ** 2) / .74)
        if (side > 0) c.add(rgb(0xffae51).multiplyScalar(1.22*glow))
        const id = plaster.point(x,y,wallZ(x) + side * .22,c,x * .43,y * .43)
        const centreX = x - width / (2 * count)
        const centreY = y - (height - .65) / 38
        const radial = Math.hypot(centreX - moonGate.x, centreY - moonGate.y)
        if (j && k && radial > moonGate.radius + .183) {
          const a = id - count - 2
          if (side > 0) plaster.quad(a,a+1,id,id-1)
          else plaster.quad(a,id-1,id,a+1)
        }
      }
    }
  }
  for (const x of [left,right]) {
    const z = wallZ(x)
    const corners = [[x,.67,z-.22],[x,.67,z+.22],[x,height,z+.22],[x,height,z-.22]]
    plaster.face(x === left ? corners : corners.reverse(),rgb(0xbfb5ac),.42,height)
  }
  for (let k = 0; k < width; k += .72) {
    const block = Math.min(.72,width-k)
    const x = left + k + block / 2
    if (abs(x - moonGate.x) < 1.61) continue
    stones.box(x,1.014,wallZ(x),block * 1.004,.48,.545,rgb(0x716d6d),yaw)
  }
  const skirtEnd = Math.min(right, moonGate.x - 1.59)
  const skirtMid = (left + skirtEnd) / 2
  stones.box(skirtMid,1.267,wallZ(skirtMid),(skirtEnd - left) * 1.008,.065,.59,rgb(0x979296),yaw)
  timber.box(mid,height-.061,wallZ(mid),run+.08,.15,.59,rgb(0x483634),yaw)
  roof.box(mid,height+.056,wallZ(mid),run+.14,.117,.73,rgb(0x24242a),yaw)

  const rows = count + 6
  const eave = (u, v, side, up = 0) => {
    const wing = abs(2 * u - 1) ** 5
    const x = left - .39 + u * (width + .78) + (u - .5) * wing * (.21 + .33 * v)
    const lift = .36 * width ** .21 * wing * (.78 + .39 * v)
    const y = height + .17 + .48 * max(0, 1 - v) ** 2.63 + lift + up
    return vec(x, y, wallZ(x) + side * v * .877)
  }
  function strip(batch, rows, color) {
    const n = rows[0].length
    for (let j = 0; j < rows.length; j++) {
      for (let k = 0; k < n; k++) {
        const p = rows[j][k]
        const id = batch.point(p.x,p.y,p.z,color,p.x * .72,p.z * .72)
        if (k && j) batch.quad(id-n-1,id-1,id,id-n)
      }
    }
  }
  for (const side of [-1,1]) {
    const surface = []
    const blanket = []
    const fascia = []
    for (let k = 0; k <= rows; k++) {
      const u = k / rows
      const line = [], cap = []
      for (let j = 0; j <= 7; j++) {
        const v = j / 7
        line.push(eave(u,v,side))
        cap.push(eave(u,v * (.94 + .053 * rng()),side,.097 + .031 * rng() + .018 * sin(u * 36 + v * 4)))
      }
      surface.push(line)
      blanket.push(cap)
      const slate = rgb(ink).multiplyScalar(.73 + rng() * .62)
      const gutter = line.map(q => q.clone().add(vec(0,.016,0)))
      const tip = eave(u,1.04,side)
      gutter.push(tip)
      roof.tube(gutter,gutter.map((_, i) => .049 + .0016 * i),slate,7)
      roof.tube([tip,tip.clone().add(vec(0,0,side * .027))],[.064,.044],rgb(0x242734),9)
      roof.tube([tip.clone().add(vec(0,0,side*.027)),tip.clone().add(vec(0,0,side*.034))],
        [.041,.005],rgb(0x484850),8)
      if (k % 2 === 0) {
        const tail = eave(u,.77,side,-.14)
        timber.tube([eave(u,.2,side,-.32),tail],[.068,.061],rgb(0x352928),6)
      }
      fascia.push([eave(u,.51,side,-.16), eave(u,.943,side,-.127),eave(u,.967,side,-.026),tip])
    }
    strip(roof,surface,rgb(0x26262b))
    strip(roof,fascia,rgb(0x262831))
    strip(snow,blanket,rgb(0xedeff7))
    for (const u of [0,1]) {
      const curve = Array.from({length:13},(_,k) => eave(u,k / 12,side,.083))
      roof.tube(curve,curve.map((_,k) => .118 - k * .003),rgb(0x242734),9)
      const crest = curve.map(q => q.clone().add(vec(0,.109,0)))
      snow.tube(crest,crest.map(() => .053),rgb(0xf5f3ff),6)
      const beak = curve.at(-1)
      roof.tube([beak,beak.clone().add(vec((u-.5)*.26,.103,.04*side)),
        beak.clone().add(vec((u-.5)*.33,.21,.063*side))],[.088,.078,.018],rgb(ink),7)
    }
  }
  const crown = Array.from({length:rows+1}, (_,k) => eave(k / rows,0,1,.094))
  roof.tube(crown,crown.map(() => .135),rgb(ink),10)
  const ridge = crown.map(p => p.clone().add(vec(0,.134,0)))
  snow.tube(ridge,ridge.map(() => .079 + .015 * rng()),rgb(0xfff7fb),8)
}

function moonDoor({stones, rng}) {
  const {x,y,radius} = moonGate
  const profile = [[.399,-.229],[.37,-.29],[.307,-.301],[.27,-.25],[.088,-.25],
    [.066,-.293],[.023,-.29],[0,-.25],[0,.25],[.023,.29],[.066,.293],
    [.088,.25],[.27,.25],[.307,.301],[.37,.29],[.399,.229]]
  const section = a => profile.map(([dr,dz]) => {
    const px = x + (radius + dr) * cos(a)
    return [px, y + (radius + dr) * sin(a), wallZ(px) + dz]
  })
  for (let i = 0; i < 36; i++) {
    const a = section(tau * i / 36 + .0014)
    const b = section(tau * (i + 1) / 36 - .0014)
    const c = rgb(0x686367).multiplyScalar(.74 + .29 * rng())
    for (let j = 1; j < profile.length; j++) {
      const shade = profile[j][0] < .045 ? .64 : 1
      stones.face([a[j-1],a[j],b[j],b[j-1]], c.clone().multiplyScalar(shade), .13, .23)
    }
  }
}

function lantern({roof, wick, timber, lamps}) {
  const x = lampX, y = lampY, z = wallZ(x) + .602
  const brass = rgb(0x916334)
  const frame = rgb(0x3c2519)
  const pt = (i, r, h) => vec(x + sin(i * tau / 6) * r * 1.09, y + h * 1.16, z + cos(i * tau / 6) * r * 1.09)
  const stem = (h, depth) => vec(x,y+h,z-depth)
  function join(a,b,r,c) { timber.tube([a,b],[r,r],c,6) }
  join(stem(.51,.378),stem(.51,-.094),.021,frame)
  join(stem(.24,.378),stem(.51,.079),.016,frame)
  join(stem(.51,0),stem(.382,0),.011,brass)
  function shell(batch, profile, c) {
    for (let j = 1; j < profile.length; j++) {
      for (let i = 0; i < 6; i++) {
        const corners = [pt(i,...profile[j-1]),pt(i+1,...profile[j-1]),pt(i+1,...profile[j]),pt(i,...profile[j])]
        batch.face(corners.map(q => q.toArray()), c, .23,.52)
      }
    }
  }
  shell(wick,[[.228,-.265],[.246,.244]],rgb(0xffcd86))
  shell(roof,[[.29,.234],[.321,.263],[.18,.292],[.061,.37],[.015,.393]],frame)
  shell(timber,[[.026,-.387],[.111,-.332],[.282,-.291],[.271,-.246]],frame)
  for (let i = 0; i < 6; i++) {
    join(pt(i,.239,-.28),pt(i,.256,.26),.016,frame)
    join(pt(i,.32,.267),pt(i,.061,.375),.01,brass)
    for (const h of [-.204,.183]) {
      const r = h < 0 ? .241 : .26
      join(pt(i,r,h),pt(i+1,r,h),.008,brass)
      join(pt(i,r,h),pt(i+.34,r*.9,h+Math.sign(h)*.049),.008,frame)
    }
  }
  timber.tube([stem(-.419,0),stem(-.481,0),stem(-.542,0),stem(-.66,0)],
    [.023,.047,.017,.036],rgb(0x8a3521),8)
  lamps.push([x,y,z])
}

export function lakeWall(art) {
  gardenWall(art,12.39,15.69,4.63)
  gardenWall(art,15.69,21.52,5.95)
  moonDoor(art)
  lantern(art)
}
