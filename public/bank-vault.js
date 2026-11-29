// Shared rules for the Biscayne Mutual vault heist. The server owns every
// transition; clients read the same constants to place props and prompts.
import {bankSite,bankFront,vaultFrontV,vaultHalf,vaultCarts,bullionTable} from './bank-site.js';
import {inBankLobby} from './bank-rules.js';
import {roadGarages} from './road-garages.js';
import {fuelStop} from './fire-sites.js';

export const vaultFloor=.824;
export const drillSeconds=36,drillJams=[.34,.68],fuseSeconds=5,vaultOpenSeconds=120,vaultLockSeconds=150;
export const grabSeconds=1.5,bagCapacity=2000,chargeRadius=3.4,chargeDamage=70;
export const cartCash=200,barValue=400;
// Quiet approach: cut the alarm in the security office before drilling.
export const silentSeconds=30,hostageSeconds=20,escalateSeconds=30;

const world=(u,v)=>({x:bankSite.x+u,z:bankFront+v});
// Work happens on the antechamber side of the door.
export const vaultDoorSpot={...world(0,vaultFrontV-1.2),y:vaultFloor};
export const alarmPanel={...world(-5.15,11.3),y:vaultFloor};
export function atAlarmPanel(feet){
  return steady(feet) && Math.abs(feet.y-vaultFloor)<.42 && Math.hypot(feet.x-alarmPanel.x,feet.z-alarmPanel.z)<=1.0;
}
export const vaultDoorCenter={...world(0,vaultFrontV),y:vaultFloor+1.0};
// Loot ids are bit positions in vault.loot: six carts then four bars.
export const vaultLoot=[
  ...vaultCarts.map((c,i)=>({id:i,kind:'cash',value:cartCash,...world(c.u,c.v),y:vaultFloor+.98,reachU:c.u-Math.sign(c.u)*.70,reachV:c.v})),
  ...[-.45,-.15,.15,.45].map((u,i)=>({id:6+i,kind:'gold',value:barValue,...world(bullionTable.u+u,bullionTable.v),y:vaultFloor+bullionTable.h,reachU:bullionTable.u+u,reachV:bullionTable.v-.8})),
];
export const fullHaul=vaultLoot.reduce((n,l)=>n+l.value,0);

const garage=roadGarages.find(g=>g.name==='Lantern Yacht Club Service');
export const dropOffs=[
  {name:fuelStop.name,x:fuelStop.x,z:fuelStop.roadZ},
  ...(garage?[{name:garage.name,x:garage.x,z:garage.z}]:[]),
  {name:'East Quay Jetty',x:87,z:-408.7},
];
export const dropRadius=8;
export function dropOffAt(feet){
  return feet && dropOffs.find(d=>Math.hypot(feet.x-d.x,feet.z-d.z)<=dropRadius);
}
export function nearestDropOff(feet){
  let best=dropOffs[0],distance=Infinity;
  for(const d of dropOffs){
    const n=Math.hypot(feet.x-d.x,feet.z-d.z);
    if(n<distance){distance=n;best=d;}
  }
  return best;
}

export function inVault(feet){
  return !!feet && Math.abs(feet.y-vaultFloor)<.5 && Math.abs(feet.x-bankSite.x)<vaultHalf-.1 &&
    feet.z>bankFront+vaultFrontV+.2 && feet.z<bankFront+bankSite.d-.3;
}
// Anywhere inside the branch, hall or wing, at ground-floor height.
export function inBranch(feet){
  return !!feet && (inBankLobby(feet) || (feet.y>.5 && feet.y<3.5 && Math.abs(feet.x-bankSite.x)<bankSite.w/2 &&
    feet.z>bankFront && feet.z<bankFront+bankSite.d));
}
const steady=feet=>!!feet?.grounded && !feet.swimming && !feet.climb && !feet.parachute && !feet.ride;
export function atVaultDoor(feet){
  return steady(feet) && Math.abs(feet.y-vaultFloor)<.42 &&
    Math.hypot(feet.x-vaultDoorSpot.x,feet.z-vaultDoorSpot.z)<=1.25;
}
export function lootInReach(feet,loot){
  if(!steady(feet) || !inVault(feet))return;
  let best,distance=1.05;
  for(const item of vaultLoot){
    if(loot&(1<<item.id))continue;
    const n=Math.hypot(feet.x-(bankSite.x+item.reachU),feet.z-(bankFront+item.reachV));
    if(n<distance){distance=n;best=item;}
  }
  return best;
}
export const bagValue=bag=>bag?bag.cash+bag.gold*barValue:0;

// The one prompt the vault offers at the player's feet, or null.
export function vaultPrompt(vault,feet,me){
  if(!vault)return null;
  const bag=me?.loot??0;
  if(atAlarmPanel(feet)){
    if(vault.alarm)return {action:null,label:null,detail:'Alarm panel · Alarm already tripped'};
    if(vault.silent)return {action:null,label:null,detail:'Alarm panel · Cut · Drill now for a silent head start'};
    if(vault.phase==='sealed')return {action:'cut',label:'Cut alarm',detail:'Alarm panel · Cut the vault alarm'};
    return null;
  }
  if(atVaultDoor(feet)){
    switch(vault.phase){
      case 'sealed':return {action:'crack',label:'Crack vault',detail:'Vault door · Drill it or plant a charge'};
      case 'jammed':return {action:'restart',label:'Restart drill',detail:'Drill jammed · Restart it'};
      case 'drilling':return {action:null,label:null,detail:'Drilling · '+vault.progress+'%'};
      case 'fuse':return {action:null,label:null,detail:'Charge armed · Stand clear · '+vault.seconds+'s'};
      case 'locked':return {action:null,label:null,detail:'Time lock engaged · Vault reopens in '+vault.seconds+'s'};
      default:return null;
    }
  }
  if(vault.phase!=='open' || !inVault(feet))return null;
  if(me?.bagging!=null)return {action:null,label:null,detail:'Bagging…'};
  const item=lootInReach(feet,vault.loot);
  if(!item)return null;
  if(bag+item.value>bagCapacity)return {action:null,label:null,detail:'Bag full · $'+bag+' · Get to a drop-off'};
  const what=item.kind==='gold'?'gold bar':'cash cart';
  return {action:'grab',item:item.id,label:'Bag '+what,detail:'Bag '+what+' · $'+item.value};
}
