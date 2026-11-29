import assert from 'node:assert/strict';
import {fishPose,fishSchools,fishSpecies,startleSeconds,trophyScale} from '../public/reef-fish.js';
import {bountySpecies,bountyTicks,catchCash,streakMultiplier,reefFishKey,spearOrigin,spearCast,spearRange,clearReturnedFish} from '../public/spearfishing.js';

const sea=-.14,deep=()=>-8,tick=34,school=fishSchools[2],spec=fishSpecies[school.species];
const pose=fishPose(school,3,tick/30),key=reefFishKey(2,3);
const state={swimming:true,scuba:true,swimDepth:pose.depth-.27,swimAir:149,
  x:pose.x,y:sea-pose.depth-.45,z:pose.z+1.15};
const diver=()=>({state:{...state},life:{hp:100}});
const world={},a=diver(),b=diver(),aim={seq:1,aimYaw:0,aimPitch:0};
assert(spearCast(world,a,{...aim,score:10000,species:'invented'},tick,sea,deep));
assert.equal(a.spearfishing.count,1);
assert.equal(a.spearfishing.last.catch?.species,school.species);
assert.equal(a.spearfishing.score,Math.round(spec.length*pose.scale*100)*(bountySpecies(tick)===school.species?2:1));
assert.equal(a.spearfishing.last.catch.cash,catchCash(a.spearfishing.score));
assert.equal(a.spearfishing.log[0],a.spearfishing.last.catch);
assert.equal(world.spearedFish[key],tick+45*30);
assert(!spearCast(world,a,aim,tick+31,sea,deep),'replay rejected after cooldown');
assert(!spearCast(world,a,{...aim,seq:2},tick+1,sea,deep),'rapid repeat rejected');
assert(!spearCast(world,a,{...aim,seq:2},tick+40,sea,deep),'cooldown attempts cannot be replayed');
assert(spearCast(world,b,aim,tick,sea,deep),'simultaneous second diver can cast');
assert(!b.spearfishing.count || b.spearfishing.last.catch?.tick===tick && Object.keys(world.spearedFish).length===2,
  'a diver can only catch another actual fish behind the first');
assert.equal(world.spearedFish[key],tick+45*30);
clearReturnedFish(world,tick+45*30-1);assert(world.spearedFish[key]);
clearReturnedFish(world,tick+45*30);assert.equal(world.spearedFish,undefined);
const later=tick+45*30,p=fishPose(school,3,later/30),c=diver();
Object.assign(c.state,{x:p.x,y:sea-p.depth-.45,z:p.z+.45});
assert(spearCast(world,c,aim,later,sea,deep));assert(world.spearedFish[key]>later,'same fish returns');

for(const change of [{swimming:false},{scuba:false},{swimDepth:0},{swimAir:0},{outOfAir:true},{fall:true},{dead:true}]){
 const excluded=diver();Object.assign(excluded.state,change);
 assert.equal(spearCast({},excluded,aim,tick,sea,deep),false);
}
for(const invalid of [{seq:0},{aimPitch:Math.PI},{aimYaw:null},{aimYaw:Infinity}]){
 assert.equal(spearCast({},diver(),{...aim,...invalid},tick,sea,deep),false);
}
const wall=diver();assert(spearCast({},wall,aim,tick,sea,()=>0));
assert.equal(wall.spearfishing.count,0);assert.deepEqual(wall.spearfishing.last.to,spearOrigin(wall.state));
const outer=diver();outer.state.x=3;outer.state.z=35;
assert(spearCast({},outer,aim,tick,sea,deep));assert(!outer.spearfishing.last.catch);
assert.equal(outer.state.z-outer.spearfishing.last.to.z,spearRange);
assert.equal(outer.life.hp,100);assert.equal(outer.weapon,undefined);
console.log('PASS scored diver catches, competing divers and stock return, cooldown/replay, invalid aim, dry/surface eligibility and misses.');

// A cast hits the first marine animal in its path and uses the same hit
// sequence that drives the shared underwater blood effect.
for(const kind of ['shark','dolphin','manatee']){
  const animal={x:0,y:-2,z:32,yaw:0,pitch:0,roll:0,size:1,hp:120,maxHp:120,
    hitSeq:0,ageSinceHit:null,phase:'patrol',target:7,air:0};
  const marineWorld={[kind+'s']:[animal]};
  const hunter=diver();
  Object.assign(hunter.state,{x:0,y:-2.45,z:35,swimDepth:2.31});
  for(let shot=1;shot<=3;shot++){
    assert(spearCast(marineWorld,hunter,{...aim,seq:shot},tick+(shot-1)*31,sea,deep));
    assert.equal(animal.hp,120-shot*40,kind+' takes one spear hit');
    assert.equal(animal.hitSeq,shot);
    assert.equal(animal.ageSinceHit,0);
    assert.equal(hunter.spearfishing.last.hitKind,kind);
    assert.equal(hunter.spearfishing.last.hitHp,animal.hp);
    assert.equal(hunter.spearfishing.last.hitDead,shot===3);
    assert(hunter.spearfishing.last.to.z>31 && hunter.spearfishing.last.to.z<34,
      'the spear stops at the animal instead of passing through');
  }
  assert.equal(animal.deathKind,'spear');
  assert.equal(hunter.spearfishing.count,0,'marine hits do not award reef fish points');
  assert(spearCast(marineWorld,hunter,{...aim,seq:4},tick+93,sea,deep));
  assert.equal(animal.hitSeq,3,'a dead animal cannot take more damage');
}
{
  const near={x:0,y:-2,z:33,yaw:0,pitch:0,roll:0,size:1,hp:120,hitSeq:0,phase:'patrol'};
  const far={x:0,y:-2,z:29,yaw:0,pitch:0,roll:0,size:1,hp:120,hitSeq:0};
  const marineWorld={sharks:[near],dolphins:[far]},hunter=diver();
  Object.assign(hunter.state,{x:0,y:-2.45,z:35,swimDepth:2.31});
  assert(spearCast(marineWorld,hunter,aim,tick,sea,deep));
  assert.equal(near.hp,80);
  assert.equal(far.hp,120,'a farther animal is shielded by the first contact');
  assert.equal(hunter.spearfishing.last.hitKind,'shark');
}
console.log('PASS shark, dolphin and manatee spear damage, death, hit replication and no extra points.');

