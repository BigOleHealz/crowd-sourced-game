import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {MAP}=await import('../public/world.js');
const {collapsePlan,piecePose}=await import('../public/structural-collapse.js');
const {towerStride,baysPerFloor}=await import('../public/tower-damage.js');

// A falling tower pancakes: the roof lets go first and each storey releases as
// the falling mass reaches it, so release times climb down the building.
const b=MAP.buildings.find(b=>b.towerId===3);
const missing=Array.from({length:baysPerFloor},(_,c)=>3*towerStride+c);
const plan=collapsePlan({key:'tower-3',tower:3,age:0,missing,direction:{x:1,z:0}},MAP.buildings);
const slabs=plan.pieces.filter(p=>p.type==='slab');
const byStorey=new Map();
for(const p of slabs){const k=Math.round(p.low);byStorey.set(k,Math.min(byStorey.get(k)??Infinity,p.delay));}
const storeys=[...byStorey.entries()].sort((a,b)=>b[0]-a[0]);
assert(storeys.length>=6,'several storeys fall');
for(let i=1;i<storeys.length;i++)assert(storeys[i][1]>storeys[i-1][1],`storey at ${storeys[i][0]} m releases after the one above`);
assert(storeys.at(-1)[1]-storeys[0][1]>1.2,'the cascade takes visible time to reach the ground');
// The descending front never moves faster than free fall.
const top=storeys[0],low=storeys.at(-1);
assert(low[1]-top[1]>Math.sqrt(2*(top[0]-low[0])/15),'front slower than free fall');
// Every piece still lands on the ground and the plan is deterministic.
const pose={};
for(const p of plan.pieces){piecePose(p,p.land+1,pose);assert(Math.abs(pose.low-p.ground)<.05);}
const again=collapsePlan({key:'tower-3',tower:3,age:0,missing,direction:{x:1,z:0}},MAP.buildings);
assert.deepEqual(again.pieces.map(p=>p.delay),plan.pieces.map(p=>p.delay));
console.log('PASS',storeys.length,'storeys pancake top-down over',(low[1]-top[1]).toFixed(2),'s and settle deterministically');
