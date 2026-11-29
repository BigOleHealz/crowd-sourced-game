import assert from 'node:assert/strict';
import * as THREE from 'three';

process.env.GOY_THEFT_AUTO_MAP='brickell';
const {createRangerRig}=await import('../public/ranger-pose.js');
const {goreView,GORE_LIMITS}=await import('../public/gore-view.js');
const {groundHeight}=await import('../public/world.js');

function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const x=0,z=16,y=groundHeight(x,z);
const scene=new THREE.Scene(),avatars=new Map();
const camera=new THREE.PerspectiveCamera();camera.position.set(x,y+2,z+6);scene.add(camera);
const gore=goreView(scene,{random:seeded(7),avatars});
const rig=createRangerRig();rig.root.position.set(x,y,z);scene.add(rig.root);avatars.set(2,rig);
const step=(seconds,state)=>{for(let t=0;t<seconds;t+=1/60){if(state)gore.trackActor(rig,state,null);gore.update(1/60,camera,null);}};

// A torso shot sprays along the shot, mists, marks the floor and leaves a wound.
const chest={x,y:y+1.25,z:z+.12},from={x,y:y+1.3,z:z+6};
gore.hit({part:'torso',point:chest,from,targetId:2});
gore.update(1/60,camera,null);
let s=gore.stats();
assert(s.drops>10,'torso hit throws droplets');
assert(s.mist>=1,'torso hit leaves mist');
assert(s.decals>=1,'torso hit marks the floor');
assert.equal(s.wounds,2,'entry and exit wounds');
const woundPos=new THREE.Vector3().setFromMatrixPosition((()=>{const m=new THREE.Matrix4();gore.meshes.wounds.getMatrixAt(0,m);return m;})());
assert(woundPos.distanceTo(new THREE.Vector3(chest.x,chest.y,chest.z))<.25,'wound sits on the body near the hit');

// Wounds ride with the character.
rig.root.position.x+=3;gore.update(1/60,camera,null);
const moved=new THREE.Vector3().setFromMatrixPosition((()=>{const m=new THREE.Matrix4();gore.meshes.wounds.getMatrixAt(0,m);return m;})());
assert(Math.abs(moved.x-woundPos.x-3)<.01,'wound follows the avatar');
rig.root.position.x-=3;

// Droplets land and leave more stains, then the air clears.
const before=gore.stats().decals;
step(2);
s=gore.stats();
assert.equal(s.mist,0,'mist fades within two seconds');
assert(s.decals>before,'landing droplets stain the ground');

// Severing a limb caps the stump and pulses blood for a few seconds.
gore.hit({part:'leftArm',point:{x:x-.27,y:y+1.32,z},from,targetId:2});
assert.equal(gore.stats().spurts,1);
step(4,{hp:40,maxHp:100,lostParts:{leftArm:{}}});
assert.equal(gore.stats().spurts,0,'arterial pulses stop');
assert(gore.stats().wounds>=3,'stump cap stays on the shoulder');

// A body leaves a growing pool once it has fallen.
const decals=gore.stats().decals;
const corpse={hp:0,maxHp:100,dead:true,y,lostParts:{leftArm:{}}};
// While the body is still sliding (a thrown ragdoll), no pool yet.
for(let t=0;t<1.5;t+=1/60){rig.root.position.x+=.05;gore.trackActor(rig,corpse,null);gore.update(1/60,camera,null);}
assert.equal(gore.stats().decals,decals,'no pool while the body moves');
step(.6,corpse);
assert.equal(gore.stats().decals,decals+1,'one pool once the body rests');
const poolX=new THREE.Vector3().setFromMatrixPosition((()=>{const m=new THREE.Matrix4();gore.meshes.decals.getMatrixAt((gore.stats().decals-1)%GORE_LIMITS.decals,m);return m;})()).x;
assert(Math.abs(poolX-rig.root.position.x)<.3,'pool lands where the body stopped');
rig.root.position.x=x;
step(1,{hp:0,maxHp:100,dead:true,y,lostParts:{leftArm:{}}});
assert.equal(gore.stats().decals,decals+1,'only one pool per death');

// Respawning heals the body.
step(.1,{hp:100,maxHp:100,y});
assert.equal(gore.stats().wounds,0,'respawn clears wounds and stumps');

// Explosions and sustained fire stay within the fixed instance budgets.
for(let i=0;i<40;i++){
  gore.blast({x,y:y+.7,z},1);
  gore.hit({part:'headPop',point:{x,y:y+1.69,z},from,targetId:2});
  gore.update(1/60,camera,null);
}
s=gore.stats();
assert(s.drops<=GORE_LIMITS.drops && s.mist<=GORE_LIMITS.mist && s.decals<=GORE_LIMITS.decals && s.wounds<=GORE_LIMITS.wounds);
assert.equal(gore.meshes.drops.count,s.drops);

// Distant hits are skipped entirely.
gore.clear();
gore.hit({part:'torso',point:{x:x+400,y:y+1.2,z},from:{x:x+400,y:y+1.2,z:z+5}});
assert.equal(gore.stats().drops,0,'out-of-range hits cost nothing');

gore.forget(rig);
console.log('gore view ok');

// A killing headshot bursts the skull: brain and bone chunks plus brain-flecked stains.
{
  const g=goreView(new THREE.Scene(),{random:seeded(3)});
  g.hit({part:'headPop',point:{x,y:y+1.69,z},from:{x,y:y+1.7,z:z+6}});
  g.update(1/60,camera,null);
  assert(g.stats().drops>=50,'head explosion throws lots of matter');
  for(let t=0;t<3;t+=1/60)g.update(1/60,camera,null);
  const kinds=g.meshes.decals.geometry.attributes.stamp;
  let brainStains=0;
  for(let i=0;i<g.stats().decals;i++)if(kinds.getW(i)>=10)brainStains++;
  assert(brainStains>=4,'brain matter stains the ground');
  assert(g.stats().drops<=GORE_LIMITS.drops);
}
