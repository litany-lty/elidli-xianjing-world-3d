// Three small umbels and one individual flower. Each tile has padding
// for mipmaps, and the stalks meet at the centre of its curved support.
const {cos, sin, PI} = Math
const turn = PI * 2

function stem(ctx, from, to, width, bend) {
  const [x,y] = from
  const [u,v] = to
  ctx.strokeStyle = width > 2 ? '#563e34' : '#81534b'
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.quadraticCurveTo((x+u)*.5-(v-y)*bend,(y+v)*.5+(u-x)*bend,u,v)
  ctx.stroke()
}

function bloom(ctx, rng, radius, light) {
  ctx.rotate(turn*rng())
  ctx.scale(radius,radius*(.39+.59*rng()))
  for (let j = 0; j < 5; j++) {
    ctx.rotate(turn / 5 + .105*(rng()-.5))
    ctx.save()
    ctx.scale(.82+.2*rng(),.81+.25*rng())
    const tint = ctx.createLinearGradient(-.26,.02,.12,1)
    tint.addColorStop(0,'#89564a')
    tint.addColorStop(.32,'hsl(351,40%,'+(light-12)+'%)')
    tint.addColorStop(.8,'hsl(352,60%,'+(light+5*rng())+'%)')
    tint.addColorStop(1,'#fff7ee')
    ctx.fillStyle = tint
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.bezierCurveTo(-.72,.42,-.48,1.2,-.08,.99)
    ctx.lineTo(0,.89)
    ctx.bezierCurveTo(.22,1.18,.58,.87,.43,.46)
    ctx.quadraticCurveTo(.38,.26,0,0)
    ctx.fill()
    ctx.lineWidth=.017
    ctx.strokeStyle='rgba(141,81,68,.27)'
    for(let k=-1;k<=1;k++) {
      ctx.beginPath()
      ctx.moveTo(0,.08)
      ctx.quadraticCurveTo(.066*k,.45,.21*k,.8)
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.fillStyle = '#c68c47'
  ctx.strokeStyle='#8d5d37'
  ctx.lineWidth=.018
  for (let j = 0; j < 7; j++) {
    ctx.rotate(2.4)
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.lineTo(.08+j*.036,0)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(.08+j*.036,0,.039,0,turn)
    ctx.fill()
  }
}

function umbel(ctx, rng, count, reach, radius, light) {
  const flowers = []
  const phase = rng()*turn
  for (let i=0;i<count;i++) {
    const a = phase + 2.4*i + .41*rng()
    const d = reach*Math.sqrt(i/count)*(.84+.21*rng())
    const r = radius*(.68+.48*rng())
    const tip = [d*cos(a),d*(.74*sin(a)+.24)]
    const bud = i>count*.31 && rng()<.45
    stem(ctx,[0,0],tip,2.8,.23*(rng()-.5))
    flowers.push({tip,a,r,bud})
  }
  for (const {tip,a,r,bud} of flowers.reverse()) {
    ctx.save()
    ctx.translate(...tip)
    if (bud) {
      ctx.rotate(a)
      const pink = ctx.createLinearGradient(-r*.65,0,r*.7,0)
      pink.addColorStop(0,'#57392c')
      pink.addColorStop(.55,'#a56468')
      pink.addColorStop(1,'#f4bdbd')
      ctx.fillStyle = pink
      ctx.beginPath()
      ctx.ellipse(0,0,r*.64,r*.32,0,0,turn)
      ctx.fill()
    } else {
      bloom(ctx,rng,r,light+7*rng())
    }
    ctx.restore()
  }
}

export function cherrySpray(ctx,rng) {
  ctx.lineCap = 'round'
  const sprays = [[16,91,26,82],[10,86,29,84],[7,83,32,80],[1,0,94,83]]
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
