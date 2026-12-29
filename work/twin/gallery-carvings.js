import shapes from './gallery-carvings.json' with {type:'json'}
import {rgb,tau} from './sculpt.js'
import {roundProfile} from './gallery-detail.js'

// Original cloud bracket and lantern foot by 李丰一 (elidlicom), made in
// Triverse AI, CC BY 4.0. Decimated, fitted and painted for the lower gallery.
// Keep this local batch small enough to resolve the chased rims in the
// combined mountain map, where a 16-bit world step is several millimetres.
function carving(frame,shape,side=1) {
  const batch = frame.art.carvings
  const first = batch.positions.length/3
  // Local XYZ in hundredths of a millimetre, sRGB and a metal mask.
  for (const [x,y,z,color,metal] of shape.vertices) {
    batch.point(...frame.point(side*x/100000,y/100000,z/100000),rgb(color),metal/255)
  }
  for (const [a,b,c] of shape.faces) {
    if (side < 0) batch.indices.push(first+a,first+c,first+b)
    else batch.indices.push(first+a,first+b,first+c)
  }
}

export function cloudBracket(frame,side) {
  carving(frame,shapes.cloud,side)
}

// Each short fringe hangs under a corner boss. The longer centre cord
// passes through the lotus hub. Recess every third vertex to part the silk.
const silk = rgb(0xce3828), hem = rgb(0x8e1d1b), knot = rgb(0xab241b)
const brass = rgb(0xda9e47), amber = rgb(0x985123), jade = rgb(0x3b796d)

function pendant(frame,radius,length,threads) {
  const batch = frame.art.carvings
  const cord = frame.at(0,-length,0)
  roundProfile(cord,batch,threads,[
    [radius*.87,0,hem,radius*.16],
    [radius,.054*length,silk,radius*.18],
    [radius*.72,.43*length,silk,radius*.16],
    [radius*.54,.59*length,knot,radius*.08],
    [radius*.51,.62*length,hem]
  ],true)
  const start = batch.uv.length
  const facets = 12
  roundProfile(cord,batch,facets,[
    [radius*.61,.58*length,amber],[radius*.66,.61*length,brass],
    [radius*.42,.65*length,amber],[radius*.69,.70*length,jade],
    [radius*.79,.75*length,jade],[radius*.66,.79*length,jade],
    [radius*.42,.82*length,amber],[radius*.78,.86*length,brass],
    [radius*.84,.90*length,brass],[radius*.61,.93*length,amber],
    [radius*.48,length,brass]
  ])
  for (let i=start;i<batch.uv.length;i+=2) {
    const row = Math.floor((i-start)/(2*facets))
    batch.uv[i] = row>=3 && row<=5 ? .06 : .83
  }
}

export function lotusTray(lamp) {
  carving(lamp,shapes.tray)
  pendant(lamp.at(0,-.275,0),.025,.184,36)
  for (let i=0;i<6;i++) {
    const edge = lamp.at(0,0,0,(i+.5)*tau/6).at(0,-.212,.183)
    pendant(edge,.0105,.106,18)
  }
}
