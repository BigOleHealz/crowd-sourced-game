// Metre-scale layout shared by the walkable shell, rendered fixtures, the cast
// and their choreography. Local u runs along the long axis (u>0 is the bar end,
// u<0 the VIP room) and v runs from the bay wall (v<0) to the street door (v>0).
export const club={x:-71,z:10,floor:.8,w:9.8,d:18.8,yaw:Math.PI/2,h:4.2};
const U=club.d/2,V=club.w/2,H=club.h;
export const stageTop=.27;
export const clubPoint=(u,v)=>({x:club.x+v,z:club.z-u});
export const clubDoor=clubPoint(0,V+.01);
export const clubSeat={...clubPoint(-8.62,0),y:club.floor,yaw:0};
export const clubAisle={...clubPoint(-7.45,0),y:club.floor};
export const clubSpeaker={...clubPoint(0,-4.2),y:3.2};

// Named fixtures the renderer and choreography both use.
export const lucero={
  U,V,H,door:1.0,
  stage:{u0:-3.2,u1:3.2,v0:-4.74,v1:-2.4},
  runway:{u0:-.65,u1:.65,v0:-2.4,v1:.1},
  tip:{u:0,v:1.05,r:1.25},
  mainPole:{u:0,v:1.05},
  stagePoles:[{u:-2.05,v:-3.55},{u:2.05,v:-3.55}],
  vipPole:{u:-6.35,v:-3.3},
  partition:-5.0,vipGap:[1.5,3.3],
  bar:{u:7.0,v0:-3.6,v1:3.0,top:1.1},
  backBar:{u:9.06,v0:-4.6,v1:3.7},
  booths:[{u:3.05,dir:1},{u:4.85,dir:1},{u:-2.85,dir:1}],
  dj:{u:-4.15,v:-3.85},
  privateSpot:{u:-6.75,v:0},
  host:{u:-4.45,v:2.4},
  tables:[{u:2.15,v:1.1},{u:-2.15,v:1.1},{u:1.75,v:-1.35},{u:-1.75,v:-1.35},{u:4.8,v:-3.3},{u:4.75,v:.2}],
  lounge:{u:4.8,v:-4.38},
};
const L=lucero;

