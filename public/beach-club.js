// Harbor Key Beach Club: a limestone plinth between the volleyball court and the
// lifeguard tower, open to the bay. Bar and pergola on the promenade side, a
// lit pool at the centre, cabanas on the water, DJ stage and dance floor south.
export const clubDeck={x:48.1,z:-210.7,w:17.8,d:20.2,y:.99};
export const clubPool={x:49,z:-207.3,w:6.8,d:7.4,depth:.6};
export const clubStage={x:49,z:-217.5,w:7.6,d:3,rise:.28};
export const danceFloor={x:49,z:-213.7,w:8.8,d:3.8};
export const beachDJ={x:clubStage.x,z:-217.55,y:clubDeck.y+clubStage.rise+1.4};
export const beachTempo=118;
// Service spots face the counter's lit front; cups are set on the counter top.
export const barFront=43.0;
export const barMenu=[
  {id:'lime',label:'lime soda',z:-205.3,color:0xb8d477},
  {id:'punch',label:'house punch',z:-207.5,color:0xe48a75},
  {id:'frose',label:'frosé',z:-209.7,color:0xf3a7b4},
];
export const cabanaRows=[-203.6,-207.3,-211.0];
// Guests sit on the daybeds of the two northern cabanas; the third is taken.
export const loungeSeats=cabanaRows.slice(0,2).flatMap(z=>[-.45,.45].map(dz=>({x:54.75,z:z+dz,y:clubDeck.y})));
export const pourTicks=48,glassTicks=165;
const within=(p,r)=>Math.abs(p.x-r.x)<=r.w/2 && Math.abs(p.z-r.z)<=r.d/2;
// Three .2 m treads lead out of the pool's south end onto the dance floor.
export function beachClubFloor(x,z){
  if(!within({x,z},clubDeck))return undefined;
  const y=clubDeck.y;
  if(within({x,z},clubPool)){
    const south=clubPool.z-clubPool.d/2;
    return z<south+.7?y-.2:z<south+1.4?y-.4:y-clubPool.depth;
  }
  return within({x,z},clubStage)?y+clubStage.rise:y;
}
export const atBeachClub=p=>p && beachClubFloor(p.x,p.z)!==undefined && Math.abs(p.y-clubDeck.y)<3;
const supports=new Set(['post','shelf','pylon','portalPost']);
const burnable=new Set(['pergola','cabana','post','stool','daybed','sofa','lightPost','table']);
// The club's palms are the game's own coconut palms (MAP.trees). Unlike street
// palms, any vehicle striking one hard enough fells it (road-obstacle-damage.js).
export const beachClubPalms=[[41.05,-200.95,6.6],[56.55,-200.95,7.3],[56.55,-219.9,6.9],[44.15,-220.15,7.1],
  [53.85,-220.15,6.7],[39.6,-213.2,7.4],[39.6,-220.25,6.5]].map(([x,z,height])=>({x,z,height,radius:.22,clubPalm:true}));
