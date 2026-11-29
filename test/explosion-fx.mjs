import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,PerspectiveCamera} from 'three';
import {explosionFx} from '../public/explosion-fx.js';

function rig(tier='medium'){
  let seed=.42;
  const puffs=[],chunks=[],glows=[],grounds=[];
  const fx={glow:(...a)=>glows.push(a),embers(){},ground:(...a)=>grounds.push(a)};
  const boom=explosionFx({puff:(...a)=>puffs.push(a),particle:(...a)=>chunks.push(a),
    random:()=>(seed=(seed*9301+49297)%233280/233280),fx,detail:()=>tier});
  return {boom,puffs,chunks,glows,grounds};
}

test('a ground blast throws a cooling fireball, smoke, a dust skirt and heavy debris', () => {
  const {boom,puffs,chunks,grounds}=rig();
  boom.blast(new Vector3(2,0,3),{ground:0,surface:'asphalt'});
  assert(puffs.some(p=>p[7]===0x231e1b),'fireball cools to soot');
  assert(puffs.some(p=>p[4]>=4 && p[8]>0),'buoyant smoke lingers');
  assert(chunks.length>=10 && chunks.every(c=>c[5].gravity===9.81 && c[5].settleY>=0),'debris falls under real gravity and settles on the ground');
  assert.equal(grounds.length,1,'leaves a scorch');
});

test('detail follows the graphics tier and the flash and shake decay', () => {
  const low=rig('low'),high=rig('high');
  low.boom.blast(new Vector3(),{});high.boom.blast(new Vector3(),{});
  assert(low.puffs.length<high.puffs.length);
  const {boom,glows}=rig();
  const camera=new PerspectiveCamera();camera.position.set(0,2,8);
  boom.blast(new Vector3(),{camera});
  assert(boom.shake>0);
  const before=camera.position.clone(),applied=boom.shakeCamera(camera);
  boom.unshake(camera,applied);
  assert(camera.position.distanceTo(before)<1e-9,'shake never moves the camera for good');
  for(let i=0;i<60;i++)boom.update(1/30);
  assert(glows.length>0 && boom.shake===0);
});
