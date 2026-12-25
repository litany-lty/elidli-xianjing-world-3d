import * as T from 'three'
import {moonPool} from './lake-lights.js'
import {pavilion} from './extension-ground.js'
import {leapingCarp,swim} from './lake-fish-form.js'
import {fishSchool} from './lake-fish-school.js'

const {sin,cos,atan2}=Math

function carp(world,beat){
  const material=new T.MeshStandardMaterial({
    roughness:.268,metalness:.24,vertexColors:true,side:T.DoubleSide
  })
  material.onBeforeCompile=shader=>{
    shader.uniforms.beat={value:beat}
    shader.uniforms.orbit=world.assets.daylight.orbit
    const varyings=`
      varying vec3 along,up;
      varying vec4 skin;
      varying float above;
    `
    shader.vertexShader=swim+varyings+'uniform vec2 beat;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        vec3 transformed=position;
        vec3 objectNormal=normal;
        stroke(transformed,objectNormal,beat);
        skin=vec4(uv,position.x,tissue);
        above=(modelMatrix*vec4(transformed,1.)).y;
        along=normalize(normalMatrix[0]);
        up=normalize(normalMatrix[1]);
      `)
      .replace('#include <begin_vertex>','')
    shader.fragmentShader=varyings+'uniform vec4 orbit;\n'+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        if(above<0.)discard;
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 slope=vec2(0.);
        float membrane=0.;
        float lustre=.082;
        if(skin.w<.5){
          // Overlapping arcs follow the taper of the flank. Give each
          // scale its own bevel, filtering it out before it can sparkle.
          vec2 p=skin.xy;
          p+=vec2(.063*sin(2.43*p.y),.116*sin(.71*p.x));
          float footprint=max(fwidth(p.x),fwidth(p.y));
          float extent=smoothstep(-.24,-.175,skin.z)*(1.-smoothstep(.118,.151,skin.z));
          float detail=extent*(1.-smoothstep(.22,.67,footprint));
          p.x+=.5*mod(floor(p.y),2.);
          vec2 seed=fract(floor(p)*vec2(.1031,.1137));
          seed+=dot(seed,seed.yx+33.33);
          float fleck=fract((seed.x+seed.y)*seed.y)-.5;
          vec2 cell=fract(p)-.5;
          float arc=fract(cell.x-.89*cell.y*cell.y+.067*fleck);
          float edge=1.-smoothstep(.011,.116+footprint*.3,abs(arc-.66));
          float rim=1.-smoothstep(.015,.127,abs(arc-.79));
          float line=1.-smoothstep(.053,.23,abs(p.y+.42));
          float pore=1.-smoothstep(.025,.154,abs(cell.x));
          diffuseColor.rgb*=1.+detail*(.28*fleck-.35*edge+.152*rim-.32*line*pore);
          slope=detail*vec2(.18*fleck+.22*edge-.151*rim,.238*cell.y+.27*edge*cell.y);
          roughnessFactor+=detail*(.109*edge-.061*rim+.119*fleck);
          lustre+=detail*(.139*rim-.058*edge+.07*fleck);
        }else if(skin.w<2.5){
          float ray=cos(6.283185*skin.x);
          float clarity=1.-smoothstep(.19,.54,fwidth(skin.x));
          diffuseColor.rgb*=.96+.196*ray*clarity;
          membrane=skin.y*(.72-.31*ray*clarity);
          roughnessFactor+=.074;
          lustre=.013;
        }else if(skin.w>3.5)roughnessFactor=.147;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+slope.x*along+slope.y*up);
      `)
      .replace('#include <opaque_fragment>',`
        // A narrow band of winter sky travels over the wet scales.
        vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float sky=smoothstep(-.13,.41,reflected.y);
        float sheen=exp(-10.*abs(reflected.y-.31));
        float day=orbit.w<0.?1.:.11+.89*orbit.w;
        vec3 ambient=mix(vec3(.024,.093,.115),vec3(.346,.496,.612),sky);
        outgoingLight+=ambient*day*lustre*(.56+2.81*sheen);
        // Low light through a thin fin picks out the spaces between rays.
        #if NUM_DIR_LIGHTS > 0
          float back=max(0.,-dot(normal,directionalLights[0].direction));
          outgoingLight+=membrane*diffuseColor.rgb*directionalLights[0].color*(.036+.159*back);
        #endif
        float waterline=1.-smoothstep(.0,.012,above);
        outgoingLight=mix(outgoingLight,outgoingLight.gbr*.51+vec3(.026,.071,.094),.69*waterline);
        #include <opaque_fragment>
      `)
  }
  const fish=new T.Mesh(leapingCarp(),material)
  fish.name='winter-carp'
  fish.receiveShadow=true
  fish.visible=false
  world.scene.add(fish)
  return fish
}

