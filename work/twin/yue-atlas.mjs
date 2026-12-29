import {crc32, deflateSync} from 'node:zlib'

// Sprays are painted once at map build time. Grey carries leaf relief and
// exposure, while vertex colours carry season, species and crown shading.
const {cos,sin,min,max,round}=Math
const tile=512
const size=2*tile
const width=size*2
let atlas

function chunk(tag,data){
  const block=Buffer.alloc(12+data.length)
  block.writeUInt32BE(data.length)
  block.write(tag,4)
  data.copy(block,8)
  block.writeUInt32BE(crc32(block.subarray(4,-4)),block.length-4)
  return block
}

function png(pixels){
  const header=Buffer.alloc(13)
  header.writeUInt32BE(size,0)
  header.writeUInt32BE(size,4)
  header[8]=8
  header[9]=4 // greyscale and alpha
  const rows=Buffer.alloc(size*(2*size+1))
  for(let y=0;y<size;y++){
    let write=y*(2*size+1)+1
    for(let x=0;x<size;x++){
      const k=2*(y*width+x)
      const a=pixels[k],b=pixels[k+1],c=pixels[k+width],d=pixels[k+width+1]
      const coverage=Number(a>0)+Number(b>0)+Number(c>0)+Number(d>0)
      rows[write++]=coverage?round((a+b+c+d)/coverage):0
      rows[write++]=round(255*coverage/4)
    }
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
}

const maple=[[-.72,.02],[-.5,.24],[-.92,.47],[-.67,.48],[-.77,.72],
  [-.31,.59],[-.34,.87],[-.18,.8],[0,1.26],[.18,.83],[.32,.92],[.29,.57],
  [.77,.73],[.68,.48],[.94,.44],[.49,.21],[.67,.02],[.27,.13]]
const fan=[[-.83,.58],[-.74,.74],[-.62,.86],[-.55,.78],[-.52,.96],[-.31,1.04],
  [-.12,1.1],[0,.69],[.09,1.12],[.29,1.04],[.41,.98],[.55,.82],[.55,.93],
  [.73,.76],[.81,.53]]

function paint(pixels,index){
  let state=78514+index
  function random(){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  const x0=index%2*tile*2
  const y0=index<2?0:tile*2
  const stride=tile*2
  // All shapes are thin triangles, rasterised twice as large to preserve
  // individual needles. Keep a transparent gutter around every spray.
  function tri(a,b,c,tone){
    const low=min(a[1],b[1],c[1]),high=max(a[1],b[1],c[1])
    for(let y=max(16,Math.ceil(2*low));y<min(stride-16,2*high);y++){
      const scan=y*.5
      const x=(p,q)=>2*(p[0]+(q[0]-p[0])*(scan-p[1])/(q[1]-p[1]))
      const ab=(a[1]>scan)!==(b[1]>scan)
      const bc=(b[1]>scan)!==(c[1]>scan)
      const left=ab?x(a,b):x(a,c),right=bc?x(b,c):x(a,c)
      const start=max(16,round(min(left,right)))
      const end=min(stride-16,round(max(left,right)))
      const row=(y0+stride-1-y)*width+x0
      if(end>start)pixels.fill(tone,row+start,row+end)
    }
  }
  function stem(a,b,r,tone){
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
    const dx=r*sin(angle),dy=r*cos(angle)
    const p=[a[0]+dx,a[1]-dy],q=[b[0]-.56*dx,b[1]+.56*dy]
    tri(p,q,[a[0]-dx,a[1]+dy],tone)
    tri(p,q,[b[0]+.56*dx,b[1]-.56*dy],tone)
  }
  function needle(p,angle,length,r,tone){
    const x=sin(angle),y=cos(angle)
    tri([p[0]+r*y,p[1]-r*x],[p[0]-r*y,p[1]+r*x],
      [p[0]+x*length,p[1]+y*length],tone)
  }
  function leaf(p,angle,s,tone){
    const x=sin(angle),y=cos(angle),aspect=.42+.63*random()
    const base=[p[0]+x*s*.5,p[1]+y*s*.5]
    stem(p,base,1.25,.6*tone)
    let prev
    for(const [u,v] of index===2?maple:fan){
      const pt=[base[0]+s*(v*x+aspect*u*y),base[1]+s*(v*y-aspect*u*x)]
      if(prev)tri(base,prev,pt,min(255,tone*(.94+.1*u+.11*random())))
      prev=pt
    }
    if(index===2)needle(base,angle,s,.72,min(255,tone*1.16))
  }
  // Side branches occupy irregular lobes with sky between them. Preserve
  // the exposed underside and join all stems at the same point on the twig.
  const origin=[256,41]
  const count=index<2?17:20
  for(let j=0;j<count;j++){
    const a=j*2.39996+.17*random(),r=Math.sqrt((count-j)/count)
    const tip=[260+171*r*cos(a),287+132*r*sin(a)+21*random()]
    const elbow=[256+(tip[0]-256)*.47+26*(random()-.5),65+.24*tip[1]+40*random()]
    stem(origin,elbow,4,68+17*random())
    stem(elbow,tip,2.62,89+24*random())
    const bearing=Math.atan2(tip[0]-elbow[0],tip[1]-elbow[1])
    const light=128+50*random()+.13*tip[1]
    const nodes=index<2?7:5
    for(let k=0;k<nodes;k++){
      const t=.42+.58*k/(nodes-1)
      const joint=[elbow[0]+t*(tip[0]-elbow[0]),elbow[1]+t*(tip[1]-elbow[1])]
      const angle=bearing*.65+(k%2?1:-1)*(.46+.94*random())*(1.28-t)
      const reach=(31+28*random())*(1.24-.58*t)
      const end=[joint[0]+reach*sin(angle),joint[1]+reach*cos(angle)]
      const tone=light*(.61+.43*t)
      stem(joint,end,1.59,tone*.59)
      if(index===0){
        for(let i=0;i<54;i++){
          const p=[end[0]+10*(random()-.5),end[1]-8*random()]
          needle(p,angle*.67+2.89*(random()-.5),19+42*random(),.81+1.36*random(),
            min(255,tone*(.58+.66*random())))
        }
      }else if(index===1){
        for(let i=0;i<16;i++){
          const along=i*3.35
          const p=[end[0]+along*sin(angle),end[1]+along*cos(angle)]
          const heading=angle+(i%2?1:-1)*(.65+.35*random())
          const span=24+15*random()-along*.36
          for(let n=-2;n<=2;n++){
            needle(p,heading+.19*n,span+6*random(),2.45,tone*(.67+.38*random()))
          }
        }
      }else{
        for(let i=0;i<5;i++){
          const turn=angle+2.55*i
          const p=[end[0]+9*sin(turn),end[1]+9*cos(turn)]
          leaf(p,turn,12+14*random(),tone*(.72+.43*random()))
        }
      }
    }
  }
}

export function needleAtlas(){
  if(!atlas){
    const pixels=new Uint8Array(width*width)
    for(let i=0;i<4;i++)paint(pixels,i)
    atlas=png(pixels)
  }
  return atlas
}
