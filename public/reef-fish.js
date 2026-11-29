// Body length is in metres. The identifiers are shared by schools and fishing.
export const fishSpecies={
// value multiplies a speared fish's length in centimetres into points: the
// scarce, fast-patrolling barracuda is the prize, spadefish sit in between.
  'coral-fish':{name:'Coral fish',length:.58,height:.40,width:.12,habitat:'reef',value:1},
  'atlantic-spadefish':{name:'Atlantic spadefish',length:.52,height:.37,width:.103,habitat:'marina',value:1.4},
  'great-barracuda':{name:'Great barracuda',length:1.20,height:.18,width:.139,habitat:'offshore',value:2.2},
};

// Keep each oval inside a known stretch of open water, clear of pilings and hulls.
export const fishSchools=[
  {species:'atlantic-spadefish',x:82,z:-426,depth:1.64,rx:3,rz:1.8,count:7},
  {species:'coral-fish',x:94,z:-411,depth:1.34,rx:3,rz:2,count:9},
  {species:'coral-fish',x:76,z:-377,depth:1.39,rx:3.5,rz:2.4,count:10},
  {species:'great-barracuda',x:96,z:-369,depth:1.83,rx:5.6,rz:3,count:3},
  {species:'atlantic-spadefish',x:8,z:-317,depth:1.56,rx:4.5,rz:2.4,count:6},
  {species:'coral-fish',x:-4,z:-315,depth:1.23,rx:3.4,rz:1.8,count:8},
  {species:'great-barracuda',x:89,z:-243,depth:1.71,rx:6.4,rz:3.2,count:3},
  {species:'coral-fish',x:80,z:-215,depth:1.12,rx:4.0,rz:2.3,count:8},
];

// The largest fish of each species (top of the size range) count as trophies.
export const trophyScale=1.06;

// A spear passing near a school makes it bolt away from that point, then drift
// back to its loop. This is a pure function of the startle record, so the
// server's hit test and every client's view agree without per-tick simulation.
export const startleSeconds=4;
const boltDistance=1.5;
function smooth(a,b,x){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
function bolt(out,school,index,seconds,startle){
  const age=seconds-startle.tick/30;
  if(!(age>0 && age<startleSeconds))return;
  let ax=out.x-startle.x,az=out.z-startle.z,len=Math.hypot(ax,az);
  // Jitter each fish's escape heading so the school fans out instead of sliding.
  const spread=Math.sin(index*1.7+school.x)*.6;
  if(len<.05){ax=Math.cos(index*2.39996);az=Math.sin(index*2.39996);len=1;}
  const c=Math.cos(spread),s=Math.sin(spread),ux=(ax*c-az*s)/len,uz=(ax*s+az*c)/len;
  const reach=boltDistance*(1-Math.exp(-age*3.2))*(1-smooth(1.4,startleSeconds,age));
  out.x+=ux*reach;out.z+=uz*reach;
  // Face the escape direction while darting out, then turn back to the loop.
  const away=Math.atan2(ux,uz),turn=(1-smooth(.15,1.6,age))*smooth(0,.12,age);
  out.yaw+=Math.atan2(Math.sin(away-out.yaw),Math.cos(away-out.yaw))*turn;
  out.roll+=.35*turn*Math.sin(age*14+index);
}

export function fishPose(school,index,seconds,out={},startle) {
  const phase=index*2.39996+school.z*.13;
  const t=seconds*(school.species==='great-barracuda'?.18:.26)+school.x*.18+index*.14;
  const rx=school.rx*(1+.19*Math.cos(phase)),rz=school.rz*(1+.22*Math.sin(phase));
  out.x=school.x+rx*Math.cos(t)+.36*Math.sin(phase);
  out.z=school.z+rz*Math.sin(t)+.30*Math.cos(phase);
  out.depth=school.depth+.29*Math.sin(phase)+.11*Math.sin(1.9*t+phase);
  out.yaw=Math.atan2(-rx*Math.sin(t),rz*Math.cos(t));
  out.roll=.08*Math.cos(t+phase);
  out.scale=.84+.24*(.5+.5*Math.sin(phase));
  if(startle)bolt(out,school,index,seconds,startle);
  return out;
}
