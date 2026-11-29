import assert from 'node:assert/strict';
import * as THREE from 'three';
import {flameFx} from '../public/flame-fx.js';
import {districtFireEffects} from '../public/fire-effects.js';

// The fire kit is display only, but its pools must stay bounded under a
// crowded fight and its streams, puddles and light must wind down on release.
let seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
const scene=new THREE.Scene(),puffs=[];
const fx=flameFx(scene,{random,puff:(...args)=>puffs.push(args)});
const layer=fx.tongues(8);
const from=new THREE.Vector3(0,1.4,0),to=new THREE.Vector3(0,.05,-7);
for(let f=0;f<120;f++){
  fx.update(1/60);
  if(f%12===0)for(let k=0;k<20;k++)fx.stream('p'+k,from,to.clone().setX(k),f);
  if(f%12===0)for(let k=0;k<20;k++)fx.ground(k*3,0,-7);
  layer.begin();for(let k=0;k<20;k++)fx.blaze(layer,k,0,0,{width:1,height:2});layer.finish();
  fx.pilot(from);fx.finish(from);
}
assert.equal(fx.streamCount,16,'stream pool is capped');
assert.ok(fx.patchCount<=14,'ground patches are capped');
assert.ok(fx.emberCount>0 && fx.emberCount<=260,'embers are emitted within the pool');
assert.ok(layer.count<=8,'a tongue layer never writes past its capacity');
assert.ok(fx.light.intensity>0,'active fire lights its surroundings');
assert.ok(puffs.length>0,'smoke uses the shared puff pool');
// Release: streams retract, puddles burn out, the light fades to dark.
for(let f=0;f<60*20;f++){fx.update(1/60);fx.finish(from);}
assert.equal(fx.streamCount,0);assert.equal(fx.patchCount,0);assert.equal(fx.emberCount,0);
assert.equal(fx.light.intensity,0);

// Repeated hits on one spot grow a single puddle instead of stacking new ones.
const solo=flameFx(new THREE.Scene(),{random});
for(let i=0;i<10;i++)solo.ground(1+i*.05,0,1);
assert.equal(solo.patchCount,1);

// The district wrapper still accepts flamethrower shots and burning actors.
const view=districtFireEffects(new THREE.Scene(),()=>{},random);
view.update({fires:{}},{x:0,y:0,z:0},1/30);
view.pulse({id:3,shooter:'a',weapon:'ember',from:{x:0,y:1.4,z:0},to:{x:0,y:.2,z:-6}});
view.burningActor({x:1,y:0,z:1,stance:'stand'},{x:0,y:0,z:0});
view.pilot(new THREE.Vector3());view.finishActors();
assert.equal(view.fx.streamCount,1);
console.log('flame-fx ok');
