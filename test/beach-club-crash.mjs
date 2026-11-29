import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition}=await import('../public/expedition.js');
const {driveRover}=await import('../public/rover.js');
const {groundHeight}=await import('../public/world.js');
const {beachClubFixtures,clubDeck}=await import('../public/beach-club.js');

// A truck driven along the bar deck smashes through the fixtures it meets,
// and losing the bar posts brings the awning down. Untouched pieces stand.
const world=newExpedition(),r=world.rover,z=-207.5,x=clubDeck.x-clubDeck.w/2-7;
Object.assign(r,{x,z,y:groundHeight(x,z),yaw:Math.PI/2,speed:9,driver:1});
for(let n=0;n<90;n++)driveRover(world,{throttle:1},1/30);
const down=world.doors.beachWood??{},hit=beachClubFixtures.filter(p=>down[p.woodId]);
assert(hit.some(p=>p.kind==='shelf') && hit.some(p=>p.kind==='counter'),'the bar is smashed: '+hit.map(p=>p.kind));
assert(hit.some(p=>p.kind==='pergola'),'the bar pergola falls with its supports');
assert(r.x>43.2,'the truck crashes through the bar, reaching x='+r.x.toFixed(2));
assert(beachClubFixtures.some(p=>!down[p.woodId]),'fixtures out of the path still stand');
const late=JSON.parse(JSON.stringify(world.doors));
assert.deepEqual(Object.keys(late.beachWood).sort(),Object.keys(down).sort(),'late joiners see the same wreck');
console.log('PASS truck crashes through the beach club bar:',hit.map(p=>p.kind).join(', '));

// The club's coconut palms are the shared MAP.trees model, and any car can fell them.
const {beachClubPalms}=await import('../public/beach-club.js');
const {MAP}=await import('../public/world.js');
const palm=beachClubPalms[0];
assert(MAP.trees.includes(palm) && palm.treeId!=null,'club palms use the game palm');
const yard=newExpedition(),car=yard.rover,px=palm.x,pz=palm.z+6;
Object.assign(car,{x:px,z:pz,y:groundHeight(px,pz),yaw:0,speed:9,driver:1});
for(let n=0;n<60;n++)driveRover(yard,{throttle:1},1/30);
assert(yard.doors.fallenTrees?.[palm.treeId],'a truck fells a club palm');
console.log('PASS a truck fells a club palm');