const parts=[];
function solid(role,u,v,w,d,bottom,h,color){
  parts.push({role,u,v,w,d,bottom,h,color});
}
// Shell: two end walls, the bay wall, the street front with its doorway, roof.
for(const side of [-1,1]){
  solid('wall',side*(U-.08),0,.16,2*V,0,H,0x1b1720);
  solid('front',side*(U+L.door)/2,V-.08,U-L.door,.16,0,H,0x1d1a22);
}
solid('back',0,-(V-.08),2*U,.16,0,H,0x1b1720);
solid('lintel',0,V-.08,2*L.door,.16,2.62,H,0x1d1a22);
solid('roof',0,0,2*U+.18,2*V+.2,H,H+.25,0x18151c);
// Main stage, runway and the round thrust around the centre pole.
{
  const s=L.stage,r=L.runway,t=L.tip;
  solid('stage',(s.u0+s.u1)/2,(s.v0+s.v1)/2,s.u1-s.u0,s.v1-s.v0,0,stageTop,0x15131a);
  solid('stage',(r.u0+r.u1)/2,(r.v0+r.v1)/2,r.u1-r.u0,r.v1-r.v0,0,stageTop,0x15131a);
  const inner=t.r*Math.SQRT2*.98,bar=t.r*.86;
  solid('stage',t.u,t.v,inner,inner,0,stageTop,0x15131a);
  solid('stage',t.u,t.v,2*t.r*.9,bar,0,stageTop,0x15131a);
  solid('stage',t.u,t.v,bar,2*t.r*.9,0,stageTop,0x15131a);
}
// Bar counter and the back bar shelving.
solid('bar',L.bar.u,(L.bar.v0+L.bar.v1)/2,.62,L.bar.v1-L.bar.v0,0,L.bar.top,0x231b1d);
solid('backbar',L.backBar.u,(L.backBar.v0+L.backBar.v1)/2,.42,L.backBar.v1-L.backBar.v0,0,2.75,0x1c1719);
// Booths along the street wall: a padded bench against the wall and a table.
for(const b of L.booths){
  solid('bench',b.u,V-.56,1.56,.8,0,.44,0x5c1530);
  solid('backrest',b.u,V-.25,1.58,.2,.32,1.18,0x4a1027);
  solid('table',b.u,V-1.42,.62,.62,0,.74,0x1a1517);
}
// Cocktail tables around the runway and a lounge sofa on the bay wall.
for(const t of L.tables)solid('table',t.u,t.v,.5,.5,0,.74,0x1a1517);
solid('bench',L.lounge.u,L.lounge.v,2.3,.72,0,.42,0x5c1530);
solid('backrest',L.lounge.u,-(V-.26),2.3,.2,.3,1.05,0x4a1027);
// DJ booth beside the stage.
solid('dj',L.dj.u,L.dj.v,1.1,1.5,0,1.08,0x15131a);
// VIP partition with its roped gap, the U-shaped sofa and a low table.
{
  const [g0,g1]=L.vipGap,u=L.partition;
  solid('partition',u,(-(V-.16)+g0)/2,.16,g0+(V-.16),0,2.6,0x241420);
  solid('partition',u,(g1+V-.16)/2,.16,V-.16-g1,0,2.6,0x241420);
  solid('bench',-8.72,0,.85,3.4,0,.44,0x3e0a1c);
  solid('backrest',-9.12,0,.2,3.4,.32,1.2,0x300816);
  for(const side of [-1,1])solid('bench',-7.85,side*2.1,1.1,.8,0,.44,0x3e0a1c);
  solid('table',-8.7,2.9,.5,.5,0,.55,0x18141a);
}
export const clubFixtures=parts;
export const clubSolids=parts.map(p=>({...p,...clubPoint(p.u,p.v),w:p.d,d:p.w}));
export const inClub=p=>p && p.y>=.61 && p.y<H+.75 && Math.abs(p.x-club.x)<V-.05 && Math.abs(p.z-club.z)<U-.08;
export const inBoothAisle=p=>inClub(p) && Math.hypot(p.x-clubAisle.x,p.z-clubAisle.z)<1.14;
export const nearClubDoor=p=>p && p.y<3.15 && Math.abs(p.z-clubDoor.z)<1.37 && Math.abs(p.x-clubDoor.x)<1.35;
export function leaveClubSeat(player){
  delete player.clubSince;
  Object.assign(player.state,clubAisle,{vy:0,grounded:true});
  player.moving=player.sprint=false;
}
export function seatAtClub(player,ticks,players){
  if(!player.life.hp || player.life.fall || !player.state.grounded || !inBoothAisle(player.state))return false;
  for(const other of players.values())if(other.clubSince!=null)return false;
  player.clubSince=ticks;Object.assign(player.state,clubSeat,{stance:null,vy:0,grounded:true});
  player.yaw=clubSeat.yaw;player.moving=player.sprint=false;return true;
}

