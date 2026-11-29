import assert from 'node:assert/strict';
import * as THREE from 'three';
import {spearfishingView} from '../public/spearfishing-view.js';

// A catch pins the fish crosswise on the spear, upright, kicking and sinking,
// fires the catch effect once, and cleans everything up afterwards.
const scene=new THREE.Scene();let effects=0;
const update=spearfishingView(scene,()=>effects++);
const last={tick:100,from:{x:0,y:-2,z:0},to:{x:0,y:-2,z:-5},catch:{species:'great-barracuda',lengthCm:120,points:264}};
const players=[{id:1,spearfishing:{last}}];
let landedY;
for(let t=100;t<=200;t++){
  update(players,players[0],true,t,null);
  const fish=scene.children.find(c=>c.name==='Speared Great barracuda');
  if(t===112){
    assert(fish?.visible,'the speared fish is shown on the spear');
    const width=new THREE.Vector3(1,0,0).applyQuaternion(fish.quaternion);
    assert(Math.abs(width.z)>.9,'the fish is skewered through its width');
    assert(new THREE.Vector3(0,1,0).applyQuaternion(fish.quaternion).y>.8,'and stays upright');
    landedY=fish.position.y;
  }
  if(t===160)assert(fish.position.y<landedY-.1,'the speared fish sinks');
  if(t===200)assert(!fish,'the catch is cleared');
}
assert.equal(effects,1);
assert.equal(scene.children.length,0);

// A late joiner does not replay old catch effects.
const late=spearfishingView(new THREE.Scene(),()=>effects++);
late(players,players[0],true,140,null);
assert.equal(effects,1);
console.log('PASS speared fish pinned upright on the spear, sinks, fires one catch effect and clears.');
