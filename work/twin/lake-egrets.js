import * as T from 'three'

const {sin,cos,PI,atan2}=Math
const {smoothstep,lerp,clamp}=T.MathUtils

// Centripetal spline in lake coordinates, starting at the south pool.
// Return along the outer shore so the three passes form one flight.
const passage=[
  [1.5,1.63,23.3],[-5,1.07,25.6],[-9.8,.72,24.1],[-11,.92,19.2],
  [-9.2,2.31,13.3],[-2,5.77,9.8],[5.56,9.17,6.2],[9.18,11.83,-.61],
  [7.52,12.17,-6.31],[3.91,9.2,-9.19],[.14,6.48,-10.67],[-3.52,4.4,-13],
  [-5.38,3.64,-18],[-1.46,1.68,-30],[8,.84,-41],[14,1.2,-58],
  [8,2.1,-75],[-1,3.15,-90],[1,5.4,-99],[9,5.1,-102],
  [15,5.33,-96],[12,3.9,-86],[2,2.08,-75],[-10.24,8.9,-54],
  [-18,12.1,-42],[-25,14,-30],[-39,11.4,-16],[-57,7.6,3],
  [-49,9.8,26],[-26,9.3,45],[-19,4.4,52],[-10,2.81,55.1],
  [-3.6,2.85,58.4],[.12,1.11,64.6],[-1.27,.78,68.75],[-4.04,2.16,74.3],
  [-9,3.77,77.3],[-17.47,5.5,71],[-22,7.53,63],[-19,9.77,50],[-9,12,42],
  [3,8.46,37],[7.7,4.42,29.1],[5.86,2.88,24.3]
]

