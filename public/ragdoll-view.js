import * as THREE from 'three';
import {J,pointSet,readJoints,createRagdoll,applyImpact,stepRagdoll,wakeRagdoll} from './ragdoll.js';
import {vehicleContact} from './vehicle-contact.js';
import {CITY} from './world.js';
import {jetKinds,helicopterKinds} from './aircraft-fleet.js';
const namedHulls=['rover','rover2','rover3','supercar','tank',...helicopterKinds,...jetKinds];
import {groundHeight} from './world.js';

const axisX=new THREE.Vector3(),axisY=new THREE.Vector3(),axisZ=new THREE.Vector3();
const target=new THREE.Vector3(),origin=new THREE.Vector3(),local=new THREE.Vector3();
const basis=new THREE.Matrix4(),q=new THREE.Quaternion(),parentQ=new THREE.Quaternion();
const down=new THREE.Vector3(0,-1,0),toeAxis=new THREE.Vector3(0,-.078,-.145).normalize();
function rotation(node,worldQ){
  node.parent.getWorldQuaternion(parentQ).invert();
  node.quaternion.copy(parentQ.multiply(worldQ));node.updateWorldMatrix(false,false);
}
function position(node,p){
  node.position.copy(node.parent.worldToLocal(local.copy(p)));node.updateWorldMatrix(false,false);
}
function orient(node,right,up){
  axisY.copy(up).normalize();axisZ.crossVectors(right,axisY).normalize();axisX.crossVectors(axisY,axisZ);
  rotation(node,q.setFromRotationMatrix(basis.makeBasis(axisX,axisY,axisZ)));
}
function pointBone(node,from,to,normal=down){
  position(node,from);
  node.parent.getWorldQuaternion(parentQ).invert();
  target.subVectors(to,from).normalize().applyQuaternion(parentQ);
  node.quaternion.setFromUnitVectors(normal,target);node.updateWorldMatrix(false,false);
}
// Each browser simulates at most this many bodies; older ones freeze where they lie.
const MAX_ACTIVE=8;
const active=new Set();
const AT_REST=new Set(['skateboard','lostLeg']);
export function releaseRagdoll(a){
  if(!a.released)return;
  for(const [node,pos,quat] of a.released.saved){node.position.copy(pos);node.quaternion.copy(quat);}
  active.delete(a.released.rag);
  a.released=null;a.gait=null;
}
// Deaths and vehicle knockdowns go limp. A body first seen well into its fall
// (late join, came into view) keeps the cheaper animated fall instead.
export function ragdollWanted(a,s){
  const f=s.fall;
  if(!f)return false;
  if(a.released?.started===f.started)return true;
  if(!a.initialized || f.age>.6 || f.started==null)return false;
  return !!s.dead || !AT_REST.has(f.cause);
}
function seedImpact(s){
  const f=s.fall,hit=s.impact;
  if(hit && Math.abs(hit.age-f.age)<.25)return hit;
  const yaw=f.yaw||0;
  return {kind:'collapse',dx:Math.sin(yaw)*.9,dy:0,dz:-Math.cos(yaw)*.9};
}
// Skip hull tests entirely when no vehicle or yacht is close to the body.
function hullsNear(world,x,z){
  if(!world)return null;
  if(world.yacht)return world;
  const near=v=>v && Math.abs(v.x-x)<9 && Math.abs(v.z-z)<9;
  for(const v of world.traffic??[])if(near(v))return world;
  for(const v of world.patrolCars??[])if(near(v))return world;
  for(const v of world.boats??[])if(near(v))return world;
  for(const key of namedHulls)if(near(world[key]))return world;
  return null;
}
export function poseRagdoll(a,s,dt,world,animate){
  const f=s.fall;
  if(a.released?.started!==f.started){
    releaseRagdoll(a);
    const joints=[a.body,a.spine,a.head,...a.limbs.flatMap(l=>[l.leg,l.knee,l.ankle,l.arm,l.forearm])];
    const live=pointSet();readJoints(a,live);
    const rag=createRagdoll(live),hit=seedImpact(s);
    applyImpact(rag,hit,f.started+String(s.id).length*7);
    a.released={started:f.started,saved:joints.map(n=>[n,n.position.clone(),n.quaternion.clone()]),
      rag,live,points:pointSet(),hitTick:hit.tick};
    if(active.size>=MAX_ACTIVE){const oldest=active.values().next().value;oldest.asleep=true;active.delete(oldest);}
    active.add(rag);
    // Catch up on the part of the fall that happened before this frame.
    stepRagdoll(rag,Math.min(.6,f.age),world?.hp,hullsNear(world,s.x,s.z),null,40);
  }
  const r=a.released,rag=r.rag;
  const P=rag.points,pelvis=origin.addVectors(P[J.hipL],P[J.hipR]).multiplyScalar(.5);
  // A shot or a second car into a downed body pushes it again.
  if(s.impact && s.impact.tick!==r.hitTick && s.impact.age<.3 && !(f.recovery>0)){
    r.hitTick=s.impact.tick;applyImpact(rag,s.impact,s.impact.tick);
    if(!active.has(rag)){active.add(rag);if(active.size>MAX_ACTIVE){const o=active.values().next().value;o.asleep=true;active.delete(o);}}
  }
  const hulls=hullsNear(world,pelvis.x,pelvis.z);
  if(rag.asleep && hulls && active.size<MAX_ACTIVE && vehicleContact(pelvis.x,pelvis.y-.2,pelvis.z,hulls,CITY,.5).depth){wakeRagdoll(rag);active.add(rag);}
  const recovery=s.dead ? 0 : f.recovery||0;
  if(recovery>0)rag.asleep=true;
  if(stepRagdoll(rag,dt,world?.hp,hulls,s)===false)active.delete(rag);
  for(let i=0;i<r.points.length;i++)r.points[i].copy(P[i]);
  if(recovery>0 && animate){
    // Getting up: blend from where the body lies into the authored stand-up pose.
    for(const [node,pos,quat] of r.saved){node.position.copy(pos);node.quaternion.copy(quat);}
    animate();readJoints(a,r.live);
    const t=recovery*recovery*(3-2*recovery);
    for(let i=0;i<r.points.length;i++)r.points[i].lerp(r.live[i],t);
  }
  const p=r.points;
  const hips=origin.addVectors(p[J.hipL],p[J.hipR]).multiplyScalar(.5);
  // Keep the crew label with the resting body as the physics separates it from the gameplay anchor.
  a.root.position.set(hips.x,Math.max(groundHeight(hips.x,hips.z),hips.y-.975),hips.z);
  a.root.rotation.set(0,0,0);a.root.scale.setScalar(1);a.root.updateWorldMatrix(true,false);
  const shoulders=new THREE.Vector3().addVectors(p[J.shoulderL],p[J.shoulderR]).multiplyScalar(.5);
  const torsoUp=new THREE.Vector3().subVectors(shoulders,hips).normalize();
  const hipRight=new THREE.Vector3().subVectors(p[J.hipR],p[J.hipL]);
  const hipUp=new THREE.Vector3().subVectors(p[J.pelvisBack],hips).cross(hipRight).normalize();
  orient(a.body,hipRight,hipUp);
  const bodyUp=new THREE.Vector3(0,1,0).applyQuaternion(a.body.getWorldQuaternion(q));
  position(a.body,local.copy(hips).addScaledVector(bodyUp,-.975));
  orient(a.spine,target.subVectors(p[J.shoulderR],p[J.shoulderL]),torsoUp);
  position(a.spine,local.copy(shoulders).addScaledVector(torsoUp,1.01-1.447));
  a.upper.updateWorldMatrix(true,false);
  const neck=local.set(0,1.525,0).applyMatrix4(a.upper.matrixWorld).clone();
  orient(a.head,target.subVectors(p[J.shoulderR],p[J.shoulderL]),axisY.subVectors(p[J.head],neck));
  for(let i=0;i<2;i++){
    const l=a.limbs[i];pointBone(l.leg,p[J.hipL+i],p[J.kneeL+i]);pointBone(l.knee,p[J.kneeL+i],p[J.ankleL+i]);
    pointBone(l.ankle,p[J.ankleL+i],p[J.toeL+i],toeAxis);
    pointBone(l.arm,p[J.shoulderL+i],p[J.elbowL+i]);pointBone(l.forearm,p[J.elbowL+i],p[J.wristL+i]);
  }
  for(const kit of a.tools)kit.visible=false;
  if(a.canopy)a.canopy.visible=false;
  if(a.ripples)for(const ring of a.ripples.rings)ring.visible=false;
  a.label.update(s);a.shadow.position.set(hips.x,groundHeight(hips.x,hips.z)+.025,hips.z);
  a.shadow.scale.set(.47,1,.60);a.shadow.material.opacity=.27;
}
