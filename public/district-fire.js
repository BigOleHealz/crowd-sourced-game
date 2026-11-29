import {fuelStop} from './fire-sites.js';
import {homeById,houseAtPoint} from './residential-sites.js';
import {ramHouse} from './residential-falls.js';
import {shadeSpots,stations} from './beach-layout.js';
import {beachHut} from './harbor-key-structures.js';
import {beachClubFixtures,clubDeck,clubStage,settleBeachClub} from './beach-club.js';
import {dockHeight,marinaDecks} from './marina-docks.js';
import {MAP} from './world.js';
import {fellTree} from './tree-fall.js';
import {beachSigns,trailMarkers} from './scenery-layout.js';

// Everything that catches burns for ten seconds, then burns down: houses
// collapse, trees fall, furniture and fixtures topple as charred wrecks and
// decks are left blackened (the view draws ash and smoulder from 'burned').
export const BURN_TICKS=300;
// A fire throws flames onto its neighbours a third of the way in.
export const SPREAD_TICKS=100;
// Simultaneous fires per world. Later ignitions wait until one burns out, so a
// chain reaction can never put more than this on the server or in snapshots.
export const MAX_FIRES=20;
const sites=new Map([[fuelStop.id,{...fuelStop,kind:'station',w:fuelStop.w??8,d:fuelStop.d??4}]]);
const add=site=>sites.set(site.id,{w:.6,d:.6,...site});
for(const id of ['harbor-0','harbor-1','harbor-2','harbor-3','harbor-market-0','harbor-market-1']){
  const b=homeById(id).parts[0];
  add({id,kind:'house',x:b.x,z:b.z,w:b.w,d:b.d});
}
// Gap between two footprints (negative when they overlap).
const gap=(a,b)=>Math.max(Math.abs(a.x-b.x)-(a.w+b.w)/2,Math.abs(a.z-b.z)-(a.d+b.d)/2);
// Lifeguard lookouts are timber stands on piles (footprint from road-contact.js).
for(const {number:id,x,z} of stations)add({id,x:x-.52,z,w:4.42,d:3.06,kind:'wood'});
for(const [i,{x,z}] of shadeSpots.entries()){
  add({id:'parasol-'+i,x,z,kind:'wood'});
  for(const side of [-1,1])add({id:'lounger-'+i+'-'+side,x:x+.85,z:z+side*.86,w:1.8,d:.58,kind:'wood'});
}
// The shade pavilion burns as one structure: posts, benches and deck all
// carry the 'hut' site, and burning down drops the whole shelter.
add({id:'hut',x:beachHut.x,z:beachHut.z,w:beachHut.w,d:beachHut.d,y:beachHut.deckY,kind:'wood'});
for(const fixture of beachClubFixtures)if(fixture.fireSite)
  add({id:fixture.fireSite,x:fixture.x,z:fixture.z,w:fixture.w,d:fixture.d,kind:'wood',woodId:fixture.woodId,club:true});
const decks=[
  {id:'club-deck-0',x:clubStage.x,z:clubStage.z,w:clubStage.w,d:clubStage.d,y:clubDeck.y+clubStage.rise},
  {id:'hut',x:beachHut.x,z:beachHut.z,w:beachHut.w,d:beachHut.d,y:beachHut.deckY},
  ...marinaDecks.map((r,i)=>({id:'marina-deck-'+i,x:(r.west+r.east)/2,z:(r.north+r.south)/2,
    w:r.east-r.west,d:r.south-r.north,y:null})),
  ...(MAP.bridge?[{id:'timber-bridge',x:MAP.bridge.x,z:MAP.bridge.z,
    w:MAP.bridge.width,d:MAP.bridge.length,y:MAP.bridge.y}]:[]),
];
for(const deck of decks)if(!sites.has(deck.id))add({...deck,kind:'timber'});
for(const tree of MAP.trees)add({id:'tree-'+tree.treeId,kind:'tree',x:tree.x,z:tree.z,
  w:Math.max(.5,tree.radius*2),d:Math.max(.5,tree.radius*2),tree});
for(const [i,[x,z]] of beachSigns.entries())add({id:'sign-'+i,x,z,kind:'wood'});
for(const {x,z,postId:id} of trailMarkers)add({id,x,z,kind:'sign'});
for(const s of sites.values())s.duration=BURN_TICKS;
export const fireSite=id=>sites.get(id);

// Neighbours are fixed, so each site's spread list is computed once here and
// a burning site costs nothing extra per tick. Flames jump 8 m between
// buildings and 3 m between anything else.
const all=[...sites.values()];
for(const s of all)s.neighbours=all.filter(n=>n!==s && gap(s,n)<(s.kind==='house' && n.kind==='house'?8:3));
const intact=(doors,id,s)=>!(doors.houseRuins?.[id] || doors.beachWood?.[s.woodId??id]!=null || doors.posts?.[id]===0 ||
  (s.kind==='tree' && doors.fallenTrees?.[s.tree.treeId]));

