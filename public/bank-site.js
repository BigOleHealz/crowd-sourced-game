// The branch occupies the north frontage of the former midtown tower parcel.
// The banking hall keeps its original 8 m depth; the vault wing behind it
// fills the empty back lot.
export const bankParcelTowerId=5;
export const bankHallDepth=8;
export const bankSite={name:'Biscayne Mutual Bank',x:-19,z:41,w:12.8,d:15,eave:4.0,rise:0,towerId:14};
export const bankFront=bankSite.z-bankSite.d/2;
export const bankRoadZ=27;
export const bankDesk={x:bankSite.x,y:.824,z:bankFront+3.3};
export const bankDoor={x:bankSite.x,z:bankFront-1.1};
// Staff areas start behind the lobby's back wall.
export const bankStaffLine=bankFront+6.25;

// The staffed public hall remains a separate encounter area. Side doors admit
// players to two offices connected by a service corridor behind the teller.
// The corridor leads through a security door to the vault antechamber.
export const bankServiceParts=[],bankServiceDoors=[];
function servicePart(kind,u,v,w,d,h=2.946,bottom=.824,extra){
  const part={kind,x:bankSite.x+u,z:bankFront+v,w,d,bottom,h,...extra};
  bankServiceParts.push(part);return part;
}
// A wall along x with doorways given as [centre,width] pairs.
function wallX(kind,v,from,to,gaps,d=.24){
  let at=from;
  for(const [u,width] of [...gaps,[to,0]]){
    const end=Math.min(to,u-width/2);
    if(end-at>.02)servicePart(kind,(at+end)/2,v,end-at,d);
    if(width)servicePart('lintel',u,v,width,d,.79,2.98);
    at=u+width/2;
  }
}
const half=bankSite.w/2,lobbyHalf=2.66,wing=half-lobbyHalf,officeDepth=6.25;
for(const side of [-1,1]){
  const center=side*(half-wing/2),v=2.25;
  bankServiceDoors.push({x:bankSite.x+side*(half-.12),z:bankFront+v,axis:'z',width:1.50,label:side<0?'Branch office':'Member services'});
  bankServiceDoors.push({x:bankSite.x+center,z:bankFront+officeDepth,axis:'x',width:1.40,label:'Service corridor'});
  for(const [low,high] of [[0,v-.75],[v+.75,bankSite.d]])servicePart('exterior',side*(half-.13),(low+high)/2,.26,high-low);
  servicePart('lintel',side*(half-.13),v,.26,1.50,.79,2.98);
  servicePart('exterior',center,.12,wing,.24);
  const strip=(wing-1.40)/2;
  for(const sign of [-1,1])servicePart('partition',center+sign*(strip+1.40)/2,officeDepth,strip,.12);
  servicePart('lintel',center,officeDepth,1.40,.12,.79,2.98);
  servicePart('desk',center,4.65,1.62,.64,.76);
  servicePart('cabinet',side*(half-.55),5.55,.52,.66,1.23);
}

// Vault wing. u runs east from the bank's centre line, v south from the front.
export const vaultFrontV=10.4,vaultHalf=2.7,vaultBackV=bankSite.d-.24;
export const dockDoorU=4.48;
const inner=half-.26;
// The hall's old rear wall now holds the security door to the antechamber.
wallX('exterior',bankHallDepth-.12,-inner,inner,[[0,1.40]]);
bankServiceDoors.push({x:bankSite.x,z:bankFront+bankHallDepth-.12,axis:'x',width:1.40,label:'Vault corridor'});
// Armoured vault front with a round door, flanked by the security office and dock.
for(const side of [-1,1])servicePart('vaultWall',side*(vaultHalf+.12+.8)/2,vaultFrontV,vaultHalf+.12-.8,.5);
servicePart('vaultWall',0,vaultFrontV,1.6,.5,.946,2.824);
export const vaultDoorPart=servicePart('vaultDoor',0,vaultFrontV,1.6,.5,2.0,.824,{vaultDoor:true});
for(const side of [-1,1]){
  servicePart('vaultWall',side*vaultHalf,(vaultFrontV+.25+vaultBackV)/2,.24,vaultBackV-vaultFrontV-.25);
  const lo=side<0?-inner:vaultHalf+.12,hi=side<0?-vaultHalf-.12:inner;
  wallX('partition',vaultFrontV,lo,hi,[[side*dockDoorU,1.30]],.14);
}
wallX('exterior',bankSite.d-.12,-half,half,[[dockDoorU,1.40]]);
bankServiceDoors.push({x:bankSite.x+dockDoorU,z:bankFront+bankSite.d-.12,axis:'x',width:1.40,label:'Loading dock'});
// Vault fittings: safe-deposit walls, cash carts and the bullion table.
for(const side of [-1,1])servicePart('deposit',side*(vaultHalf-.27),(vaultFrontV+.25+vaultBackV)/2+.2,.30,vaultBackV-vaultFrontV-.65,2.62);
servicePart('deposit',0,vaultBackV-.15,2*vaultHalf-.84,.30,2.62);
export const vaultCarts=[11.35,12.45,13.55].flatMap(v=>[-1,1].map(side=>({u:side*1.72,v})));
for(const c of vaultCarts)servicePart('cart',c.u,c.v,.62,.9,.98);
export const bullionTable={u:0,v:vaultBackV-.95,w:1.24,d:.66,h:.84};
servicePart('bullion',bullionTable.u,bullionTable.v,bullionTable.w,bullionTable.d,bullionTable.h);
// Security office (west) and loading dock (east).
servicePart('desk',-4.55,13.35,1.62,.64,.76);
servicePart('cabinet',-5.84,11.9,.5,1.5,1.92);
servicePart('crate',5.5,13.9,.9,.9,.8);
servicePart('crate',5.55,12.75,.8,.8,.62);
