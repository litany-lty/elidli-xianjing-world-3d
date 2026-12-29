import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {vec,rgb,seed} from './sculpt.js'

const {sin,cos,abs,min,max}=Math
// Local axes follow the exposed diagonal face of the western peak.
// U runs along the lip, D points out of the rock towards the channel.
function at(u,d,y){
  return vec(-5.93+.8*d-.6*u,y,-190.14+.6*d+.8*u)
}

// The headwall and the hanging sheets share one broken cross-section.
// The largest shelf turns the lower falls out over the plunge pool.
function wall(u,y){
  const step=12.83+.74*sin(1.12*u)+.17*u
  const ledge=.29*Math.tanh((19.28-y-.51*sin(1.68*u))*2.1)
  const fan=.25*Math.tanh((5.82-y+.53*u+.57*sin(2.3*u))*1.62)
  return 10.71-.131*y+.62*Math.tanh((step-y)*1.49)+.127*sin(2.1*u+.23*y)+ledge+fan
}
function crest(u){
  const notch=1.87*Math.exp(-.39*(u-.12)**2)
  return 28.49+.19*sin(2.7*u)+.083*sin(6*u)-.31*max(0,abs(u)-1.43)**2-notch
}

// Signed distance to the fault behind the ice. Continue the wall into
// the peak so its crown and the western flanks share a single surface.
export function headwall(u,d,y){
  const a=abs(u-.31)
  const flank=min(1,max(0,(a-1.64)*.51))
  const rib=.25*sin(2.31*u+.064*y)+.17*sin(4.72*u-.13*y)
  const shoulder=max(0,a-1.87)
  const channel=.32*max(0,1-a*.61)*min(1,max(0,(y-12.8)*.32))
  const front=wall(u,y)-.12+flank*rib-.166*shoulder**2-channel
  // The exposed shoulder slopes down to the plunge pool. Break the
  // vertical wall behind the stream into a recessed, weathered cleft.
  const side=4.17+.082*(27-y)+.27*sin(.47*y+.3*u)
  const crown=crest(u)-.084*max(0,front-d-.91)**2
  const edge=max(d-front,y-crown)
  const bevel=max(0,.82-abs((d-front)-(y-crown)))
  return max(edge+.25*bevel*bevel/.82,-7-d,a-side)
}

// Thickness in metres, trapped air and edge exposure. Reserve the upper
// half of blue for the root-to-tip coordinate on free-hanging icicles.
// Keep sky and sun visibility in the shared UV.
const saturate=value=>min(1,max(0,value))
const optical=(depth,air,rim)=>rgb(0).setRGB(saturate(depth),saturate(air),.49*saturate(rim))

// Break a plate at irregular angles, with a second, much smaller bevel
// on either side of each fracture. A different slope on every top face
// leaves wet blue breaks between the snow-covered slabs.
function fragment(mesh,rng,u,d,radius,height,stone){
  const sides=4+Math.floor(3*rng())
  const turn=6.28*rng()
  const width=.37+.46*rng()
  const tilt=.31+.67*rng()
  const salt=.13+.31*rng()
  const outline=[]
  for(let i=0;i<sides;i++){
    const angle=6.283*(i+.31*rng())/sides
    const r=radius*(.78+.41*rng())
    outline.push([r*cos(angle),width*r*sin(angle)])
  }
  const edge=[]
  for(let i=0;i<sides;i++){
    const [x,z]=outline[i]
    for(const dir of [-1,1]){
      const [a,b]=outline[(i+dir+sides)%sides]
      const bevel=.046+.124*rng()
      const X=x+bevel*(a-x),Z=z+bevel*(b-z)
      edge.push([X*cos(turn)-Z*sin(turn),X*sin(turn)+Z*cos(turn),X/radius])
    }
  }
  const rings=[[-.25,.92],[.12,1],[.78,.93],[.944,.87],[1,.74]]
  const count=edge.length
  for(const [row,[level,scale]] of rings.entries()){
    for(const [i,[x,z,axis]] of edge.entries()){
      const high=height*(.59+tilt*axis*.47)
      const y=row?high*level-.067:-.33
      const p=at(u+scale*x+.19*y*cos(turn),d+scale*z+.19*y*sin(turn),y)
      const frost=salt+.073*rng()+.34*max(0,level-.37)+.14*axis
      const color=stone?rgb(0x536272):optical(.52+.42*scale-.31*axis,frost,.49-.34*level)
      const k=mesh.point(p.x,p.y,p.z,color)
      const prev=i?k-1:k+count-1
      if(row)mesh.quad(prev-count,k-count,k,prev)
    }
  }
  const p=at(u,d,.64*height)
  const cap=mesh.point(p.x,p.y,p.z,stone?rgb(0x687685):optical(.62,salt+.48,.09))
  for(let i=0;i<count;i++)mesh.indices.push(cap-count+i,cap-count+(i+1)%count,cap)
}

