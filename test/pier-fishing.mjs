import assert from 'node:assert/strict';
import {catchValue,fightFor,trophyCatch,activeCast,fishingAction,fishingDetail,fishingLabel,fishingSpot,fishingSpots,reelReady,stepFishing} from '../public/pier-fishing.js';
import {fishSpecies} from '../public/reef-fish.js';
import {touchLayout} from '../public/touch-controls.js';
import {cityGround,brickellMap} from '../public/brickell-map.js';
const a={id:1,state:{...fishingSpots[0],grounded:true}},b={id:2,state:{...a.state}};
for(const s of fishingSpots) {
  assert.ok(fishingSpot({...s,grounded:true}));
  assert.equal(cityGround(s.x,s.z),s.y);
  assert.ok(cityGround(s.x+4,s.z,brickellMap.waterY)<brickellMap.waterY);
}
const act=(p,action,tick)=>fishingAction(p,action,tick,true,()=>.5);
act(a,'cast',0);act(b,'cast',0);
assert.ok(activeCast(a.fishing));assert.notEqual(a.fishing,b.fishing);
act(a,'hook',1);assert.equal(a.fishing.phase,'waiting');
stepFishing(b,b.fishing.bite+76,true);assert.equal(b.fishing.phase,'lost');
act(a,'hook',a.fishing.bite);assert.equal(a.fishing.phase,'reel');
const need=a.fishing.need;
assert.equal(need,fightFor(a.fishing.species,a.fishing.scale).pulls);
for(let i=0;i<need;i++){
  const tick=a.fishing.pull;
  assert.ok(!reelReady(a.fishing,tick-1));assert.ok(reelReady(a.fishing,tick));
  act(a,'reel',tick);
}
assert.equal(a.fishing.phase,'landed');
assert.ok(fishingDetail(a.fishing,400).includes(fishSpecies[a.fishing.species].name));
assert.equal(b.fishing.phase,'lost');
act(b,'cast',400);act(b,'hook',b.fishing.bite);act(b,'reel',b.fishing.pull-1);
assert.equal(b.fishing.phase,'lost');assert.match(b.fishing.reason,/tension/);
act(b,'cast',560);act(b,'hook',b.fishing.bite);stepFishing(b,b.fishing.pull+32,true);
assert.equal(b.fishing.phase,'lost');
for(const phase of ['waiting','bite','reel','landed','lost']){
  const label=fishingLabel({phase});
  assert.ok(touchLayout({role:'foot',active:true,fishAction:label}).quick.some(([code,text])=>code==='KeyG' && text===label));
}
b.state.x-=10;stepFishing(b,900,true);
assert.ok(!b.fishing);act(b,'cast',902);assert.ok(!b.fishing);
{
  // Each species fights differently, trophies fight harder, and a landed fish is weighed, sold and logged.
  assert(fightFor('great-barracuda',1).pulls>fightFor('coral-fish',1).pulls);
  assert(fightFor('great-barracuda',1).window<fightFor('coral-fish',1).window);
  assert.equal(fightFor('coral-fish',trophyCatch).pulls,fightFor('coral-fish',1).pulls+1);
  assert(catchValue('great-barracuda',120,false)>catchValue('coral-fish',58,false));
  const p={id:3,state:{...fishingSpots[3],grounded:true}},sold=[];
  // The fifth draw of a catch rolls its size. The rest stay fixed so the species matches.
  let roll=.99,n=0;
  const rng=()=>++n===5?roll:.5;
  const land=(tick)=>{
    n=0;
    fishingAction(p,'cast',tick,true,rng,(who,f)=>sold.push(f.cash));
    fishingAction(p,'hook',p.fishing.bite,true,rng);
    while(p.fishing.phase==='reel')fishingAction(p,'reel',p.fishing.pull,true,rng,(who,f)=>sold.push(f.cash));
    return p.fishing;
  };
  roll=.2;const small=land(0);
  assert.equal(small.phase,'landed');assert(!small.trophy);
  roll=.99;const big=land(1000);
  assert(big.trophy && big.best,'A bigger catch of the same species is a new best');
  assert(big.lengthCm>small.lengthCm && big.kg>small.kg && big.cash>small.cash);
  assert.deepEqual(sold,[small.cash,big.cash],'Each landed fish is sold once');
  assert.deepEqual(big.tally,{count:2,cash:small.cash+big.cash});
  assert.match(fishingDetail(big,1100),/^Trophy \d+ cm .+ · [\d.]+ kg · \+\$\d+ · New best! · 2 today, \$\d+$/);
}
console.log('PASS species fights, trophies, weights, sale value, bests and tally.');
console.log('PASS valid pier casts, independent anglers, missed bite, snapped line, timed pulls, species, recast, exit and touch controls.');
