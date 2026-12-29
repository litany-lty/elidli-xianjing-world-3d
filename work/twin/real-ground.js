// Terrain axes are denser on the measured approaches. Use the same
// diagonal and the same elevation samples as the visible triangles.
const {floor,max,min,hypot,abs}=Math
function interval(axis,v){
  let a=0,b=axis.length-1
  while(b-a>1){
    const m=(a+b)>>1
    if(axis[m]>v)b=m
    else a=m
  }
  return a
}

export function elevations({xs,zs},values){
  return (x,z)=>{
    const i=interval(xs,x),j=interval(zs,z)
    const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j])
    const a=i+j*xs.length,b=a+xs.length
    if(u+v<=1)return (values[a]*(1-u-v)+u*values[a+1]+v*values[b])*.05
    return (values[b+1]*(u+v-1)+values[b]*(1-u)+values[a+1]*(1-v))*.05
  }
}

export function measuredSurface(settings,values){
  const {site,route,court,datum,summit,terrain}=settings
  const land=elevations(terrain,values)
  const cells=new Map()
  const key=(x,z)=>floor(x/6)+4096*floor(z/6)
  for(let i=1;i<route.length;i++){
    const [x,z,y,w]=route[i-1],[x1,z1,y1]=route[i]
    const length=hypot(x1-x,z1-z)
    const segment={x,z,y,w,length,dx:(x1-x)/length,dz:(z1-z)/length,grade:(y1-y)/length}
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      const id=key(x+6*u,z+6*v)
      if(!cells.has(id))cells.set(id,[])
      cells.get(id).push(segment)
    }
  }
  function project(x,z){
    const parts=cells.get(key(x,z))
    if(!parts)return null
    let distance=9,point
    for(const p of parts){
      const along=max(0,min(p.length,(x-p.x)*p.dx+(z-p.z)*p.dz))
      const dx=x-p.x-along*p.dx,dz=z-p.z-along*p.dz
      const d=dx*dx+dz*dz
      if(d<distance){
        point={...p,offset:dx*p.dz-dz*p.dx,distance:Math.sqrt(d),level:datum+p.y+along*p.grade}
        distance=d
      }
    }
    return point
  }
  const onCourt=(x,z)=>court && abs(x)<court[0]-.17 && z>=-court[1]+.2 && z<=court[1]+.06
  const deck=(x,z)=>site==='heng' && x>5.96 && x<14.05 && z>71.68 && z<76.71
  const gallery=(x,z)=>site==='heng' && x>=-16 && x<=15.53 && abs(z-4.85)<.76
  const axis=settings.crestAngle
  const c=Math.cos(axis),s=Math.sin(axis)
  function terrace(x,z){
    const dx=x-summit[1],dz=z-summit[2]
    if(site==='tai'){
      const u=c*dx-s*dz,v=s*dx+c*dz
      if(abs(u)<14.6 && v>=-14.24 && v<10.53)return summit[3]-.8
      if(abs(u)<1.54 && v>=10.53 && v<12.77)return summit[3]-.8-(v-10.53)*.141
    }
    return null
  }
  function height(x,z){
    if(deck(x,z))return datum-37
    const top=terrace(x,z)
    if(top!=null)return top
    if(onCourt(x,z) || gallery(x,z))return datum
    const p=project(x,z)
    return p && p.distance<p.w?p.level:land(x,z)
  }
  function canWalk(x,z){
    if(onCourt(x,z) || gallery(x,z) || deck(x,z))return true
    const p=project(x,z)
    if(p && p.distance<p.w-.19)return true
    if(site==='tai'?terrace(x,z)!=null:hypot(x-summit[1],z-summit[2])<3.82)return true
    if(site==='song' && abs(x)<76 && abs(z)<55)return true
    return false
  }
  function cameraFloor(x,z){
    const bed=canWalk(x,z)?height(x,z):land(x,z)
    if(site!=='heng')return bed
    // The platform extends past the pedestrian rail. Lift the lens before
    // reaching the masonry, independently of where the traveller can stand.
    const outside=hypot(max(0,abs(x-10)-4.3),max(0,abs(z-74.34)-2.66))
    const u=max(0,1-outside/1.6)
    return bed+max(0,datum-37-bed)*u*u*(3-2*u)
  }
  function follow(x,z,dx,dz){
    const speed=hypot(dx,dz)
    if(!speed)return [dx,dz]
    if(gallery(x,z) && abs(dx)>.6*speed)return [Math.sign(dx)*speed,(4.85-z)*speed*.7]
    const p=project(x,z)
    if(!p || p.distance>=p.w)return [dx,dz]
    const dot=(p.dx*dx+p.dz*dz)/speed
    if(abs(dot)<.36)return [dx,dz]
    const side=Math.sign(p.offset)*min(.54,max(0,abs(p.offset)-p.w*.075)*1.3)
    const f=Math.sign(dot)*Math.sqrt(1-side*side)
    return [(p.dx*f-p.dz*side)*speed,(p.dz*f+p.dx*side)*speed]
  }
  function slope(x,z,dx,dz){
    const p=project(x,z)
    return p && p.distance<p.w?p.grade*Math.sign(dx*p.dx+dz*p.dz):0
  }
  function passRoof(x,z){
    if(!settings.pass)return 0
    const [u,v,y,yaw]=settings.pass
    const a=x-u,b=z-v
    if(abs(a)>5 || abs(b)>5)return 0
    const c=Math.cos(yaw),s=Math.sin(yaw)
    return abs(a*c-b*s)<3.94 && abs(a*s+b*c)<2.27?y:0
  }
  return {height,canWalk,cameraFloor,land,follow,slope,passRoof}
}
