import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {vec,rgb,rock,seed} from './sculpt.js'

const {sin,cos,abs,min,max}=Math
// Local axes follow the exposed diagonal face of the western peak.
// U runs along the lip, D points out of the rock towards the channel.
function at(u,d,y){
  return vec(-5.93+.8*d-.6*u,y,-190.14+.6*d+.8*u)
}

// The headwall and the hanging sheets share one broken cross-section.
// The largest shelf turns the lower falls out over the plunge pool.
function wall(u,y){
  const step=12.9+.67*sin(.89*u)
  const ledge=.26*Math.tanh((19.8-y-.59*sin(1.68*u))*1.96)
  return 10.67-.138*y+.57*Math.tanh((step-y)*1.07)+.18*sin(2.1*u+.23*y)+ledge
}
function crest(u){
  return 28.32+.26*sin(2.7*u)+.11*sin(6*u)-.32*max(0,abs(u)-1)**2
}

// Signed distance to the fault behind the ice. Continue the wall into
// the peak so its crown and the western flanks share a single surface.
export function headwall(u,d,y){
  const a=abs(u-.31)
  const flank=min(1,max(0,(a-1.64)*.51))
  const rib=.44*sin(2.31*u+.064*y)+.16*sin(4.72*u-.13*y)
  const front=wall(u,y)-.12+flank*rib-.036*max(0,a-2)**3
  const crown=crest(u)-.084*max(0,front-d-.91)**2
  const edge=max(d-front,y-crown)
  const bevel=max(0,.82-abs((d-front)-(y-crown)))
  return max(edge+.25*bevel*bevel/.82,-7-d,a-7.1)
}

// The vertex colour records thickness in metres, trapped air, and the
// fraction of exposed edge. Keep sky and sun visibility in the shared UV.
const optical=(depth,air,rim)=>rgb(0).setRGB(min(1,depth),min(1,air),min(1,rim))

