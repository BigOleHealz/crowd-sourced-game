import {atBankDesk,inBankLobby,bankStanding,bankAlarmSeconds,bankHandoffSeconds,bankCooldownSeconds,bankPayout} from './public/bank-rules.js';
import {atVaultDoor,lootInReach,vaultLoot,inVault,inBranch,dropOffAt,bagValue,bagCapacity,vaultDoorCenter,
  drillSeconds,drillJams,fuseSeconds,vaultOpenSeconds,vaultLockSeconds,grabSeconds,chargeRadius,chargeDamage} from './public/bank-vault.js';
import {canUseInventory} from './harbor-trade.js';

// One encounter per free-roam district. Public state survives an empty room.
// Owner and wanted-session references stay private, so a reused player id or a
// fresh Police opt-in cannot inherit somebody else's handoff or dispatch.
export function createBank({damage}={}){
  const vault={phase:'sealed',since:0,seconds:0,progress:0,method:null,loot:0,opener:null};
  const state={phase:'ready',since:0,seconds:0,serial:0,claimant:null,pursuit:false,outcome:null,vault};
  let owner=null,dispatch=null,deadline=0,reopens=0;
  // Vault work is shared: anyone may restart the drill or bag loot.
  let drilled=0,vaultDeadline=0;
  const crews=new Set(),grabs=new Map(),carriers=new Set();

  function phase(name,tick,seconds=0){
    state.phase=name;state.since=tick;state.seconds=seconds;deadline=tick+seconds*30;
  }
  function vaultPhase(name,tick,seconds=0){
    vault.phase=name;vault.since=tick;vault.seconds=seconds;vaultDeadline=tick+seconds*30;
  }
  function end(tick,outcome){
    owner=null;dispatch=null;state.claimant=null;state.pursuit=false;state.outcome=outcome;
    const seconds=outcome==='collected'?bankCooldownSeconds:12;
    reopens=tick+seconds*30;
    phase('cooldown',tick,seconds);
  }
  function canUseDesk(world,p){
    return !!p.wallet && canUseInventory(world,p) && bankStanding(world) && atBankDesk(p.state);
  }
  // Police follow each robber's own setting, plus an explicit opt-in.
  function report(world,p,input,tick,kind='bank'){
    if(input.pursuit===true)world.wanted?.set(p,true);
    const session=world.wanted?.session(p);
    if(session){world.wanted.record(session,kind,tick);crews.add(p);}
    return session;
  }
  function setOpen(world,tick,method){
    vault.method=method;vault.progress=100;
    world.doors.bankVault=1;
    vaultPhase('open',tick,vaultOpenSeconds);
  }
  function blast(world,players,tick){
    for(const p of players.values()){
      if(!p.life?.hp)continue;
      const s=p.state,distance=Math.hypot(s.x-vaultDoorCenter.x,s.y+.9-vaultDoorCenter.y,s.z-vaultDoorCenter.z);
      if(distance<chargeRadius)damage?.(p,Math.round(chargeDamage*(1-distance/chargeRadius)+15),tick);
    }
  }
  function startGrab(world,p,input,tick){
    const item=vaultLoot[input.item];
    if(!item || vault.phase!=='open' || grabs.has(p))return;
    if(lootInReach(p.state,vault.loot)!==item)return;
    if(bagValue(p.heistBag)+item.value>bagCapacity)return;
    grabs.set(p,{item,done:tick+Math.round(grabSeconds*30)});
    p.bagging=item.id;
  }
  function request(world,p,input,tick){
    if(!Number.isSafeInteger(input.seq) || input.seq<1 || input.seq<=(p.bankSeq??0))return;
    p.bankSeq=input.seq;
    if(!p.wallet || !canUseInventory(world,p) || !bankStanding(world))return;
    if(input.action==='drill' || input.action==='charge' || input.action==='restart'){
      if(!atVaultDoor(p.state))return;
      if(input.action==='restart'){
        if(vault.phase==='jammed')vaultPhase('drilling',tick);
        return;
      }
      if(vault.phase!=='sealed' || input.serial!==state.serial)return;
      state.serial++;vault.opener=p.id;vault.loot=0;drilled=0;vault.progress=0;
      report(world,p,input,tick);
      if(input.action==='drill'){vault.method='drill';vaultPhase('drilling',tick);}
      else{vault.method='charge';vaultPhase('fuse',tick,fuseSeconds);}
      return;
    }
    if(input.action==='grab'){startGrab(world,p,input,tick);return;}
    if(input.serial!==state.serial || !canUseDesk(world,p))return;
    if(input.action==='rob' && state.phase==='ready' && tick>=reopens){
      owner=p;state.serial++;state.claimant=p.id;state.outcome=null;
      // Only this explicit client choice may turn Police on.
      dispatch=report(world,p,input,tick);
      state.pursuit=!!dispatch;
      phase('alarm',tick,bankAlarmSeconds);
    }else if(input.action==='collect' && owner===p && state.phase==='handoff' && tick<deadline){
      end(tick,'collected');
      world.trading.award(p,bankPayout,tick,'Bank payout +$'+bankPayout+'.');
    }
  }
  function stepVault(world,players,tick){
    // A rebuilt world keeps the vault door in step with the surviving encounter.
    if((vault.phase==='open')!==!!world.doors.bankVault){if(vault.phase==='open')world.doors.bankVault=1;else delete world.doors.bankVault;}
    if(vault.phase==='drilling'){
      drilled++;
      const progress=drilled/(drillSeconds*30);
      vault.progress=Math.min(99,Math.floor(progress*100));
      const jam=drillJams.find(j=>progress>=j && progress-1/(drillSeconds*30)<j);
      if(progress>=1)setOpen(world,tick,'drill');
      else if(jam!=null)vaultPhase('jammed',tick);
    }else if(vault.phase==='fuse'){
      vault.seconds=Math.max(0,Math.ceil((vaultDeadline-tick)/30));
      if(tick>=vaultDeadline){blast(world,players,tick);setOpen(world,tick,'charge');}
    }else if(vault.phase==='open'){
      vault.seconds=Math.max(0,Math.ceil((vaultDeadline-tick)/30));
      // The time lock waits for an empty vault so nobody is sealed inside.
      if(tick>=vaultDeadline && tick%15===0 && ![...players.values()].some(p=>inVault(p.state))){
        delete world.doors.bankVault;vault.opener=null;
        vaultPhase('locked',tick,vaultLockSeconds);
      }
    }else if(vault.phase==='locked'){
      vault.seconds=Math.max(0,Math.ceil((vaultDeadline-tick)/30));
      if(tick>=vaultDeadline){vault.loot=0;vault.progress=0;vault.method=null;vaultPhase('sealed',tick);}
    }
    for(const [p,grab] of grabs){
      const taken=vault.loot&(1<<grab.item.id);
      if(players.get(p.id)!==p || !p.life.hp || taken || vault.phase!=='open' || lootInReach(p.state,vault.loot)!==grab.item){
        grabs.delete(p);delete p.bagging;continue;
      }
      if(tick<grab.done)continue;
      grabs.delete(p);delete p.bagging;
      vault.loot|=1<<grab.item.id;
      const bag=p.heistBag??={cash:0,gold:0};
      if(grab.item.kind==='gold')bag.gold++;else bag.cash+=grab.item.value;
      p.loot=bagValue(bag);carriers.add(p);
    }
    // Keep each robber's reported location live while they are in the branch.
    const active=vault.phase==='drilling' || vault.phase==='jammed' || vault.phase==='fuse' || vault.phase==='open';
    for(const p of crews){
      const session=world.wanted?.session(p);
      if(players.get(p.id)!==p || !session){crews.delete(p);continue;}
      if(active && p.life.hp && inBranch(p.state))world.wanted.holdBankResponse(session,tick);
    }
    if(tick%10)return;
    for(const p of carriers){
      if(players.get(p.id)!==p){carriers.delete(p);continue;}
      const value=bagValue(p.heistBag);
      if(!value){carriers.delete(p);continue;}
      if(!p.life.hp){
        // A downed robber spills the bag where they fell.
        world.trading.spill?.(p.state,value,tick);
        world.trading.notify?.(p,tick,'You dropped the heist bag.');
        clearBag(p);continue;
      }
      const drop=dropOffAt(p.state);
      if(drop){
        world.trading.award(p,value,tick,'Heist payout at '+drop.name+' +$'+value+'.');
        clearBag(p);
      }
    }
  }
  function clearBag(p){delete p.heistBag;delete p.loot;carriers.delete(p);}
  function step(world,players,tick){
    if(!bankStanding(world)){
      if(owner)end(tick,'aborted');
      if(state.phase!=='closed')phase('closed',tick);
      if(vault.phase!=='sealed' && vault.phase!=='open'){delete world.doors.bankVault;vaultPhase('sealed',tick);}
      return;
    }
    stepVault(world,players,tick);
    if(owner){
      if(players.get(owner.id)!==owner || !owner.life.hp || owner.life.fall || !inBankLobby(owner.state)){
        end(tick,'aborted');return;
      }
      state.pursuit=!!dispatch && world.wanted?.session(owner)===dispatch;
      if(state.pursuit)world.wanted.holdBankResponse(dispatch,tick);
      if(tick>=deadline){
        if(state.phase==='handoff')end(tick,'aborted');
        else phase('handoff',tick,bankHandoffSeconds);
      }else state.seconds=Math.ceil((deadline-tick)/30);
      return;
    }
    if(tick<reopens){
      if(state.phase!=='cooldown')phase('cooldown',tick);
      state.seconds=Math.ceil((reopens-tick)/30);
    }else if(state.phase!=='ready'){
      phase('ready',tick);state.outcome=null;
    }
  }
  // A launcher or vehicle missile that strikes the sealed door blows it open.
  function missile(world,players,point,tick){
    if(vault.phase!=='sealed' && vault.phase!=='drilling' && vault.phase!=='jammed')return false;
    if(Math.hypot(point.x-vaultDoorCenter.x,point.y-vaultDoorCenter.y,point.z-vaultDoorCenter.z)>1.6)return false;
    state.serial++;vault.loot=0;
    blast(world,players,tick);setOpen(world,tick,'charge');
    return true;
  }
  return {state,request,step,missile,
    leave(p,tick){if(owner===p)end(tick,'aborted');grabs.delete(p);clearBag(p);crews.delete(p);}};
}
