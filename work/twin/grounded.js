// A deep fissure can cut all the way behind a thin flake. Retain only
// connected stone that reaches the lake bed, including detached skerries.
export function grounded(positions,indices,roots,anchors){
  const links=new Uint32Array(positions.length/3+1)
  // Index zero represents the bed even when the first vertex is above it.
  for(let i=1;i<links.length;i++)links[i]=positions[3*i-2]<0?0:i
  function root(i){
    while(links[i]!==i)i=links[i]=links[links[i]]
    return i
  }
  for(let i=0;i<indices.length;i+=3){
    const a=root(indices[i]+1),b=root(indices[i+1]+1),c=root(indices[i+2]+1)
    links[a]=links[b]=links[c]=Math.min(a,b,c)
  }
  if(roots){
    for(let i=0;i<roots.length;i++)if(root(anchors[i]+1)!==0)roots[i]=-1
  }
  return indices.filter(i=>root(i+1)===0)
}
