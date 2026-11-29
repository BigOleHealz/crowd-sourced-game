import assert from 'node:assert/strict';
import {newExpedition,fireTurret,launchMissile,advanceMissiles} from '../public/expedition.js';
import {nearJet,stepJet,leaveJet,damageJet} from '../public/jet.js';
const w=newExpedition(),j=w.jet,p={id:1,life:{hp:100}},other={id:2,life:{hp:100}},players=new Map([[1,p]]);
assert(nearJet(j,j));j.pilot=p.id;assert(!nearJet(j,j));
for(let n=0;n<150;n++){
  stepJet(w,{jetPitch:.8,throttle:1,steer:j.grounded?0:.2,jetRoll:j.grounded?0:-1},1/30,players);
  if(!j.grounded && j.pitch>.1)break;
}
assert(!j.grounded && j.pitch>0 && j.roll<0 && j.yaw>0 && j.speed>8);
const pitch=j.pitch;
stepJet(w,{jetPitch:-.4},1/30,players);
assert(j.pitch<pitch,'moving the cursor down lowers the nose');
const held=j.pitch;
stepJet(w,{jetPitch:0},1/30,players);
assert.equal(j.pitch,held,'centering the cursor holds its attitude');
// Energy: a climb trades speed for height and a dive buys it back.
const flyFor=(state,cmd,ticks)=>{
  Object.assign(j,{x:0,y:120,z:0,yaw:0,roll:0,power:1,sink:0},state);
  for(let n=0;n<ticks;n++)stepJet(w,cmd,1/30,players);
  return j;
};
assert(flyFor({speed:21,pitch:.6},{},30).speed<21,'a held climb bleeds airspeed');
assert(flyFor({speed:16,pitch:-1.2,power:0},{},15).speed>16,'an idle dive gains airspeed');
assert(Math.abs(flyFor({speed:17,pitch:0},{},300).speed-22)<.5,'full power settles at top level speed');
assert.equal(flyFor({speed:20,pitch:0,power:.5},{throttle:0},5).power,.5,'the throttle lever holds when W/S are released');
assert(flyFor({speed:20,pitch:0,power:.5},{throttle:-1},15).power<.5,'S pulls the throttle back');
const pulled=flyFor({speed:21,pitch:0},{jetPitch:1},15).speed;
assert(pulled<flyFor({speed:21,pitch:0},{},15).speed,'a hard pull costs more speed than level flight');
// A stall drops the nose and costs height until airspeed recovers.
const stall=flyFor({speed:11,pitch:.3,power:0},{},20);
assert(stall.pitch<.3 && stall.y<120 && stall.sink>0,'a stalled jet drops its nose and sinks');
const lowControl=flyFor({speed:8,pitch:0},{jetPitch:1},1).pitch,fullControl=flyFor({speed:20,pitch:0},{jetPitch:1},1).pitch;
assert(lowControl<fullControl/2,'pitch authority fades below stall speed');
assert(!j.wrecked);
fireTurret(w,'jet',other,15);launchMissile(w,'jet',other,15);
assert.equal(w.bullets.length+w.missiles.length,0);
fireTurret(w,'jet',p,16);launchMissile(w,'jet',p,16);
assert(w.bullets.length>0);assert.equal(w.missiles.length,1);
const r=w.bullets[0],m=w.missiles[0];
assert.equal(m.pitch,j.pitch);assert.equal(m.yaw,j.yaw);assert(Math.abs(Math.atan2(r.vx,-r.vz)-j.yaw)<1e-6);
launchMissile(w,'jet',p,17);assert.equal(w.missiles.length,1);
const start={x:0,y:100,z:0};
Object.assign(m,start,{yaw:0,pitch:0});
advanceMissiles(w,players,[],18);
assert.equal(m.z,-2,'jet missile travels twice the previous distance per tick');
for(let n=0;n<29;n++)advanceMissiles(w,players,[],19+n);
assert.equal(m.z,-60);assert.equal(w.missiles.length,0,'range stays at 60');
leaveJet(j,p);assert.equal(p.state.parachute,'packed');
damageJet(w,500,players);assert(j.wrecked);
for(let n=0;n<182;n++)stepJet(w,null,1/30,players);
assert(nearJet(w.jet,w.jet));assert.equal(w.jet.hp,500);
console.log('PASS pilot-only independent forward weapons, takeoff, energy, stall, bailout and jet recovery');