export function burnableContact(hit,at){
  if(hit.target?.woodMaterial===false)return;
  if(hit.target?.treeId!=null)return 'tree-'+hit.target.treeId;
  const tagged=hit.target?.fireSite??hit.target?.woodId??hit.target?.postId;
  if(sites.has(tagged))return tagged;
  // The wood-clad face begins above the house's stone foundation.
  if(hit.hitKind==='scenery' && at.y>1.18 && hit.target?.fireHome)return hit.target.fireHome;
  // Shopfront glass or trim on a Harbor building still lets flame reach the frame.
  if((hit.hitKind==='scenery' || hit.hitKind==='glass') && at.y>1.18){
    const home=houseAtPoint(at.x,at.z,.3);
    if(home && sites.get(home.id)?.kind==='house')return home.id;
  }
  if(hit.hitKind==='scenery' && !hit.target)for(const deck of decks){
    if(Math.abs(at.x-deck.x)>deck.w/2 || Math.abs(at.z-deck.z)>deck.d/2)continue;
    const height=deck.y??dockHeight(at.x,at.z);
    if(height!=null && Math.abs(at.y-height)<.16)return deck.id;
  }
}
let burning=0;
const countBurning=doors=>{burning=0;for(const id in doors.fires)if(doors.fires[id].stage==='burning')burning++;return burning;};
export function hitFireSite(doors,id,at,tick,projector,team){
  const site=sites.get(id);
  if(!site || !intact(doors,id,site) || doors.fires?.[id])return false;
  if(site.kind==='station'){
    doors.fuelHits=Math.min(4,(doors.fuelHits??0)+1);
    if(doors.fuelHits<4)return false;
  }else if(!projector)return false;
  if(countBurning(doors)>=MAX_FIRES)return false;
  (doors.fires??={})[id]={stage:'burning',team,start:tick,level:1,x:+at.x.toFixed(2),y:+at.y.toFixed(2),z:+at.z.toFixed(2)};
  return true;
}
// Nearest point of a site's footprint to p, at height y.
const touch=(s,p,y)=>({x:Math.max(s.x-s.w/2,Math.min(s.x+s.w/2,p.x)),y,z:Math.max(s.z-s.d/2,Math.min(s.z+s.d/2,p.z))});
// Missiles, shells, bombs and exploding vehicles set alight every flammable
// thing whose footprint lies within the blast radius.
export function igniteArea(doors,at,radius,tick,team){
  let lit=0;
  for(const s of all){
    if(s.kind==='station' || Math.abs(at.x-s.x)>radius+s.w/2 || Math.abs(at.z-s.z)>radius+s.d/2)continue;
    // A blast high on a tower or out over the water leaves the wood below alone.
    const top=(s.y??1)+(s.kind==='house'?12:s.kind==='tree'?s.tree.height??8:3);
    if(at.y>top+radius || at.y<(s.y??1)-radius-1)continue;
    const p=touch(s,at,at.y);
    if(Math.hypot(p.x-at.x,p.z-at.z)>radius)continue;
    if(hitFireSite(doors,s.id,p,tick,true,team))lit++;
  }
  return lit;
}
function burnDown(doors,id,s,f,tick,rules){
  if(s.kind==='house' && ramHouse(doors,id,f.x,f.z,s.x-f.x,s.z-f.z))
    rules?.damageProperty(f.team,f,'house:'+id,'House facade',250_000);
  if(s.kind==='sign')(doors.posts??={})[id]=0;
  if(s.kind==='wood'){
    // Charred wood topples away from where it first caught.
    const heading=Math.round(Math.atan2(s.x-f.x,s.z-f.z)*1000)||1571;
    (doors.beachWood??={})[s.woodId??id]??=heading;
    if(s.club)settleBeachClub(doors,heading);
  }
  if(s.kind==='tree')fellTree(doors,s.tree,f.x-s.x+.4,f.z-s.z+.7,tick);
  doors.fires[id]={stage:'burned',end:tick};
}

export function stepDistrictFires(doors,tick,rules){
  if(!doors.fires)return;
  for(const id in doors.fires){
    const f=doors.fires[id];
    if(f.stage!=='burning')continue;
    const s=sites.get(id),age=tick-f.start;
    // Knocked down or rammed while alight: the wreck burns out on the spot.
    if(age>=s.duration || !intact(doors,id,s)){burnDown(doors,id,s,f,tick,rules);continue;}
    f.level=Math.max(1,Math.min(3,1+Math.floor(age*3/s.duration)));
    // Once, part way in, flames jump to whatever flammable stands close by.
    // While the world is at its fire cap, try again every half second.
    if(age>=SPREAD_TICKS && !f.spread && tick>=(f.retry??0)){
      let waiting=false;
      for(const n of s.neighbours)if(!doors.fires[n.id] && intact(doors,n.id,n) &&
        !hitFireSite(doors,n.id,touch(n,s,f.y),tick,true,f.team))waiting||=burning>=MAX_FIRES;
      if(waiting)f.retry=tick+15;
      else{f.spread=true;delete f.retry;}
    }
  }
}
