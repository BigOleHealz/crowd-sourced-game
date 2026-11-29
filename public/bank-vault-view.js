// Vault wing dressing for Biscayne Mutual. Everything is batched into a few
// static meshes; the door, drill, charge and loot are small groups whose
// state is derived from the server's vault phase and tick.
import * as THREE from 'three';
import {bankSite,bankFront,vaultFrontV,vaultHalf,vaultBackV,dockDoorU} from './bank-site.js';
import {vaultLoot,vaultFloor} from './bank-vault.js';

// Filled by scene.js fieldEffects so the vault can use the shared particles.
export const vaultFx={blast:null,spark:null,smoke:null};

const steel=0x8b9297,darkSteel=0x4d5459,brass=0xb69454,cashGreen=0x5f8c62,band=0xe8dcae,gold=0xe0b44a;
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};

export function vaultWing(group,Batch){
  const cube=new THREE.BoxGeometry(),cylinder=new THREE.CylinderGeometry(1,1,1,28),stud=new THREE.CylinderGeometry(1,1,1,8);
  const lambert=()=>new THREE.MeshLambertMaterial({vertexColors:true});
  const fixtures=new Batch(),box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>fixtures.add(cube,c,x,y,z,w,h,d,rx,ry,rz);
  // Antechamber: steel-banded floor, CCTV dome and a brass plaque over the door.
  box(0x3d4245,0,vaultFloor+.006,9.2,5.4,.012,2.3);
  for(const u of [-2.4,2.4])box(0xd6b54a,u,vaultFloor+.013,9.2,.09,.004,2.1);
  box(brass,0,3.2,vaultFrontV-.27,1.6,.26,.03);
  box(darkSteel,0,3.2,vaultFrontV-.285,1.5,.19,.01);
  const frameZ=vaultFrontV-.25;
  // Steel jambs line the opening behind the round door.
  for(const u of [-.82,.82])box(darkSteel,u,vaultFloor+1.0,frameZ+.25,.05,2.0,.5);
  box(darkSteel,0,vaultFloor+2.0,frameZ+.25,1.7,.05,.5);
  // Safe-deposit walls: rows of numbered brass doors on three sides.
  for(const side of [-1,1]){
    const face=side*(vaultHalf-.42);
    for(let v=vaultFrontV+.55;v<vaultBackV-.5;v+=.34)for(let y=vaultFloor+.25;y<vaultFloor+2.5;y+=.3){
      box((Math.round(v*3+y*7))%5?0xb79a62:0xa48651,face,y+.14,v+.16,.02,.26,.3);
      box(0x5b4a32,face-side*.012,y+.14,v+.27,.012,.035,.035);
    }
  }
  for(let u=-vaultHalf+.7;u<vaultHalf-.6;u+=.34)for(let y=vaultFloor+.25;y<vaultFloor+2.5;y+=.3){
    box((Math.round(u*3+y*7))%5?0xb79a62:0xa48651,u+.16,y+.14,vaultBackV-.31,.3,.26,.02);
  }
  // Cash carts: steel bodies, wheels and push handles.
  for(const item of vaultLoot.filter(l=>l.kind==='cash')){
    const u=item.x-bankSite.x,v=item.z-bankFront;
    box(0x6f777c,u,vaultFloor+.55,v,.62,.7,.9);
    for(const du of [-.25,.25])for(const dv of [-.38,.38])fixtures.add(stud,0x202326,u+du,vaultFloor+.08,v+dv,.07,.05,.07,0,0,Math.PI/2);
    box(darkSteel,u-Math.sign(u)*.33,vaultFloor+1.05,v,.03,.03,.7);
  }
  // Bullion table: oak top on a steel base.
  box(0x5e4630,0,vaultFloor+.82,vaultBackV-.95,1.24,.04,.66);
  box(darkSteel,0,vaultFloor+.4,vaultBackV-.95,1.1,.78,.56);
  // Security office: CCTV wall and desk monitors.
  box(0x1f2629,-5.62,2.0,11.9,.04,.9,1.4);
  for(const [dv,dy] of [[-.35,.22],[.35,.22],[-.35,-.22],[.35,-.22]])box(0x2c3a3c,-5.59,2.0+dy,11.9+dv,.02,.38,.62);
  box(0x2a2e31,-4.55,vaultFloor+1.0,13.55,.5,.32,.04);
  // Vault alarm panel beside the CCTV wall.
  box(0x3b4144,-5.575,1.4,11.25,.03,.42,.3);
  box(0xb8b8b0,-5.555,1.32,11.25,.012,.12,.2);
  // Loading dock: yellow kerb paint and a roller shutter housing.
  box(0xd6b54a,dockDoorU,vaultFloor+.006,bankSite.d-.9,1.6,.012,.1);
  box(0x5d6366,dockDoorU,3.3,bankSite.d-.32,1.7,.4,.3);
  fixtures.mesh(group,lambert(),false);
  // Glowing screens and beacons share one unlit material whose colour flashes.
  const screens=new Batch();
  for(const [dv,dy] of [[-.35,.22],[.35,.22],[-.35,-.22],[.35,-.22]])screens.add(cube,0x6fa0a4,-5.575,2.0+dy,11.9+dv,.012,.33,.56);
  screens.add(cube,0x8ab6b8,-4.55,vaultFloor+1.0,13.53,.44,.26,.01);
  screens.mesh(group,new THREE.MeshBasicMaterial({vertexColors:true}),false);
  const beacons=new Batch();
  for(const [u,v] of [[0,9.2],[0,12.6],[-4.48,12.4],[4.48,12.4],[-1.8,4.9],[1.8,4.9]]){
    beacons.add(cylinder,0xffffff,u,3.70,v,.09,.12,.09);
  }
  const beaconMaterial=new THREE.MeshBasicMaterial({color:0x5a2320});
  beacons.mesh(group,beaconMaterial,false);

  // Vault door on a hinge at its east edge, swinging into the antechamber.
  const hinge=new THREE.Group();hinge.position.set(.98,vaultFloor+1.0,frameZ);group.add(hinge);
  const leaf=new Batch(),leafAdd=(g,c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>leaf.add(g,c,x-.98,y,z,sx,sy,sz,rx,ry,rz);
  leafAdd(cylinder,steel,0,0,.2,.98,.42,.98,Math.PI/2);
  leafAdd(cylinder,0x9ea5aa,0,0,-.02,.84,.03,.84,Math.PI/2);
  for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2;
    leafAdd(stud,0xc9ccc8,Math.cos(a)*.9,Math.sin(a)*.9,-.03,.035,.03,.035,Math.PI/2);
  }
  leafAdd(cylinder,brass,0,0,-.07,.13,.14,.13,Math.PI/2);
  for(let i=0;i<3;i++)leafAdd(cube,brass,0,0,-.13,.86,.045,.045,0,0,i*Math.PI/3);
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;leafAdd(stud,brass,Math.cos(a)*.43,Math.sin(a)*.43,-.13,.05,.08,.05,Math.PI/2);}
  for(const y of [-.55,.55])leafAdd(cube,darkSteel,.98,y,.05,.12,.32,.3);
  const door=leaf.mesh(hinge,lambert(),false);door.name='Vault door';

  // Thermal drill clamped to the door face.
  const drill=new THREE.Group();drill.position.set(-.34,vaultFloor+1.12,frameZ-.12);group.add(drill);
  const rig=new Batch();
  rig.add(cube,0x2f3337,0,-.28,-.12,.08,.9,.08);
  rig.add(cube,0x2f3337,0,-.7,-.3,.5,.06,.5);
  rig.add(cube,0xc4462e,0,0,-.22,.24,.22,.42);
  rig.add(cylinder,0x2b2b2b,0,0,-.48,.07,.12,.07,Math.PI/2);
  rig.mesh(drill,lambert(),false);
  const bit=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.18,6),new THREE.MeshLambertMaterial({color:0xd8d8d8}));
  bit.rotation.x=Math.PI/2;bit.position.set(0,0,-.05);drill.add(bit);
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,.02),new THREE.MeshBasicMaterial({color:0x33ff66}));
  lamp.position.set(.08,.08,-.44);drill.add(lamp);
  drill.visible=false;
  const panelLed=new THREE.Mesh(new THREE.BoxGeometry(.012,.05,.05),new THREE.MeshBasicMaterial({color:0xffb030}));
  panelLed.position.set(-5.552,1.52,11.25);group.add(panelLed);
  // Breaching charge: a putty block with a blinking detonator.
  const charge=new THREE.Group();charge.position.set(.2,vaultFloor+1.35,frameZ-.1);group.add(charge);
  charge.add(new THREE.Mesh(new THREE.BoxGeometry(.26,.16,.08),new THREE.MeshLambertMaterial({color:0xc9c0a0})));
  const fuse=new THREE.Mesh(new THREE.BoxGeometry(.06,.04,.03),new THREE.MeshBasicMaterial({color:0xff2a1a}));
  fuse.position.set(.06,.06,-.05);charge.add(fuse);charge.visible=false;

  // One small mesh per loot item so taken carts and bars disappear.
  const lootMeshes=vaultLoot.map(item=>{
    const b=new Batch(),u=item.x-bankSite.x,v=item.z-bankFront;
    if(item.kind==='cash'){
      for(let i=0;i<6;i++){
        const du=(i%2-.5)*.26,dv=(Math.floor(i/2)-1)*.27,y=vaultFloor+.98+.06+(i%3===0?.12:0);
        b.add(cube,cashGreen,u+du,y,v+dv,.24,.11,.15);
        b.add(cube,band,u+du,y+.001,v+dv,.05,.112,.152);
      }
      b.add(cube,cashGreen,u,vaultFloor+1.2+.06,v,.24,.11,.15);
    }else{
      for(const [dx,dy,dz] of [[-.07,0,-.05],[.07,0,-.05],[-.07,0,.08],[.07,0,.08],[0,.06,.015]])
        b.add(cube,gold,u+dx,vaultFloor+.84+.03+dy,v+dz,.12,.055,.22);
    }
    const mesh=b.mesh(group,new THREE.MeshLambertMaterial({vertexColors:true,emissive:item.kind==='gold'?0x2a1c00:0}),false);
    mesh.name=item.kind==='gold'?'Gold bars':'Cash cart';
    return mesh;
  });
  cube.dispose();cylinder.dispose();stud.dispose();
  const dim=new THREE.Color(0x5a2320),hot=new THREE.Color(0xff3020);
  let lastPhase='sealed',nextSpark=0,clock=0;
  const sparkAt=new THREE.Vector3(),sparkVelocity=new THREE.Vector3();
  const worldDoor=new THREE.Vector3(bankSite.x,vaultFloor+1.0,bankFront+frameZ-.3);
  let last;
  return function update(vault,tick,alarm){
    const now=performance.now()/1000,dt=Math.min(.1,now-(last??now));last=now;
    clock+=dt;
    const phase=vault?.phase??'sealed',elapsed=Math.max(0,(tick-(vault?.since??tick))/30);
    // Swing open over 3 s; a blown door kicks open fast.
    const blown=vault?.method==='charge';
    const swing=phase==='open'?ease(elapsed/(blown?.6:3.2)):0;
    hinge.rotation.y=-(blown?2.05:1.78)*swing;
    hinge.rotation.z=blown?.05*swing:0;
    drill.visible=phase==='drilling' || phase==='jammed';
    if(phase==='drilling'){
      bit.rotation.y+=dt*40;
      lamp.material.color.setHex(0x33ff66);
      nextSpark-=dt;
      if(nextSpark<=0 && vaultFx.spark){
        nextSpark=.045;
        sparkAt.set(bankSite.x-.34,vaultFloor+1.12,bankFront+frameZ-.1);
        for(let i=0;i<3;i++){
          sparkVelocity.set((Math.random()-.5)*3,1+Math.random()*2.2,-.6-Math.random()*1.8);
          vaultFx.spark(sparkAt.clone(),sparkVelocity.clone(),new THREE.Vector3(.018,.018,.05),i%2?0xffd27a:0xfff1c4,.35+Math.random()*.3);
        }
      }
    }else if(phase==='jammed'){
      lamp.material.color.setHex(Math.floor(clock*4)%2?0xff3020:0x401010);
      if(Math.random()<dt*3)vaultFx.smoke?.(new THREE.Vector3(bankSite.x-.34,vaultFloor+1.25,bankFront+frameZ-.35));
    }
    panelLed.material.color.setHex(vault?.alarm?(Math.floor(clock*4)%2?0xff3020:0x401010):vault?.silent?0x33ff66:0xffb030);
  charge.visible=phase==='fuse';
    if(phase==='fuse')fuse.material.color.setHex(Math.floor(clock*(2+elapsed*2))%2?0xff2a1a:0x300806);
    if(lastPhase==='fuse' && phase==='open' && vaultFx.blast)vaultFx.blast(worldDoor);
    else if(lastPhase!=='open' && phase==='open' && blown && elapsed<1 && vaultFx.blast)vaultFx.blast(worldDoor);
    lastPhase=phase;
    const loot=vault?.loot??0;
    for(const item of vaultLoot)lootMeshes[item.id].visible=!(loot&(1<<item.id));
    const pulse=alarm?.5+.5*Math.sin(clock*9):0;
    beaconMaterial.color.copy(dim).lerp(hot,pulse);
  };
}