export function frozenFall({icefall,snow,stones}){
  const rng=seed(9630)
  const ice=new SimplexNoise({random:seed(32807)})
  const pearl=rgb(0xe3eff3)
  const pendants=[]

  // The centre stays frozen down to the water. Flanking flows break at
  // the rock benches. Roll the crown and edges into the same bed profile.
  function cascade(center,width,top,foot,thickness,drift,clusters){
    const length=top-foot
    const phase=rng()*8
    const lip=top>27
    const columns=Math.ceil(35*width)+8,rows=Math.ceil(length*3.68)+8
    function profile(f,t){
      const end=foot>0?max(0,(t-.71)/.29):0
      const edge=abs(f)
      const turbulence=ice.noise(f*1.33+phase,t*length*.19)
      const flare=1+.143*sin(t*6.2+phase)+.083*turbulence+.32*t**3-.163*end*end
      const bend=.145*sin(5.1*t+phase)+.054*sin(11.8*t+phase)
      const u=center+drift*t+bend+width*f*flare
      const crown=lip?crest(u)+top-28.32:top+.29*sin(u*3.75+phase)
      const tooth=ice.noise(f*width*4.8,phase)
      const taper=ice.noise(f*width*1.46,phase+.23)
      const hem=foot+(foot>0?.63*tooth+.96*taper+.62*edge*edge:0)
      const y=crown+(hem-crown)*t
      // Follow the stream as it bends. Keep the fluting coherent down
      // its entire length, with small variations where the ice swells.
      const grain=f*width+.043*turbulence+.023*sin(.72*y+phase)
      const rib=ice.noise(grain*2.1+phase,y*.048)
      const vein=ice.noise(grain*6.27,y*.108+phase)
      const bulge=.15*turbulence+.114*rib+.046*vein-.061*abs(tooth)
      const apron=max(0,1-y*.25)
      const roll=(1.02+.23*tooth+.19*vein)*edge**4+.71*end**4
      const d=wall(u,y)+thickness+bulge+.52*apron*apron-roll
      const depth=max(.042,thickness+.14+.18*rib+.12*taper+.09*turbulence-.49*roll)
      const rime=.09+.17*abs(rib)+.12*(vein+.6)+.39*end+.31*apron
      return {u,d,y,depth,rime,rim:edge**4+.38*end}
    }
    for(let j=0;j<=rows;j++){
      // Roundover at the crest. The innermost point lies
      // inside the headwall even at a diagonal viewing angle from above.
      const t=max(0,(j-5)/(rows-5))
      const a=min(1,j/5)*Math.PI/2
      const inset=(thickness+.67)*(1-sin(a))
      const rise=lip?.34*cos(a)-.46*(1-sin(a))**2:.32*cos(a)
      for(let i=0;i<=columns;i++){
        const s=profile(2*i/columns-1,t)
        const p=at(s.u,s.d-inset,s.y+rise-.25*s.rim*(1-t))
        const tint=optical(s.depth*(1-.61*cos(a)),s.rime+.41*cos(a),s.rim+.26*cos(a))
        const k=icefall.point(p.x,p.y,p.z,tint)
        if(i && j)icefall.quad(k-columns-2,k-columns-1,k,k-1)
      }
    }
    for(const [across,down,count,span,drop] of clusters){
      for(let i=0;i<count;i++){
        const v=(i+.15+.7*rng())/count-.5
        const f=across+span*v/width
        const t=down+(.11*abs(v)+.117*rng())/length
        const s=profile(f,t)
        const radius=min(.148,span/count*(.32+.43*rng()))
        const height=drop*(.24+.78*rng()**1.7)*(1-.66*abs(v))
        pendants.push([s,radius,height,.084])
      }
    }
  }

  cascade(-1.51,.71,28.27,12.38,.27,.34,[
    [-.29,.023,7,.54,3.4],[.19,.88,6,.45,2.54]
  ])
  cascade(1.91,.74,27.96,16.54,.31,-.17,[
    [.03,.036,7,.53,2.47],[-.26,.54,4,.31,1.13],[.24,.88,9,.49,3.81]
  ])
  cascade(2.89,.42,23.35,18.87,.16,-.17,[[.02,.77,6,.43,2.08]])
  cascade(-2.17,.39,19.8,15.36,.13,.22,[[.14,.79,4,.33,1.29]])
  cascade(-1.21,1.07,13.18,-.49,.42,-.63,[
    [-.16,.046,8,.68,2.33],[.37,.31,4,.46,1.61]
  ])
  cascade(2.04,1.22,12.76,-.36,.43,.45,[
    [-.16,.18,6,.49,1.44],[.4,.29,7,.61,3.16],[-.49,.36,3,.4,2.33]
  ])
  cascade(3.53,.55,8.71,2.8,.18,.28,[[.12,.81,5,.48,2.27]])
  cascade(.17,1.46,28.39,-.42,.51,.41,[
    [-.52,.016,8,.63,3.86],[.29,.012,9,.84,4.33],[.6,.27,4,.33,2.52],
    [-.46,.497,4,.38,1.86],[.26,.576,7,.69,3.31],[-.16,.679,5,.45,1.92]
  ])
  cascade(.73,.69,15.1,8.77,.76,.14,[[-.17,.69,7,.68,2.26]])

  // Beneath a projecting lip these teeth hang free of the receding
  // stone. Stagger the groups to leave long openings onto the dark wall.
  for(const [u,y,width,h,out] of [
    [1.91,25.9,.63,3.36,.41],[2.31,22.3,.57,2.75,.32],
    [2.86,22.95,.43,2.59,.19],[2.17,20.33,.58,3.68,.32],
    [2.33,17.38,.45,3.24,.05],[2.02,15.57,.36,1.87,.14],
    [-1.59,24.7,.69,2.86,.34],[1.28,19.2,.76,3.7,.69],
    [-.64,19.1,.38,2.23,.66],[1.57,16.8,.55,3.21,.42],
    [-1.46,12.46,.99,3.49,.67],[1.13,12.71,1.36,3.16,.97],
    [2.71,12.65,.73,2.84,.53],[2.93,10.05,.72,3.38,.42],[2.11,7.77,.54,1.79,.57]
  ]){
    const n=Math.ceil(width*8)
    function shelf(f){
      const side=u+f*width
      const top=y+.21*sin(f*6.4+y)+.115*ice.noise(side*3.72,y)
      return {u:side,d:wall(side,top)+out-.17*abs(f),y:top}
    }
    // A single scalloped lip connects a family of teeth to the rock.
    // Fold it back into the slope above and below the dripping edge.
    const profile=[[.33,-1.41],[.24,-.42],[.14,-.084],[.03,.066],
      [-.094,.109],[-.213,.062],[-.392,-.041],[-.72,-.21],[-.93,-.89]]
    const columns=n*4
    for(const [j,[dy,dd]] of profile.entries()){
      for(let i=0;i<=columns;i++){
        const f=1.46*(i/columns-.5)
        const s=shelf(f*(1+.12*dy))
        const tooth=ice.noise(12*s.u,y)
        const reach=dy<0?1+.46*tooth:1
        const d=s.d+dd+.065*tooth-1.62*(f/.73)**8
        const p=at(s.u,d,s.y+dy*reach+.038*ice.noise(6*s.u,3.53*dy))
        const skin=(1-min(1,(f/.73)**4))*max(.03,min(1,1.12+2.1*dd))
        const tint=optical((.31+.13*tooth)*skin,.31+.54*max(0,1-j/5),.26)
        const k=icefall.point(p.x,p.y,p.z,tint)
        if(i && j)icefall.quad(k-columns-2,k-columns-1,k,k-1)
      }
    }
    for(let j=0;j<n;j++){
      const f=(j+.24+.52*rng())/n-.5
      const s=shelf(f)
      s.y-=.051+.124*rng()
      pendants.push([s,.036+.056*rng(),h*(.28+.86*rng()**1.3),.102])
    }
  }

  // Grow short, tapered lobes out of the sheet. Share the seam normals
  // around each finger, so a highlight can travel all the way around it.
  for(const [s,r,h,reach] of pendants){
    const phase=6.28*rng(),tilt=.08+.065*rng(),sides=8
    const rings=[[-.14,.72],[-.056,1.23],[0,1.39],[.043,1.14],[.124,1],[.26,.89],
      [.46,.71],[.68,.55],[.83,.36],[.942,.18],[1,.017]]
    for(const [row,[t,scale]] of rings.entries()){
      const drop=t<0?t*(.51+9*r):t*h
      const d=s.d+tilt*drop+reach*Math.tanh(12*t)
      const u=s.u+.18*r*sin(phase+4*t)
      for(let j=0;j<sides;j++){
        const a=2*Math.PI*j/sides
        const radius=r*scale*(1+.081*sin(a*3+phase+3*t)+.041*cos(7*t+phase))
        const p=at(u+radius*cos(a),d+radius*sin(a),s.y-drop)
        const air=.095+.24*max(0,1-t*4)+.067*cos(phase+3*a)
        const k=icefall.point(p.x,p.y,p.z,optical(2*radius,air,.46+.4*t))
        const prev=j?k-1:k+sides-1
        if(row)icefall.quad(prev-sides,prev,k,k-sides)
      }
    }
  }

  // Small frost shelves catch spray at the toe of the fall. Keep the
  // dark wet stone exposed at the edges where the current washes past.
  for(let i=0;i<79;i++){
    const u=(rng()-.5)*11.6,d=11.53+3.42*rng()-.22*abs(u)
    const p=at(u,d,-.092)
    const r=(.17+.89*rng())*min(1,(15.4-d)*.64)
    const stone=abs(u)>3.67 || i%11===0
    const h=r*(.39+1.07*rng()),w=r*(.43+.56*rng())
    const hue=stone?rgb(0x455866):optical(.5+.43*r,.42+.29*rng(),.08)
    rock(stone?stones:icefall,rng,p.x,p.y,p.z,r,h,w,hue,false,8)
    if(i%4===0 && r>.34){
      rock(snow,rng,p.x,p.y+.86*h,p.z,.71*r,.098+.127*r,.74*w,pearl,false,9)
    }
  }
}