// ---- Choreography -------------------------------------------------------
// Each routine is a loop of segments. Every segment knows where the dancer
// stands (u,v), which way she faces (local angle: 0 faces +u, pi/2 faces the
// door) and which move she performs. The server places the hit volume from
// the same function the renderer uses for the body, so both always agree.
export const BPM=100;
const TAU=Math.PI*2;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function routine(start,steps){
  let cur={...start},t=0;
  const segs=[];
  for(const s of steps){
    const seg={...s,t0:t,t1:t+s.dur,from:{...cur}};
    const end=place(seg,s.dur);
    seg.to={u:end.u,v:end.v,face:end.face,lift:end.lift};
    cur=seg.to;t=seg.t1;segs.push(seg);
  }
  // Loops start where they end, facing the way the last step left her.
  segs[0].from.face=cur.face;
  return {segs,period:t};
}
// Position along one segment at time tau since it started.
function place(seg,tau){
  const f=seg.from,k=seg.kind;
  if(seg.walk){
    const d=Math.hypot(seg.walk.u-f.u,seg.walk.v-f.v),move=ease(tau/seg.dur);
    const face=d>.05?Math.atan2(seg.walk.v-f.v,seg.walk.u-f.u):f.face;
    let heading=f.face+wrap(face-f.face)*ease(tau/.45);
    if(seg.walk.face!=null)heading+=wrap(seg.walk.face-heading)*ease((tau-seg.dur+.7)/.7);
    return {u:f.u+(seg.walk.u-f.u)*move,v:f.v+(seg.walk.v-f.v)*move,face:heading,lift:0};
  }
  if(seg.orbit){
    const o=seg.orbit,du=f.u-o.u,dv=f.v-o.v,r0=Math.hypot(du,dv);
    const a0=Math.atan2(dv,du),a=a0+(o.w??0)*tau,blend=ease(tau/.6);
    const r=r0+(o.r-r0)*blend;
    // Tangent facing keeps the pole at the hand on side sign(w); "out" faces away.
    const face=o.facing==='out'?a:o.facing==='in'?a+Math.PI:a+Math.sign(o.w||1)*Math.PI/2;
    const lift=o.lift?o.lift(tau/seg.dur):0;
    return {u:o.u+r*Math.cos(a),v:o.v+r*Math.sin(a),face:f.face+wrap(face-f.face)*ease(tau/.5),lift};
  }
  const face=seg.face??f.face;
  return {u:f.u,v:f.v,face:f.face+wrap(face-f.face)*ease(tau/.6),lift:0};
}
const T=L.mainPole,P1=L.stagePoles[0],P2=L.stagePoles[1],D=Math.PI/2;
const spinLift=x=>.42*Math.sin(Math.PI*Math.min(1,x*1.15));
// Main stage: Luz works the centre pole, takes the runway, owns the stage.
const luzRoutine=routine({u:T.u-.42,v:T.v,face:0},[
  {dur:5.2,kind:'walkaround',orbit:{...T,r:.42,w:.95}},
  {dur:3.4,kind:'spin',orbit:{...T,r:.36,w:2.3,lift:spinLift}},
  {dur:2.4,kind:'walkaround',orbit:{...T,r:.42,w:.8}},
  {dur:4.4,kind:'backslide',orbit:{...T,r:.24,w:0,facing:'out'}},
  {dur:2.2,kind:'hairflip',face:D},
  {dur:3.2,kind:'sway',face:D},
  {dur:1.4,kind:'strut',walk:{u:-.6,v:.6}},
  {dur:3.2,kind:'strut',walk:{u:0,v:-2.85,face:D}},
  {dur:1.4,kind:'sway',face:D},
  {dur:6.4,kind:'kneel',face:D},
  {dur:3.6,kind:'bodyroll',face:D},
  {dur:3.6,kind:'lookback',face:-D},
  {dur:2.6,kind:'strut',walk:{u:P2.u-.42,v:P2.v}},
  {dur:3.6,kind:'spin',orbit:{...P2,r:.38,w:-2.1,lift:spinLift}},
  {dur:3.0,kind:'walkaround',orbit:{...P2,r:.42,w:-.9}},
  {dur:3.2,kind:'strut',walk:{u:-.1,v:-2.2}},
  {dur:3.6,kind:'strut',walk:{u:.05,v:T.v-.95}},
  {dur:2.8,kind:'sway',face:D},
  {dur:2.2,kind:'hairflip',face:D},
  {dur:1.6,kind:'strut',walk:{u:T.u-.42,v:T.v}},
]);
// VIP podium: Vera's slower floor-level pole set between private dances.
const V0=L.vipPole,sofa=Math.atan2(-V0.v,-8.7-V0.u);
const veraRoutine=routine({u:V0.u+.42,v:V0.v,face:D},[
  {dur:5.6,kind:'walkaround',orbit:{...V0,r:.42,w:-.75}},
  {dur:4.6,kind:'backslide',orbit:{...V0,r:.24,w:0,facing:'out'}},
  {dur:3.4,kind:'sway',face:sofa},
  {dur:3.2,kind:'spin',orbit:{...V0,r:.37,w:-2.2,lift:spinLift}},
  {dur:3.4,kind:'walkaround',orbit:{...V0,r:.42,w:-.85}},
  {dur:3.6,kind:'lookback',face:sofa-Math.PI},
  {dur:2.2,kind:'hairflip',face:sofa},
  {dur:3.0,kind:'bodyroll',face:sofa},
  {dur:2.2,kind:'strut',walk:{u:V0.u+.42,v:V0.v}},
]);
// In front of the VIP sofa, facing the seated guest.
const G=L.privateSpot,toGuest=Math.PI;
const privateRoutine=routine({...G,face:toGuest},[
  {dur:6.0,kind:'sway',face:toGuest},
  {dur:3.6,kind:'bodyroll',face:toGuest},
  {dur:4.2,kind:'lookback',face:0},
  {dur:2.2,kind:'hairflip',face:toGuest},
  {dur:5.4,kind:'kneel',face:toGuest},
  {dur:3.0,kind:'bodyroll',face:toGuest},
]);
const approachTime=4.2;

