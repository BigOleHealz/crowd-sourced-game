import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {civilianScanLooks} from './civilian-style.js';
import {loadCharacterScan} from './player-scan.js';
import {patrolProfile} from './patrol-uniform.js';
import {CITY} from './world.js';

// Rocketbox scans for people with a fixed role (see civilians/SOURCES.txt).
export const policeScanModels={male:6,female:7};
// Club Lucero's dancers: a bikini performer and a party look in cami, shorts and boots.
export const dancerScanModels={'lucero-luz':13,'lucero-vera':14};
export const roleScanModels={'bank-elena':8,'bank-andre':9,'bank-marta':10,'rival-marisol':11,'rival-della':12};

export function scanModelFor(state,city=CITY){
  if(state.lostParts && Object.keys(state.lostParts).length)return;
  if(state.venue)return city?dancerScanModels[state.id]:undefined;
  if(state.officer){
    if(!city || typeof state.id!=='string')return;
    return patrolProfile(state.id).cut==='bun' ? policeScanModels.female : policeScanModels.male;
  }
  return civilianScanLooks[state.id]?.model ?? roleScanModels[state.id];
}

export function createCivilianScans(loader=new GLTFLoader()){
  const scans=new Map();
  return function nearbyCivilianScan(state){
    const number=scanModelFor(state);
    if(!number)return;
    if(!scans.has(number)){
      // A pending or unavailable scan keeps the existing dressed rig in the scene.
      scans.set(number,undefined);
      loadCharacterScan(loader,'./civilians/civilian-'+number+'.glb').then(meshes=>{
        scans.set(number,meshes);
      }).catch(error=>console.warn('Civilian scan '+number+' unavailable; showing street clothes.',error));
    }
    return scans.get(number);
  };
}
