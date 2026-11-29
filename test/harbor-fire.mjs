import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition,advanceMissiles}=await import('../public/expedition.js');
const {homes}=await import('../public/residential-sites.js');
const {stepDistrictFires,fireSite,burnableContact}=await import('../public/district-fire.js');

// Every Harbor Key building catches from a launcher hit, burns down, and a
// fully involved building throws embers onto a close neighbour.
const harbor=homes.filter(h=>h.id.startsWith('harbor-'));
assert.equal(harbor.length,6);
for(const home of harbor){
  const b=home.parts[0],site=fireSite(home.id);
  assert.equal(site?.kind,'house',home.id+' is flammable');
  assert.equal(burnableContact({hitKind:'scenery',target:b},{x:b.x,y:2,z:b.z}),home.id,home.id+' wall faces take flame');
  const world=newExpedition();
  world.missiles=[{id:10,source:'handLauncher',shooter:1,x:b.x-b.w/2-4,y:2,z:b.z,yaw:Math.PI/2,pitch:0,remaining:30}];
  for(let tick=0;tick<30 && world.missiles.length;tick++)advanceMissiles(world,new Map(),[],tick);
  assert.equal(world.doors.fires?.[home.id]?.stage,'burning',home.id+' ignites from the blast');
  assert(!world.doors.houseRuins?.[home.id],home.id+' still stands while it burns');
  for(let tick=0;tick<=site.duration+31;tick++)stepDistrictFires(world.doors,tick);
  assert(world.doors.houseRuins?.[home.id],home.id+' burns down');
  assert.equal(world.doors.fires[home.id].stage,'burned');
  if(home.id==='harbor-0')assert.equal(world.doors.fires['harbor-market-0']?.stage,'burning','flames jump to the neighbouring market hall');
  if(home.id==='harbor-1')assert(!world.doors.fires['harbor-market-0'],'a distant building does not catch');
}
console.log('PASS all six Harbor Key buildings ignite from missiles, burn down and spread to close neighbours');
