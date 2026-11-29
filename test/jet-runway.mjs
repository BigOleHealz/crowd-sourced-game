import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

if(!process.env.RUNWAY_TEST){
  for(const map of ['outpost','brickell'])execFileSync(process.execPath,[fileURLToPath(import.meta.url)],
    {env:{...process.env,RUNWAY_TEST:'1',GOY_THEFT_AUTO_MAP:map},stdio:'inherit'});
}else{
  const {newExpedition}=await import('../public/expedition.js');
  const {stepJet,parkedJet}=await import('../public/jet.js');
  const {CITY,MAP,groundHeight}=await import('../public/world.js');
  const {onRunway,outpostRunway,rotationSpeed,stallSpeed}=await import('../public/runway-layout.js');
  const w=newExpedition(),j=w.jet,crew=new Map();
  if(!CITY) assert(MAP.trees.every(t=>t.x<outpostRunway.west-3 || t.x>outpostRunway.east+3 ||
    t.z<outpostRunway.north-15 || t.z>outpostRunway.south+5),'outpost runway and approach are free of trees');
  assert(onRunway(j.x,j.z,CITY),'jet parks on its runway');
  assert.equal(j.y,groundHeight(j.x,j.z));
  j.pilot=1;
  for(let n=0;n<65;n++)stepJet(w,{throttle:1,jetPitch:1},1/30,crew);
  assert(j.grounded && j.speed<rotationSpeed,'pitch alone cannot lift a slow jet');
  for(let n=0;n<85 && j.grounded;n++)stepJet(w,{throttle:1,jetPitch:1},1/30,crew);
  assert(!j.grounded && !j.wrecked && j.speed>=rotationSpeed,'runway acceleration permits rotation');
  if(!CITY) for(const pauseAt of [45,70,90]) {
    const attempt=newExpedition(),plane=attempt.jet;
    plane.pilot=1;
    for(let n=0;n<180 && plane.grounded && !plane.wrecked;n++)
      stepJet(attempt,{throttle:n>=pauseAt && n<pauseAt+6?0:1,jetPitch:1},1/30,new Map());
    assert(!plane.wrecked && !plane.grounded,`outpost takeoff survives a brief throttle pause at tick ${pauseAt}`);
  }
  Object.assign(j,{y:30,speed:stallSpeed-1,pitch:.8});
  const stallY=j.y;
  stepJet(w,{jetPitch:0},1/30,crew);
  assert(j.y<stallY,'low airspeed loses lift even with the nose raised');
  const reset=parkedJet();
  Object.assign(j,reset,{pilot:1,x:CITY?-62:19});
  for(let n=0;n<130;n++)stepJet(w,{throttle:1,jetPitch:1},1/30,crew);
  assert(j.grounded || j.wrecked,'off-runway pitch cannot launch the jet');
  const {gentleTouchdown}=await import('../public/jet.js');
  const approach=(pitch,roll=0)=>{
    const attempt=newExpedition(),plane=attempt.jet,start=parkedJet();
    Object.assign(plane,{pilot:1,grounded:false,y:start.y+.15,speed:24,pitch,roll,power:.3});
    for(let n=0;n<30 && !plane.grounded && !plane.wrecked;n++)stepJet(attempt,{},1/30,new Map());
    return {attempt,plane};
  };
  const landed=approach(-.05);
  assert(landed.plane.grounded && !landed.plane.wrecked && landed.plane.speed>15,'a shallow touchdown keeps its rolling speed');
  for(let n=0;n<90;n++)stepJet(landed.attempt,{throttle:0},1/30,new Map());
  assert.equal(landed.plane.speed,0,'the ground roll brakes to a stop');
  assert(approach(-.05,1.2).plane.wrecked,'a steeply banked touchdown crashes');
  assert(!gentleTouchdown({speed:24,pitch:-.05,roll:0},-9),'a hard sink rate is not a landing');
  assert(!gentleTouchdown({speed:34,pitch:0,roll:0},-1),'a fast touchdown is not a landing');
  console.log('PASS',process.env.GOY_THEFT_AUTO_MAP,'runway spawn, minimum rotation speed, off-runway gate and rolling touchdown');
}