function lookup(r,t){
  const time=((t%r.period)+r.period)%r.period;
  let i=0;while(i<r.segs.length-1 && time>=r.segs[i].t1)i++;
  const seg=r.segs[i],prev=r.segs[(i+r.segs.length-1)%r.segs.length];
  return {seg,prev,prevTau:prev.dur,tau:time-seg.t0,...place(seg,time-seg.t0)};
}
// The move and position of performer 1 (Luz) or 3 (Vera) at time t in seconds.
// sinceT is the time a guest sat down for Vera's private dance: she leaves the
// podium from wherever her set had reached and walks over to the sofa.
export function cabaretMove(performer,t,sinceT){
  if(performer===1)return lookup(luzRoutine,t);
  if(performer!==3)return null;
  if(sinceT==null || t<sinceT)return lookup(veraRoutine,t);
  const since=t-sinceT,start=lookup(veraRoutine,sinceT);
  const approach={kind:'strut',dur:approachTime,walk:{u:G.u,v:G.v,face:toGuest},
    from:{u:start.u,v:start.v,face:start.face,lift:0}};
  if(since<approachTime)return {seg:approach,prev:start.seg,prevTau:start.tau,tau:since,...place(approach,since)};
  const m=lookup(privateRoutine,since-approachTime);
  if(m.seg===privateRoutine.segs[0] && m.tau<1){m.prev=approach;m.prevTau=approachTime;}
  return m;
}

export const clubCast=[
  {id:'lucero-luz',name:'Luz Rivera · 31',performer:1},
  {id:'lucero-daniel',name:'Daniel Sol · 41',performer:2},
  {id:'lucero-vera',name:'Vera Santos · 28',performer:3},
];
const hostPoint=clubPoint(L.host.u,L.host.v);

export function cabaretCast(visitors,simTick){
  const guest=visitors.find(p=>p.clubSince!=null);
  const t=simTick/30;
  return clubCast.map(p=>{
    if(p.performer===2)return {...p,...hostPoint,y:club.floor,yaw:-.25,grounded:true};
    const since=p.performer===3 && guest?guest.clubSince/30:null;
    const m=cabaretMove(p.performer,t,since);
    const at=clubPoint(m.u,m.v);
    const floor=p.performer===1?club.floor+stageTop:club.floor;
    return {...p,...at,y:floor,yaw:m.face,grounded:true,...(since!=null && {danceSince:guest.clubSince})};
  });
}