// Species value, trophies and personal bests.
{
  const barracuda=fishSchools.findIndex(s=>s.species==='great-barracuda');
  const school=fishSchools[barracuda],spec=fishSpecies[school.species];
  let fish=0,t=500;
  // Pick the largest barracuda so the shot is a trophy.
  for(let j=1;j<school.count;j++)if(fishPose(school,j,0).scale>fishPose(school,fish,0).scale)fish=j;
  const p=fishPose(school,fish,t/30),hunter=diver(),w={};
  Object.assign(hunter.state,{x:p.x,y:sea-p.depth-.45,z:p.z+1.15,swimDepth:p.depth-.27});
  assert(spearCast(w,hunter,aim,t,sea,deep));
  const caught=hunter.spearfishing.last.catch;
  assert.equal(caught?.species,'great-barracuda');
  const cm=Math.round(spec.length*p.scale*100),trophy=p.scale>=trophyScale;
  assert.equal(bountySpecies(t),'coral-fish','The barracuda check runs outside its bounty window');
  assert.equal(caught.points,Math.round(cm*spec.value*(trophy?1.5:1)));
  assert(spec.value>fishSpecies['coral-fish'].value,'barracuda is worth more per centimetre');
  assert.equal(!!caught.trophy,trophy);
  assert(!caught.best,'the first fish of a species is not announced as a new best');
  assert.equal(hunter.spearfishing.best['great-barracuda'],cm);
}

// A spear startles nearby schools: they bolt away, then settle back on their loop,
// and the server's hit test uses the same startled poses that clients draw.
{
  const w={},hunter=diver(),i=2,s=fishSchools[i];
  Object.assign(hunter.state,{x:s.x,y:sea-s.depth-.45,z:s.z+5,swimDepth:s.depth-.27});
  assert(spearCast(w,hunter,{...aim,aimYaw:Math.PI},tick,sea,deep),'shot pointing away still startles');
  const startle=w.fishStartle?.[i];
  assert(startle && startle.tick===tick,'the nearby school is startled');
  assert(!w.fishStartle[fishSchools.findIndex(x=>Math.hypot(x.x-s.x,x.z-s.z)>60)],'distant schools stay calm');
  const calm=fishPose(s,0,tick/30+.7),fled=fishPose(s,0,tick/30+.7,{},startle);
  const before=Math.hypot(calm.x-startle.x,calm.z-startle.z),after=Math.hypot(fled.x-startle.x,fled.z-startle.z);
  assert(after>before+.5,'fish bolt away from the spear');
  const settled=fishPose(s,0,tick/30+startleSeconds,{},startle),loop=fishPose(s,0,tick/30+startleSeconds);
  assert.deepEqual(settled,loop,'the school returns to its loop');
  assert.deepEqual(fishPose(s,0,tick/30,{},startle),fishPose(s,0,tick/30),'no jump at the moment of the startle');
  // Repeated shots while fleeing keep the original escape.
  assert(spearCast(w,hunter,{...aim,seq:2,aimYaw:Math.PI},tick+31,sea,deep));
  assert.equal(w.fishStartle[i],startle);
  clearReturnedFish(w,tick+startleSeconds*30);
  assert.equal(w.fishStartle,undefined,'expired startles are dropped from the snapshot');
}
console.log('PASS species value, trophies, personal bests and school startles shared by the hit test and view.');

{
  // The bounty rotates through every species, catches build a streak, and a clean miss breaks it.
  const seen=new Set(Object.keys(fishSpecies).map((_,i)=>bountySpecies(i*bountyTicks+5)));
  assert.equal(seen.size,Object.keys(fishSpecies).length);
  assert.deepEqual([1,2,3,5,9].map(streakMultiplier),[1,1.25,1.5,2,2]);
  const hunter=diver(),w={},t0=bountyTicks*2+40;
  hunter.spearfishing={score:0,count:0,log:[],streak:2,last:{tick:-1e9}};
  const s=fishSchools[2],p=fishPose(s,3,t0/30);
  Object.assign(hunter.state,{x:p.x,y:sea-p.depth-.45,z:p.z+1.15,swimDepth:p.depth-.27});
  assert(spearCast(w,hunter,{...aim,seq:5},t0,sea,deep));
  const fish=hunter.spearfishing.last.catch;
  assert.equal(fish.streak,3);assert.equal(fish.multiplier,1.5);
  assert.equal(hunter.spearfishing.cash,fish.cash);
  assert(spearCast(w,hunter,{...aim,seq:6,aimYaw:Math.PI},t0+40,sea,deep));
  assert.equal(hunter.spearfishing.last.streakLost,3,'The miss reports the broken streak');
  assert.equal(hunter.spearfishing.streak,0);
  console.log('PASS rotating bounty, catch streak multiplier, cash value and streak reset on a miss.');
}
