import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='pinewatch';
const {footstepTracker,footstepSurface}=await import('../public/footstep-audio.js');
const {MAP,terrainHeight}=await import('../public/world.js');
const steps=[],t=footstepTracker(),ear={x:0,y:0,z:0};
const walker={id:7,x:0,y:terrainHeight(0,10),z:10,grounded:true};
for(let i=0;i<60;i++){walker.x+=.08;t.step([walker],ear,new Set(),e=>steps.push(e));}
assert(steps.length>=5 && steps.length<=7,'about one step per 0.8 m walked, got '+steps.length);
const sprinter={...walker,id:8,sprint:true},runs=[];
for(let i=0;i<60;i++){sprinter.x+=.08;t.step([sprinter],ear,new Set(),e=>runs.push(e));}
assert(runs.length<steps.length && runs[0].gain>steps[0].gain,'sprinting takes longer, louder strides');
const seated=[];t.reset();
for(let i=0;i<60;i++){walker.x+=.08;t.step([walker],ear,new Set([7]),e=>seated.push(e));}
assert.equal(seated.length,0,'riders make no footsteps');
const jump=[],j={id:9,x:2,y:5,z:2,grounded:true};t.reset();
t.step([j],ear,new Set(),e=>jump.push(e));j.grounded=false;
for(let i=0;i<20;i++){j.x+=.1;t.step([j],ear,new Set(),e=>jump.push(e));}
j.grounded=true;t.step([j],ear,new Set(),e=>jump.push(e));
assert(jump.length===1 && jump[0].landing,'a landing thuds once');
assert.equal(footstepSurface({x:0,y:MAP.waterY,z:0},null),'water');
assert.equal(footstepSurface({x:0,y:terrainHeight(30,30),z:30},{id:'church'}),'tile');
assert.equal(footstepSurface({x:30,y:terrainHeight(30,30)+3,z:30},null),'concrete');
console.log('PASS footsteps: stride timing, sprint, seated riders, jump landings, surfaces');
