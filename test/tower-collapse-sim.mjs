import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {MAP}=await import('../public/world.js');
const {createTowerCollapse,damageBias}=await import('../public/tower-collapse-sim.js');

const id=3,b=MAP.buildings.find(b=>b.towerId===id);
const storey=row=>Array.from({length:16},(_,c)=>id*256+row*16+c);
const westColumn=row=>[0,4,8,12].map(l=>id*256+row*16+l);
const side=[...storey(2),...westColumn(1),...westColumn(3)];
const even=storey(2);
assert(damageBias(westColumn(1))>.7 && damageBias(storey(2))<.01,'bias separates one-sided from even damage');

function run(missing){
  const sim=createTowerCollapse(b,{key:'tower-'+id,tower:id,age:0,missing,direction:{x:-1,z:0}});
  let peakDrift=0;
  while(!sim.settled){
    sim.step();
    assert(sim.time<25,'collapse settles');
  }
  for(const p of sim.bodies)peakDrift=Math.max(peakDrift,(b.x-p.x));
  return {sim,peakDrift};
}

const topple=run(side),crush=run(even);
assert.equal(topple.sim.mode,'topple','one-sided damage tips the tower over');
assert.equal(crush.sim.mode,'crush','even damage brings it straight down');
// A toppling tower throws its upper block toward the struck side; a crushed
// one piles up mostly on its own lot.
const centroid=sim=>sim.bodies.reduce((s,p)=>s+p.x,0)/sim.bodies.length-b.x;
assert(centroid(topple.sim)<centroid(crush.sim)-2,'toppled debris lands toward the struck (west) side');
const spread=sim=>{const d=sim.bodies.map(p=>Math.hypot(p.x-b.x,p.z-b.z)).sort((a,c)=>a-c);return d[Math.floor(d.length*.95)];};
assert(spread(topple.sim)<b.eave,'debris stays within a tower height');
for(const {sim} of [topple,crush]){
  // Everything ends at rest on the ground or the pile, below the old roofline.
  for(const p of sim.bodies){
    assert(p.asleep);
    assert(p.y>=b.base-.05 && p.y<b.base+9,'settled piece near the ground: '+p.kind+' '+p.y.toFixed(2));
  }
  const kinds=new Set(sim.bodies.map(p=>p.kind));
  for(const k of ['slab','panel','column','furniture'])assert(kinds.has(k),k+' in the debris');
}
// Late joiners rebuild the same field.
const again=run(side).sim;
assert.deepEqual(again.bodies.map(p=>[p.x,p.y,p.z]),topple.sim.bodies.map(p=>[p.x,p.y,p.z]));
// Real strikes: the server records the lean, so missile damage on one side
// topples the tower and a storey shot out all the way round crushes it.
const {breachTower}=await import('../public/tower-damage.js');
function strike(oneSide){
  const t=MAP.buildings.find(b=>b.towerId===0),doors={};
  const hit=(col,row,story)=>breachTower([t],doors,{x:t.x+t.w*((col+.5)/4-.5),z:t.z+t.d*((row+.5)/4-.5),y:2+story*4});
  if(oneSide)for(let row=0;row<4;row++)hit(0,row,2);
  for(let row=0;row<4;row++)for(let col=0;col<4;col++)hit(col,row,0);
  const event=doors.structureFalls.find(e=>e.tower!=null);
  assert.equal(doors.towerDirections[0].lean,event.lean,'late joiners get the same lean');
  return createTowerCollapse(t,event).mode;
}
assert.equal(strike(true),'topple');
assert.equal(strike(false),'crush');
console.log('PASS topple',topple.sim.bodies.length,'bodies in',topple.sim.time.toFixed(1),'s, crush',crush.sim.bodies.length,'in',crush.sim.time.toFixed(1),'s; deterministic ruins');
