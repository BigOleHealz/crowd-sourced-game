import * as THREE from 'three';
import {fishSpecies} from './reef-fish.js';
import {fishGeometry} from './reef-fish-view.js';
import {loadCoralFishAsset} from './coral-fish-asset.js';
import {spearReloadTicks} from './spearfishing.js';

const flightTicks=10,stuckTicks=40,catchTicks=75;

// Each speared fish is shown pinned crosswise on the shaft, kicking for a moment
// while the spear slowly sinks. Misses stay stuck where they stopped.
function impaledFish(){
  const meshes=new Map();
  const plain=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true});
  for(const [id,species] of Object.entries(fishSpecies))
    meshes.set(id,{geometry:fishGeometry(id,species),material:plain});
  if(typeof window!=='undefined')loadCoralFishAsset().then(asset=>{
    // The school view adds an instanced swim shader to this material; a single
    // pinned fish needs the stock shader, so detach both hooks from the copy.
    const material=asset.material.clone();
    material.onBeforeCompile=THREE.Material.prototype.onBeforeCompile;
    material.customProgramCacheKey=THREE.Material.prototype.customProgramCacheKey;
    meshes.set('coral-fish',{geometry:asset.geometry,material});
  }).catch(()=>{});
  return species=>{
    const shape=meshes.get(species);
    const mesh=new THREE.Mesh(shape.geometry,shape.material);
    mesh.name='Speared '+fishSpecies[species].name;
    return mesh;
  };
}

// The held and moving spear use the same short, brightly banded shaft.
export function spearfishingView(scene,onCatch){
  const shaft=new THREE.CylinderGeometry(.012,.016,.59,6),grip=new THREE.CylinderGeometry(.024,.024,.16,8);
  const tip=new THREE.ConeGeometry(.026,.115,6);
  const blue=new THREE.MeshLambertMaterial({color:0x34565c}),gold=new THREE.MeshLambertMaterial({color:0xe8b344});
  const steel=new THREE.MeshLambertMaterial({color:0xc2d6d0});
  const spear=new THREE.Group();
  for(const [shape,mat,y] of [[shaft,blue,0],[grip,gold,-.17],[tip,steel,.347]]){
    const mesh=new THREE.Mesh(shape,mat);mesh.position.y=y;spear.add(mesh);
  }
  const makeFish=impaledFish();
  const up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3();
  const held=spear.clone();held.name='Scuba hand spear';held.visible=false;
  held.position.set(0,-.22,-.27);
  held.quaternion.setFromUnitVectors(up,dir.set(0,.08,-1).normalize());
  const passing=new Map(),launch=new THREE.Vector3(),right=new THREE.Vector3(),end=new THREE.Vector3();
  const lift=new THREE.Vector3(),across=new THREE.Vector3(),basis=new THREE.Matrix4(),kick=new THREE.Quaternion();
  const hide=shot=>{scene.remove(shot.group);if(shot.fish)scene.remove(shot.fish);};
  return (players,local,sighted,tick,avatar)=>{
    const age=tick-(local.spearfishing?.last?.tick??-Infinity);
    const hand=avatar?.limbs?.[1]?.forearm;
    if(hand && held.parent!==hand)hand.add(held);
    // The next spear appears in the hand exactly when it can be thrown again.
    held.visible=!!hand && sighted && (age<0 || age>=spearReloadTicks);
    for(const shot of passing.values())shot.group.visible=false;
    for(const who of players){
      const last=who.spearfishing?.last,elapsed=tick-last?.tick;
      const life=last?.catch?catchTicks:last?.hitKind?flightTicks+2:stuckTicks;
      if(!last || elapsed<0 || elapsed>life)continue;
      let shot=passing.get(who.id);
      if(!shot){
        const group=spear.clone();group.name='Passing fishing spear';scene.add(group);
        shot={group,tick:null,fish:null};passing.set(who.id,shot);
      }
      if(shot.tick!==last.tick){
        if(shot.fish){scene.remove(shot.fish);shot.fish=null;}
        if(last.catch){
          shot.fish=makeFish(last.catch.species);
          const spec=fishSpecies[last.catch.species];
          shot.fish.scale.setScalar(last.catch.lengthCm/(spec.length*100));
          scene.add(shot.fish);
          // Fire once per catch, and only for catches seen live, not on joining late.
          if(shot.tick!==null || elapsed<flightTicks+2)onCatch?.(last);
        }
        shot.tick=last.tick;
      }
      const {from,to}=last;
      dir.set(to.x-from.x,to.y-from.y,to.z-from.z);
      if(dir.lengthSq()<.001)continue;
      dir.normalize();
      right.crossVectors(dir,up).normalize();
      launch.set(from.x,from.y-.15,from.z).addScaledVector(right,.18).addScaledVector(dir,.43);
      end.set(to.x,to.y,to.z).addScaledVector(dir,-.36);
      const after=Math.max(0,elapsed-flightTicks);
      if(last.catch)end.y-=.004*after;
      shot.group.position.lerpVectors(launch,end,Math.min(1,elapsed/flightTicks));
      shot.group.quaternion.setFromUnitVectors(up,dir.subVectors(end,launch).normalize());
      if(shot.fish){
        // Pin the fish's width along the shaft with its back up, then let it kick
        // around the shaft. dir is the spear's travel direction here.
        lift.copy(up).addScaledVector(dir,-dir.y);
        if(lift.lengthSq()<.01)lift.set(1,0,0);
        lift.normalize();across.crossVectors(dir,lift);
        basis.makeBasis(dir,lift,across);
        shot.fish.quaternion.setFromRotationMatrix(basis);
        const thrash=elapsed>flightTicks?.5*Math.exp(-after/22)*Math.sin(after*.9):0;
        shot.fish.quaternion.multiply(kick.setFromAxisAngle(across.set(1,0,0),thrash));
        shot.fish.position.copy(shot.group.position).addScaledVector(dir,.27);
        shot.fish.visible=elapsed>=flightTicks-2;
      }
      shot.group.visible=true;
    }
    for(const [id,shot] of passing)if(!shot.group.visible){hide(shot);passing.delete(id);}
  };
}
