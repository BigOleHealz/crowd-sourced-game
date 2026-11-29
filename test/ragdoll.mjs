import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {sampleRanger,J,createRagdoll,applyImpact,stepRagdoll} from '../public/ragdoll.js';
import {advanceFall} from '../public/falls.js';
import {damageActor,newLife,healthView,vehicleContacts} from '../public/rivals.js';
import {groundHeight} from '../public/world.js';

const dt=1/30;
function standing(id,z=15){
  const actor={id,life:newLife(0,false),weapon:1,yaw:0,moving:false,
    state:{x:0,y:groundHeight(0,z),z,grounded:true,vx:0,vz:0}};
  for(let tick=0;tick<4;tick++)sampleRanger(actor,dt);
  return actor;
}
const hipsOf=rag=>new Vector3().addVectors(rag.points[J.hipL],rag.points[J.hipR]).multiplyScalar(.5);
function run(rag,seconds,anchor=null){for(let t=0;t<seconds;t+=dt)stepRagdoll(rag,dt,{},null,anchor);}

// Server: a fatal shot records one shared impact event and no longer simulates joints.
{
  const actor=standing('rival-fern');
  assert(damageActor(actor,100,15,{x:.28,z:-.96},{kind:'shot',part:'torso',x:0,y:actor.state.y+1.2,z:15}));
  const view=healthView(actor,15);
  assert.equal(view.impact.kind,'shot');assert.equal(view.impact.part,'torso');
  assert(view.impact.dx>0 && view.impact.dz<0,'impulse follows the bullet');
  assert(!view.fall.joints && view.fall.started===15,'no joints in the snapshot');
  for(let tick=16;tick<120 && actor.life.fall.settled===null;tick++)advanceFall(actor,tick,dt,{});
  assert(actor.life.fall.settled!==null,'anchor settles without a server ragdoll');
  actor.life=newLife(130);assert.equal(healthView(actor,130).fall,null);
}

// Client: the body starts at the live pose, keeps limb lengths, folds, and settles on the terrain.
{
  const actor=standing('rival-rowan');
  const live=actor.hitPose.joints.map(p=>p.clone());
  const rag=createRagdoll(live);
  assert.deepEqual(rag.points,live,'takeover starts at every live joint');
  const hip=live[J.hipL].clone();
  applyImpact(rag,{kind:'shot',x:hip.x,y:hip.y+.4,z:hip.z,dx:3,dy:.3,dz:0},1);
  const length=live[J.hipL].distanceTo(live[J.kneeL]),contacts=new Set();
  for(let t=0;t<6 && !rag.asleep;t+=dt){
    stepRagdoll(rag,dt,{},null,null);
    const touching=rag.points.map((p,i)=>p.y-groundHeight(p.x,p.z)<.16?i:-1).filter(i=>i>=0);
    if(touching.length)contacts.add(touching.join(','));
    assert(Math.abs(rag.points[J.hipL].distanceTo(rag.points[J.kneeL])-length)<.06,'thigh keeps its length');
  }
  assert(contacts.size>2,'different joints reach the floor at different times');
  assert(rag.asleep,'body comes to rest');
  assert(hipsOf(rag).x>live[J.hipL].x+.15,'pushed along the shot');
  for(const p of rag.points)assert(p.y>=groundHeight(p.x,p.z)-.01,'nothing sinks into the ground');
  const head=rag.points[J.head].y-groundHeight(rag.points[J.head].x,rag.points[J.head].z);
  assert(head<.45,'the head ends near the ground');
  // Knees never fold forward past the hip-ankle line.
  for(const side of [0,1]){
    const f=new Vector3().addVectors(rag.points[J.hipL],rag.points[J.hipR]).multiplyScalar(.5).sub(rag.points[J.pelvisBack]).normalize();
    const mid=new Vector3().addVectors(rag.points[J.hipL+side],rag.points[J.ankleL+side]).multiplyScalar(.5);
    assert(new Vector3().subVectors(rag.points[J.kneeL+side],mid).dot(f)>-.06,'knee hinge limit');
  }
}

