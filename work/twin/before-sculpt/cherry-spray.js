// Three small umbels and one individual flower. Each tile has padding
// for mipmaps, and the stalks meet at the centre of its curved support.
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

function umbel(ctx, rng, count, reach, radius, light) {
  const flowers = []
  const phase = rng()*turn
  for (let i=0;i<count;i++) {
    const a = phase + 2.4*i + .41*rng()
    const d = reach*Math.sqrt(i/count)*(.82+.27*rng())
    const r = radius*(.71+.45*rng())
    const tip = [d*cos(a),d*sin(a)]
    const bud = i>count*.54 && rng()<.32
    stem(ctx,[0,0],tip,2.6,.12*(rng()-.5))
    flowers.push({tip,a,r,bud})
  }
  for (const {tip,a,r,bud} of flowers.reverse()) {
    ctx.save()
    ctx.translate(...tip)
    if (bud) {
      ctx.rotate(a)
      const pink = ctx.createLinearGradient(-r*.65,0,r*.7,0)
      pink.addColorStop(0,'#752038')
      pink.addColorStop(.55,'#c44168')
      pink.addColorStop(1,'#f7a9bc')
      ctx.fillStyle = pink
      ctx.beginPath()
      ctx.ellipse(0,0,r*.62,r*.4,0,0,turn)
      ctx.fill()
    } else {
      bloom(ctx,rng,r,light+7*rng())
    }
    ctx.restore()
  }
}

export function cherrySpray(ctx,rng) {
  ctx.lineCap = 'round'
  const sprays = [[19,85,30,81],[13,78,35,85],[9,76,40,79],[1,0,94,85]]
  for (const [i,spray] of sprays.entries()) {
    ctx.save()
    ctx.translate(i%2?384:128,i<2?128:384)
    umbel(ctx,rng,...spray)
    ctx.restore()
  }
  // Opaque texel reserved for the connecting stems.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0,0,6,6)
}
