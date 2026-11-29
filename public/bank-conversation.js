import {bankDesk} from './bank-rules.js';
import {nearestDropOff,vaultDoorSpot} from './bank-vault.js';

export function bankConversation(dialog,{enter,leave,confirm}){
  const choice=dialog.querySelector('[data-police-choice]');
  const checkbox=choice.querySelector('input');
  const info=dialog.querySelector('[data-police-info]');
  const dismiss=dialog.querySelector('[data-leave]');
  let serial;
  function close(){
    if(!dialog.open)return;
    dialog.close();
    leave();
  }
  dismiss.onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close();};
  for(const button of dialog.querySelectorAll('[data-rob]'))button.onclick=()=>{
    if(!dialog.open)return;
    const optIn=!choice.hidden && checkbox.checked;
    close();
    confirm(serial,optIn,button.dataset.action);
  };
  return {
    get open(){return dialog.open;},
    show(currentSerial,police){
      if(dialog.open)return;
      serial=currentSerial;
      enter();
      checkbox.checked=false;
      choice.hidden=police;
      info.textContent=police?'Police on. Starting a robbery will bring a patrol to the branch.':'Police off. The branch alarm will sound. You can choose a police chase below.';
      if(dialog.dataset.vault!=null)info.textContent=police?'Police on. Cracking the vault is a three-star job.':'Police off. The alarm will sound and a time lock reseals the vault. You can choose a police chase below.';
      dialog.showModal();
      dismiss.focus({preventScroll:true});
    },
    close
  };
}

export function bankBulletin(bank,feet,id,me){
  if(me?.loot && feet)return 'Heist bag $'+me.loot+' · Drop-off: '+nearestDropOff(feet).name+(me.wanted?.stars?' · Lose the police or outrun them':'');
  const vault=bank?.vault;
  if(vault && feet && ['drilling','jammed','fuse','open'].includes(vault.phase) &&
    Math.hypot(feet.x-vaultDoorSpot.x,feet.y-vaultDoorSpot.y,feet.z-vaultDoorSpot.z)<30){
    if(!vault.alarm)return 'Silent drill · '+vault.progress+'% · The alarm trips soon';
    if(vault.phase==='drilling')return 'Vault breach · Drill '+vault.progress+'% · Guard the rig';
    if(vault.phase==='jammed')return 'Vault breach · Drill jammed at '+vault.progress+'% · Restart it at the door';
    if(vault.phase==='fuse')return 'Vault breach · Charge blows in '+vault.seconds+'s · Stand clear';
    return 'Vault open · Bag the cash and gold · Time lock in '+vault.seconds+'s';
  }
  if(!bank || !feet || (bank.phase!=='alarm' && bank.phase!=='handoff'))return '';
  const owner=bank.claimant===id;
  if(!owner && Math.hypot(feet.x-bankDesk.x,feet.y-bankDesk.y,feet.z-bankDesk.z)>24)return '';
  if(bank.phase==='handoff')return owner?'Cash ready · Collect the parcel at the teller window.':'Branch alarm · The teller has set a parcel on the counter.';
  if(owner)return bank.pursuit?'Branch alarm · Patrol dispatched. The teller is preparing the cash.':'Branch alarm · The teller is preparing the cash.';
  return bank.pursuit?'Branch alarm · Patrol dispatched to Biscayne Mutual.':'Branch alarm · Customers are taking cover.';
}
