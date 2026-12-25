import {BufferGeometry} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {rgb, tau} from './sculpt.js'

// Cast each size once. Weld across the UV seams before inserting the
// bevels into a Surface, which computes its own normals after assembly.
export function casting(width,height,depth,radius) {
  const blank = new RoundedBoxGeometry(width,height,depth,1,radius)
  const stock = new BufferGeometry().setAttribute('position',blank.attributes.position)
  const fitted = mergeVertices(stock)
  const points = fitted.attributes.position
  return (frame,batch,x,y,z,color) => {
    const first = batch.positions.length/3
    for (let i=0;i<points.count;i++) {
      batch.point(...frame.point(x+points.getX(i),y+points.getY(i),z+points.getZ(i)),color)
    }
    for (const index of fitted.index.array) batch.indices.push(first+index)
  }
}

const brass = rgb(0xc39045), gold = rgb(0xe4b663), bronze = rgb(0x67482c)
const plate = casting(.129,.203,.047,.019)

// A hinged pull and its pin share the same axis. Close both seams of
// the ring so the moving glint follows it right round to the underside.
export function doorPull(frame) {
  const {plaster} = frame.art
  plate(frame,plaster,0,0,0,brass)
  frame.box(plaster,0,0,.024,.089,.162,.016,bronze)
  frame.rod(plaster,[[0,.042,.019],[0,.042,.066],[0,.042,.079]],
    [.037,.038,.019],gold,8)
  const start = plaster.positions.length/3
  for (let i=0;i<12;i++) {
    const a=tau*i/12
    for (let j=0;j<5;j++) {
      const b=tau*j/5
      const r=.062+.012*Math.cos(b)
      const x=r*Math.sin(a), y=r*Math.cos(a)-.017
      plaster.point(...frame.point(x,y,.057-.1*y+.012*Math.sin(b)),j===3?gold:brass)
      const p=start+5*i, q=start+5*((i+1)%12), k=(j+1)%5
      plaster.quad(p+j,p+k,q+k,q+j)
    }
  }
}