// The bird faces local -Z. Each ring follows the centre line tangent.
// The body, overlapping flight feathers, eyes and feet share one draw.
function plumage(){
  const positions=[],indices=[],outline=[],colours=[],joints=[],vanes=[]
  const white=0xf7f6ed,silver=0xe0e6eb,slate=0x253044
  // Rows are centre x/y/z, radii, optional value and distance along
  // the vane. Parts are legs (-1), body (0), wing (1) and head (2).
  function loft(rows,tint,part=0,sides=8,detail=false){
    const hue=new T.Color(tint)
    if(sides===14){
      const smooth=[]
      for(let i=0;i<rows.length-1;i++){
        const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)]
        smooth.push(b,b.map((n,k)=>(9*(n+c[k])-a[k]-d[k])/16))
      }
      rows=[...smooth,rows.at(-1)]
    }
    const tangent=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3()
    const corners=sides===6?[0,1,3,5]:Array.from({length:Math.ceil(sides/2)},(_,n)=>2*n)
    let previous=joints.length
    for(let i=0;i<rows.length;i++){
      const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)]
      const [x,y,z,w,h=w,shade=1]=rows[i]
      tangent.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      if(part===1)across.set(tangent.z,0,-tangent.x).normalize()
      else across.set(1,0,0).addScaledVector(tangent,-tangent.x).normalize()
      up.crossVectors(tangent,across)
      const start=joints.length
      for(let k=0;k<sides;k++){
        const angle=k*2*PI/sides,u=w*cos(angle),v=h*sin(angle)
        positions.push(x+across.x*u+up.x*v,y+across.y*u+up.y*v,z+across.z*u+up.z*v)
        const light=shade*(.89+.11*up.y*sin(angle))
        colours.push(light*hue.r,light*hue.g,light*hue.b)
        joints.push(part)
        vanes.push(cos(angle),rows[i][6]??-1)
        if(i){
          const p=start+k,q=start+(k+1)%sides
          indices.push(p-sides,q-sides,p,q-sides,q,p)
        }
      }
      // The reflected and distant meshes reuse the same vertex normals
      // and joints. Keep the full leading and trailing edges of each vane.
      if(!detail && i && (i%2===0 || i===rows.length-1)){
        for(let j=0;j<corners.length;j++){
          const k=corners[j],next=corners[(j+1)%corners.length]
          outline.push(previous+k,previous+next,start+k,previous+next,start+next,start+k)
        }
        previous=start
      }
    }
  }
  // Breast and the folded S of the neck.
  loft([[0,.022,.295,.004,.004],[0,.035,.219,.049,.038],
    [0,.034,.108,.085,.076],[0,.018,.004,.094,.099],
    [0,-.002,-.091,.088,.096],[0,-.018,-.155,.072,.081],
    [0,-.011,-.201,.056,.06],[0,.015,-.225,.047,.05],
    [0,.054,-.223,.034,.04],[0,.094,-.196,.029,.032],
    [0,.127,-.194,.028,.029],[0,.148,-.22,.026,.028],
    [0,.153,-.259,.027,.031],[0,.15,-.292,.006,.01]],white,0,14)
  loft([[0,.152,-.229,.005,.005],[0,.158,-.247,.029,.035],
    [0,.158,-.282,.039,.041],[0,.156,-.308,.034,.033],
    [0,.15,-.332,.021,.022],[0,.148,-.354,.005,.009]],white,2,14)
  // Ochre mandibles, dark tip and a fine gap along the cutting edge.
  loft([[0,.153,-.306,.026,.016],[0,.153,-.344,.018,.012],
    [0,.147,-.435,.005,.004],[0,.144,-.462,.0003,.0003,.24]],0xffb739,2)
  loft([[0,.138,-.31,.019,.008],[0,.138,-.351,.015,.007],
    [0,.139,-.417,.005,.003],[0,.143,-.458,.0003,.0003,.37]],0xde831f,2)
  for(let i=-4;i<=4;i++){
    loft([[.006*i,.03,.144,.011,.006],[.012*i,.025,.227,.019,.009],
      [.015*i,.017,.299-.002*i*i,.014,.006],[.015*i,.011,.321-.002*i*i,.002,.001]],silver,0,8,i%2!==0)
  }

  for(const side of [-1,1]){
    function orb(x,y,z,r,tint){
      loft([[-1,.01],[-.73,.69],[0,1],[.73,.69],[1,.01]].map(([t,w])=>
        [x*side,y,z+t*r,r*w,r*w]),tint,2,8,true)
    }
    // The bare lore tapers from the eye into the upper mandible.
    loft([[.033*side,.164,-.298,.002,.005],[.032*side,.161,-.309,.004,.009],
      [.023*side,.159,-.328,.004,.007],[.015*side,.153,-.351,.001,.003]],0xce9235,2,8,true)
    orb(.029,.166,-.306,.0094,0xcf922f)
    orb(.034,.166,-.307,.0056,0x10131a)
    orb(.038,.168,-.31,.0012,0xffffff)
    // Thread-fine neck plumes and the long scapulars turn with the body.
    loft([[.009*side,.187,-.283,.0045,.004],[.014*side,.186,-.232,.006,.004],
      [.023*side,.17,-.166,.004,.002],[.024*side,.142,-.106,.0003,.0002]],white,2,6,true)
    for(let i=0;i<4;i++){
      const x=.022+.013*i
      loft([[x*side,.101-.005*i,.025,.009,.003],
        [x*side,.109-.005*i,.117,.012,.004],[(x+.005)*side,.083-.005*i,.2,.011,.003],
        [(x+.017)*side,.045-.005*i,.3-.015*i,.001,.001]],i%2?white:0xecf1f0,0,6,true)
    }
    // The long legs trail beyond the short fan of the tail.
    loft([[.036*side,-.025,.052,.022],[.03*side,-.041,.142,.013],
      [.021*side,-.046,.316,.007],[.021*side,-.048,.334,.01],
      [.021*side,-.044,.35,.006],[.018*side,-.056,.535,.005]],slate,-1,6)
    for(let j=-1;j<2;j++){
      loft([[.018*side,-.056,.526,.005],[(.018+.008*j)*side,-.058,.566,.004],
        [(.019+.012*j)*side,-.05+.009*j,.641-.017*j*j,.001]],slate,-1,5,true)
    }
    // The leading edge doubles back at the elbow and arches over the wrist.
    loft([[.023*side,.023,-.018,.082,.041],[.115*side,.033,.001,.113,.037],
      [.238*side,.048,.019,.113,.028],[.365*side,.044,-.002,.116,.023],
      [.46*side,.04,-.046,.096,.018],[.572*side,.025,-.063,.076,.012],
      [.685*side,.015,-.065,.023,.006],[.716*side,.01,-.06,.001,.001]],white,1,12)
    function feather(x,z,tipX,tipZ,width,level,tint){
      const rows=[]
      for(const [t,w] of [[0,.32],[.34,.91],[.63,1],[.87,.78],[.97,.47],[1,.03]]){
        const ridge=sin(t*PI)
        const sweep=lerp(x,tipX,t)+.009*ridge
        const camber=.023+.015*sin(5.4*sweep)+level+.013*ridge-.022*t*t
        rows.push([side*sweep,camber,lerp(z,tipZ,t)-.014*ridge,
          width*w,.007*w,.73+.22*t+.11*ridge,t])
      }
      loft(rows,tint,1,6,level>0)
    }
    // Separated primaries at the tip; rounder, denser secondaries inboard.
    const tips=[[.852,-.144],[.906,-.086],[.914,-.016],[.893,.062],[.837,.129],
      [.766,.181],[.704,.21],[.646,.232],[.592,.244],[.542,.254]]
    tips.forEach(([x,z],i)=>feather(.528-.011*i,-.099+.008*i,x,z,.036+.001*i,0,i%2?silver:0xf1f1e9))
    for(let i=0;i<11;i++){
      const x=.062+i*.037
      feather(x,.001,x+.025+.005*i,.214+.044*sin(i*.23)+.004*cos(3.87*i),.036,0,i%2?0xe8edf1:white)
    }
    // A staggered arc of shorter coverts softens the quill roots.
    for(let i=0;i<12;i++){
      const x=.078+i*.041
      feather(x,-.035-.035*(i/11)**3,x+.047+.071*(i/11)**2,.158-.099*(i/11)**3+.004*sin(3.4*i),.038,.021,white)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  geometry.setAttribute('joint',new T.Float32BufferAttribute(joints,1))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(vanes,2))
  geometry.computeVertexNormals()
  geometry.setIndex(indices.concat(outline))
  geometry.setDrawRange(0,indices.length)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),1.06)
  return {geometry,full:indices.length,coarse:outline.length}
}

