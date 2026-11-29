import {fishSchools,fishSpecies} from './reef-fish.js';
import {berthDeckY,jettyY} from './marina-docks.js';

export const fishingSpots=[
  {name:'Pier A',x:87.5,z:-446,y:berthDeckY},
  {name:'Pier B',x:87.5,z:-433,y:berthDeckY},
  {name:'Pier C',x:87.5,z:-419,y:berthDeckY},
  {name:'South jetty',x:87.5,z:-407.8,y:jettyY},
];
export function fishingSpot(feet) {
  if(!feet?.grounded || feet.swimming || feet.ride || feet.fall || feet.dead)return;
  return fishingSpots.find(s=>Math.abs(s.x-feet.x)<1.65 && Math.abs(s.z-feet.z)<1.13 && Math.abs(s.y-feet.y)<.23);
}
export function activeCast(f){return f && f.phase!=='landed' && f.phase!=='lost';}
// Bigger, stronger fish need more pulls and give a shorter slack window.
// kg is a typical adult's weight; a catch scales it with the cube of its size.
const fights={'coral-fish':{pulls:3,window:31,kg:1.4},'atlantic-spadefish':{pulls:4,window:28,kg:3},'great-barracuda':{pulls:5,window:23,kg:11}};
export const trophyCatch=1.22;
export function fightFor(species,scale){
  const fight=fights[species]??fights['coral-fish'],trophy=scale>=trophyCatch;
  return {pulls:fight.pulls+(trophy?1:0),window:fight.window-(trophy?4:0)};
}
// Dollars paid for a landed fish: length times the species' rarity, half again for a trophy.
export function catchValue(species,lengthCm,trophy){
  return Math.round(lengthCm*.12*(fishSpecies[species]?.value??1)*(trophy?1.5:1));
}
export function reelReady(f,tick){
  return f?.phase==='reel' && tick>=f.pull && tick<f.pull+(f.window??31);
}
export function fishingLabel(f){
  if(!activeCast(f))return f?'Cast again':'Cast line';
  if(f.phase==='waiting')return 'Watch the float';
  if(f.phase==='bite')return 'Hook fish';
  return 'Reel in';
}
export function fishingDetail(f,tick){
  if(!f)return 'Cast from the end of this pier.';
  if(f.phase==='waiting')return 'Watch for the float to dive.';
  if(f.phase==='bite')return 'Bite! Set the hook now.';
  if(f.phase==='reel')return fishSpecies[f.species].name+(f.trophy?' · Big one!':'')+' · '+
    (reelReady(f,tick)?'Slack line · Reel now':'Line tight · Wait')+' · '+f.pulls+' / '+(f.need??3)+' pulls';
  if(f.phase==='landed'){
    const tally=f.tally?.count>1?' · '+f.tally.count+' today, $'+f.tally.cash:'';
    return (f.trophy?'Trophy ':'Landed ')+(f.lengthCm?f.lengthCm+' cm ':'')+fishSpecies[f.species].name+
      (f.kg?' · '+f.kg+' kg':'')+(f.cash?' · +$'+f.cash:'')+(f.best?' · New best!':'')+tally;
  }
  return f.reason;
}
function localSpecies(feet,rng){
  const nearby=fishSchools.map(s=>({id:s.species,d:Math.hypot(s.x-feet.x,s.z-feet.z)}))
    .filter(s=>s.d<95).sort((a,b)=>a.d-b.d);
  const weights=new Map();
  for(const s of nearby)if(!weights.has(s.id))weights.set(s.id,1/(8+s.d));
  let draw=rng()*[...weights.values()].reduce((sum,n)=>sum+n,0);
  for(const [id,w] of weights){draw-=w;if(draw<=0)return id;}
  return nearby[0].id;
}
export function stepFishing(player,tick,eligible){
  const f=player.fishing;
  if(!f)return;
  if(!eligible || !fishingSpot(player.state)){delete player.fishing;return;}
  if(f.phase==='waiting' && tick>=f.bite){f.phase='bite';f.until=f.bite+76;}
  if(f.phase==='bite' && tick>=f.until){
    f.phase='lost';f.reason='The float resurfaced. The fish got away.';
  }
  if(f.phase==='reel' && tick>=f.pull+31){f.phase='lost';f.reason='The line went slack. The fish got away.';}
}
function land(player,f,tick,onLand){
  const spec=fishSpecies[f.species];
  f.phase='landed';f.landed=tick;
  f.lengthCm=Math.round(spec.length*f.scale*100);
  f.kg=Math.round((fights[f.species]?.kg??1.4)*f.scale**3*10)/10;
  f.cash=catchValue(f.species,f.lengthCm,f.trophy);
  const best=player.fishingBest??={};
  if(best[f.species] && f.lengthCm>best[f.species])f.best=true;
  best[f.species]=Math.max(best[f.species]??0,f.lengthCm);
  f.tally={count:(f.tally?.count??0)+1,cash:(f.tally?.cash??0)+f.cash};
  onLand?.(player,f,tick);
}
export function fishingAction(player,action,tick,eligible,rng=Math.random,onLand=null){
  stepFishing(player,tick,eligible);
  if(!eligible || !fishingSpot(player.state))return;
  let f=player.fishing;
  if(action==='cast' && !activeCast(f)){
    player.fishing={phase:'waiting',cast:tick,bite:tick+65+Math.floor(rng()*90),
      x:player.state.x+4.0+rng()*2,z:player.state.z+(rng()-.5)*2.4,pulls:0,...(f?.tally && {tally:f.tally})};
  }else if(action==='hook' && f?.phase==='bite'){
    f.phase='reel';f.species=localSpecies(player.state,rng);
    f.scale=Math.round((.72+rng()*.62)*100)/100;
    const fight=fightFor(f.species,f.scale);
    f.need=fight.pulls;f.window=fight.window;
    if(f.scale>=trophyCatch)f.trophy=true;
    f.pull=tick+18+Math.floor(rng()*12);
  }else if(action==='reel' && f?.phase==='reel'){
    if(!reelReady(f,tick)){f.phase='lost';f.reason='Too much tension. The line snapped.';return;}
    if(++f.pulls>=f.need){land(player,f,tick,onLand);return;}
    f.pull=tick+20+Math.floor(rng()*20);
  }
}
