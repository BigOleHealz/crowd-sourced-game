import assert from 'node:assert/strict';
import {Scene} from 'three';
import {liveShots,expireShots} from '../public/shot-events.js';
import {waterCrashView} from '../public/water-crash-view.js';

const scene=new Scene(),mist=[],drops=[];
const crash=waterCrashView(scene,{puff:(...p)=>mist.push(p),particle:(...d)=>drops.push(d),random:()=>.5,waterY:-1.2});
const read=liveShots([]),point={x:8,y:2.5,z:-3};
const history=[{id:21,tick:50,weapon:'roadSplash',source:'rover',to:point,power:0}];
expireShots(history,72);
for(const shot of read(history))crash.enter(shot);
assert.deepEqual(read(history),[]);
crash.update(.12);
const visible=name=>scene.children.filter(m=>m.name===name && m.visible);
const [ring]=visible('Water crash decal');
assert(Math.abs(ring.position.y-(point.y+.03))<.001,'foam ring sits on the struck surface');
assert.equal(visible('Water crash crown').length,1);
const firstDrops=drops.length,firstMist=mist.length;
assert(firstDrops>0 && firstMist>0);

history.push({...history[0],id:22,tick:74,power:1,to:{...point,y:10}});
for(const shot of read(history))crash.enter(shot);
crash.update(.12);
const rings=visible('Water crash decal');assert.equal(rings.length,2);
assert(rings[1].scale.x>rings[0].scale.x*1.9,'a faster crash throws a wider ring');
assert(drops.length-firstDrops>firstDrops,'more drops for a harder hit');
assert(drops[firstDrops][1].y>drops[0][1].y*1.5,'harder hits throw drops higher');
assert(mist[firstMist][3]>mist[0][3]*1.5);
crash.update(1.3);assert.equal(visible('Water crash crown').length,0);
crash.update(4);assert.equal(visible('Water crash decal').length,0);

// A sinking car boils over its position, then the boil fades once it is gone.
const world={rover:{x:1,y:-2,z:2,sinking:{elapsed:0}},boats:[{id:'bay-rhib',x:20,y:-1.2,z:0,wrecked:true}]};
const before=drops.length;
for(let i=0;i<30;i++){crash.watch(world,1/30,{x:0,z:0});crash.update(1/30);}
assert(drops.length>before+20,'bubbles and boat debris');
assert(mist.some(p=>p[5]===0x2c2b29),'a wrecked boat smokes');
assert.equal(visible('Water crash decal').length,3,'car boil, boat boil and oil sheen');
delete world.rover.sinking;world.boats[0].wrecked=false;
const settled=drops.length;
for(let i=0;i<30;i++){crash.watch(world,1/30,{x:0,z:0});crash.update(1/30);}
assert.equal(drops.length,settled,'no bubbles once the wreck is gone');
for(let i=0;i<25;i++){crash.watch(world,1,{x:0,z:0});crash.update(1);}
assert.equal(visible('Water crash decal').length,0);
console.log('PASS water crash crown, scaled ring and drops, sinking boil, boat debris, smoke, oil sheen and cleanup.');
