import assert from 'node:assert/strict';
import * as THREE from 'three';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {MAP}=await import('../public/world.js');
const {towerCell,towerBase,bandHeight,breachTower,towerVoids}=await import('../public/tower-damage.js');
const {towerDamageView}=await import('../public/tower-damage-view.js');

const towers=MAP.buildings.filter(b=>b.towerId!=null);
const target=towers.find(b=>b.towerId===3);
const neighbor=towers.find(b=>b.towerId===4);
assert(target && neighbor);
assert.notEqual(towers[3],target,'replacement towers leave a gap in the ID sequence');

const scene=new THREE.Scene();
const material=new THREE.MeshLambertMaterial();
const mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
scene.add(mesh);
const roomMaterial=new THREE.MeshLambertMaterial();
const room=new THREE.Mesh(new THREE.BoxGeometry(),roomMaterial);
room.userData.breachInterior=true;
scene.add(room);
const update=towerDamageView(scene,MAP.buildings,[mesh,room],{shadowMap:{needsUpdate:false}});
const point={x:target.x-target.w*.375,y:6,z:target.z-target.d*.375};
const cell=towerCell(target,point.x,point.y,point.z);
update({towerBreaches:[cell]},0);

const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};
material.onBeforeCompile(shader,{});
const roomShader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};
roomMaterial.onBeforeCompile(roomShader,{});
assert(!roomShader.uniforms.towerMask,'room materials must not receive the exterior cut mask');
assert(roomShader.fragmentShader.includes('towerVoids')&&roomShader.fragmentShader.includes('>.75'),'rooms are removed only by a cave-in');
assert(shader.fragmentShader.includes('>.25'),'the shell is removed by any blast opening');
const {data,width,height:depth}=shader.uniforms.towerMask.value.image;
const west=Math.floor(Math.min(...towers.map(b=>b.x-b.w/2-2)));
const north=Math.floor(Math.min(...towers.map(b=>b.z-b.d/2-2)));
const masked=(x,y,z)=>data[(Math.floor((y-towerBase)/bandHeight)*depth+Math.floor(z-north))*width+Math.floor(x-west)];
assert.equal(masked(point.x,point.y,point.z),128,'the struck tower bay is hidden, its room stays');
assert.equal(masked(neighbor.x,point.y,neighbor.z),0,'another tower stays intact');

const placeholders=scene.children.find(o=>o.isInstancedMesh && o.count>=0 && o.material.isMeshLambertMaterial && o.geometry.type==='BoxGeometry' && o!==room && o!==mesh);
assert(placeholders.count>0,'a blown-out furnished bay is dressed with blast damage, not left as a bare box');
const concrete=new THREE.Color(0x514f49),colors=placeholders.instanceColor.array;
for(let i=0;i<placeholders.count;i++)assert(Math.abs(colors[i*3]-concrete.r)+Math.abs(colors[i*3+1]-concrete.g)+Math.abs(colors[i*3+2]-concrete.b)>1e-3,
  'a furnished tower draws no placeholder cross-walls');
// Blowing out a 2x2 quarter caves in the two storeys above it.
const doors={};
for(const [i,j] of [[0,0],[1,0],[0,1],[1,1]])breachTower([target],doors,{x:target.x+target.w*((i+.5)/4-.5),y:2,z:target.z+target.d*((j+.5)/4-.5)});
assert.equal(doors.towerCaveIns?.length,1,'the quarter caves in');
update(doors,0);
const quarter={x:target.x-target.w*.375,z:target.z-target.d*.375};
assert.equal(masked(quarter.x,2,quarter.z),128,'the struck storey keeps its rooms');
assert.equal(masked(quarter.x,2+bandHeight,quarter.z),255,'the caved storey loses its rooms');
assert.equal(masked(quarter.x,2+3*bandHeight,quarter.z),0,'the frame bridges the storeys above the gouge');
assert.equal(masked(target.x+target.w*.375,2+bandHeight,quarter.z),0,'other quarters stand');
assert.equal(towerVoids(MAP.buildings,doors).size,8);
update({collapsedTowers:[target.towerId]},0);
assert.equal(masked(target.x,point.y,target.z),255,'collapse masks the struck tower');
assert.equal(masked(neighbor.x,point.y,neighbor.z),0,'collapse leaves the other tower intact');
assert(scene.getObjectByName('Tower rubble '+target.towerId),'rubble appears on the struck tower');
assert(!scene.getObjectByName('Tower rubble '+neighbor.towerId),'no rubble appears on the other tower');
console.log('PASS tower damage and rubble use stable tower IDs after replacement');