export function frozenFall({icefall,stones}){
  const rng=seed(9630)
  const ice=new SimplexNoise({random:seed(32807)})
  const pendants=[]

  // The centre stays frozen down to the water. Flanking flows break at
  // the rock benches. Roll the crown and edges into the same bed profile.
  function cascade(center,width,top,foot,thickness,drift,clusters){
    const length=top-foot
    const phase=rng()*8
    const lip=top>27
    const columns=Math.ceil(35*width)+8,rows=Math.ceil(length*3.68)+8
    function profile(f,t){
      const end=foot>0?max(0,(t-.76)/.24):0
      const edge=abs(f)
      const turbulence=ice.noise(f*1.33+phase,t*length*.19)
      const neck=lip?.69+.32*saturate(t*3.7):1
      const flare=neck+.11*sin(t*6.2+phase)+.072*turbulence+.29*t**3-.25*end*end
      const bend=.213*sin(5.1*t+phase)+.073*sin(11.8*t+phase)
      const u=center+drift*t+bend+width*f*flare
      const crown=lip?crest(u)+top-28.32:top+.29*sin(u*3.75+phase)
      const tooth=ice.noise(f*width*4.8,phase)
      const taper=ice.noise(f*width*1.46,phase+.23)
      const hem=foot+(foot>0?.83*tooth+1.46*taper+1.13*edge*edge:-.15+.21*taper)
      const y=crown+(hem-crown)*t
      // Follow the stream as it bends. Keep the fluting coherent down
      // its entire length, with small variations where the ice swells.
      const grain=f*width+.053*turbulence+.031*sin(.72*y+phase)
      const rib=ice.noise(grain*1.58+phase,y*.065)
      const vein=ice.noise(grain*5.72,y*.14+phase)
      const flute=ice.noise(grain*3.27+.63*phase,.035*y)
      // Deep slots divide the main ribbon where a crack opens. Above
      // each bench the side lobes still meet in one rounded collar.
      const upper=lip?saturate((y-14)*.43)*saturate((26.65-y)*1.34):0
      const lower=foot<0?saturate((11.71-y)*.61)*saturate((y-1.98)*.73):0
      const slot=upper*max(0,1-abs(grain+.27+.046*vein)*2.83)+
        lower*max(0,1-abs(grain-.34+.084*taper)*2.66)
      const bulge=.147*turbulence+.088*rib+.021*vein+.039*flute-.024*abs(tooth)
      const apron=saturate(1-y*.27+.14*taper)
      const roll=(.73+.31*tooth+.21*vein+.13*flute)*edge**3+.69*end**4+1.64*slot
      const toe=apron*apron*(.57+.36*flute+.33*taper)
      const d=wall(u,y)+thickness+bulge+toe-roll
      const depth=thickness+.08+.25*rib+.15*taper+.114*turbulence+.12*flute-.61*roll
      const rime=.061+.14*abs(rib)+.14*(vein+.5)+.32*end+.25*apron+.16*max(0,-flute)
      return {u,d,y,depth:max(.042,depth),rime,rim:edge**4+.41*end+.52*slot}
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

  cascade(-1.39,.61,28.1,12.61,.28,.43,[
    [-.29,.023,7,.54,3.4],[.19,.88,6,.45,2.54]
  ])
  cascade(1.72,.56,27.74,16.54,.28,-.31,[
    [.03,.036,7,.53,2.47],[-.26,.54,4,.31,1.13],[.24,.88,9,.49,3.81]
  ])
  cascade(2.49,.39,23.56,19.41,.12,-.17,[[.02,.77,6,.43,2.08]])
  cascade(-2.17,.39,19.8,15.36,.13,.22,[[.14,.79,4,.33,1.29]])
  cascade(-1.06,.96,13.08,-.49,.41,-1.21,[
    [-.16,.046,8,.68,2.33],[.37,.31,4,.46,1.61]
  ])
  cascade(1.92,.95,13.31,-.36,.37,.81,[
    [-.16,.18,6,.49,1.44],[.4,.29,7,.61,3.16],[-.49,.36,3,.4,2.33]
  ])
  cascade(2.72,.33,8.34,4.36,.23,-.37,[[.12,.74,6,.51,2.27]])
  cascade(.12,1.28,28.39,-.42,.48,.32,[
    [-.52,.016,8,.63,3.86],[.29,.012,9,.84,4.33],[.6,.27,4,.33,2.52],
    [-.46,.497,4,.38,1.86],[.26,.576,7,.69,3.31],[-.16,.679,5,.45,1.92]
  ])
  cascade(.78,.71,14.26,8.43,.71,.23,[[-.17,.69,7,.68,2.26]])

  // Beneath a projecting lip these teeth hang free of the receding
  // stone. Stagger the groups to leave long openings onto the dark wall.
  for(const [u,y,width,h,out] of [
    [1.91,25.9,.63,3.36,.41],[2.31,22.3,.57,2.75,.51],
    [.14,26.61,.94,4.8,.53],[-.83,25.79,.58,3.1,.29],
    [-1.92,22.94,.84,4.47,.12],[.61,18.98,.91,3.73,.81],
    [2.72,23.04,.55,3.72,.11],[2.17,20.33,.58,3.68,.32],
    [2.33,17.38,.45,3.24,.05],[2.02,15.57,.36,1.87,.14],
    [-1.59,24.7,.69,2.86,.34],[1.28,19.2,.76,3.7,.69],
    [-.64,19.1,.38,2.23,.66],[1.57,16.8,.55,3.21,.42],
    [-1.46,12.46,.99,3.49,.67],[1.13,12.71,1.36,3.16,.97],
    [2.51,12.65,.83,3.84,.53],[3.17,10.05,.69,4.39,.16],[2.11,7.77,.54,1.79,.57],
    [2.98,7.89,.7,3.74,.46],[2.31,5.06,.6,2.69,.63],[-2.26,8.66,.85,4.68,.32],
    [.38,13.15,1.01,3.95,.94],[.12,6.41,.97,3.01,.72],[-1.77,5.56,.64,2.16,.47]
  ]){
    const n=Math.ceil(width*8)
    function shelf(f){
      const side=u+f*width
      const top=y+.23*sin(f*6.4+y)+.154*ice.noise(side*3.72,y)
      return {u:side,d:wall(side,top)+out-.23*abs(f),y:top}
    }
    // A single scalloped lip connects a family of teeth to the rock.
    // Fold it back into the slope above and below the dripping edge.
    const profile=[[.39,-1.41],[.31,-.42],[.17,-.084],[.03,.066],
      [-.094,.109],[-.213,.062],[-.38,-.041],[-.51,-.31],[-.78,-.99]]
    const columns=n*4
    for(const [j,[dy,dd]] of profile.entries()){
      for(let i=0;i<=columns;i++){
        const f=1.46*(i/columns-.5)
        const s=shelf(f*(1+.12*dy))
        const tooth=ice.noise(12*s.u,y)
        const reach=dy<0?1+.61*tooth:1
        const d=s.d+dd+.065*tooth-1.62*(f/.73)**8
        const p=at(s.u,d,s.y+dy*reach+.038*ice.noise(6*s.u,3.53*dy))
        const skin=(1-min(1,(f/.73)**4))*max(.03,min(1,1.12+2.1*dd))
        const tint=optical((.39+.15*tooth)*skin,.29+.71*max(0,1-j/7),.24)
        const k=icefall.point(p.x,p.y,p.z,tint)
        if(i && j)icefall.quad(k-columns-2,k-columns-1,k,k-1)
      }
    }
    for(let j=0;j<n;j++){
      const f=(j+.24+.52*rng())/n-.5
      const s=shelf(f)
      s.y-=.051+.124*rng()
      pendants.push([s,.039+.066*rng(),h*(.26+.84*rng()**1.45),.098])
    }
  }

  // Grow short, tapered lobes out of the sheet. Share the seam normals
  // around each finger, so a highlight can travel all the way around it.
  for(const [s,r,h,reach] of pendants){
    const phase=6.28*rng(),tilt=.026+.062*rng(),sides=8
    const rings=[[-.14,.72],[-.056,1.23],[0,1.39],[.043,1.14],[.124,1],[.26,.89],
      [.46,.71],[.68,.55],[.83,.36],[.942,.18],[1,.017]]
    for(const [row,[t,scale]] of rings.entries()){
      const drop=t<0?t*(.51+9*r):t*h
      const d=s.d+tilt*drop+reach*Math.tanh(12*t)
      const u=s.u+.29*r*sin(phase+4*t)+.032*drop*cos(phase)
      for(let j=0;j<sides;j++){
        const a=2*Math.PI*j/sides
        const radius=r*scale*(1+.093*sin(a*3+phase+3*t)+.068*cos(13*t+phase))
        const p=at(u+radius*cos(a),d+radius*sin(a),s.y-drop)
        const air=.17+.37*max(0,1-t*4)+.096*cos(phase+3*a)+.17*max(0,t-.5)
        const tint=rgb(0).setRGB(2.37*radius,saturate(air),.58+.42*saturate(t))
        const k=icefall.point(p.x,p.y,p.z,tint)
        const prev=j?k-1:k+sides-1
        if(row)icefall.quad(prev-sides,prev,k,k-sides)
      }
    }
  }

  // Fused tongues at the foot disappear below the water. Their small
  // scalloped ridges fan out before the detached pool fragments begin.
  for(const [u,depth,h,r] of [[-2.64,12.51,1.98,.61],[-1.81,12.62,1.47,.86],
    [-.85,13.04,.92,.88],[.4,12.67,1.13,.84],[1.28,12.68,1.42,.79],
    [2.16,12.48,1.73,.56],[3.21,12.41,1.2,.91]]){
    const sides=17
    for(let j=0;j<9;j++){
      const f=j/9
      for(let i=0;i<sides;i++){
        const a=i*2*Math.PI/sides
        const flute=ice.noise(2.7*cos(a)+u,2.1*sin(a)+.72*f)
        const radius=r*(1-f**3)**.41*(1+.27*flute-.09*abs(cos(3*a-u)))
        const slope=.27*sin(a+u)-.21*sin(a)+.21*flute
        const p=at(u+radius*cos(a)+.29*f*cos(u),depth+radius*sin(a)-.37*f,
          -.39+h*f+radius*slope)
        const k=icefall.point(p.x,p.y,p.z,optical(.63+.32*flute,.14+.29*f*f+.22*flute,.17))
        const prev=i?k-1:k+sides-1
        if(j)icefall.quad(prev-sides,k-sides,k,prev)
      }
    }
    const tip=at(u+.29*cos(u),depth-.37,h-.39)
    const cap=icefall.point(tip.x,tip.y,tip.z,optical(.54,.74,.22))
    for(let i=0;i<sides;i++){
      icefall.indices.push(cap-sides+i,cap-sides+(i+1)%sides,cap)
    }
  }

  // The centre collects pressure ridges. The shoals on either side
  // break up into small drifting plates and strips of exposed water.
  const fragments=seed(2684)
  for(const [u,d,r,h] of [[-3.31,12.47,1.15,.97],[-2.14,13.18,1.32,1.51],[-1.53,13.74,.59,1.57],
    [-.31,13.36,1.42,.68],[.47,13.53,.87,1.31],[.59,14.02,.94,.73],[1.85,13.07,1.59,1.12],
    [2.27,13.62,.68,.52],[3.05,12.77,.91,1.49],[3.82,12.3,1.14,.64]]){
    fragment(icefall,fragments,u,d,r,h,false)
  }
  for(let i=0;i<83;i++){
    const u=(fragments()-.5)*11.63,d=12.27+3.21*fragments()-.28*abs(u)
    const r=(.16+.87*fragments()**2)*min(1,(16.27-d)*.54)
    const stone=abs(u)>3.9 || i%14===0
    const h=.13+r*(.09+1.12*fragments()**2)
    fragment(stone?stones:icefall,fragments,u,d,r,h,stone)
  }
}
