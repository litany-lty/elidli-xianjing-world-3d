import {rgb,tau} from './sculpt.js'
import {galleryColumn,lintelPaint,roundProfile} from './gallery-detail.js'
import {casting} from './fittings.js'

const {cos,sin,tan,PI} = Math
const sides = [-1,1]
const cinnabar = rgb(0xb73321), lacquer = rgb(0x9c2d1d), red = rgb(0x822515)
const cedar = rgb(0x6e3222), shadow = rgb(0x371d19), umber = rgb(0x48261e)
const jade = rgb(0x39736a), green = rgb(0x255149), blue = rgb(0x153437)
const gilt = rgb(0xe4b663), brass = rgb(0xc2924d), bronze = rgb(0x81542f)
const post = 5.33, span = post*tan(PI/8)
const cap = casting(.17,.234,.046,.021)
const threshold = casting(1.88,.126,.478,.024)

// A section swept from post to post. The cut ends sit inside the uprights.
// Duplicate a station at a hard arris only when its dye or grain changes.
function moulding(frame,x,y,z,width,profile) {
  const {timber} = frame.art
  let first = true
  for (const [h,d,color] of profile) {
    const k = timber.point(...frame.point(x-.5*width,y+h,z+d),color)
    timber.point(...frame.point(x+.5*width,y+h,z+d),color)
    if (!first) timber.quad(k-2,k-1,k+1,k)
    first = false
  }
}

// The dovetailed shoulder is cut from one block. Its curved lower edge
// drops back to the neck, with a narrow return of gold leaf on the bevel.
function shoulder(frame,reach) {
  const {timber} = frame.art
  for (const sign of sides) {
    const edge = [[.089,-.324],[.159,-.324],[.177,-.246],[.227,-.151],
      [.319,-.094],[.407,-.082],[.437,-.031]]
    for (const [i,[u,h]] of edge.entries()) {
      const x = sign*u*reach
      const p = timber.point(...frame.point(x,h,-.134),blue)
      timber.point(...frame.point(x,h,.14),bronze)
      timber.point(...frame.point(x,h+.022,.155),brass)
      timber.point(...frame.point(x,h+.038,.152),green)
      timber.point(...frame.point(x,.033,.152),jade)
      timber.point(...frame.point(x,.033,-.134),blue)
      if (!i) continue
      for (let k = p; k < p+5; k++) {
        if (sign>0) timber.quad(k-6,k,k+1,k-5)
        else timber.quad(k-5,k+1,k,k-6)
      }
    }
  }
}

// Stack a spreading arm, two bearing blocks and a cantilever under the
// diagonal hip rafter. The outer block supports the underside of the purlin.
function corbel(frame,fine) {
  const {timber} = frame.art
  frame.box(timber,0,.12,.072,.468,.264,.485,umber)
  frame.box(timber,0,.282,.116,1.306,.146,.277,red)
  frame.box(timber,0,.436,.397,.243,.212,1.32,green)
  frame.box(timber,0,.435,1.063,.196,.151,.026,red)
  if (fine) {
    for (const sign of sides) {
      frame.box(timber,.508*sign,.44,.126,.21,.187,.295,jade)
      frame.rod(timber,[[0,.07,.159],[sign*.436,.17,.186],[sign*.65,.302,.186]],
        [.092,.067,.057],lacquer,5)
    }
    frame.box(timber,0,.584,.25,1.88,.128,.323,cinnabar)
    frame.box(timber,0,.326,.955,.269,.056,.261,brass)
  }
  frame.rod(timber,[[0,.496,0],[0,.74,.851],[0,1.042,1.421]],.139,red,5)
}