// The bobber sits at the end of the cane in snow-boats, transformed by
// the skiff's yaw and then the seat's. The tip bends with the float
// and springs back as the fish surfaces just beyond it.
const bobber=[-35.5742,-78.6144]
function pools(){
  const [x,z]=bobber
  return [
    [x-.53,z+.67,.35,-1.66,1.14,2.49,33.48],
    [moonPool[0]-.78,moonPool[1]+1.53,1.12,1.34,.86,3.63,46.5],
    [pavilion.x-6.66,pavilion.z+2.85,.66,-1.69,.86,5.39,52.84],
    [-7.08,73.72,1.11,-.55,.78,3.74,61.31],
    [101.87,-29.88,1.43,.9,.962,3.07,43.23]
  ].map(([x,z,dx,dz,size,delay,reprise])=>({
    x,z,dx,dz,size,delay,reprise,next:-Infinity,inside:false,last:-Infinity,alert:false,swim:1
  }))
}

export function fishRise(world,touch,heard){
  const beat=new T.Vector2()
  const fish=carp(world,beat)
  const school=fishSchool(world)
  const places=pools()
  const line=world.assets.fishingLine.value
  line.set(bobber[0],bobber[1],0,0)
  let previous=-1
  return (t,p,lead,boat)=>{
    let nearby
    fish.visible=false
    line.z=.014*sin(t*2.61)+.006*sin(t*7.72)
    line.w=.009*cos(t*1.6)
    for(const site of places){
      const {x,z,delay,reprise}=site
      const radius=(p.x-x)**2+(p.z-z)**2+p.y*p.y
      if(radius<24*24)nearby=site
      if(radius>33*33)site.inside=false
      if(radius>24*24 && !site.inside)continue
      if(!site.inside){
        site.inside=true
        site.next=(previous<0?0:t)+delay
        site.alert=false
        site.swim=1
      }
      // A low pass casts a moving shadow before the fish darts. Only a
      // new approach can startle it. Wait for the first rise to finish.
      const bird=lead.y<3.2 && (lead.x-x)**2+(lead.z-z)**2<41
      const skiff=boat.motion.x>.27 && (boat.pose.x-x)**2+(boat.pose.y-z)**2<49
      const alert=bird||skiff
      if(alert && !site.alert && Number.isFinite(site.last) && t-site.last>6 && site.next-t>2.4){
        site.next=t+(bird?1.064:1.38)
        site.swim=bird?1.13:.93
      }
      site.alert=alert
      if(t-site.next>1.46){
        site.last=site.next
        site.next+=reprise*(.93+.174*sin(site.next*.31+z)+.11*world.assets.daylight.weatherFront.value.w)
        site.swim=.943+.11*cos(.83*site.next+x)
      }
      const {dx,dz}=site
      const size=site.size*site.swim
      const age=t-site.next
      const duration=.696*Math.sqrt(size)
      if(age< -1.06 || age>duration+.31)continue
      const was=previous-site.next
      if(site===places[0]){
        const tug=age+.813
        if(tug>0){
          const dip=Math.exp(-55*(tug-.106)**2)+.54*Math.exp(-95*(tug-.38)**2)
          const bounce=sin(21*tug)*Math.exp(-3*tug)
          line.z+=.043*bounce-.138*dip
          line.w+=.046*bounce-.078*dip
        }
      }
      if(was<=-.813 && age>-.813){
        if(site===places[0])touch(...bobber,site.next-.813,-.463)
        else touch(x-.093*dx,z-.093*dz,site.next-.813,-.435)
      }
      if(was<0 && age>=0){
        touch(x,z,site.next,.73*size,dx,dz)
        heard('spray',x,0,z,23,.139,1.19)
      }
      if(was<duration && age>=duration){
        touch(x+dx,z+dz,site.next+duration,1.04*size,dx,dz)
        heard('spray',x+dx,0,z+dz,28,.232,.819)
      }
      const f=age/duration
      if(f<-.49 || f>1.55)continue
      // The tail kicks hardest on leaving and re-entering the lake.
      // The centre stays on the same arc as the float and the two rings.
      const effort=.63+.49*cos(f*Math.PI)**2
      beat.set(2.32+f*16.86+.46*sin(f*6.28),effort)
      const tilt=atan2(2.31*size*(1-2*f),Math.hypot(dx,dz))
      fish.visible=true
      fish.scale.setScalar(size)
      fish.position.set(x+f*dx,2.31*size*f*(1-f),z+f*dz)
      const roll=.53*sin(f*5.7)-.12+.112*sin(beat.x-.61)
      const yaw=-atan2(dz,dx)+.078*effort*cos(beat.x)
      fish.rotation.set(roll,yaw,tilt,'YZX')
    }
    school(t,nearby,lead,boat,fish,beat)
    // The submerged instance is sufficient once even the raised tail
    // cannot reach the surface.
    if(fish.position.y<-.41*fish.scale.x)fish.visible=false
    previous=t
  }
}
