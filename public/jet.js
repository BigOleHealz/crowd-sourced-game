import {jetRoadContact} from './jet-road-contact.js';
import {roadHullFor} from './road-contact.js';
import {jetHalfSpan,jetScale} from './jet-size.js';
import {CITY,MAP,groundHeight,solidTopAt,flightBounds,spawn} from './world.js';
import {onRunway,rotationSpeed,stallSpeed,runwayStart,outpostRunwayStart} from './runway-layout.js';
import {carrierJetPads} from './aircraft-fleet.js';
import {crashAircraftInWater,stepAircraftSinking,swimmingFromAircraft} from './aircraft-water.js';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const fullTurn=Math.PI*2, rollSpeed=2.4;
// Full-power thrust in m/s^2 and the speed of the tightest sustained turn.
const jetThrust=12, cornerSpeed=CITY?24:19;
// Touchdowns slower, shallower and closer to wings-level than these survive.
const landingSpeed=30, landingSink=6;
export function gentleTouchdown(j,climb){
  const pitch=Math.atan2(Math.sin(j.pitch),Math.cos(j.pitch));
  return j.speed<=landingSpeed && -climb<=landingSink && Math.cos(j.roll)>.7 && pitch>-.45 && Math.abs(pitch)<Math.PI/2;
}
export function parkedJet(pad){
  const start=pad??(CITY?runwayStart:outpostRunwayStart);
  const x=start.x,z=start.z;
  return {x,y:start.y??groundHeight(x,z),z,yaw:start.yaw,pitch:0,roll:0,speed:0,power:0,sink:0,grounded:true,pilot:null,
    fuel:100,hp:500,maxHp:500,wrecked:false,recoverySeconds:0};
}
export function nearJet(jet,p){
  if(!jet || jet.pilot!=null || !jet.grounded || jet.wrecked || !p.grounded)return false;
  const dx=p.x-jet.x,dz=p.z-jet.z,c=Math.cos(jet.yaw),s=Math.sin(jet.yaw);
  const side=dx*c+dz*s,along=-dx*s+dz*c;
  // Board beside the cockpit, which is forward of the airframe centre.
  return Math.abs(p.y-jet.y)<2.4 && Math.hypot(side,along+1.2*jetScale)<=3.8;
}
export function leaveJet(jet,p){
  jet.pilot=null;jet.burner=false;
  if(jet.grounded)jet.speed=0;
  if(!p)return;
  const side=jet.grounded?2.8:jetHalfSpan+1.25,along=-1.2*jetScale,c=Math.cos(jet.yaw),s=Math.sin(jet.yaw);
  p.state={x:jet.x+side*c-along*s,y:jet.y+(jet.grounded?0:1.4*jetScale),
    z:jet.z+side*s+along*c,vy:0,grounded:jet.grounded,...(!jet.grounded && {parachute:'packed'})};
}
export function damageJet(world,amount,players,owner,kind='jet'){
  const j=world[kind];
  if(!j || j.wrecked || !(amount>0))return;
  j.hp=Math.max(0,j.hp-amount);
  if(j.hp)return;
  world.wanted?.record(owner,'wreck');
  const p=players?.get(j.pilot);
  leaveJet(j,p);
  if(p && j.sinking)p.state=swimmingFromAircraft(j);
  else if(p && j.grounded)p.state=world.rules?.spawn(p)??spawn(p.id-1);
  j.wrecked=true;j.recoverySeconds=6;
}
// Sweep the moving airframe too: another driver's parked car gets no road
// movement tick that could otherwise prevent the pilot from taxiing through it.
function clearFlightFraction(world,from,to){
  const cars=[world.rover,world.rover2,world.rover3,world.supercar,world.tank,...(world.traffic??[])].filter(car=>car && !car.crushed &&
    car.x>=Math.min(from.x,to.x)-12 && car.x<=Math.max(from.x,to.x)+12 &&
    car.z>=Math.min(from.z,to.z)-12 && car.z<=Math.max(from.z,to.z)+12 &&
    car.y>=Math.min(from.y,to.y)-8 && car.y<=Math.max(from.y,to.y)+8);
  if(!cars.length)return 1;
  const angular=Math.abs(to.pitch-from.pitch)+Math.abs(to.yaw-from.yaw)+Math.abs(to.roll-from.roll);
  const length=Math.hypot(to.x-from.x,to.z-from.z,to.y-from.y)+angular*4*jetScale;
  if(length<1e-8)return 1;
  const steps=Math.ceil(length/.24);
  const pose={...from};
  const depth=car=>jetRoadContact(pose,car.x,car.y,car.z,car.yaw,roadHullFor(car))?.depth??0;
  const prior=cars.map(depth);
  function blocked(t){
    for(const key of ['x','y','z','yaw','roll','pitch'])pose[key]=from[key]+(to[key]-from[key])*t;
    return cars.some((car,i)=>depth(car)>prior[i]+1e-8);
  }
  for(let i=1;i<=steps;i++){
    let hi=i/steps,lo=(i-1)/steps;
    if(!blocked(hi))continue;
    for(let k=0;k<9;k++){
      const mid=(hi+lo)*.5;
      if(blocked(mid))hi=mid;else lo=mid;
    }
    return lo;
  }
  return 1;
}
export function stepJet(world,input,dt,players,kind='jet'){
  const j=world[kind];
  if(j.wrecked){
    if(j.sinking)stepAircraftSinking(world,j,dt);
    j.recoverySeconds-=dt;
    if(j.recoverySeconds<=0)world[kind]=parkedJet(carrierJetPads[kind]);
    return;
  }
  if(j.pilot==null && j.grounded)return;
  const before={...j},airborne=!j.grounded;
  const powered=j.fuel!==0;
  const steer=powered || j.speed>.25 ? input?.steer??0 : 0;
  const roll=powered || j.speed>.25 ? input?.jetRoll??0 : 0;
  const lift=powered ? input?.jetPitch??input?.lift??0 : 0;
  const throttle=powered ? input?.throttle??0 : 0;
  j.burner=!j.grounded && j.pilot!=null && throttle>.7;
  const max=CITY?33:22;
  if(j.grounded || j.pilot==null){
    // Ground roll keeps its held-throttle feel; a released jet keeps its old drift.
    const target=powered ? (j.grounded ? Math.max(0,throttle)*28 : clamp(j.speed,8,max)) : 0;
    const deceleration=powered || j.grounded ? 10 : 1.25;
    j.speed+=clamp(target-j.speed,-deceleration*dt,(j.grounded?6:12)*dt);
    j.power=j.grounded ? (powered ? Math.max(0,throttle) : 0) : j.power;
  }
  if(j.grounded && lift>.12 && j.speed>=rotationSpeed && onRunway(j.x,j.z,CITY)){
    j.grounded=false;j.sink=0;
  }
  const response=1-Math.exp(-5*dt);
  if(j.grounded){
    j.roll+=(Math.round(j.roll/fullTurn)*fullTurn-j.roll)*response;
  }else{
    // Roll is an attitude controlled by the pilot, not a queued maneuver.
    // Releasing A/D leaves the wings at their current angle.
    j.roll+=roll*rollSpeed*dt;
  }
  if(j.grounded && j.speed>.25)j.yaw+=steer*.8*dt;
  // ASSUMPTION: wing lift scales with airspeed squared, so control authority
  // and the bank turn fade below stall speed. Above the corner speed the turn
  // widens again (rate ~ 1/v), as in a real aircraft.
  const authority=clamp(j.speed/stallSpeed,0,1)**2;
  const bankTurn=j.grounded ? 0 : Math.sin(j.roll)*.9*(j.speed<cornerSpeed ? j.speed/cornerSpeed : cornerSpeed/j.speed)*authority;
  if(!j.grounded)j.yaw-=bankTurn*dt;
  const stalled=!j.grounded && j.speed<stallSpeed;
  let pitchRate=0;
  if(j.pilot!=null && !j.grounded){
    // The cursor is screen-relative. Rotate its pitch command with the bank:
    // inverted wings reverse world pitch, and a quarter roll turns it into yaw.
    // Control surfaces still work without fuel, so a dead-stick jet can glide.
    const turn=(input?.jetPitch??input?.lift??0)*1.6*authority*dt;
    pitchRate=Math.abs(turn)/dt;
    const cosPitch=Math.cos(j.pitch);
    j.pitch+=turn*Math.cos(j.roll);
    j.yaw-=turn*Math.sin(j.roll)*Math.sign(cosPitch||1)/Math.max(.25,Math.abs(cosPitch));
    if(stalled){
      // A stalled wing lets the nose fall through toward a recovery dive.
      const nose=-.5-j.pitch;
      j.pitch+=Math.atan2(Math.sin(nose),Math.cos(nose))*Math.min(1,(1-authority)*1.5*dt);
    }
  }
  if(j.pilot!=null && airborne){
    // ASSUMPTION: W/S move a throttle lever that stays put when released.
    // Thrust fights quadratic drag (top level speed = max), gravity trades
    // speed for height along the nose, and hard pulls or turns bleed energy.
    j.power=powered ? clamp((j.power??1)+throttle*.8*dt,0,1) : 0;
    const drag=jetThrust/(max*max);
    const maneuver=.08*j.speed*(pitchRate+Math.abs(bankTurn));
    const accel=j.power*jetThrust-drag*j.speed*j.speed-9.81*Math.sin(j.pitch)-maneuver;
    j.speed=clamp(j.speed+accel*dt,0,max*1.5);
    // Sink builds while stalled and decays after recovery, so a stall costs height.
    const sinkTarget=stalled ? (stallSpeed-j.speed)*1.5 : 0;
    j.sink=Math.max(0,(j.sink??0)+clamp(sinkTarget-(j.sink??0),-6*dt,6*dt));
  }
  const horizontal=j.speed*Math.cos(j.pitch);
  const climb=j.grounded?0:j.pilot==null?-6:
    stalled ? Math.min(0,j.speed*Math.sin(j.pitch))-2.4-j.sink : j.speed*Math.sin(j.pitch)-(j.sink??0);
  const x=clamp(j.x+Math.sin(j.yaw)*horizontal*dt,flightBounds.west,flightBounds.east);
  const z=clamp(j.z-Math.cos(j.yaw)*horizontal*dt,flightBounds.north,flightBounds.south);
  const floor=solidTopAt(x,z,world.hp,.55,j.y+1,world.doors);
  if(j.grounded && floor<=MAP.waterY && crashAircraftInWater(world,j,x,z,j.speed,0)){
    damageJet(world,j.hp,players,world.wanted?.session(players?.get(j.pilot)));
    j.recoverySeconds=8;
    return;
  }
  if(floor>j.y+.65){damageJet(world,j.hp,players,world.wanted?.session(players?.get(j.pilot)));return;}
  const y=j.grounded?floor:Math.min(flightBounds.ceiling,j.y+climb*dt);
  if(!j.grounded && y<=floor && climb<=0){
    const water=floor<=MAP.waterY && crashAircraftInWater(world,j,x,z,j.speed,climb);
    if(j.pilot==null || floor<=MAP.waterY || !gentleTouchdown(j,climb)){
      damageJet(world,j.hp,players,world.wanted?.session(players?.get(j.pilot)));
      if(water)j.recoverySeconds=8;
      return;
    }
    // Keep the touchdown speed; the ground roll brakes unless W is held.
    j.grounded=true;j.pitch=0;j.sink=0;
  }
  Object.assign(j,{x,y:Math.max(floor,y),z});
  const fraction=clearFlightFraction(world,before,j);
  if(fraction<1){
    for(const key of ['x','y','z','yaw','pitch','roll'])j[key]=before[key]+(j[key]-before[key])*fraction;
    if(!before.grounded && j.speed>16)damageJet(world,j.hp,players,world.wanted?.session(players?.get(j.pilot)));
    else {j.speed=0;j.grounded=before.grounded;}
  }
}
