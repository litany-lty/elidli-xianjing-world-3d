import {rgb,seed} from './sculpt.js'
import {openLake} from './lake-ground.js'

const {sin,cos,max,min}=Math

// Unlike a stack rising through the water, a bed on the forest floor
// breaks along the hillside. Its toe, overhang and snow ledge all share
// a strike. Sample each fragment on the original slope before lifting it.
export function raisedBeds(bank){
  const rng=seed(158721)
  const outline=[[-1,-.32],[-.64,-.86],[.57,-1],[1,-.29],[.79,.58],[-.29,.97],[-.94,.46]]
  return function bed(surface,roots,span,first,count){
    const left=surface(-.5,0),right=surface(.5,0)
    const strike=Math.atan2(right.z-left.z,right.x-left.x)+.42*(rng()-.5)
    const tilt=.78*(rng()-.5)
    const hue=rgb(rng()<.73?0x48545e:0x615954)
    const direction=rng()>.5?1:-1
    function fragment(along,down,width,depth,rise){
      const p=surface(along*direction,down)
      if(p.y<.07)return
      const yaw=strike+.29*(rng()-.5)
      const c=cos(yaw),s=sin(yaw)
      // Leave space around existing roots, including the young trees
      // tucked under a mature crown. Only the new stone can shrink.
      let space=1
      for(const root of roots){
        const x=root.x-p.x,z=root.z-p.z
        if(root.y>p.y+rise+.64*width)continue
        const side=max(0,Math.abs(c*x+s*z)-.14)/width
        const cross=max(0,Math.abs(c*z-s*x)-.14)/depth
        space=min(space,.82*max(side,cross))
      }
      if(space<.35)return
      width*=space
      depth*=space
      rise*=space
      const rock=hue.clone().multiplyScalar(.75+.49*rng())
      const start=bank.positions.length/3
      const tall=rise>.49
      const cleft=tall && width>1.17
      const rows=cleft?5:tall?4:3
      const roll=.61*(rng()-.5)
      const lean=width*.33*(rng()-.5)
      const shelf=.39+.39*rng()
      const top=p.y+rise
      const lip=min(.18,.26*rise)
      for(let i=0;i<outline.length;i++){
        const a=width*(outline[i][0]+.17*(rng()-.5))
        const b=depth*(outline[i][1]+.18*(rng()-.5))
        const split=rng()-.5
        const rim=max(p.y+.37*rise,top+tilt*a+roll*b+2.35*lip*split)
        const ring=(u,v,y,sky)=>bank.point(p.x+c*u-s*v,y,p.z+s*u+c*v,rock,-1,sky)
        // Drive the buttress through the bank. A shallow foot would
        // leave a horizontal gap on the downhill side of steep gullies.
        ring(1.06*a,1.09*b,-.46,.41)
        if(cleft)ring(a*(.98+.21*split),b*(.94-.26*split),p.y-.32*depth*(1+split),.65)
        if(tall)ring(a*(.77+.37*split),b*(.76-.27*split),p.y+(.17+.26*split)*(rim-p.y),.47)
        ring(a*(.87+.18*split)+lean,b*(.91+.17*split),rim-lip,.78)
        ring(a*(shelf+.29*split)+lean,b*(shelf-.24*split),rim,1)
        const here=start+i*rows,next=start+((i+1)%outline.length)*rows
        for(let j=1;j<rows;j++)bank.quad(here+j-1,here+j,next+j,next+j-1)
      }
      const cap=bank.point(p.x+c*lean,top+.44*lip,p.z+s*lean,rock,-1,1)
      for(let i=0;i<outline.length;i++){
        const edge=start+(i+1)*rows-1
        const next=start+(1+(i+1)%outline.length)*rows-1
        bank.indices.push(cap,next,edge)
      }
      // Reduce the sky visible to snow under the overhang, using the
      // actual strike of this fragment. Keep deeper forest shade intact.
      if(width<.49)return
      for(let id=first;id<first+count;id++){
        const x=bank.positions[3*id]-p.x,z=bank.positions[3*id+2]-p.z
        if(Math.abs(x)>2*width+1 || Math.abs(z)>2*width+1)continue
        const along=(c*x+s*z)/(width+.94)
        const across=(c*z-s*x)/(depth+.87)
        const above=(bank.positions[3*id+1]-p.y)/(depth+rise)
        const d=along*along+across*across+.37*above*above
        if(d<1)bank.uv[2*id+1]=min(bank.uv[2*id+1],.42+.58*d)
      }
    }
    const height=span*(.21+.47*rng())
    fragment(0,0,span,.56*span,height)
    fragment(-.68*span,.51*span,.64*span,.39*span,.68*height)
    fragment(.86*span,-.12*span,.55*span,.43*span,.48*height)
    for(let i=0;i<3;i++){
      const size=span*(.091+.23*rng())
      fragment(span*(rng()-.93),span*(.69+.58*rng()),size,.71*size,.47*size)
    }
  }
}

