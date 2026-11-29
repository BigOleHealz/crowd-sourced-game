import {barFront,barMenu,beachDJ,beachTempo,cabanaRows,clubDeck,clubStage,loungeSeats,pourTicks} from './beach-club.js';

const lineup=[
  ['bar','Marisol','beach-marisol',41.35,-207.5,Math.PI/2],
  ['dj','DJ Sol','rafi',beachDJ.x,beachDJ.z,0],
  ['dance','Gia','maia',46.6,-212.6,2.6],
  ['dance','Theo','leo',48.4,-213.9,-2.9],
  ['dance','Luisa','elena',50.7,-212.9,3.3],
  ['dance','Nico','santi',51.9,-214.6,-2.4],
  ['guest','Paz','mei',47.1,-202.4,-1.8],
  ['guest','Emil','wes',47.4,-211.75,-1.4],
  // Loungers stand beside their daybed and are posed onto it, so they can flee.
  ['lounge','Ines','ines',53.25,cabanaRows[2]-.45,Math.PI/2],
  ['lounge','Omar','omar',53.25,cabanaRows[2]+.45,Math.PI/2],
];
// Guests walk from the pool terrace to the ends of the bar, clear of the service spots.
const barEnds=[{x:barFront+1.1,z:-203.75},{x:barFront+1.1,z:-211.15}];
export function beachClubCast(visitors,tick){
  const order=visitors.map(p=>p.beachOrder).find(o=>o && tick>=o.tick && tick-o.tick<pourTicks);
  return lineup.map(([role,name,look,x,z,yaw],i)=>{
    let moving=false,pouring=false;
    if(role==='bar' && order){
      const reach=Math.min(1,(tick-order.tick)/12,(pourTicks+5-tick+order.tick)/12);
      z+=(barMenu.find(d=>d.id===order.drink).z-z)*reach;pouring=true;
    }
    if(role==='guest'){
      // Offset arrivals: guests stop short of the two player service positions.
      const time=(tick/30+(i-6)*29)%68;
      const travel=Math.max(0,Math.min(1,(time-27)/7,(51-time)/7));
      const end=barEnds[i-6],from={x,z};
      x+=(end.x-x)*travel;z+=(end.z-z)*travel;
      moving=(time>27 && time<34)||(time>44 && time<51);
      if(moving){
        const out=time<34;
        yaw=Math.atan2(out?end.x-from.x:from.x-end.x,-(out?end.z-from.z:from.z-end.z));
      }
      role=moving?'walking':travel>.99?'chat':'social';
    }
    return {id:'beach-club-'+i,name,lookId:role==='bar'?look:'rival-'+look,x,y:clubDeck.y+(role==='dj'?clubStage.rise:0),z,yaw,grounded:true,
      beachRole:role,partyOffset:i*1.67,moving,pouring};
  });
}
export function poseBeachClub(actor,state,tick,evening=false){
  // Lighting is selectable per viewer. Guests share one position and keep their evening dance.
  const role=state.beachPose??(state.beachRole==='social'?(evening?'dance':'chat'):state.beachRole);
  if(!role || role==='walking' || state.dead || state.fall)return;
  for(const tool of actor.tools)tool.visible=false;
  const beat=tick/30*beachTempo/60*Math.PI*2+(state.partyOffset??state.id*.8);
  if(actor.shaker)actor.shaker.visible=!!state.pouring;
  // Daybed loungers recline against the backrest with their legs out toward the bay.
  const seat=role.startsWith('seat')?loungeSeats[Number(role.slice(4))]:role==='lounge'?{x:state.x+1.5,y:state.y,z:state.z}:null;
  if(seat){
    actor.root.position.set(seat.x,seat.y,seat.z);actor.root.rotation.y=-Math.PI/2;
    actor.body.position.y=-.5;actor.spine.rotation.x=-.42;
  }else if(role==='dance'){
    actor.body.position.x=.085*Math.sin(beat*.5);
    actor.body.position.y=-.045+.045*Math.cos(beat);
    actor.spine.rotation.y=.21*Math.sin(beat*.5);actor.head.rotation.z=.075*Math.sin(beat*.5);
  }
  for(const {arm,forearm,leg,knee,side} of actor.limbs){
    const swing=Math.sin(beat*.5+side*1.15);
    if(seat){
      leg.rotation.set(1.5,0,side*.1);knee.rotation.set(-.12-(side>0?.5:0),0,0);
      arm.rotation.set(.32,0,side*.12);forearm.rotation.set(.76,0,0);
    }else if(role==='dance'){
      leg.rotation.set(.11*swing,0,side*.07);knee.rotation.x=-.12*(1+swing);
      const lift=side>0 && (state.partyOffset??0)>4?.68:0;
      arm.rotation.set(.38+.3*swing+lift,0,side*(.54+.26*swing+lift));
      forearm.rotation.set(.82+.32*swing,side*.16,0);
    }else{
      const reach=role==='dj'?.89:state.pouring?1.03:.24;
      arm.rotation.set(reach+.09*swing,0,side*.18);
      forearm.rotation.set(.37+.16*swing,0,state.pouring?side*.28:0);
    }
  }
}
