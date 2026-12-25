// Draw the distant sprays once in the atlas studio. The point at the centre
// of this tile is also the attachment of the card to its three-dimensional twig.
const {cos, sin, PI} = Math
const turn = PI * 2

function stem(ctx, from, to, width, bend) {
  const [x,y] = from
  const [u,v] = to
  ctx.strokeStyle = width > 2 ? '#583435' : '#973f51'
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.quadraticCurveTo((x+u)*.5-(v-y)*bend,(y+v)*.5+(u-x)*bend,u,v)
  ctx.stroke()
}

function bloom(ctx, rng, radius, light) {
  ctx.rotate(turn*rng())
  ctx.scale(radius,radius*(.47+.55*rng()))
  for (let j = 0; j < 5; j++) {
    ctx.rotate(turn / 5)
    const tint = ctx.createLinearGradient(0,0,.21,1)
    tint.addColorStop(0,'#bf4262')
    tint.addColorStop(.32,'hsl(346,57%,'+(light-8)+'%)')
    tint.addColorStop(.8,'hsl(348,69%,'+(light+4*rng())+'%)')
    tint.addColorStop(1,'#fff6f8')
    ctx.fillStyle = tint
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.bezierCurveTo(-.72,.42,-.48,1.2,-.08,.99)
    ctx.lineTo(0,.89)
    ctx.bezierCurveTo(.22,1.18,.58,.87,.43,.46)
    ctx.quadraticCurveTo(.38,.26,0,0)
    ctx.fill()
  }
  ctx.fillStyle = '#ffdc93'
  for (let j = 0; j < 7; j++) {
    ctx.rotate(2.4)
    ctx.beginPath()
    ctx.arc(.08+j*.036,0,.051,0,turn)
    ctx.fill()
  }
}

function cluster(ctx, rng, origin, radius, light) {
  const flowers = []
  const count = 9 + Math.floor(rng()*5)
  const phase = rng()*turn
  for (let k = 0; k < count; k++) {
    const a = phase + 2.4*k
    const d = 9 + 41*rng()
    const bud = k > 5 && rng() < .38
    const r = radius*(.67+.51*rng())
    const tip = [origin[0]+cos(a)*d, origin[1]+sin(a)*d]
    if (tip.some(v => v < r+3 || v > 509-r)) continue
    stem(ctx,origin,tip,1.5,.08)
    flowers.push({tip,a,r,bud})
  }
  for (const {tip,a,r,bud} of flowers) {
    ctx.save()
    ctx.translate(...tip)
    if (bud) {
      ctx.rotate(a)
      ctx.fillStyle = rng() < .62 ? '#c95471' : '#ea8da1'
      ctx.beginPath()
      ctx.ellipse(0,0,r*.56,r*.38,0,0,turn)
      ctx.fill()
    } else {
      bloom(ctx,rng,r,light+8*rng())
    }
    ctx.restore()
  }
}

export function cherrySpray(ctx,rng) {
  ctx.lineCap = 'round'
  const sprays = []
  for (let i = 0; i < 6; i++) {
    const a = i * turn / 6 + .42*rng()
    let previous = [256,256]
    const reach = 153 + 45*rng()
    for (let k = 1; k <= 4; k++) {
      const b = a + .28*(rng()-.5)
      const r = reach*k/4
      const joint = [256+r*cos(b),256+r*sin(b)]
      stem(ctx,previous,joint,5.6-.82*k,.2*(rng()-.5))
      previous = joint
      const fork = b + (k%2 ? 1 : -1)*(1.04+.7*rng())
      const length = k === 4 ? 0 : 27+43*rng()
      const origin = [joint[0]+length*cos(fork),joint[1]+length*sin(fork)]
      if (length) stem(ctx,joint,origin,2.7,.12)
      sprays.push({origin,radius:14.5+6.5*rng(),light:82+9*rng()})
    }
  }
  for (const {origin,radius,light} of sprays) cluster(ctx,rng,origin,radius,light)
}