export const beachClubFixtures=[
  // Promenade gateway: two stucco pylons carrying a lit lintel.
  ...[-200.85,-203.15].map(z=>({kind:'pylon',x:39.5,z,w:.6,d:.5,h:3.4})),
  {kind:'lintel',x:39.5,z:-202,w:.7,d:2.8,bottom:3.0,h:3.45},
  ...[43.6,48.6,53.6].map(x=>({kind:'planter',x,z:-200.9,w:3,d:.5,h:.62})),
  ...[-215.1,-218.85].map(z=>({kind:'planter',x:39.5,z,w:.5,d:2.3,h:.62})),
  // The bar: back bar units, a lit onyx counter in two runs, returns and stools.
  ...[-205.45,-209.55].map(z=>({kind:'shelf',x:39.75,z,w:.7,d:4.1,h:2.9})),
  ...[-205.9,-209.1].map(z=>({kind:'counter',x:42.6,z,w:.8,d:3.2,h:1.08})),
  ...[-204.05,-210.95].map(z=>({kind:'return',x:41.8,z,w:1,d:.5,h:1.08})),
  ...[-204.35,-206.4,-208.6,-210.45].map(z=>({kind:'stool',x:43.45,z,w:.42,d:.42,h:.78})),
  ...[-203.2,-211.8].map(z=>({kind:'post',x:44.35,z,w:.16,d:.16,h:3.0})),
  {kind:'pergola',x:42.05,z:-207.5,w:4.9,d:9,bottom:3.0,h:3.28},
  // Cabanas on the water: four posts, a canvas roof with drapes, a daybed.
  ...cabanaRows.flatMap(z=>[
    ...[53.75,56.65].flatMap(x=>[-1.5,1.5].map(dz=>({kind:'post',x,z:z+dz,w:.13,d:.13,h:2.6}))),
    {kind:'cabana',x:55.2,z,w:3.3,d:3.4,bottom:2.55,h:2.82},
    {kind:'daybed',x:55.35,z,w:2,d:1.9,h:.45},
  ]),
  // Sunset lounge in the south-east corner and the bar-side lounge to the west.
  ...[-213.7,-218.1].map(z=>({kind:'sofa',x:55.2,z,w:2.5,d:.8,h:.78})),
  {kind:'table',x:55.2,z:-215.9,w:1,d:1,h:.42,fireBowl:true},
  ...[-214.6,-218.6].map(z=>({kind:'sofa',x:41.9,z,w:2.3,d:.8,h:.78})),
  {kind:'table',x:41.9,z:-216.6,w:.9,d:.9,h:.42},
  // Festoon poles around the dance floor.
  ...[44.4,53.95].flatMap(x=>[-212.35,-215.7].map(z=>({kind:'lightPost',x,z,w:.11,d:.11,h:3.7}))),
  // DJ stage: booth, line arrays and the LED portal behind the decks.
  {kind:'booth',x:clubStage.x,z:-216.85,w:2.1,d:.7,h:1.05},
  ...[45.75,52.25].map(x=>({kind:'speaker',x,z:-216.7,w:.62,d:.58,h:1.95})),
  ...[45.35,52.65].map(x=>({kind:'portalPost',x,z:-218.7,w:.36,d:.36,h:4.4})),
  {kind:'portal',x:clubStage.x,z:-218.7,w:7.66,d:.36,bottom:3.95,h:4.45},
].map((fixture,i)=>({
  ...fixture,
  // A vehicle strike knocks each fixture over (road-obstacle-damage.js).
  woodId:'club-'+i,
  ...(burnable.has(fixture.kind)?{fireSite:'club-wood-'+i}:{woodMaterial:false}),
}));
// Roofs stand on the supports beneath them. Losing two brings the roof down.
const roofs=new Set(['pergola','cabana','lintel','portal']);
const canopies=beachClubFixtures.filter(p=>roofs.has(p.kind)).map(roof=>({roof,
  posts:beachClubFixtures.filter(p=>supports.has(p.kind) && Math.abs(p.x-roof.x)<roof.w/2+.15 && Math.abs(p.z-roof.z)<roof.d/2+.15)}));
export function settleBeachClub(doors,heading){
  const down=doors.beachWood??{};
  for(const {roof,posts} of canopies)
    if(!down[roof.woodId] && posts.filter(p=>down[p.woodId]).length>=2)(doors.beachWood??={})[roof.woodId]=heading;
}
export function beachClubAction(p){
  if(!p?.grounded || p.swimming || p.ride || p.climb || p.dive || p.parachute || p.liftTravel || p.stance || Math.abs(p.y-clubDeck.y)>.35)return null;
  if(p.x>barFront+.2 && p.x<barFront+1.6){
    const drink=barMenu.find(d=>Math.abs(p.z-d.z)<.78);
    if(drink)return drink.id;
  }
  const chair=loungeSeats.findIndex(s=>p.x>s.x-1.65 && p.x<s.x-.6 && Math.abs(p.z-s.z)<.45);
  if(chair>=0)return 'seat'+chair;
  if(within(p,{...danceFloor,w:danceFloor.w,d:danceFloor.d+.2}))return 'dance';
  return null;
}
export function beachClubLabel(action){
  const drink=barMenu.find(d=>d.id===action);
  if(drink)return 'Order '+drink.label+' from Marisol';
  return action==='dance'?'Join the dance floor':'Lounge in the cabana';
}
export function useBeachClub(player,action,tick,players){
  if(action!==beachClubAction(player.state) || !action)return;
  const drink=barMenu.find(d=>d.id===action);
  if(drink){
    const orders=Array.from(players.values(),p=>p.beachOrder).filter(Boolean);
    if(player.beachOrder || orders.some(o=>o.drink===action))return;
    const start=Math.max(tick,...orders.map(o=>o.tick+pourTicks));
    player.beachOrder={drink:action,tick:start};
  }else if(player.beachPose===action){
    delete player.beachPose;
  }else if(action==='dance' || ![...players.values()].some(p=>p.beachPose===action)){
    player.beachPose=action;
  }
}
export function updateBeachVisit(player,input,tick){
  if(player.beachOrder && (tick-player.beachOrder.tick>=glassTicks || !player.life.hp))delete player.beachOrder;
  if(player.beachPose && (!player.life.hp || player.life.fall || input?.x || input?.z || input?.jump || input?.fire ||
    beachClubAction(player.state)!==player.beachPose))delete player.beachPose;
}
