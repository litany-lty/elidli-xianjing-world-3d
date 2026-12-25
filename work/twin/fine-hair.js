import * as T from 'three'

// Each lock is a run of paired vertices. Cache the centreline and its
// neighbouring stations once. The moving lids and the hair use the same pose
// as the head, but their apparent width must be measured after projection.
export function readStrands(head,closeCount,groom,unit){
  const {position,detail,color}=head.attributes
  const index=head.index.array
  let start=closeCount
  while(start>=6){
    const type=detail.getZ(index[start-1])
    if(type<2.8 || type>3.1)break
    start-=6
  }
  if(start===closeCount)return {start}
  const pairs=index.subarray(start,closeCount)
  // The importer stores only adjacent two-vertex stations in this span.
  const first=pairs[0]
  const imported=pairs[pairs.length-1]-first+1
  // Eight stations per block, each storing xyz and a signed radius.
  // A zero at the end continues the curve into the next block without
  // a second cap. Earlier grooms consist entirely of single blocks.
  const arcCount=groom.length/32
  const longBlocks=new Uint8Array(arcCount)
  let joins=0
  for(let block=0;block+1<arcCount;block++){
    if(groom[block*32+31]!==0)continue
    longBlocks[block]=longBlocks[block+1]=1
    joins++
  }
  const count=imported+arcCount*16
  const dye=new Float32Array(count*3)
  dye.set(color.array.subarray(3*first,3*(first+imported)))
  const centres=new Float32Array(count*3)
  const binding=new Float32Array(count*3)
  const across=new Float32Array(count*3)
  const tangent=new Float32Array(count*3)
  const bend=new Float32Array(count*2)
  const Index=count<65536 ? Uint16Array : Uint32Array
  const links=new Index(pairs.length+arcCount*42+joins*6)
  const tag=new Uint8Array(count)
  for(let i=0;i<pairs.length;i++)links[i]=pairs[i]-first
  // Keep just the extended cheek locks in the middle distance. Group
  // their triangles in a single tail range of the same mesh.
  const middle=links.length-joins*6-longBlocks.reduce((total,long)=>total+long*42,0)
  let distant=middle
  let cursor=pairs.length
  for(let i=imported;i<count;i+=2){
    const j=3*i
    const k=(i-imported)*2
    centres[j]=centres[j+3]=groom[k]*unit/128
    centres[j+1]=centres[j+4]=1.589+groom[k+1]*unit/128
    centres[j+2]=centres[j+5]=groom[k+2]*unit/128
    const join=groom[k+3]===0 && k%32===28 && k+4<groom.length
    const radius=join ? .5*(groom[k-1]+groom[k+7]) : groom[k+3]
    const brow=radius<0
    const loose=longBlocks[Math.floor(k/32)]
    binding[j+2]=binding[j+5]=brow ? 2.72 : loose ? 3.32 : 3.21
    across[j]=across[j+3]=Math.abs(radius)*unit/1000
    dye[j]=dye[j+3]=brow?.020:.009
    dye[j+1]=dye[j+4]=brow?.011:.007
    dye[j+2]=dye[j+5]=brow?.007:.006
    if(join || (i-imported)%16!==14){
      let link=loose ? distant : cursor
      links[link++]=i
      links[link++]=i+2
      links[link++]=i+1
      links[link++]=i+1
      links[link++]=i+2
      links[link++]=i+3
      if(loose)distant=link
      else cursor=link
    }
  }
  for(let i=0;i<links.length;i+=6)tag[links[i]]=1
  for(let i=0;i<imported;i+=2){
    for(let k=0;k<3;k++){
      const j=3*i+k
      const a=j+3*first
      const half=(position.array[a+3]-position.array[a])*.5
      centres[j]=centres[j+3]=position.array[a]+half
      across[j]=across[j+3]=half
      binding[j]=binding[j+3]=(detail.array[a]+detail.array[a+3])*.5
    }
    // Behind the ear the scan supplies the envelope of a whole lock.
    // Retain its centreline as one tapered strand inside the new wisps.
    const j=3*i
    if(binding[j+2]===3 && centres[j+1]<1.582 && centres[j+2]>-.019){
      const radius=Math.hypot(across[j],across[j+1],across[j+2])
      if(radius>.000105){
        const taper=.085+.915*.000105/radius
        for(let k=j;k<j+6;k++)across[k]*=taper
      }
    }
  }
  for(let i=0;i<count;i+=2){
    const prev=3*(i>0 && tag[i-2] ? i-2:i)
    const next=3*(tag[i] ? i+2:i)
    for(let k=0;k<3;k++){
      const j=3*i+k
      tangent[j]=tangent[j+3]=centres[next+k]-centres[prev+k]
    }
    for(let k=0;k<2;k++){
      const j=2*i+k
      bend[j]=bend[j+2]=binding[next+k]-binding[prev+k]
    }
  }
  const strands=new T.BufferGeometry()
  strands.userData.middle=middle
  strands.setIndex(new T.BufferAttribute(links,1))
  strands.setAttribute('position',new T.BufferAttribute(centres,3))
  strands.setAttribute('detail',new T.BufferAttribute(binding,3))
  strands.setAttribute('across',new T.BufferAttribute(across,3))
  strands.setAttribute('along',new T.BufferAttribute(tangent,3))
  strands.setAttribute('bend',new T.BufferAttribute(bend,2))
  strands.setAttribute('color',new T.BufferAttribute(dye,3))
  return {start,strands}
}

