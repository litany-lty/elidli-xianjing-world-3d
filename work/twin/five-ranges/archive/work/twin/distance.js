import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {Surface,seed,tau,rgb,vec} from './sculpt.js'
import {openLake} from './lake-ground.js'

// Let the outer lake reach three overlapping shorelines. The east is open
// water, while wooded fingers break up the steeper foothills to the west.
function lakeHills(group){
  const bank=new Surface('islands')
  const pines=new Surface('grove')
  const rng=seed(9851)
  const {sin,cos,max}=Math
  function tree(x,y,z,angle,size,tint,range){
    const width=size*(.77+rng()*.93)
    const base=bank.point(x,y-.57*size,z,tint,range,1)
    for(let k=-2;k<=2;k++){
      const s=width*k*.5
      const top=y+size*(.523-.089*k*k)*(.58+.66*rng())
      const i=bank.point(x+cos(angle)*s,top,z+sin(angle)*s,tint,range,1)
      if(k>-2)bank.indices.push(base,i-1,i)
    }
  }

  // Heights in metres along the three skylines, in clockwise bearings
  // from north. Keep a still inlet behind the pass. Let a single distant
  // peak emerge beyond the shoulders of a lower wooded ridge at a time.
  const summits=[
    [[0,3],[9,13],[20,3],[24,.9],[36,13],[54,5],[89,1.5],[104,4],[132,11],
     [142,3],[169,12],[178,3],[195,6],[203,15],[224,2],[251,10],[264,4],
     [285,13],[304,3],[314,9],[327,7],[335,2],[346,12],[360,3]],
    [[0,12],[6,8],[14,18],[21,12],[34,27],[43,16],[56,28],
     [71,9],[94,4],[119,20],[127,13],[145,29],[157,19],[175,6],
     [186,18],[198,10],[219,28],[244,8],[260,20],[271,7],[286,15],
     [296,26],[316,12],[326,23],[334,17],[339,12],[347,19],[354,9],[360,12]],
    [[0,20],[7,24],[16,14],[23,28],[27,32],[29,41],[33,23],[39,29],[43,49],[51,42],[61,23],
     [84,13],[106,29],[119,15],[137,38],[154,22],[162,49],[169,33],[178,18],
     [184,13],[195,41],[203,24],[214,31],[219,56],[229,41],[251,23],[266,36],
     [278,19],[287,42],[298,24],[310,49],[315,24],[319,33],[324,19],
     [329,35],[331,31],[334,39],[335.8,50],[337,43],[338,44],[341,29],[345,16],[349,22],[357,13],[360,20]]
  ]
  function skyline(layer,degrees){
    const knots=summits[layer]
    const i=knots.findIndex(([a])=>a>degrees)
    const [lo,foot]=knots[i-1],[hi,peak]=knots[i]
    const u=(degrees-lo)/(hi-lo)
    const eased=u*u*(3-2*u)
    const t=eased+(.13+.19*layer)*(u-eased)
    return foot+(peak-foot)*t
  }

  function ridge(layer,span,colour,steps){
    const base=rgb(colour)
    const rock=new SimplexNoise({random:seed(3203+741*layer)})
    const rows=[6,9,12][layer]
    const first=bank.positions.length/3
    let previous
    for(let i=0;i<steps;i++){
      const a=tau*i/steps
      const sx=sin(a),sz=-cos(a)
      // Sample around a circle to keep the seam closed. Both the scale
      // and direction of erosion change along and down the watershed.
      const field=(freq,shift=0)=>rock.noise(sx*freq+shift,sz*freq-.53*shift)
      const bend=field(2.41)
      const fold=field(8.9,.34*bend)
      const spur=field(21.7,.24*fold)
      const flake=field(46.1,.32*spur)
      const tooth=field(113.31,.17*flake)
      const top=skyline(layer,360*i/steps)
      const rockiness=.34+.014*top+.18*layer
      const relief=2.27*fold+1.32*spur+.58*flake+.31*tooth
      const height=max(.71,top+rockiness*relief)
      const range=span-48+18*bend+10*field(4.98)+2.6*fold
      const depth=39+.83*height+8*field(3.1,2.6)
      const sweep=.056*sin(3*a+layer)+.034*cos(5*a-.6*layer)+.023*sin(11*a)
      const stride=bank.positions.length/3
      for(let j=0;j<rows;j++){
        const t=j/(rows-2)
        const back=j===rows-1
        const up=back?0:t**(layer===0?.81:1.29)
        const slope=1-t
        const stream=field(9.31,(.51+.23*fold)*slope)
        const gully=field(28.2,.16*stream+.83*slope)
        const channel=Math.abs(stream)+.43*Math.abs(gully)
        const ledge=field(68.3,2.01*slope+.12*stream)
        const r=back?range+32:range-slope*depth+rockiness*(6.2*(channel-.61)+1.21*ledge)
        // Offset drainage fans from their peaks. Gullies run diagonally
        // down the face, widening into long spurs in the mist.
        const bearing=back?a:a+sweep*slope*(.26+.42*layer)
        const x=openLake.x+sin(bearing)*(openLake.width+r)
        const z=openLake.z-cos(bearing)*(openLake.depth+r)
        const cut=(.62-channel)*.62+.047*ledge+.22*fold
        const y=height*up*(1+cut*slope)-.78
        const tone=.83+.17*up+.14*fold+.19*stream+.07*gully
        const tint=base.clone().multiplyScalar(tone)
        const v=bank.point(x,y,z,tint,layer+1,up)
        if(i && j)bank.quad(previous+j-1,previous+j,v,v-1)
      }
      previous=stride
      if(layer===2 || height<2.5 || field(11.4)+.71*spur+.84*rng()<.32)continue
      const peak=3*(stride+rows-2)
      const pos=bank.positions
      tree(pos[peak],pos[peak+1],pos[peak+2],a,.32+.89*rng(),base.clone().multiplyScalar(.62+.48*rng()),layer+1)
    }
    for(let j=1;j<rows;j++)bank.quad(previous+j-1,previous+j,first+j,first+j-1)
  }

  ridge(0,146,0x243e49,1040)
  ridge(1,199,0x354e61,1260)
  ridge(2,258,0x526984,1640)

  // Low, irregular islets provide parallax between the playable shore and
  // the mountains. Store them in the same opaque batch as the foothills.
  function islet(cx,cz,length,depth,rise,angle){
    const ca=cos(angle),sa=sin(angle),tint=rgb(0x344b50)
    const first=bank.positions.length/3
    const steps=Math.round(length*3.1)
    const phase=tau*rng()
    for(let i=0;i<=steps;i++){
      const u=i/steps
      const along=length*(2*u-1)
      const cap=sin(Math.PI*u)**.63
      const spur=sin(u*14+phase)+.4*cos(29*u-phase)
      const mass=cap*(.65+.21*spur+.17*sin(8*u))+.03*rng()
      const x=cx+ca*along,z=cz+sa*along
      const width=depth*cap*(.89+.21*spur)
      for(let k=-3;k<=3;k++){
        const cross=width*(k/3+.14*sin(9*u))*(.93+.14*rng())
        const y=rise*mass*(1-.108*k*k)*(.86+.19*rng())-.46
        const tone=tint.clone().multiplyScalar(.58+.6*rng()+.09*k)
        const v=bank.point(x-sa*cross,y,z+ca*cross,tone)
        if(i && k>-3)bank.quad(v-8,v-7,v,v-1)
      }
    }
    for(let i=1;i<steps;i++){
      const index=3*(first+i*7+3)
      const [x,y,z]=bank.positions.slice(index,index+3)
      if(y<.24 || rng()<.23)continue
      const h=(1.15+rng()*2.84)*(.92+.34*cos(.46*i))
      const stem=vec(x,y+.16*h,z)
      const hue=rgb(0x9eafb7).multiplyScalar(.57+.46*rng())
      pines.card(stem,h*1.41,h,Math.atan2(-x,-z-48),.06,.19*rng()-.095,hue)
    }
  }
  islet(-195,-115,35,10,8.6,1.12)
  islet(-172,-157,16,4,4,.86)
  islet(136,-232,32,8,9,.32)
  islet(170,-215,14,4,3.6,.17)
  islet(210,78,23,8,5.7,-1.14)
  islet(-53,157,37,9,9,.31)
  bank.mesh(group)
  pines.mesh(group)
}

