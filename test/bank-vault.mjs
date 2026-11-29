import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {bankSite,bankFront,vaultFrontV,bankServiceDoors}=await import('../public/bank-site.js');
const {blocked}=await import('../public/world.js');
const {interiorDoors,roomAtFeet}=await import('../public/building-interiors.js');
const {createBank}=await import('../bank-claim.js');
const {harborTrade,newWallet}=await import('../harbor-trade.js');
const {alarmPanel,silentSeconds,hostageSeconds,escalateSeconds,vaultDoorSpot,vaultLoot,vaultPrompt,drillSeconds,fuseSeconds,vaultOpenSeconds,vaultLockSeconds,dropOffs,fullHaul,bagCapacity,inVault}=await import('../public/bank-vault.js');
const {newExpedition}=await import('../public/expedition.js');
const {createWanted}=await import('../public/wanted.js');
const {stepPatrolCruisers}=await import('../public/patrol-cruisers.js');
const {newLife,damageActor}=await import('../public/rivals.js');

const at=(u,v,y=.824)=>({x:bankSite.x+u,y,z:bankFront+v,grounded:true,vy:0});
function heist(){
  const world=newExpedition(),players=new Map(),receipts=[];
  const bank=createBank({damage:damageActor});
  world.bank=bank.state;world.wanted=createWanted(world,players,{stepCruisers:stepPatrolCruisers});
  world.trading=harborTrade(world,(p,t,msg)=>receipts.push([p.id,msg]));
  function join(id,feet=vaultDoorSpot){
    const p={id,life:newLife(0,false),wallet:newWallet(),state:{...feet,grounded:true,vy:0},yaw:0,score:{kills:0,deaths:0}};
    players.set(id,p);return p;
  }
  function act(p,action,tick,other={}){
    bank.request(world,p,{seq:(p.bankSeq??0)+1,serial:bank.state.serial,action,...other},tick);
  }
  let tick=0;
  const run=(n,each)=>{for(let i=0;i<n;i++){tick++;each?.(tick);bank.step(world,players,tick);}return tick;};
  return {world,players,bank,receipts,join,act,run,get tick(){return tick;}};
}

// The vault wing is walkable and the sealed door is solid.
{
  const {world}=heist();
  const free=(u,v)=>!blocked(bankSite.x+u,.824,bankFront+v,world.hp,world.doors);
  assert(bankServiceDoors.some(d=>d.label==='Vault corridor') && bankServiceDoors.some(d=>d.label==='Loading dock'));
  assert(interiorDoors.some(d=>d.label==='Vault corridor'),'security door is an interior door');
  for(const [u,v] of [[0,9.2],[-4.48,12.5],[4.48,12.5],[0,12.0],[0,13.0],[-1,12.4]])assert(free(u,v),'walkable at '+u+','+v);
  assert(!free(0,vaultFrontV),'sealed vault door blocks');
  assert(!free(-1.8,vaultFrontV),'vault wall blocks');
  assert(!free(2.7,12),'vault side wall blocks');
  world.doors.bankVault=1;
  assert(free(0,vaultFrontV),'open vault door lets players through');
  assert.equal(roomAtFeet(at(0,12.5),world.doors)?.label,'Biscayne Mutual · Vault');
  assert(inVault(at(0,12.5)) && !inVault(vaultDoorSpot));
  for(const item of vaultLoot){
    const u=item.reachU,v=item.reachV;
    assert(free(u,v),'loot '+item.id+' can be reached');
  }
  assert.equal(fullHaul,6*200+4*400);
  assert(dropOffs.length>=3 && dropOffs.every(d=>Math.hypot(d.x-bankSite.x,d.z-bankSite.z)>250),'drop-offs are a real getaway');
}

