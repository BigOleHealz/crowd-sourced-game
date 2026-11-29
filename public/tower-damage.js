import {damageDirection,damageBias} from './collapse-direction.js';
export const towerBase=.7, bandHeight=4, baysAcross=4;
export const baysPerFloor=baysAcross*baysAcross, towerStride=256;
const overhang=1.55;

function divider(center,width,i){
  if(i===0)return center-width/2-overhang;
  if(i===baysAcross)return center+width/2+overhang;
  // Interior cuts align with the world-space render mask's metre grid.
  return Math.round(center+width*(i/baysAcross-.5));
}
function column(center,width,position){
  for(let i=1;i<baysAcross;i++)if(position<divider(center,width,i))return i-1;
  return baysAcross-1;
}
export function towerCell(b,x,y,z) {
  if(b.towerId==null || y<towerBase || y>b.base+b.eave+1.3 ||
    Math.abs(x-b.x)>b.w/2+overhang || Math.abs(z-b.z)>b.d/2+overhang)return -1;
  const row=Math.floor((y-towerBase)/bandHeight);
  return b.towerId*towerStride+row*baysPerFloor+column(b.x,b.w,x)+baysAcross*column(b.z,b.d,z);
}
export function towerCellBounds(b,id) {
  const i=id%baysAcross,j=Math.floor(id%baysPerFloor/baysAcross);
  const y0=towerBase+Math.floor(id%towerStride/baysPerFloor)*bandHeight;
  return {x0:divider(b.x,b.w,i),x1:divider(b.x,b.w,i+1),
    z0:divider(b.z,b.d,j),z1:divider(b.z,b.d,j+1),y0,y1:y0+bandHeight};
}
export function towerCollapsed(b,doors){
  return b.towerId!=null && !!doors?.collapsedTowers?.includes(b.towerId);
}
export function rubbleProgress(ticks){
  // The heap builds after the first concrete reaches the ground.
  const t=Math.max(0,Math.min(1,(ticks/30-.9)/1.65));
  return t*t*(3-2*t);
}
export function rubbleHeight(b,x,z,doors){
  const fall=doors?.structureFalls?.find(f=>f.tower===b.towerId);
  const dir=doors?.towerDirections?.[b.towerId];
  const ax=(x-b.x)/(b.w/2),az=(z-b.z)/(b.d/2);
  // Move the crest toward the fall while keeping the heap inside its lot.
  const skew=(q,d)=>Math.abs((q-d)/(1+(q<d?d:-d)));
  const u=skew(ax,.32*(dir?.x??0)),v=skew(az,.32*(dir?.z??0));
  const taper=Math.max(0,1-Math.max(u,v));
  return b.base+(fall?rubbleProgress(fall.age):1)*taper*Math.min(4.5,b.eave*.12)*(.89+.11*Math.cos(x*1.3+z));
}
export function collapsedLot(buildings,doors,x,z,padding=0){
  if(!doors?.collapsedTowers?.length)return;
  return buildings.find(b=>towerCollapsed(b,doors) && Math.abs(x-b.x)<=b.w/2+padding && Math.abs(z-b.z)<=b.d/2+padding);
}
const breachSets=new WeakMap();
function lostCells(ids){
  let set=breachSets.get(ids);
  if(!set || set.size!==ids.length){set=new Set(ids);breachSets.set(ids,set);}
  return set;
}
// Skyscrapers are reinforced versions of the Lantern Point estates. An estate
// bay drops its floors once two of its supports go; a tower's structural bay
// is a 2x2 quarter of the storey and needs all four of its bays blown out.
// Its frame then bridges the gouge: only the next two storeys of that quarter
// cave in. The whole tower still falls only when a full storey is gone.
export const caveStoreys=2;
const quarterOf=id=>(id%baysAcross>=baysAcross/2?1:0)+(Math.floor(id%baysPerFloor/baysAcross)>=baysAcross/2?2:0);
function quarterCells(b,row,quarter){
  const half=baysAcross/2,cells=[];
  for(let j=0;j<half;j++)for(let i=0;i<half;i++)
    cells.push(b.towerId*towerStride+row*baysPerFloor+(quarter&1)*half+i+((quarter>>1)*half+j)*baysAcross);
  return cells;
}
const storeys=b=>Math.ceil(b.eave/bandHeight);
// Cave-ins are stored as the struck quarter (tower, storey, quarter); the
// voided bays above it are derived so snapshots stay small.
export function caveInCells(b,cave){
  const row=Math.floor(cave%towerStride/baysPerFloor),quarter=cave%baysPerFloor,cells=[];
  for(let r=row+1;r<=row+caveStoreys && r<storeys(b);r++)cells.push(...quarterCells(b,r,quarter));
  return cells;
}
export function towerVoids(buildings,doors){
  const voids=new Set();
  for(const cave of doors?.towerCaveIns??[]){
    const b=buildings.find(b=>b.towerId===Math.floor(cave/towerStride));
    if(b)for(const id of caveInCells(b,cave))voids.add(id);
  }
  return voids;
}
function fullStorey(b,set){
  for(let row=0;row<storeys(b);row++){
    if(towerBase+(row+1)*bandHeight>=b.base+b.eave)break;
    let i=0;
    while(i<baysPerFloor && set.has(b.towerId*towerStride+row*baysPerFloor+i))i++;
    if(i===baysPerFloor)return true;
  }
  return false;
}
function cellOffset(id){
  return {x:(id%baysAcross+.5)/baysAcross-.5,z:(Math.floor(id%baysPerFloor/baysAcross)+.5)/baysAcross-.5};
}
export function breachTower(buildings,doors,point) {
  for(const b of buildings){
    const cell=towerCell(b,point.x,point.y,point.z);
    if(cell<0 || towerCollapsed(b,doors))continue;
    const lost=doors.towerBreaches??=[],set=lostCells(lost);
    if(set.has(cell))return null;
    lost.push(cell);set.add(cell);
    const row=Math.floor(cell%towerStride/baysPerFloor),quarter=quarterOf(cell);
    const cave=b.towerId*towerStride+row*baysPerFloor+quarter;
    const voided=quarterCells(b,row,quarter).every(id=>set.has(id)) && !doors.towerCaveIns?.includes(cave)
      ? caveInCells(b,cave).filter(id=>!set.has(id)) : [];
    for(const id of voided){lost.push(id);set.add(id);}
    // Bays brought down by a cave-in, as opposed to struck, stay listed so
    // the eventual fall still leans toward the struck side.
    if(voided.length)(doors.towerFallen??=[]).push(...voided);
    if(fullStorey(b,set)){
      // Direction follows the bays that were actually struck, not the voids.
      const fallen=new Set(doors.towerFallen);
      const mine=lost.filter(id=>Math.floor(id/towerStride)===b.towerId);
      const struck=mine.filter(id=>!fallen.has(id)),direction=damageDirection(struck.map(cellOffset));
      // How one-sided the strikes were, ignoring storeys struck all the way
      // round: one-sided damage topples the tower, even damage crushes it.
      const rowCount=new Map();
      for(const id of struck){const r=Math.floor(id%towerStride/baysPerFloor);rowCount.set(r,(rowCount.get(r)??0)+1);}
      const lean=Math.round(100*damageBias(struck.filter(id=>rowCount.get(Math.floor(id%towerStride/baysPerFloor))<baysPerFloor)))/100;
      // The lost bays are kept (as cell numbers) so a client arriving after
      // the fall can rebuild the same collapse and the same debris field.
      (doors.towerDirections??={})[b.towerId]={...direction,lost:mine.map(id=>id%towerStride),lean};
      (doors.structureFalls??=[]).push({key:'tower-'+b.towerId,tower:b.towerId,age:0,missing:mine,direction,lean});
      (doors.collapsedTowers??=[]).push(b.towerId);
      doors.towerBreaches=lost.filter(id=>Math.floor(id/towerStride)!==b.towerId);
      for(const key of ['towerCaveIns','towerFallen'])if(doors[key]){
        doors[key]=doors[key].filter(id=>Math.floor(id/towerStride)!==b.towerId);
        if(!doors[key].length)delete doors[key];
      }
    }else if(voided.length){
      (doors.towerCaveIns??=[]).push(cave);
      const ground=Math.max(b.base,towerBase+row*bandHeight);
      // The corner slumps outward, away from the intact frame.
      const direction=damageDirection([{x:quarter&1?1:-1,z:quarter&2?1:-1}]);
      (doors.structureFalls??=[]).push({key:'cave-'+cave,caveTower:b.towerId,age:0,cells:voided,ground,direction});
    }
    return cell;
  }
  return null;
}
export function breachedFloor(b,x,z,y,doors) {
  const ids=doors?.towerBreaches;
  if(!ids?.length || !Number.isFinite(y))return null;
  let cell=towerCell(b,x,y,z);
  const lost=lostCells(ids);
  if(cell<0 || !lost.has(cell))return null;
  while(cell%towerStride>=baysPerFloor && lost.has(cell-baysPerFloor))cell-=baysPerFloor;
  return towerBase+Math.floor(cell%towerStride/baysPerFloor)*bandHeight;
}
export function inTowerBreach(buildings,doors,x,y,z){
  if(collapsedLot(buildings,doors,x,z,overhang) && y>=towerBase)return true;
  return !!doors?.towerBreaches?.length && buildings.some(b=>breachedFloor(b,x,z,y,doors)!=null);
}
