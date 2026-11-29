import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition}=await import('../public/expedition.js');
const {driveRover}=await import('../public/rover.js');
const {groundHeight}=await import('../public/world.js');
// Stand 02 is approached from the south, clear of the beach club.
for(const [id,x,z,way=1] of [['01',53,-176],['02',54,-223,-1],['sign-0',9.72,-198],['sign-1',33,-196.28]]){
  const world=newExpedition(),r=world.rover;
  Object.assign(r,{x,z:z+7*way,y:groundHeight(x,z+7*way),yaw:way>0?0:Math.PI,speed:8,driver:1});
  for(let n=0;n<65;n++){
    const standing=!world.doors.beachWood?.[id],hp=r.hp;
    driveRover(world,{throttle:1},1/30);
    if(id.startsWith('sign') && standing && world.doors.beachWood?.[id])assert.equal(hp-r.hp,1,id+' strike');
  }
  assert(world.doors.beachWood?.[id],id);
  assert(way>0?r.z<z-2:r.z>z+2,id+' cleared');
  if(!id.startsWith('sign'))assert(groundHeight(x,z,Infinity,world.doors)<1.01);
  assert(!newExpedition().doors.beachWood);
}
const {shadeSpots,courts}=await import('../public/beach-layout.js');
for(const [i,{x,z}] of shadeSpots.entries()){
  // Sports intersections must remain unobstructed. Drive from the access road
  // toward the shore, hitting the canopy pole and both chair frames.
  for(const court of courts)assert(Math.abs(x-court.x)>5.5 || Math.abs(z-court.z)>9.5);
  const world=newExpedition(),r=world.rover;
  Object.assign(r,{x:x-6,z,y:groundHeight(x-6,z),yaw:Math.PI/2,speed:8,driver:1});
  for(let n=0;n<65;n++)driveRover(world,{throttle:1},1/30);
  for(const id of ['parasol-'+i,'lounger-'+i+'--1','lounger-'+i+'-1'])assert(world.doors.beachWood?.[id],id);
  assert(r.x>x+3,'truck clears the furniture');
}
console.log('PASS pickup through both rescue stands, both signs, all beach shades and loungers, cleared footprints and replacement world.');
