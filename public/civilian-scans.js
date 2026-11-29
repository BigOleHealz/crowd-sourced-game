import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {civilianScanLooks} from './civilian-style.js';
import {loadCharacterScan} from './player-scan.js';
import {patrolProfile} from './patrol-uniform.js';
import {CITY} from './world.js';

// Rocketbox scans for people with a fixed role (see civilians/SOURCES.txt).
export const policeScanModels={male:6,female:7};
export const countyScanModels={male:25,female:7};
export const athleteScanModels={swimMale:19,swimFemale:20,courtFemale:21,courtMale:22};
export const roleScanModels={
  'bank-elena':8,'bank-andre':9,'bank-marta':10,'rival-marisol':11,'rival-della':12,
  // Resort guests.
  'rival-mateus':13,'rival-simone':14,'rival-lucia':15,'rival-adele':16,'rival-kenji':17,'rival-victor':18,
  'hoops-maya':athleteScanModels.courtFemale,'hoops-nico':athleteScanModels.courtMale,
  'beach-marisol':23,
  'lantern-dealer':8,
  // Club Lucero dancers: Luz in a bikini on the main stage, Vera in cami, shorts and boots in the VIP.
  'lucero-luz':athleteScanModels.swimFemale,'lucero-vera':24,
};
// Beach volleyball athletes follow volleyballLooks' profile order (maia, diego, rafi, ana, mei, jules, iman, santi).
const volleyFemale=new Set([0,3,4,6]);
function volleyballScan(id){
  const match=/^volley-(\d+)-(\d+)$/.exec(id);
  if(!match)return;
  return volleyFemale.has(Number(match[1])*4+Number(match[2])) ? athleteScanModels.swimFemale : athleteScanModels.swimMale;
}

export function scanModelFor(state,city=CITY){
  if(state.lostParts && Object.keys(state.lostParts).length)return;
  if(state.officer){
    if(typeof state.id!=='string')return;
    const models=city?policeScanModels:countyScanModels;
    return patrolProfile(state.id).cut==='bun' ? models.female : models.male;
  }
  if(typeof state.id!=='string')return;
  const role=roleScanModels[state.id] ?? volleyballScan(state.id) ?? roleScanModels[state.lookId];
  if(role)return role;
  // Other venue staff keep their dressed rigs.
  if(state.venue)return;
  return civilianScanLooks[state.id]?.model ?? civilianScanLooks[state.lookId]?.model;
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
