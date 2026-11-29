import assert from 'node:assert/strict';
import * as THREE from 'three';
const {waterGore,WATER_GORE_LIMITS}=await import('../public/water-gore.js');

function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const water=0,local={x:0,z:0};
const gore=waterGore(new THREE.Scene(),water,{random:seeded(5)});
gore.bite(1,1,{strength:1,flesh:5,spray:20});
let s=gore.stats();
assert.equal(s.chunks,5);assert.equal(s.drops,20);assert.equal(s.clouds,2);
gore.update(1/60,local);
assert(gore.meshes().spray.count>0 && gore.meshes().flesh.count===5 && gore.meshes().clouds.count===2);

// Spray falls back into the water; flesh lands and floats at the surface.
for(let t=0;t<3;t+=1/60)gore.update(1/60,local);
s=gore.stats();
assert.equal(s.drops,0,'spray is gone once it hits the water');
assert.equal(s.chunks,5,'flesh is still floating');
const m=new THREE.Matrix4(),p=new THREE.Vector3();
gore.meshes().flesh.getMatrixAt(0,m);p.setFromMatrixPosition(m);
assert(Math.abs(p.y-water)<.1,'flesh bobs at the waterline');

// Late in life the flesh sinks, then everything clears.
for(let t=0;t<20;t+=1/60)gore.update(1/60,local);
s=gore.stats();
assert.equal(s.chunks+s.clouds+s.drops,0,'a feeding site clears up');

// A long frenzy stays within the fixed budgets.
for(let i=0;i<200;i++){gore.bite(Math.sin(i),Math.cos(i),{flesh:3,spray:14});gore.update(1/30,local);}
s=gore.stats();
assert(s.chunks<=WATER_GORE_LIMITS.chunks && s.clouds<=WATER_GORE_LIMITS.clouds && s.drops<=WATER_GORE_LIMITS.drops);

// Far from the viewer nothing is drawn.
gore.update(1/60,{x:500,z:500});
assert.equal(gore.meshes().flesh.count,0);
console.log('water gore ok');
