// Sample both the fitted masonry shoulders and the surveyed mountains in
// metres. Projecting across each rock face preserves the scale at a cliff.
export const faceSample=`
  float stonePlane(sampler2D field,vec3 uvw,vec3 weights){
    return dot(weights,vec3(texture2D(field,uvw.zy).r,
                            texture2D(field,uvw.xz).r,
                            texture2D(field,uvw.xy).r));
  }

  // Lightness, displacement, lichen, and the dry rim of a fracture.
  vec4 schist(vec3 p,vec3 n,sampler2D cliff,sampler2D slab,sampler2D noiseField,float distanceToEye){
    vec3 w=n*n;
    w*=w;
    w/=max(.001,w.x+w.y+w.z);
    vec2 fault=vec2(.74*p.x+.68*p.z+.126*p.y,p.y-.209*p.x+.118*p.z);
    float pitch=texture2D(noiseField,fault*vec2(.0048,.0031)).r-.5;
    float bedding=texture2D(noiseField,(p.xz+.21*p.y)*.013+.067*pitch).r-.5;
    vec3 warped=p+vec3(.13*p.y+.74*pitch,-.087*p.x+.171*p.z+.68*bedding,-.084*p.y+.35*pitch);
    float seam=stonePlane(cliff,warped*vec3(.022,.013,.022)+pitch*.057,w);
    float split=stonePlane(cliff,warped*vec3(.076,.069,.076)+vec3(.32,.04,.77)+bedding*.041,w);
    float grit=stonePlane(slab,warped*.275+vec3(.032*bedding,.016*pitch,.041*pitch),w)-.67;
    float gritBand=1.-smoothstep(85.,690.,distanceToEye);
    vec2 plane=vec2(p.x-.572*p.z+.082*p.y,fault.y);
    float sheet=texture2D(noiseField,plane*vec2(.014,.097)+.29*pitch+.068*grit).r-.5;
    float crack=texture2D(noiseField,fault*vec2(.152,.025)+.22*bedding+.041*grit).r-.5;
    float line=abs(crack+.32*sheet+.174*pitch);
    float bed=abs(sheet+.19*crack);
    float joint=(1.-smoothstep(.002,.034,line))*(1.-smoothstep(.018,.117,fwidth(crack)));
    float crossBed=(1.-smoothstep(.003,.04,bed))*(1.-smoothstep(.022,.14,fwidth(sheet)));
    float groove=(.71*joint*smoothstep(-.16,.18,sheet+.4*pitch)
                 +.47*crossBed*smoothstep(-.21,.26,bedding+crack));
    float vein=smoothstep(.056,.18,sheet)*smoothstep(.42,.64,.53+crack+.6*grit)*gritBand;
    float tone=clamp(.397+3.22*seam+2.63*split+.55*pitch+.48*bedding,.28,1.52);
    tone*=clamp(1.+.95*grit*gritBand+.52*sheet+.38*crack,.49,1.43)*(1.-.78*groove);
    float relief=.327*seam+.083*split+.042*grit+.043*sheet-.029*groove;
    float lichen=smoothstep(.135,.38,.14*n.y+.72*bedding+.67*sheet+.39*grit+.32*crack);
    // Centimetre scales on a fresh split and broad, tilted beds on a dry
    // ledge. Keep the edge and its shaded side together as their width
    // approaches one pixel. The same coordinates carry onto fitted rocks.
    if(distanceToEye<186.){
      float close=1.-smoothstep(43.,182.,distanceToEye);
      vec3 beddingUV=warped*vec3(.187,.343,.187)+.043*sheet+.018*grit;
      float flakes=stonePlane(cliff,beddingUV,w);
      float quartz=stonePlane(slab,warped*.722+.12*flakes,w)-.67;
      float tilt=dot(p,vec3(-.248,.917,.306));
      float planeCut=tilt+.79*sheet+.367*crack+.53*flakes+.151*quartz;
      float seamWidth=clamp(fwidth(planeCut),.009,.34);
      // Split only where two beds meet. Uneven strata thin out and
      // reappear on the other side of a slip in the cliff.
      float slip=smoothstep(-.082,.023,crack+.3*sheet-.16*bedding);
      float s=fract(.392*planeCut+.213*slip+.95*bedding+1.47*pitch+.085*sin(1.56*tilt))-.5;
      float broken=smoothstep(-.075,.211,crack+.87*grit-.8*sheet+.8*pitch);
      float slot=1.-smoothstep(.006,.021+.62*seamWidth,abs(s));
      float rim=1.-smoothstep(.008,.042+seamWidth,abs(s-.033));
      float cleft=broken*(1.-smoothstep(.039,.219,seamWidth));
      float lip=cleft*(.51*rim-1.17*slot);
      tone*=mix(1.,clamp(.74+2.42*flakes+.74*quartz+.78*grit+.73*lip,.33,1.53),close);
      relief+=close*(.132*flakes+.016*quartz+.047*lip);
      vein+=close*(.26*cleft*rim+.37*smoothstep(.149,.345,quartz+.6*grit));
      lichen=max(lichen,close*smoothstep(.207,.526,bedding+.74*sheet-.48*grit+.235*n.y));
    }
    #ifdef HUA_CREST
      // The camera can skim the cap. Keep quartz in the albedo, but
      // soften the sub-centimetre normal changes underneath the sword.
      relief*=mix(.125,.84,smoothstep(5.,35.,distanceToEye));
    #endif
    return vec4(tone,relief,lichen,vein);
  }
`