// Layered, wooded islands on the lake and long eroded ridges on the horizon.
// Built with the map so a crossing never has to synthesise terrain on the GPU.
export function horizons(group,lake){
  if(lake)return lakeHills(group)
  const beach=new Surface('islands')
  const rng=seed(18231)
  const {cos,sin,abs,pow,max}=Math
  const samples=3280
  for(let j=0;j<3;j++){
    const span=[143,198,261][j]
    const phase=5.1*j
    const base=rgb([0x886f74,0xa38a8a,0xc89d8e][j])
    for(let i=0;i<=samples;i++){
      const a=tau*i/samples
      const mass=.44+.26*sin(a*13+phase)+.238*cos(a*7-phase)+.105*cos(a*22+phase)+.076*sin(a*51+phase)
      const rough=.019*sin(a*97+phase)+.01*cos(a*173-phase)+.015*sin(a*341+phase)+.028*rng()
      const hill=1+pow(abs(mass),.86)*.79+rough*3.
      const top=9.5+span*(.035*hill-.085+.006*j)
      const depth=span*(.92+mass*.07+.13*cos(a*6-phase))
      // Give neighbouring samples the same sun-facing shoulder. Independent
      // random tints here used to stretch from each crest to the cloud floor.
      const shoulder=.085+.048*sin(a*37+phase)+.027*cos(a*79-phase)
      for(let v=0;v<3;v++){
        const r=depth+(v-1)*span*.18
        const d=v===1?top:-16
        const tint=base.clone().multiplyScalar((v===1?.89:.62)+shoulder+.012*(rng()-.5)+.11*mass)
        const n=beach.point(sin(a)*r,d,-cos(a)*r,tint,a,d)
        if(v && i)beach.quad(n-4,n-3,n,n-1)
      }
    }
  }
  beach.mesh(group)
}