// Work from the actual shoreline. A tilted block, a sheared neighbour
// and the smaller fragments beneath share a strike and a snow shelf.
// The upper rings are inset and the toe continues below the water.
export function rockShelves(bank){
  const rng=seed(701973)
  const plan=[[-1,-.52],[-.51,-1],[.47,-.88],[1,-.26],[.74,.71],[-.47,1],[-.94,.47]]
  function block(x,z,width,depth,rise,yaw,tilt,fall,tone){
    const c=cos(yaw),s=sin(yaw)
    const along=rise*tilt,across=rise*fall
    const reach=Math.hypot(width,depth)+Math.hypot(along,across)
    const radial=Math.hypot((x-openLake.x)/openLake.width,(z-openLake.z)/openLake.depth)
    if(radial<1+(11.5+reach)/min(openLake.width,openLake.depth))return
    const shear=(rng()-.5)*.68
    const folded=(rng()-.5)*.49
    const cleft=rng()*6.28
    const exposed=min(1,rise/2.18)
    // The bevel and the joint merge on the smallest shoreline chips
    // after the map's 16-bit quantisation. Keep just the bevel there.
    const rings=rise>1.63?7:rise>.43?4:3
    const terraces=.42+.36*rng()
    const size=.53+.42*rng(),crown=.29+.36*rng()
    const start=bank.positions.length/3
    const count=plan.length
    for(let i=0;i<count;i++){
      const r=.86+.25*rng()
      const a=(plan[i][0]+.31*(rng()-.5))*width*r
      const b=(plan[i][1]+.23*(rng()-.5))*depth*r
      const y=max(.34*rise,rise*(.77+.29*rng())+shear*a+folded*b)
      const crimp=.11*exposed*sin(3.75*i+cleft)
      const cut=y*(terraces+.125*(rng()-.5))
      const bevel=min(.19*rise,.116+.14*depth)
      const ring=(u,v,h,sky)=>bank.point(x+c*u-s*v,h,z+s*u+c*v,tone,-1,sky)
      ring(1.22*a,1.26*b,-.69,.28)
      const run=a*(.72+.31*rng())+along*terraces,slip=b+.76*across*terraces
      if(rings===7){
        ring(1.14*a+along*.15,b*1.13+across*.16,cut*.43,.67)
        ring(a*(.87+crimp)+along*.43,b*(.91+crimp)+across*.51,cut*.88,.42)
        ring(run+.18*a,slip+.136*b,cut,.79)
      }
      const lip=max(.044,y-bevel)
      if(rings>3)ring(run,slip,min(.79*y,cut*1.13,lip-.023),.76)
      ring(a*(size+crimp)+along,b*(size+crimp)+across,lip,.92)
      ring(a*crown+along,b*crown+across,max(.098,y),1)
      const here=start+rings*i,next=start+rings*((i+1)%count)
      for(let j=0;j<rings-1;j++)bank.quad(here+j,here+j+1,next+j+1,next+j)
    }
    const peak=bank.point(x+c*along-s*across,rise*(.92+.13*rng()),z+s*along+c*across,tone,-1,1)
    for(let i=0;i<count;i++){
      const a=start+rings*(i+1)-1,b=start+rings*(1+(i+1)%count)-1
      bank.indices.push(peak,b,a)
    }
  }

  return function outcrop(p,along,side,scale,cliff){
    const yaw=along+.47*(rng()-.5)
    const c=cos(yaw),s=sin(yaw)
    const fall=-side*(.058+.173*rng()),tilt=.67*(rng()-.51)
    const stone=rgb(rng()>.36?0x4b5460:0x595656)
    const size=scale*(.76+.53*rng())
    const height=scale*(cliff?1.67+1.65*rng():.34+.53*rng())
    const count=cliff?4:2
    const strike=rng()<.5?-1:1
    function shard(u,v,r,h){
      const x=p.x+c*u-s*v,z=p.z+s*u+c*v
      const dye=stone.clone().multiplyScalar(.72+.51*rng())
      block(x,z,r,r*(.48+.49*rng()),h,yaw+.53*(rng()-.5),tilt,fall,dye)
    }
    for(let i=0;i<count;i++){
      const bias=i/(count-1)
      const width=size*(.49+.39*rng())*(1-.43*bias)
      const u=(.91*i-.7)*size*strike
      const v=side*size*(.54*rng()-.43+.33*bias)
      shard(u,v,width,height*(1-.77*bias)*(.76+.42*rng()))
      if(!cliff&&rng()>.28)continue
      const slip=size*(.22+.51*rng())
      shard(u+.77*width,v+side*width,slip,slip*(.57+.55*rng()))
    }
    if(cliff){
      // Narrow splinters stand against the main block. Their inclined
      // tops divide the broad shear face into several unequal flutes.
      for(let i=0;i<5;i++){
        const u=(.76*i-1.41)*size*strike
        const v=side*size*(.38+.39*rng())
        const r=size*(.164+.32*rng())
        const h=height*(.22+.65*rng())*(1-.144*i)
        shard(u,v,r,h)
      }
      for(let i=0;i<3;i++){
        const r=size*(.11+.26*rng())
        shard((3.7*rng()-1.39)*strike*size,side*(.97+1.25*rng())*size,r,r*(.32+.58*rng()))
      }
    }
  }
}