export function attachStrands(face,geometry,skinning,pose){
  if(!geometry)return
  const viewport=new T.Vector4()
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,lights:true,
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...pose, viewport:{value:viewport}
    },
    vertexShader:`
      ${skinning}
      uniform vec4 viewport;
      attribute vec3 detail,across,along;
      attribute vec2 bend;
      varying vec3 coverage;
      varying vec4 fibre;
      void main(){
        float turn=turnAt(position);
        vec3 point=poseHead(position,detail,turn);
        vec3 next=poseHead(position+along,detail+vec3(bend,0.),turnAt(position+along));
        vec3 halfSpan=mix(across,mat3(headPose)*across,turn);
        vec4 eye=modelViewMatrix*vec4(point,1.);
        vec4 clip=projectionMatrix*eye;
        vec3 T=mat3(modelViewMatrix)*(next-point);
        vec3 H=mat3(modelViewMatrix)*halfSpan;
        vec2 perspective=eye.xy/max(.001,-eye.z);
        vec2 tangent=T.xy+perspective*T.z;
        vec2 normal2=vec2(-tangent.y,tangent.x)*inversesqrt(max(1.e-13,dot(tangent,tangent)));
        float scale=.5*viewport.w*projectionMatrix[1][1]/max(.001,clip.w);
        // A strand with a round section still has width when its scanned ribbon turns edge on.
        float radius=max(abs(dot(H.xy+perspective*H.z,normal2)),.32*length(H))*scale;
        bool combed=detail.z>3.1;
        bool brow=detail.z<2.8;
        if(combed || brow)radius=length(H)*scale;
        float side=(gl_VertexID%2==0) ? -1.:1.;
        float fine=detail.z>3.25 ? 1.-smoothstep(.28,.62,radius) : 0.;
        float extent=radius+.76+.68*fine;
        coverage=vec3(side*extent,radius,fine);
        clip.xy+=coverage.x*normal2*clip.w*2./viewport.zw;
        gl_Position=clip;
        float lash=1.-step(2.95,detail.z);
        float under=lash*(1.-smoothstep(1.583,1.588,position.y));
        vec3 tint=vec3(.012,.004,.002)*lash+vec3(.076,.031,.024)*under;
        // Fade sub-pixel filaments into the coarser hair before the
        // mesh changes detail level. Both ends use the same camera scale.
        float distanceScale=-eye.z/projectionMatrix[1][1];
        float distanceFade=detail.z>3.25 ? 1.-smoothstep(1.22,2.73,distanceScale)
                                         : 1.-smoothstep(.46,.88,distanceScale);
        float opacity=mix(.78,.92,lash);
        if(combed){
          vec3 sky=mat3(viewMatrix)*vec3(0.,1.,0.);
          vec3 axis=T*inversesqrt(max(1.e-12,dot(T,T)));
          float reflection=dot(axis,sky-normalize(eye.xyz))+.13;
          float shine=exp2(-8.*reflection*reflection);
          // Damp the broad white streaks running sideways over the ear.
          // A small part of the sky still reaches the temple and the nape.
          float crown=smoothstep(1.58,1.66,position.y);
          tint+=vec3(.046,.045,.039)*shine*(.26+.74*crown);
          opacity=.68;
        }
        if(brow)opacity=.56;
        fibre=vec4(color+tint,opacity*distanceFade);
      }
    `,
    fragmentShader:`
      #include <common>
      #include <lights_pars_begin>
      varying vec3 coverage;
      varying vec4 fibre;
      void main(){
        // Integrate a one-pixel box across a strip, even below one sample.
        float h=coverage.y;
        float overlap=clamp(min(2.*h,h+.5-abs(coverage.x)),0.,1.);
        // Reconstruct subpixel wisps over adjacent samples. A unit-area
        // kernel keeps them from blinking when several cross a pixel edge.
        float strand=1.56*h*exp2(-2.76*coverage.x*coverage.x);
        overlap=mix(overlap,strand,coverage.z);
        float light=.64;
        #if NUM_DIR_LIGHTS > 0
          light=clamp(.64+.17*directionalLights[0].color.g,.45,1.25);
        #endif
        gl_FragColor=vec4(fibre.rgb*light,overlap*fibre.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  material.forceSinglePass=true
  const hair=new T.Mesh(geometry,material)
  hair.name='清灵 · 睫毛与鬓丝'
  hair.onBeforeRender=renderer=>renderer.getCurrentViewport(viewport)
  face.add(hair)
}
