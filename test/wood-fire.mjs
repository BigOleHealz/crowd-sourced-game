import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition,advanceMissiles}=await import('../public/expedition.js');
const {stepDistrictFires,fireSite,hitFireSite,igniteArea,BURN_TICKS,MAX_FIRES}=await import('../public/district-fire.js');
const {beachClubFixtures}=await import('../public/beach-club.js');
const {beachHut}=await import('../public/harbor-key-structures.js');
const {blocked}=await import('../public/world.js');
const {shadeSpots}=await import('../public/beach-layout.js');

assert.equal(BURN_TICKS,300,'ten seconds at 30 ticks');
for(const id of ['harbor-0','harbor-market-1','parasol-0','hut','club-deck-0','marina-deck-1','tree-0','01'])
  assert.equal(fireSite(id).duration,BURN_TICKS,id+' burns for ten seconds');

// A missile striking the sand beside a parasol sets the parasol and loungers alight.
{
  const w=newExpedition(),{x,z}=shadeSpots[0];
  w.missiles=[{id:1,source:'handLauncher',shooter:1,x,y:6,z:z+1.2,yaw:0,pitch:-Math.PI/2+.01,remaining:30}];
  for(let t=0;t<30 && w.missiles.length;t++)advanceMissiles(w,new Map(),[],t);
  assert.equal(w.doors.fires?.['parasol-0']?.stage,'burning','missile blast ignites wood nearby');
  assert.equal(w.doors.fires?.['lounger-0-1']?.stage,'burning','and the lounger next to it');
}
// A blast high above leaves the wood below alone.
{
  const w=newExpedition(),{x,z}=shadeSpots[0];
  assert.equal(igniteArea(w.doors,{x,y:40,z},3.5,0),0);
}
// The shade pavilion burns down as one structure and loses its collision.
{
  const w=newExpedition(),p=beachHut.posts[0];
  assert(blocked(p.x,1.5,p.z,w.hp,w.doors),'pavilion post is solid');
  assert(hitFireSite(w.doors,'hut',{x:p.x,y:1.5,z:p.z},0,true,1));
  stepDistrictFires(w.doors,BURN_TICKS-1);assert.equal(w.doors.beachWood?.hut,undefined);
  stepDistrictFires(w.doors,BURN_TICKS);
  assert(w.doors.beachWood?.hut!=null,'pavilion burns down at ten seconds');
  assert.equal(w.doors.fires.hut.stage,'burned');assert.equal(w.doors.fires.hut.end,BURN_TICKS);
  assert(!blocked(p.x,1.5,p.z,w.hp,w.doors),'burned pavilion no longer blocks');
}
// Fire spreads through the beach club: one lit stool takes the bar with it,
// burned fixtures topple, and roofs fall once their posts burn.
{
  const w=newExpedition(),i=beachClubFixtures.findIndex(f=>f.kind==='stool'),stool=beachClubFixtures[i];
  assert(hitFireSite(w.doors,stool.fireSite,{x:stool.x,y:1.5,z:stool.z},0,true,1));
  let peak=0;
  for(let t=1;t<=6000;t++){
    stepDistrictFires(w.doors,t);
    let n=0;for(const k in w.doors.fires)if(w.doors.fires[k].stage==='burning')n++;
    peak=Math.max(peak,n);
  }
  assert(peak<=MAX_FIRES,'simultaneous fires stay capped ('+peak+')');
  assert(w.doors.beachWood['club-'+i]!=null,'the stool topples when it burns down');
  const pergola=beachClubFixtures.find(f=>f.kind==='pergola');
  assert(w.doors.beachWood[pergola.woodId]!=null,'the bar pergola burns down');
  const burned=Object.values(w.doors.fires).filter(f=>f.stage==='burned').length;
  assert(burned>=15,'fire spread across the club ('+burned+' burned)');
  assert(!Object.values(w.doors.fires).some(f=>f.stage==='burning'),'everything burned out');
}
// The cap holds new ignitions until a fire burns out.
{
  const w=newExpedition();let lit=0;
  for(let t=0;t<2000;t++){const s=fireSite('tree-'+t);if(s && hitFireSite(w.doors,s.id,{x:s.x,y:1,z:s.z},0,true,1))lit++;}
  assert.equal(lit,MAX_FIRES);
}
console.log('PASS wood burns for ten seconds, explosions ignite it, fire spreads and is capped, burned wood comes down');