// Skin the wing from the wrist inwards. On the upstroke the hand folds
// down before the shoulder crests. The trailing vanes twist out of plane.
const rig=`
  attribute float joint;
  uniform vec4 flightPose;
  varying float translucency;
  varying vec2 vane;
  mat2 hinge(float angle){
    float c=cos(angle),s=sin(angle);
    return mat2(c,s,-s,c);
  }
  void flex(inout vec3 p,inout vec3 n){
    vane=uv;
    translucency=joint==1.?smoothstep(.1,.71,abs(p.x)):.0;
    if(joint==1.){
      float side=sign(p.x);
      p.x*=side;
      n.x*=side;
      mat2 twist=hinge(flightPose.z*smoothstep(.11,.79,p.x));
      p.yz=twist*(p.yz-vec2(.03,-.057))+vec2(.03,-.057);
      n.yz=twist*n.yz;
      mat2 wrist=hinge(flightPose.y*smoothstep(.343,.513,p.x));
      p.xy=wrist*(p.xy-vec2(.421,.043))+vec2(.421,.043);
      n.xy=wrist*n.xy;
      mat2 arm=hinge(flightPose.x);
      p.xy=arm*(p.xy-vec2(.047,.019))+vec2(.047,.019);
      n.xy=arm*n.xy;
      p.x*=side;
      n.x*=side;
    }else if(joint<0.){
      mat2 heel=hinge(flightPose.w);
      p.yz=heel*(p.yz-vec2(-.034,.116))+vec2(-.034,.116);
      n.yz=heel*n.yz;
    }else if(joint==2.){
      p.y+=.004*flightPose.x;
    }
  }
`
function feathers(pose){
  const material=new T.MeshLambertMaterial({vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.uniforms.flightPose={value:pose}
    shader.vertexShader=rig+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        vec3 objectNormal=normal;
        vec3 transformed=position;
        flex(transformed,objectNormal);
      `)
      .replace('#include <begin_vertex>','')
    shader.fragmentShader='varying float translucency; varying vec2 vane;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Filter the shaft and oblique barbs separately before the
        // thin tips become smaller than a pixel.
        float across=min(1.,abs(vane.x));
        float streak=113.*vane.y-16.*across;
        float fibres=sin(streak)*(.038-.038*smoothstep(.7,3.1,fwidth(streak)));
        float shaft=(1.-smoothstep(.009,.066,across))*(1.-smoothstep(.033,.22,fwidth(vane.x)));
        if(vane.y>=0.)diffuseColor.rgb*=.981+.088*shaft+fibres-.099*pow(across,5.);
      `)
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 lightDir=directionalLights[0].direction;
          float back=max(.0,-dot(normal,lightDir));
          float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),2.);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*
            (.027+.051*rim+.113*translucency*back);
        #endif
        #include <opaque_fragment>
      `)
  }
  return material
}

export function createEgrets(world,heard){
  const course=new T.CatmullRomCurve3(passage.map(p=>new T.Vector3(...p)),true)
  course.arcLengthDivisions=passage.length*14
  const circumference=course.getLength()
  const {geometry,full,coarse}=plumage()
  function bird(delay,offset,rise,size,phase){
    const pose=new T.Vector4()
    const mesh=new T.Mesh(geometry,feathers(pose))
    mesh.name='太湖 · 白鹭'
    mesh.receiveShadow=true
    mesh.visible=false
    mesh.onBeforeRender=(_renderer,_scene,camera)=>{
      const reach=20*world.profile.detail
      const fine=camera.position.y>0 && camera.position.distanceToSquared(mesh.position)<reach*reach
      geometry.setDrawRange(fine?0:full,fine?full:coarse)
    }
    mesh.scale.setScalar(size)
    world.scene.add(mesh)
    return {mesh,pose,delay,offset,rise,phase,lift:0}
  }
  const flock=[bird(0,0,0,1,0),bird(4.3,-1.21,.69,.92,1.82),bird(9.3,1.07,.41,.96,4.1)]
  const flight={lead:flock[0].mesh.position,pass:0}
  const speed=6.85
  let lastWing=-10,lastTime=-1
  const previous=new T.Vector3(),velocity=new T.Vector3(),relative=new T.Vector3()
  const front=new T.Vector3(),rear=new T.Vector3(),tangent=new T.Vector3()
  function point(distance,out){
    return course.getPointAt(T.MathUtils.euclideanModulo(distance,circumference)/circumference,out)
  }
  // Distance to the moving deck's centreline segment. Use the same
  // height field for the chest and both tangent samples so the leading
  // edge tilts up before the egret crosses the boat.
  function overBoat(p,dx,dz,rise){
    const y=p.y+rise
    const boat=world.passage?.pose
    if(!boat || y>=3.52)return y
    const x=p.x+dx-boat.x,z=p.z+dz-boat.y
    const along=clamp(x*boat.z+z*boat.w,-2.95,2.95)
    const separation=Math.hypot(x-along*boat.z,z-along*boat.w)
    return lerp(3.52,y,smoothstep(separation,2.16,11.74))
  }
  // Anticipate where a sword and a bird will meet. Sweep against the
  // rider's path, so an egret can turn up before either reaches the other.
  function avoidRider(bird,p,listener,dt){
    relative.copy(tangent).multiplyScalar(speed).sub(velocity)
    const dx=p.x-listener.x,dz=p.z-listener.z
    const speed2=relative.x**2+relative.z**2
    const cross=clamp(-(dx*relative.x+dz*relative.z)/(speed2+.01),0,1.16)
    const miss=Math.hypot(dx+relative.x*cross,dz+relative.z*cross)
    const clearance=p.y-listener.y+clamp(relative.y*cross,-2.8,2.8)
    const anticipation=1-smoothstep(cross,.36,1.16)
    const close=1-smoothstep(Math.hypot(dx,dz),1.71,4.8)
    const approach=Math.max(close,(1-smoothstep(miss,1.8,3.81))*anticipation)
    const high=smoothstep(clearance+bird.lift,-2.31,-.78)
    const goal=clamp(3.26-Math.min(p.y-listener.y,clearance),0,4.9)*approach*high
    const ease=1-Math.exp(-dt*(goal>bird.lift?9:2.6))
    const change=clamp((goal-bird.lift)*ease,-3.8*dt,7.9*dt)
    bird.lift+=change
    p.y+=bird.lift
    return change/dt
  }
  return (t,camera,listener)=>{
    const dt=t-lastTime
    const continuous=lastTime>=0 && dt>0 && dt<.12
    if(continuous && listener.distanceToSquared(previous)<(35*dt)**2){
      relative.subVectors(listener,previous).multiplyScalar(1/dt)
      velocity.lerp(relative,1-Math.exp(-dt*16))
    }else velocity.set(0,0,0)
    previous.copy(listener)
    lastTime=t
    const travel=t*speed+.82*sin(t*.74)
    flight.pass=(travel%circumference)/speed
    for(const bird of flock){
      const {mesh,pose,delay,offset,rise,phase}=bird
      const p=mesh.position
      const s=travel-delay
      point(s,p)
      point(s+1.73,front)
      point(s-1.73,rear)
      tangent.subVectors(front,rear).normalize()
      const bend=tangent.z*(front.x+rear.x-2*p.x)-tangent.x*(front.z+rear.z-2*p.z)
      const roll=clamp(.98*bend,-.61,.61)
      const lane=offset*(1+.22*sin(t*.64+phase))
      const dx=-tangent.z*lane,dz=tangent.x*lane
      p.y=overBoat(p,dx,dz,rise)
      p.x+=dx
      p.z+=dz
      if(world.passage){
        front.y=overBoat(front,dx,dz,rise)
        rear.y=overBoat(rear,dx,dz,rise)
        tangent.subVectors(front,rear).normalize()
      }
      if(!continuous)bird.lift=0
      const climbRate=avoidRider(bird,p,listener,continuous?dt:1/60)
      tangent.y+=climbRate/speed
      tangent.normalize()
      const climb=smoothstep(tangent.y,-.02,.38)
      const glide=smoothstep(cos(.94*t+.29*phase)+.38*sin(.43*t),-.64,.51)
      const beat=lerp(.27+.73*glide,1,climb)*(.22+.78*smoothstep(p.y,.75,1.29))
      const stroke=t*(12.2+.16*phase)+phase+.51*sin(t*2.7+phase)
      const lift=sin(stroke)*beat
      pose.set(.145+.86*lift,-.218+beat*(.54*sin(stroke-1.47)-.22*lift),
        .24*cos(stroke)*beat,.036+.39*(1-smoothstep(p.y,.71,1.52)))
      p.y+=.044*sin(t*2.1+phase)-.036*lift
      mesh.rotation.set(.037+.61*tangent.y-.024*lift,atan2(-tangent.x,-tangent.z),roll,'YXZ')
      mesh.visible=p.distanceToSquared(camera.position)<265*265
      // A far silhouette or a gliding bird must not consume the close
      // fly-by cue. Let the first audible downstroke of the flock lead.
      if(t-lastWing>3.4 && beat>.32 && cos(stroke)<-.52 && p.distanceToSquared(listener)<12*12){
        heard('wing',p.x,p.y,p.z,24,.128,.91+.058*sin(stroke))
        lastWing=t
      }
    }
    return flight
  }
}