// Each floor has its own construction scale. Keep the column positions
// and the centre line of the lintel coincident as the octagons recede.
export function arcade(frame,height,tier) {
  const {timber,stones} = frame.art
  const fine = tier < 2
  const head = height-.735
  const lintel = frame.at(0,head,post)
  const length = 2*span
  lintel.box(timber,0,.228,0,length,.433,.303,cedar)
  moulding(lintel,0,0,0,length,[
    [.023,-.18,shadow],[-.032,-.148,umber],[-.032,.142,green],[-.013,.176,brass],
    [.011,.179,brass],[.034,.178,jade],[.069,.145,blue]
  ])
  if (tier<3) {
    lintel.box(timber,0,.24,.156,span-.239,.257,.041,green)
    lintelPaint(lintel.at(0,.24,.183),timber,span-.31,.242)
  }
  for (const offset of [-span,-.5*span,.5*span]) {
    const corner = offset===-span
    const column = frame.at(offset,0,post,corner ? -PI/8 : 0)
    const color = corner ? cinnabar : lacquer
    const r = corner ? .151 : .131
    if (!tier) {
      galleryColumn(column,head+.013,r,color,{stone:stones,shaft:timber,brass,base:.203,seat:.24})
    } else if (fine) {
      roundProfile(column,timber,14,[
        [r*1.12,0,umber],[r*1.12,.103,brass],[r,.138,brass],[r,.17,color],
        [r*1.04,height*.38,color],[r*.92,head-.211,color],[r*.99,head-.179,brass],
        [r*1.03,head-.145,brass],[r*1.09,head,green]
      ])
    } else {
      roundProfile(column,timber,8,[
        [r*1.11,0,brass],[r*1.07,.121,brass],[r,.142,color],
        [r*1.04,height*.38,color],[r*.917,head-.147,color],[r*1.03,head,green]
      ])
    }
    if (fine) shoulder(column.at(0,head-.012,0),corner ? 1.13 : .91)
    if (corner) corbel(column.at(0,head,0),fine)
    else {
      const sign = Math.sign(offset)
      column.rod(timber,[[0,head+.281,0],[sign*.174,height-.153,.697],[sign*.265,height-.064,1.09]],
        [.132,.129,.082],red,4)
    }
  }
}

function capPost(frame,tier) {
  const {timber} = frame.art
  frame.box(timber,0,.497,0,.147,.994,.147,lacquer)
  if (tier>1) {
    roundProfile(frame,timber,6,[
      [.107,.953,brass],[.113,1.007,brass],[.097,1.034,green],
      [.081,1.117,jade],[.011,1.161,gilt]
    ])
    return
  }
  roundProfile(frame,timber,8,[
    [.103,.943,umber],[.118,.968,brass],[.118,.998,brass],[.087,1.015,bronze],
    [.087,1.036,green],[.108,1.061,jade],[.089,1.109,jade],[.051,1.144,brass],[.008,1.168,gilt]
  ])
}

export function balustrade(frame,gate,tier) {
  const {timber} = frame.art
  const half = gate ? .691 : 5.73*tan(PI/8)
  const rails = gate ? [-1.678,1.678] : [0]
  for (const center of rails) {
    const rail = frame.at(center,0,5.73)
    moulding(rail,0,.842,0,half*2,[[-.065,-.04,red],[-.054,.047,red],
      [.013,.077,cinnabar],[.061,.049,cinnabar],[.074,0,red],[.052,-.06,cedar],[-.065,-.04,red]])
    rail.box(timber,0,.172,0,half*2,.109,.118,cedar)
    capPost(rail.at(-half,0,0),tier)
    if (center<0) capPost(rail.at(half,0,0),tier)
    const count = gate ? 2 : 6
    for (let k = 1; k < count; k++) {
      const dx = half*(k*2/count-1)
      rail.box(timber,dx,.404,0,.071,.814,.076,lacquer)
    }
    if (tier>2 || gate) continue
    // Crossed struts at the centre of each bay, framed by the two side
    // uprights. Retain generous open space over the illuminated sills.
    const step = 2*half/count
    for (const sign of sides) {
      const a = sign*step
      rail.rod(timber,[[0,.226,0],[.487*a,.499,0],[0,.781,0]],.039,cinnabar,4)
      rail.rod(timber,[[a,.226,0],[.513*a,.499,0],[a,.781,0]],.039,cinnabar,4)
      roundStud(rail,.5*a,.499,.033,.067)
    }
  }
}