// Drill, two jams, loot, carry and cash out.
{
  const {world,bank,join,act,run,receipts}=heist(),p=join(1);
  assert.equal(vaultPrompt(bank.state.vault,p.state,{}).action,'crack');
  act(p,'drill',0);
  assert.equal(bank.state.vault.phase,'drilling');
  let jams=0;
  run(drillSeconds*30+200,()=>{if(bank.state.vault.phase==='jammed'){jams++;act(p,'restart',0);}});
  assert.equal(jams,2,'the drill jams twice');
  assert.equal(bank.state.vault.phase,'open');assert.equal(world.doors.bankVault,1);
  // Walk into the vault and bag the gold until the bag is full.
  const order=[6,7,8,9,0,1,2];
  for(const id of order){
    const item=vaultLoot[id];
    p.state={...at(item.reachU,item.reachV),grounded:true};
    const prompt=vaultPrompt(bank.state.vault,p.state,{loot:p.loot});
    if((p.loot??0)+item.value>bagCapacity){assert.equal(prompt.action,null);continue;}
    assert.equal(prompt.action,'grab');assert.equal(prompt.item,id);
    act(p,'grab',0,{item:id});
    assert.equal(p.bagging,id);
    run(46);
    assert.equal(p.bagging,undefined);
  }
  assert.equal(p.loot,bagCapacity);
  assert.equal(bank.state.vault.loot,(1<<6)|(1<<7)|(1<<8)|(1<<9)|(1<<0)|(1<<1));
  // A grab is cancelled if the robber walks away.
  const second=join(2,at(vaultLoot[2].reachU,vaultLoot[2].reachV));
  act(second,'grab',0,{item:2});assert.equal(second.bagging,2);second.state.x+=2;run(50);
  assert(!(bank.state.vault.loot&4),'interrupted grab leaves the cart');
  p.state={x:dropOffs[0].x+2,y:1,z:dropOffs[0].z,grounded:true};run(10);
  assert.equal(p.wallet.cash,bagCapacity);assert.equal(p.loot,undefined);
  assert(receipts.some(([,m])=>m.startsWith('Heist payout')));
  // The time lock waits for an empty vault, then resets the loot.
  second.state={...at(0,12.5),grounded:true};
  run(vaultOpenSeconds*30+20);
  assert.equal(bank.state.vault.phase,'open','nobody is sealed inside');
  second.state={...vaultDoorSpot,grounded:true};run(20);
  assert.equal(bank.state.vault.phase,'locked');assert(!world.doors.bankVault);
  act(second,'drill',0);assert.equal(bank.state.vault.phase,'locked','time lock refuses work');
  run(vaultLockSeconds*30+5);
  assert.equal(bank.state.vault.phase,'sealed');assert.equal(bank.state.vault.loot,0);
}

// A breaching charge blows the door, hurts bystanders and a downed carrier spills the bag.
{
  const {world,bank,join,act,run}=heist(),p=join(1),close=join(2);
  act(p,'charge',0,{pursuit:true});
  assert.equal(bank.state.vault.phase,'fuse');
  assert(world.wanted.session(p),'opt-in pursuit');
  assert(world.wanted.view(p,1).stars>=3,'the vault job is a 3-star crime');
  p.state={...at(0,6.8),grounded:true};
  run(fuseSeconds*30+1);
  assert.equal(bank.state.vault.phase,'open');
  assert(close.life.hp<100,'the blast hurts someone at the door');
  assert.equal(p.life.hp,100,'standing clear is safe');
  const item=vaultLoot[0];
  p.state={...at(item.reachU,item.reachV),grounded:true};
  act(p,'grab',0,{item:0});run(46);
  assert.equal(p.loot,200);
  p.life.hp=0;run(10);
  assert.equal(p.loot,undefined);
  assert(world.trading.state.drops.some(d=>d.cash===200),'the bag spills as loose cash');
}

// A missile on the sealed door also opens it.
{
  const {world,bank,players}=heist();
  assert(bank.missile(world,players,{x:bankSite.x,y:1.6,z:bankFront+vaultFrontV-.25},1));
  assert.equal(bank.state.vault.phase,'open');
}

// Quiet approach: cut the alarm, then the drill runs silent for a while.
{
  const {world,bank,join,act,run}=heist(),p=join(1,alarmPanel);
  world.wanted.set(p,true);
  assert(!blocked(alarmPanel.x,alarmPanel.y,alarmPanel.z,world.hp,world.doors),'panel spot is walkable');
  assert.equal(vaultPrompt(bank.state.vault,p.state,{}).action,'cut');
  act(p,'cut',0);assert(bank.state.vault.silent);
  p.state={...vaultDoorSpot,grounded:true};
  act(p,'drill',0);
  assert.equal(bank.state.vault.alarm,false);assert.equal(world.wanted.view(p,1).stars,0,'no police yet');
  assert.equal(bank.state.hostages,'calm','customers do not notice a silent job');
  run(silentSeconds*30+2,()=>{if(bank.state.vault.phase==='jammed')act(p,'restart',0);});
  assert(bank.state.vault.alarm,'the alarm trips after the head start');
  assert(world.wanted.view(p,bank.state.vault.since).stars>=3);
}

// Loud job: hostages flee when unguarded and heat climbs every 30 s.
{
  const {world,bank,join,act,run}=heist(),p=join(1);
  act(p,'drill',0,{pursuit:true});
  run(1);assert(bank.state.vault.alarm);assert.equal(bank.state.hostages,'down');
  const heat=()=>world.wanted.view(p,0).stars;
  const before=heat();
  run(hostageSeconds*30+20,()=>{if(bank.state.vault.phase==='jammed')act(p,'restart',0);});
  assert.equal(bank.state.hostages,'fled','nobody watched the lobby');
  run(escalateSeconds*30,()=>{if(bank.state.vault.phase==='jammed')act(p,'restart',0);});
  assert(heat()>before,'heat rises during a long loud job');
}
