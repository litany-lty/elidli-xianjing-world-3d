import {Frame, pleasureBoat, skiff} from './west-architecture.js'
import {rgb, seed, tau, vec} from './sculpt.js'

const {sin, cos} = Math
const cedar = rgb(0x543123)
const hemp = rgb(0x9a7246)
const straw = rgb(0x86613f)
const ink = rgb(0x22232c)
const silk = rgb(0x3b424d)
const frost = rgb(0xeff4fb)

function mooring(art) {
  const {timber, snow} = art
  const yaw = 2.985
  const x = 6.78, z = 5.92, size = .677
  pleasureBoat(art,x,0,z,size,yaw)
  const boat = new Frame(art,x,0,z,size,yaw)
  const peg = vec(11.51,.52,7.06)
  timber.tube([vec(peg.x,-.46,peg.z),peg,vec(peg.x,.98,peg.z)],[.085,.106,.101],cedar,9)
  snow.tube([vec(peg.x,.948,peg.z),vec(peg.x,1.031,peg.z),vec(peg.x,1.069,peg.z)],
    [.109,.092,.004],frost,9)
  const eye = vec(...boat.point(-4.86,.797,0))
  const sag = eye.clone().lerp(peg,.46)
  sag.y -= .24
  timber.tube([eye,sag,peg],[.021,.02,.021],hemp,6)
  const coil = []
  for (let k=0;k<=32;k++) {
    const a = k*tau/11
    coil.push(vec(peg.x+.118*cos(a),peg.y+.0032*k,peg.z+.118*sin(a)))
  }
  timber.tube(coil,coil.map(()=>.019),hemp,4)
}

// A seated silhouette in a woven rain cape. The straw is cut into two
// independent skirts. Snow rests on the shoulders and the split bamboo hat.
function angler(art, boat) {
  const {timber,snow} = art
  const rng = seed(27051)
  const seat = boat.at(1.065,.48,0,-.21)
  function form(surface, rows, colour, sides=18) {
    for (let k=0;k<rows.length;k++) {
      const [x,y,rx,rz,tilt=0] = rows[k]
      for (let i=0;i<sides;i++) {
        const a = i*tau/sides
        const dx = rx*cos(a)
        const point = seat.point(x+dx,y+tilt*dx,rz*sin(a))
        const tint = colour.clone().multiplyScalar(.82+.26*rng())
        const j = surface.point(...point,tint)
        const next = j+1-(i===sides-1 ? sides : 0)
        if (k) surface.quad(j-sides,j,next,next-sides)
      }
    }
  }
  for (const side of [-1,1]) {
    seat.rod(timber,[[.04,.097,side*.123],[.386,.286,side*.117],[.518,-.081,side*.14]],
      [.125,.108,.064],silk,8)
    seat.rod(timber,[[.477,-.077,side*.14],[.67,-.082,side*.137]],[.073,.052],ink,8)
  }
  form(timber,[[-.07,-.038,.229,.299],[-.064,.188,.252,.282],[.021,.581,.211,.317],
    [.126,.734,.136,.175],[.146,.758,.052,.1]],silk)
  form(timber,[[.138,.691,.129,.114],[.164,.825,.143,.135],[.135,.986,.14,.142],
    [.112,1.061,.021,.022]],rgb(0x69402e))
  form(timber,[[.243,.824,.063,.099],[.281,.742,.052,.063],[.313,.63,.012,.016]],rgb(0x777270))
  for (const side of [-1,1]) {
    const hand = side===1 ? [.522,.504,.068] : [.64,.556,.089]
    seat.rod(timber,[[0,.605,side*.231],[.172,.371,side*.266],hand],[.116,.107,.072],silk,8)
    seat.rod(timber,[hand,[hand[0]+.072,hand[1]+.024,.074]],[.044,.036],hemp,7)
  }

  function fringe(top, bottom, count) {
    form(timber,[bottom,top],straw,24)
    for (let i=0;i<count;i++) {
      const a = tau*(i+rng()*.48)/count
      const [x,y,r,w] = top
      const [bx,by,br,bw] = bottom
      const point = u => seat.point(bx+br*cos(a+u),by-.076*rng(),bw*sin(a+u))
      const base = timber.point(...seat.point(x+r*cos(a),y,w*sin(a)),straw)
      const hue = hemp.clone().multiplyScalar(.29+.97*rng())
      timber.point(...point(.056),hue)
      timber.point(...point(-.048),hue)
      timber.indices.push(base,base+1,base+2)
    }
  }
  fringe([-.02,.568,.224,.289],[-.095,.005,.344,.357],72)
  fringe([.096,.783,.157,.149],[-.016,.483,.298,.389],64)
  form(snow,[[.031,.694,.203,.223],[.054,.744,.19,.199],[.086,.774,.139,.148]],frost)
  const brim = [.135,.927,.407,.39,-.211]
  form(timber,[[.136,.915,.39,.38,-.211],brim,[.12,1.143,.084,.08],[.12,1.18,.008,.008]],hemp,30)
  form(snow,[[.134,.974,.312,.306,-.21],[.119,1.17,.106,.101],[.115,1.196,.004,.004]],frost,30)

  // The cane bends down to a nearly vertical silk line beyond the bow.
  const cane = [[.238,.394,.054],[.66,.576,.08],[1.39,.9,.13],[2.4,1.192,.203],
    [3.11,1.318,.254],[3.84,1.314,.301],[4.42,1.167,.342]]
  seat.rod(timber,cane,[.022,.025,.021,.018,.014,.011,.007],cedar,6)
  seat.rod(timber,[cane.at(-1),[4.437,.521,.354],[4.419,-.498,.355]],.0038,ink,3)
  seat.rod(timber,[[4.419,-.49,.355],[4.42,-.385,.355]],[.017,.008],rgb(0xb93621))
}

export function snowBoats(art) {
  mooring(art)
  const boat = new Frame(art,-34.72,0,-71.4,1.33,1.923)
  skiff(art,...boat.point(0,0,0),boat.scale,boat.yaw)
  angler(art,boat)
}
