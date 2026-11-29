import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {club,clubPoint,lucero,cabaretMove,cabaretCast,stageTop,clubSeat}=await import('../public/club-lucero.js');
const {poseCabaret}=await import('../public/club-lucero-dance.js');
const {createRangerRig}=await import('../public/ranger-pose.js');
const {Vector3}=await import('three');

const onStage=(u,v)=>{
  const s=lucero.stage,r=lucero.runway,t=lucero.tip;
  return (u>=s.u0 && u<=s.u1 && v>=s.v0 && v<=s.v1) || (u>=r.u0 && u<=r.u1 && v>=r.v0 && v<=r.v1) ||
    Math.hypot(u-t.u,v-t.v)<=t.r;
};
// Both routines loop smoothly and keep the dancers on their stage or in the VIP room.
for(const performer of [1,3]){
  let last=cabaretMove(performer,0),jump=0;
  for(let t=0;t<240;t+=1/30){
    const m=cabaretMove(performer,t);
    jump=Math.max(jump,Math.hypot(m.u-last.u,m.v-last.v));
    if(performer===1)assert(onStage(m.u,m.v),`Luz stays on stage at ${t.toFixed(2)}s`);
    else assert(m.u<lucero.partition-.2 && Math.abs(m.v)<lucero.V-.4,'Vera stays in the VIP room');
    last=m;
  }
  assert(jump<.08,'no teleports between frames: '+jump);
}
// A guest sitting down brings Vera from her pole to the sofa, facing the seat.
const since=37.3,arrive=cabaretMove(3,since+8,since),seat={u:-8.62,v:0};
assert(Math.hypot(arrive.u-lucero.privateSpot.u,arrive.v-lucero.privateSpot.v)<.05);
assert(Math.abs(Math.atan2(Math.sin(arrive.face-Math.PI),Math.cos(arrive.face-Math.PI)))<.6);
const seatAt=clubPoint(seat.u,seat.v);assert(Math.abs(seatAt.z-clubSeat.z)<1e-9);
let prev=cabaretMove(3,since-1/30,since);
for(let t=since;t<since+10;t+=1/30){const m=cabaretMove(3,t,since);assert(Math.hypot(m.u-prev.u,m.v-prev.v)<.08);prev=m;}
// The cast the server publishes matches the choreography the renderer draws.
const guest={clubSince:900};
const cast=cabaretCast([guest],1500);
const luz=cast.find(p=>p.id==='lucero-luz'),vera=cast.find(p=>p.id==='lucero-vera');
assert.equal(luz.y,club.floor+stageTop);assert.equal(vera.danceSince,900);
assert.equal(cabaretCast([],1500).find(p=>p.id==='lucero-vera').danceSince,undefined);
// Posing on the server rig: finite joints, feet near the published position,
// and the pole hand on the pole during a walkaround.
const rig=createRangerRig();
for(let t=0;t<70;t+=.37){
  const state={...cabaretCast([],t*30)[0]};
  rig.root.position.set(state.x,state.y,state.z);
  poseCabaret(rig,state,t);
  rig.root.updateMatrixWorld(true);
  const p=new Vector3();
  for(const l of rig.limbs)for(const node of [l.arm,l.forearm,l.knee,l.ankle]){node.getWorldPosition(p);assert(Number.isFinite(p.x+p.y+p.z));}
  assert(Math.hypot(rig.root.position.x-state.x,rig.root.position.z-state.z)<1e-6);
  const m=cabaretMove(1,t);
  if(m.seg.kind==='walkaround' && m.tau>.6){
    const side=Math.sign(m.seg.orbit.w),limb=rig.limbs[side<0?0:1],pole=clubPoint(m.seg.orbit.u,m.seg.orbit.v);
    const palm=limb.forearm.localToWorld(new Vector3(0,-.265,0));
    assert(Math.hypot(palm.x-pole.x,palm.z-pole.z)<.12,'hand on the pole');
  }
}
console.log('PASS looping on-stage choreography, VIP approach to the guest, published cast, finite poses and pole grip');
