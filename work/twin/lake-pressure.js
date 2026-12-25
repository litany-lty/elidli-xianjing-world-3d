import * as T from 'three'
import {waterSection} from './lake-skiff.js'

const samples=30
const foil=[-.068,.018,.069,.122,.195,.322,.51,.75,.92]
const eddies=12

// Extend the existing wake mesh. Negative v wraps the hull, 0..1 is the
// trailing wake and v >= 2 addresses the scull's free, world-space eddies.
export function pressureRibbon({boat,sweep,blade,motion},uv,indices){
  const start=uv.length/2
  const width=foil.length
  for(let i=-samples;i<=samples;i++){
    const station=Math.sign(i)*Math.max(0,(Math.abs(i)-1)/(samples-1))
    for(let j=0;j<width;j++){
      const k=uv.length/2
      uv.push(i===0?0:station*4.88+Math.sign(i)*.12,-1-foil[j])
      if(i>-samples&&j>0)indices.push(k-width-1,k-width,k,k-width-1,k,k-1)
    }
  }
  for(let i=0;i<eddies;i++){
    const k=uv.length/2
    uv.push(0,2+i,1,2+i,2,2+i,3,2+i)
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  const marks=Array.from({length:eddies},()=>new T.Vector4(0,0,-10,0))
  const uniforms={flow:{value:motion},scull:{value:marks}}
  const p=new T.Vector3(),pivot=new T.Vector3()
  let next=0,last=-1
  function update(positions,t){
    // Cross the actual plank profile at y = 0 after roll, trim and heave.
    // Two substitutions are enough at these shallow angles.
    let cursor=start
    const m=boat.matrixWorld.elements
    for(let i=-samples;i<=samples;i++){
      const side=Math.sign(i),u=Math.max(0,(Math.abs(i)-1)/(samples-1))
      const station=.976-1.976*u
      let level=-m[13]-2.41*station*m[1]-.58*side*m[9]
      let cut=station+.588*level*(1-u)
      waterSection(Math.min(cut,1),side,level,p)
      level=-(m[1]*p.x+m[9]*p.z+m[13])/m[5]
      cut=station+.588*level*(1-u)
      waterSection(Math.min(cut,1),side,level,p).applyMatrix4(boat.matrixWorld)
      const bow=1-T.MathUtils.smoothstep(u,.02,.57)
      const dx=i===0?1:.51*bow-.36*u*u
      const dz=side*(1-.31*bow)
      const acrossX=m[0]*dx+m[8]*dz,acrossZ=m[2]*dx+m[10]*dz
      for(let j=0;j<width;j++){
        const r=foil[j]
        positions.setXYZ(cursor++,p.x+r*acrossX,.009,p.z+r*acrossZ)
      }
    }
    if(motion.z>.045 && t-last>.116){
      // The wet area ends where the blade meets the lake, well before the
      // tip at full immersion. Leave the vortex there, even when stopped.
      pivot.setFromMatrixPosition(sweep.matrixWorld)
      pivot.lerp(blade,pivot.y/(pivot.y-blade.y))
      marks[next].set(pivot.x,pivot.z,t,motion.z)
      last=t
      next=(next+1)%eddies
    }
  }
  return {uniforms,update}
}

export const pressureVertex=`
  #ifdef SKIFF
    uniform vec4 flow,scull[${eddies}];
    uniform float clock;
    varying vec2 shear;
    vec3 displace(vec3 point){
      shear=vec2(0.);
      if(uv.y>=2.){
        vec4 mark=scull[int(uv.y)-2];
        float age=clock-mark.z;
        if(age<0. || age>1.48 || mark.w<=0.)return vec3(0.,-2000.,0.);
        vec2 corner=vec2(uv.x==0. || uv.x==3.?-1.:1.,uv.x<2.?-1.:1.);
        shear=vec2(age,mark.w);
        path=corner+vec2(0.,3.);
        point.xz=mark.xy+corner*(.112+.394*age);
        point.y=.016;
      }else if(uv.y<0.){
        float along=abs(uv.x);
        float power=flow.x*(1.-smoothstep(.04,2.53,along));
        float crest=exp(-abs(uv.y+1.093+.072*along)*12.);
        float crossSea=.036+.014*sin(point.x*14.+point.z*9.-3.7*clock);
        point.y+=power*crest*crossSea;
      }
      return point;
    }
  #endif
`

export const pressureFragment=`
  #ifdef SKIFF
    uniform vec4 flow,skiffLight;
    varying vec2 shear;
    vec4 pressure(float oil,float grit){
      float depth=-path.y-1.;
      float along=abs(path.x);
      float turn=1.+.25*flow.y*clamp(path.x,-1.,1.);
      float head=1.-smoothstep(.16,2.64,along);
      float stern=smoothstep(3.1,4.9,along);
      float strength=flow.x*turn*(.14+.69*head+.17*stern);
      float phase=sin(8.51*along-4.7*clock+3.6*oil);
      float cells=texture2D(veil,place*5.31+vec2(.111,.119)*clock+.17*oil).r;
      float slip=.092+.086*along+.016*phase+.078*(oil-.5)+.049*(grit-.51);
      float front=depth-slip;
      float pixel=min(.048,.56*fwidth(depth));
      float first=exp(-abs(front)/(.029+pixel));
      float second=exp(-abs(front-.163-.105*along)/(.023+pixel));
      float foam=clamp(.14+.42*grit+.29*cells+.23*oil,.07,.97);
      float seam=exp(-abs(depth-.016+.018*(grit-.5))/(.012+pixel));
      float face=exp(-abs(front+.064)/(.044+pixel));
      float bubbles=smoothstep(.696,.895,.74*cells+.26*grit)*exp(-abs(front+.011)*21.);
      float white=first*(.15+.733*foam)+second*.46*foam+.47*bubbles;
      float film=seam*(.48+.37*grit);
      float curl=clamp(.36+.52*grit+.18*phase,.15,1.)*exp(-abs(front-.08)*4.73);
      float glint=clamp(white+.29*film+.09*curl,.0,1.);
      vec3 water=mix(vec3(.004,.027,.047),vec3(.132,.296,.343),.62*curl);
      vec3 light=mix(water,vec3(.666,.854,.938),glint)*ambientSky();
      vec2 delta=place-skiffLight.xz;
      float warm=exp(-1.7*dot(delta,delta))*glint*head*skiffLight.w;
      light+=vec3(.192,.083,.017)*warm;
      float alpha=strength*(.31*face+.564*white+.26*curl)+film*(.17+.151*strength);
      alpha*=smoothstep(-.056,.008,depth)*(1.-smoothstep(.46,.909,depth));
      alpha*=1.-smoothstep(4.46,4.98,along);
      return vec4(light,min(.82,alpha));
    }
    vec4 eddy(float oil,float grit){
      vec2 p=path-vec2(0.,3.);
      float age=shear.x;
      float spin=atan(p.y,p.x)+2.76*age;
      float radius=length(p);
      float band=radius-(.35+.38*age)+.119*oil+.077*sin(spin*3.)+.07*sin(spin*5.);
      float wave=exp(-abs(band)*15.)+.62*exp(-abs(band+.241)*16.);
      float froth=wave*(.18+.82*grit)*(.61+.39*cos(spin*2.));
      float body=exp(-radius*2.4)*smoothstep(.43,.68,grit+.26*oil);
      float opacity=smoothstep(.0,.074,age)*(1.-smoothstep(.13,1.43,age));
      opacity*=shear.y*(1.-smoothstep(.71,1.,radius));
      vec3 hue=mix(vec3(.008,.063,.109),vec3(.844,.967,.991),clamp(froth+.32*body,.0,1.));
      return vec4(hue*ambientSky(),opacity*(.69*froth+.41*body));
    }
  #endif
`