// Client: harder hits throw further, vehicles flip the body over (legs lead) and blasts launch it.
{
  const throwOf=impact=>{
    const actor=standing('rival-rowan');const rag=createRagdoll(actor.hitPose.joints);
    const start=hipsOf(rag);applyImpact(rag,impact,3);
    let peak=0,legsAbove=false;
    for(let t=0;t<5 && !rag.asleep;t+=dt){
      stepRagdoll(rag,dt,{},null,null);
      peak=Math.max(peak,hipsOf(rag).y-start.y);
      const feet=(rag.points[J.ankleL].y+rag.points[J.ankleR].y)/2;
      if(feet>rag.points[J.head].y)legsAbove=true;
    }
    return {distance:Math.hypot(hipsOf(rag).x-start.x,hipsOf(rag).z-start.z),peak,legsAbove,rag};
  };
  const slow=throwOf({kind:'vehicle',dx:5*1.25,dy:1+5*.53,dz:0});
  const fast=throwOf({kind:'vehicle',dx:16*1.25,dy:1+16*.53,dz:0});
  assert(fast.distance>slow.distance*1.8 && fast.peak>slow.peak,'impulse scales with vehicle speed');
  assert(fast.legsAbove,'a fast car flips the body head over heels');
  const blast=throwOf({kind:'blast',x:-.6,y:groundHeight(0,15),z:15,dx:9,dy:8,dz:0});
  assert(blast.peak>1,'blast lifts the body');
  const pistol=throwOf({kind:'shot',dx:2,dy:.3,dz:0});
  assert(pistol.distance<fast.distance/3,'a bullet does not throw a body like a car');
}

// Server: a car hit records the vehicle impact (speed, impulse) before damage.
{
  const actor=standing('rival-fern',20);
  const car={id:'car-1',model:'sedan',x:0,y:actor.state.y,z:22.15,yaw:0,driver:null,hp:100};
  const before={x:0,z:22.55,y:car.y};
  const world={traffic:[car]};
  vehicleContacts(world,'car-1',before,[actor],10,dt,new Map());
  {
    assert.equal(actor.life.impact.kind,'vehicle');
    assert(actor.life.impact.speed>=1.8 && actor.life.fall,'vehicle impact recorded with the knockdown');
  }
}
console.log('PASS: shared impact event, client ragdoll takeover, joint limits, terrain settling, speed-scaled vehicle throws and blasts.');

// Client view: a knocked-down rig goes limp, follows the simulated joints, and blends back up on recovery.
{
  const {createRangerRig,poseRig}=await import('../public/ranger-pose.js');
  const {poseRagdoll,ragdollWanted,releaseRagdoll}=await import('../public/ragdoll-view.js');
  const {Object3D,MeshBasicMaterial}=await import('three');
  const a=createRangerRig();
  a.label={update(){}};a.shadow=Object.assign(new Object3D(),{material:new MeshBasicMaterial()});
  const y=groundHeight(4,15),base={id:'npc',x:4,y,z:15,yaw:0,weapon:1,grounded:true,hp:60};
  poseRig(a,base,dt,false,null,null,0);
  const fall={cause:'traffic-1',yaw:Math.PI/2,speed:12,age:.03,started:300,settled:false,recovery:0};
  const state={...base,fall,impact:{tick:300,kind:'vehicle',age:.03,x:3.7,y:y+.55,z:15,dx:15,dy:7.4,dz:0,speed:12}};
  assert(ragdollWanted(a,state),'vehicle knockdowns ragdoll');
  assert(!ragdollWanted(a,{...state,fall:{...fall,cause:'skateboard'}}),'skateboard bails keep their animation');
  const animate=()=>poseRig(a,state,dt,false,null,null,0);
  let rose=0;
  for(let i=0;i<90;i++){fall.age+=dt;state.impact.age+=dt;poseRagdoll(a,state,dt,{hp:{}},animate);rose=Math.max(rose,a.root.position.y-y);}
  assert(a.released.rag.points[J.hipL].x>5,'body thrown along the car');
  assert(rose>.3,'the body leaves the ground');
  fall.settled=true;
  for(let i=0;i<=16;i++){fall.recovery=Math.min(1,i/16);poseRagdoll(a,state,dt,{hp:{}},animate);}
  assert(a.root.position.distanceTo(new Vector3(state.x,state.y,state.z))<.35,'getting up ends at the gameplay anchor');
  releaseRagdoll(a);assert.equal(a.released,null);
}
console.log('PASS: client view ragdoll takeover and get-up blend.');
