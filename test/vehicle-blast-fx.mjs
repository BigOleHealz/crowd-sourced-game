import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Matrix4,Vector3} from 'three';
import {vehicleBlastFx} from '../public/vehicle-blast-fx.js';

test('a vehicle blast throws parts that land and settle, pops twice or more, and its wreck fire burns out', () => {
  let seed=.3;const random=()=>(seed=(seed*9301+49297)%233280/233280);
  const blasts=[],puffs=[];
  const scene=new Scene();
  const vb=vehicleBlastFx(scene,{boom:{blast:(...a)=>blasts.push(a)},puff:(...a)=>puffs.push(a),fx:null,random});
  vb.wreck({to:{x:0,y:.85,z:0},source:'rover'},{ground:0});
  assert.equal(blasts.length,1);
  const world={rover:{x:0,y:0,z:0,wrecked:true}};
  for(let t=0;t<4;t+=1/30)vb.update(1/30,world);
  assert(blasts.length>=3,'secondary pops follow the main blast');
  const [panels,wheels]=scene.children,m=new Matrix4(),p=new Vector3();
  assert(panels.count>=3 && wheels.count>=1);
  for(const mesh of [panels,wheels])for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);p.setFromMatrixPosition(m);
    assert(p.y>=0 && p.y<.6,'thrown parts come to rest on the ground');
  }
  const smokeBefore=puffs.length;
  for(let t=0;t<2;t+=1/30)vb.update(1/30,world);
  assert(puffs.length>smokeBefore,'the wreck keeps smoking');
  world.rover.wrecked=false;
  for(let t=0;t<20;t+=1/10)vb.update(1/10,world);
  assert.equal(vb.active,0,'everything clears once the vehicle respawns');
});
