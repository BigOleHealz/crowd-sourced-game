// Resolved once when the arcade event starts. Opposite contributions cancel.
// An evenly damaged footprint tips toward its first marked bay.
export function damageDirection(samples){
  let x=0,z=0,first=null;
  for(const p of samples){
    const length=Math.hypot(p.x,p.z);
    if(length<.0001)continue;
    first??=p;x+=p.x;z+=p.z;
  }
  if(Math.hypot(x,z)<.001){x=first?.x??0;z=first?.z??1;}
  const length=Math.hypot(x,z);
  return {x:Math.round(x/length*1000)/1000,z:Math.round(z/length*1000)/1000};
}

// Fraction of the struck bays' pull that points one way: 0 for damage spread
// evenly round a storey, 1 for damage all on one side.
export function damageBias(missing){
  let x=0,z=0,total=0;
  for(const id of missing){
    const ox=(id%4+.5)/4-.5,oz=(Math.floor(id%16/4)+.5)/4-.5;
    x+=ox;z+=oz;total+=Math.hypot(ox,oz);
  }
  return total?Math.hypot(x,z)/total:0;
}

