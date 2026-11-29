import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition}=await import('../public/expedition.js');
const {stepTank}=await import('../public/tank.js');
const {MAP,groundHeight}=await import('../public/world.js');
const {breachTower,towerVoids,caveStoreys}=await import('../public/tower-damage.js');

// Skyscrapers are reinforced estates: a tank cannot shove through one, and a
// single blown-out quarter caves in a short gouge instead of the whole tower.
for(const b of MAP.buildings.filter(b=>b.housing)){
  const world=newExpedition(),tank=world.tank,x=b.x-b.w/2-6,z=b.z;
  Object.assign(tank,{x,z,y:groundHeight(x,z,1),yaw:Math.PI/2,driver:1});
  const occupant={id:1,team:1,life:{hp:100},state:{x,z,y:.8}};
  for(let tick=0;tick<240;tick++){world.simTick=tick;stepTank(world,{throttle:1},1/30,new Map([[1,occupant]]));}
  assert(!world.doors.tankWallCuts?.length,'tank opens no wall cells in tower '+b.towerId);
  // Storefront glass and lobby furniture may give way; the structure does not.
  assert(tank.x<b.x-b.w/4,'tank stops at the frame of tower '+b.towerId);

  const doors={},hit=(i,j,row)=>breachTower([b],doors,{x:b.x+b.w*((i+.5)/4-.5),y:2+4*row,z:b.z+b.d*((j+.5)/4-.5)});
  hit(0,0,1);hit(1,0,1);hit(0,1,1);
  assert(!doors.structureFalls,'three bays of a quarter hold in tower '+b.towerId);
  hit(1,1,1);
  const [cave]=doors.structureFalls;
  assert.equal(cave.caveTower,b.towerId);
  assert.equal(cave.cells.length,Math.min(caveStoreys,Math.ceil(b.eave/4)-2)*4,'the gouge spans the storeys above');
  assert(!doors.collapsedTowers,'one caved quarter leaves tower '+b.towerId+' standing');
  assert.equal(towerVoids(MAP.buildings,JSON.parse(JSON.stringify(doors))).size,cave.cells.length,'late joiners derive the gouge');
  for(const [i,j] of [[2,0],[3,0],[2,1],[3,1],[0,2],[1,2],[0,3],[1,3],[2,2],[3,2],[2,3]])hit(i,j,1);
  assert(!doors.collapsedTowers,'fifteen bays leave tower '+b.towerId+' standing');
  hit(3,3,1);
  assert.deepEqual(doors.collapsedTowers,[b.towerId],'a full lost storey drops tower '+b.towerId);
  assert(!doors.towerCaveIns && !doors.towerFallen,'the fallen tower clears its gouges');
}
console.log('PASS towers resist tanks, cave in a quarter at a time and fall only when a storey is gone');