export function casement(frame,height,tier) {
  const {timber} = frame.art
  const rail = frame.at(0,0,4.793)
  const low = .193*height, top = .767*height
  moulding(rail,0,low,0,2.681,[
    [-.16,-.123,shadow],[-.123,.003,cedar],[-.064,.046,red],
    [-.046,.073,brass],[-.014,.068,cedar],[.007,-.079,umber]
  ])
  moulding(rail,0,top,0,2.681,[
    [-.014,-.09,shadow],[-.005,.022,umber],[.034,.036,red],[.09,.025,cedar],[.108,-.119,shadow]
  ])
  for (const sign of sides) {
    rail.box(timber,sign*1.308,.48*height,-.053,.093,top-low+.142,.143,red)
    rail.box(timber,sign*.445,.48*height,-.064,.074,top-low,.153,cedar)
  }
  rail.box(timber,0,height*.64,-.023,2.664,.102,.104,cedar)
  if (tier<3) {
    rail.box(timber,0,height*.306,-.023,2.587,.053,.104,cedar)
    for (const dx of [-.89,0,.89]) {
      roundStud(rail,dx,height*.64,.034,.048)
    }
  }
}

function roundStud(frame,x,y,z,r) {
  const {timber} = frame.art
  const start = timber.point(...frame.point(x,y,z+.022),brass)
  for (let i=0;i<8;i++) {
    const angle = i*tau/8
    timber.point(...frame.point(x+r*cos(angle),y+r*sin(angle),z),brass)
    timber.indices.push(start,start+1+i,start+1+(i+1)%8)
  }
}

// Faceted mitres around a recessed lacquer panel. Each successive bevel
// stands proud of the door, so the narrow trim catches the moving sky.
function panel(frame,width,height) {
  const {timber} = frame.art
  const start = timber.positions.length/3
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]]
  const edges = [[0,.043,shadow],[.021,.089,cedar],[.033,.092,red],
    [.048,.073,brass],[.054,.071,bronze],[.069,.053,red]]
  for (const [inset,depth,tint] of edges) {
    const base = timber.positions.length/3
    for (const [index,[dx,dy]] of corners.entries()) {
      const x = dx*(width*.5-inset), y = dy*(height*.5-inset)
      const a = base+index, b = base+(index+1)%4
      timber.point(...frame.point(x,y,depth),tint)
      if (base>start) timber.quad(a-4,b-4,b,a)
    }
  }
}

function knocker(frame) {
  const {timber} = frame.art
  cap(frame,timber,0,0,0,brass)
  frame.box(timber,0,0,.022,.137,.203,.012,bronze)
  for (const x of [-.052,.052]) {
    for (const y of [-.083,.083]) roundStud(frame,x,y,.03,.011)
  }
  frame.rod(timber,[[0,.048,.013],[0,.048,.081],[0,.048,.112]],
    [.049,.053,.022],brass,12)
  roundStud(frame,0,.048,.106,.023)
  const start = timber.positions.length/3
  const segments = 24, steps = 8
  for (let i=0;i<segments;i++) {
    const a = i*tau/segments
    for (let j=0;j<steps;j++) {
      const b = j*tau/steps
      const radius = .088+.016*cos(b)
      const y = radius*cos(a)-.039
      timber.point(...frame.point(radius*sin(a),y,.076+.015*sin(b)-.153*y),j===5 ? bronze : brass)
      const p = start+i*steps, q = start+((i+1)%segments)*steps, k = (j+1)%steps
      timber.quad(p+j,p+k,q+k,q+j)
    }
  }
}

export function towerDoors(front) {
  const {timber} = front.art
  threshold(front,timber,0,.052,.096,cedar)
  for (const side of sides) {
    const leaf = front.at(.397*side,0,0)
    leaf.box(timber,0,1.237,0,.785,2.464,.096,red)
    for (const edge of sides) {
      leaf.box(timber,.348*edge,1.237,.066,.082,2.464,.053,cedar)
    }
    for (const y of [.11,.72,1.96,2.37]) {
      leaf.box(timber,0,y,.069,.619,.112,.052,cedar)
      if (y>.2) for (const x of [-.24,.24]) roundStud(leaf,x,y,.097,.023)
    }
    panel(leaf.at(0,.417,0),.615,.514)
    panel(leaf.at(0,2.165,0),.615,.298)
    leaf.box(timber,0,1.35,.05,.586,1.062,.023,shadow)
    for (let i = -2; i <= 2; i++) {
      leaf.box(timber,.115*i,1.35,.072,.028,1.062,.031,cinnabar)
    }
    for (const y of [.976,1.716]) leaf.box(timber,0,y,.084,.597,.037,.027,brass)
    for (const y of [.799,1.896]) leaf.box(timber,0,y,.084,.618,.048,.049,red)
    knocker(leaf.at(-.211*side,1.301,.116))
  }
}
