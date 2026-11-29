import {sinkingHull} from './sinking-hull.js';
import {wakeTrail} from './boat-wake-view.js';
import {hullStrips} from './hull-skin.js';
import {hullFoam} from './hull-waterline-view.js';
import {MAP} from './world.js';
import * as THREE from 'three';
import { helmCushion, helmWheel, patrolFleet } from './patrol-boats.js';
import { turretView } from './mount-view.js';

const steel=0x8a9392, haze=0x6b7477, deckGrey=0x474e4f, black=0x1e2324, olive=0x4c5236;
const tubePath=new THREE.CatmullRomCurve3([
  [ .85,.38,2.48],[ .86,.42,1.93],[ .86,.43,.57],[ .82,.47,-.85],
  [ .70,.54,-1.68],[ .44,.62,-2.26],[0,.66,-2.45],
  [-.44,.62,-2.26],[-.70,.54,-1.68],[-.82,.47,-.85],
  [-.86,.43,.57],[-.86,.42,1.93],[-.85,.38,2.48]
].map(p=>new THREE.Vector3(...p)));
const around=20,along=100;
function collarPoint(t,angle,extra=0) {
  const c=tubePath.getPointAt(t),d=tubePath.getTangentAt(t);
  const cap=THREE.MathUtils.smoothstep(Math.min(t,1-t),0,.042);
  const r=.218*(.13+.87*cap)+extra, horizontal=Math.hypot(d.x,d.z);
  return c.add(new THREE.Vector3(-d.z/horizontal*Math.cos(angle)*r,Math.sin(angle)*r,d.x/horizontal*Math.cos(angle)*r));
}
function collarGeometry() {
  const positions=[],colors=[],indices=[],color=new THREE.Color();
  for(let j=0;j<=along;j++) for(let k=0;k<=around;k++){
    const t=j/along,a=k/around*Math.PI*2;
    positions.push(...collarPoint(t,a).toArray());
    const seam=[.08,.22,.35,.46,.54,.65,.78,.92].some(v=>Math.abs(v-t)<.009);
    const rub=Math.cos(a)>.945;
    color.setHex(rub?0x262b2c:seam?0x3b4243:0x4d5556);
    color.multiplyScalar(.84+.16*Math.sin(a));colors.push(color.r,color.g,color.b);
    if(j<along&&k<around){
      const i=j*(around+1)+k;
      indices.push(i,i+around+1,i+1,i+1,i+around+1,i+around+2);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function hull(batch){
  // Transverse sections form the keel, two chines and a raised foredeck.
  const stations=[[-2.51,.012,.61,.15],[-2.25,.34,.55,-.11],[-1.76,.61,.48,-.26],
    [-1.10,.79,.44,-.34],[-.30,.83,.44,-.36],[.78,.85,.44,-.33],[2.03,.81,.44,-.27],[2.22,.73,.44,-.23]];
  function section([z,w,deck,keel]){
    return [[-w,deck,z],[-w*.96,.10,z],[-w*.73,keel+.11,z],[0,keel,z],
      [w*.73,keel+.11,z],[w*.96,.10,z],[w,deck,z]];
  }
  function plate(a,b,c,d,tint){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    g.computeVertexNormals();batch.add(g,tint,0,0,0);g.dispose();
  }
  const rings=stations.map(section);
  hullStrips(batch,rings,[...[0,1,2,3,4,5].map(i=>[i,i+1,i===0||i===5?0x5f686b:0x2f3637]),[6,0,0x5a6264]]);
  const rear=rings.at(-1);
  for(let k=0;k<3;k++)plate(rear[k],rear[k+1],rear[5-k],rear[6-k],0x4c5456);
}
function hullNumber(id) {
  const c=document.createElement('canvas');c.width=256;c.height=64;
  const ctx=c.getContext('2d');ctx.fillStyle='#d9dcd6';ctx.font='bold 46px monospace';
  ctx.textAlign='center';ctx.fillText(id==='bay-rhib'?'BAY  04':'KEY  07',128,50);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
}
function buildBoat(scene,Batch,material,id) {
  const root=new THREE.Group();scene.add(root);root.visible=false;
  const fittings=new Batch(),rubber=new Batch(), box=new THREE.BoxGeometry(),round=new THREE.SphereGeometry(1,14,10);
  const tube=new THREE.CylinderGeometry(1,1,1,14),ring=new THREE.TorusGeometry(1,.09,7,20);
  const geometry=collarGeometry();
  const collar=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.80,side:THREE.DoubleSide}));
  root.add(collar);Object.assign(collar.userData,{impactSurface:'solid',target:id});
  hull(fittings);
  function block(t,x,y,z,w,h,d,tilt=0){fittings.add(box,t,x,y,z,w,h,d,tilt);}
  // Grey non-slip deck with recessed drains, a bow locker and a tow eye.
  block(deckGrey,0,.449,.54,1.42,.025,2.97);
  for(const x of [-.57,.57])block(0x353c3d,x,.464,.53,.036,.008,2.82);
  for(let z=-.6;z<2.0;z+=.42)block(0x3f4647,0,.463,z,1.30,.006,.02);
  block(haze,0,.54,-1.66,.86,.17,.62);block(0x5a6366,0,.632,-1.66,.74,.02,.5);
  block(black,0,.646,-1.48,.14,.012,.04);block(black,0,.646,-1.84,.14,.012,.04);
  fittings.add(ring,steel,0,.70,-2.18,.07,.07,.07,Math.PI/2);
  fittings.beam(steel,[0,.62,-2.08],[0,.70,-2.15],.03);
  // Collar grab lines and rope loops along both tubes.
  for(const side of [-1,1]){
    for(const z of [-1.40,-.66,.18,.98,1.69]){
      const x=side*(Math.abs(z+1.4)<.01?.80:.88);
      fittings.beam(0x2a3031,[x,.63,z-.18],[x,.69,z-.13],.022);
      fittings.beam(0x22282a,[x,.69,z-.13],[x,.69,z+.13],.022);
      fittings.beam(0x2a3031,[x,.69,z+.13],[x,.63,z+.18],.022);
    }
    // Navigation lights on the collar shoulders.
    fittings.add(round,side<0?0x8f3328:0x3f8a5c,side*.58,.70,-1.9,.05,.034,.06);
  }
  // Angular console with a raked windscreen, multifunction display and throttle box.
  const consoleZ=-1.02;
  block(haze,0,.75,consoleZ,.74,.62,.46);
  block(0x5f686b,0,1.075,consoleZ-.04,.78,.05,.56,-.16);
  for(const side of [-1,1])block(haze,side*.36,.86,consoleZ-.02,.05,.40,.48,0,0,side*.08);
  block(black,0,1.112,consoleZ+.06,.58,.03,.27,-.18);
  block(0x2b4a52,-.07,1.13,consoleZ+.065,.30,.006,.17,-.18);
  block(0x3d5f5a,.20,1.13,consoleZ+.09,.10,.006,.08,-.18);
  block(black,.27,1.0,consoleZ+.26,.14,.12,.12);
  fittings.beam(steel,[.27,1.06,consoleZ+.30],[.27,1.15,consoleZ+.36],.016);
  const {y:wheelY,z:wheelZ,radius,tilt}=helmWheel;
  fittings.beam(black,[0,1.04,-.82],[0,wheelY,wheelZ],.05);
  fittings.add(ring,black,0,wheelY,wheelZ,radius,radius,radius,tilt);
  for(const angle of [Math.PI/6,5*Math.PI/6,-Math.PI/2]){
    const up=radius*Math.sin(angle);
    fittings.beam(steel,[0,wheelY,wheelZ],
      [radius*Math.cos(angle),wheelY+up*Math.cos(tilt),wheelZ+up*Math.sin(tilt)],.014);
  }
  // Windscreen frame.
  for(const x of [-.34,.34])fittings.beam(black,[x,1.10,consoleZ-.18],[x,1.46,consoleZ-.11],.03);
  fittings.beam(black,[-.34,1.46,consoleZ-.11],[.34,1.46,consoleZ-.11],.03);
  const screen=new THREE.Mesh(new THREE.BoxGeometry(.64,.34,.018),new THREE.MeshStandardMaterial({
    color:0x6f8c90,transparent:true,opacity:.42,roughness:.15,metalness:.3,depthWrite:false}));
  screen.position.set(0,1.285,consoleZ-.145);screen.rotation.x=.19;root.add(screen);
  screen.userData.impactSurface='solid';screen.userData.target=id;
  // Radar arch rising from the console: radome, searchlight, blue light bar, whip aerials.
  const archZ=consoleZ+.06;
  for(const side of [-1,1]){
    fittings.beam(haze,[side*.40,1.05,archZ+.16],[side*.37,1.98,archZ+.02],.055,.09);
    fittings.beam(haze,[side*.40,1.05,archZ-.16],[side*.37,1.98,archZ+.02],.05,.07);
  }
  block(haze,0,2.0,archZ+.02,.86,.06,.40);
  block(black,0,1.965,archZ+.02,.82,.012,.36);
  fittings.add(tube,0xd5d8d2,0,2.10,archZ-.02,.21,.14,.21);
  fittings.add(round,0xd5d8d2,0,2.17,archZ-.02,.21,.05,.21);
  fittings.add(tube,black,.30,2.09,archZ-.10,.07,.11,.07,Math.PI/2);
  fittings.add(tube,0xe6e2c8,.30,2.09,archZ-.16,.058,.012,.058,Math.PI/2);
  for(const side of [-1,1]){
    fittings.beam(black,[side*.36,2.03,archZ+.16],[side*.40,3.05,archZ+.24],.012);
    fittings.add(tube,black,side*.36,2.05,archZ+.16,.02,.04,.02);
  }
  block(black,-.26,2.06,archZ+.12,.22,.05,.07);
  // Tandem jockey seats with grab bars for the helm and the crew.
  block(black,0,.70,-.37,.20,.43,.22);
  rubber.add(round,0x2f3536,0,helmCushion.top-.099,helmCushion.z,.24,.099,.27);
  rubber.add(round,0x2f3536,0,1.065,-.12,.20,.16,.06,-.12);
  fittings.beam(steel,[-.22,1.18,-.10],[.22,1.18,-.10],.022);
  for(const x of [-.22,.22])fittings.beam(steel,[x,1.18,-.10],[x,1.05,-.06],.022);
  block(black,0,.66,.36,.20,.36,.22);
  rubber.add(round,0x2f3536,0,.90,.34,.23,.09,.25);
  fittings.beam(steel,[-.20,1.06,.08],[.20,1.06,.08],.022);
  for(const x of [-.20,.20])fittings.beam(steel,[x,1.06,.08],[x,.88,.12],.022);
  // Stowage: ammunition cans, a life-raft canister and fuel cans.
  for(const side of [-1,1]){
    for(const z of [.05,.38])block(olive,side*.58,.54,z,.20,.16,.30);
    for(const z of [.05,.38])block(0x2f3529,side*.58,.625,z,.21,.012,.31);
    fittings.beam(steel,[side*.66,.74,.70],[side*.66,.74,1.70],.022);
    for(const z of [.70,1.70])fittings.beam(steel,[side*.66,.74,z],[side*.66,.62,z],.022);
  }
  fittings.add(tube,0xd9d6c8,-.48,.62,1.62,.15,.36,.15,0,0,Math.PI/2);
  for(const x of [-.66,-.30])fittings.add(tube,0x3a3f3a,x,.62,1.62,.155,.025,.155,0,0,Math.PI/2);
  block(olive,.50,.61,1.62,.14,.30,.24);block(olive,.66,.61,1.62,.14,.30,.24);
  // Gun pedestal with a steel deck ring and spent-brass bin.
  fittings.add(tube,0x50595b,0,.47,1.12,.36,.03,.36);
  fittings.add(tube,haze,0,.53,1.12,.20,.10,.20);
  fittings.add(tube,black,0,1.055,1.12,.08,1.16,.08);
  block(olive,.24,.63,1.10,.16,.12,.22);
  // Twin black outboards on a transom bracket.
  block(0x2a3132,0,.34,2.24,.86,.30,.24);
  for(const side of [-1,1]){
    const x=side*.30;
    rubber.add(round,0x1f2526,x,.60,2.44,.19,.34,.24);
    rubber.add(round,0x2d3435,x,.75,2.45,.185,.20,.235);
    block(0x8e9493,x+side*.18,.66,2.45,.012,.04,.22);
    block(0x2a3132,x,.11,2.47,.12,.58,.15,-.15);block(black,x,-.18,2.52,.26,.035,.22);
  }
  // Stern arch with the anchor light and a second whip.
  for(const side of [-1,1]){
    fittings.beam(haze,[side*.55,.47,1.86],[side*.52,1.42,2.02],.045);
    fittings.beam(haze,[side*.52,1.42,2.02],[side*.40,1.56,2.04],.045);
  }
  fittings.beam(haze,[-.40,1.56,2.04],[.40,1.56,2.04],.045);
  fittings.beam(black,[.34,1.56,2.04],[.38,2.30,2.06],.014);
  fittings.add(round,0xece6cf,-.32,1.62,2.04,.042,.06,.042);
  const solid=fittings.mesh(root,material),soft=rubber.mesh(root,material);
  Object.assign(solid.userData,{impactSurface:'metal',target:id});Object.assign(soft.userData,{impactSurface:'solid',target:id});
  const decal=hullNumber(id);
  for(const sign of [-1,1]){
    const label=new THREE.Mesh(new THREE.PlaneGeometry(.65,.162),decal);
    label.rotation.y=sign*Math.PI/2;label.position.set(sign*1.084,.462,.13);root.add(label);
  }
  box.dispose();round.dispose();tube.dispose();ring.dispose();
  const charred=new THREE.MeshStandardMaterial({vertexColors:true,color:0x55514e,roughness:.96,side:THREE.DoubleSide});
  const shell=[solid,soft,collar],finishes=shell.map(mesh=>mesh.material);
  let wrecked=false;
  function setWrecked(next) {
    if(next===wrecked)return;
    wrecked=next;shell.forEach((mesh,i)=>{mesh.material=next ? charred : finishes[i];});
    screen.visible=!next;decal.visible=!next;
  }
  return {root,setWrecked};
}

export function patrolBoatView(scene,Batch,material) {
  const views=patrolFleet().map(site=>({
    id:site.id,...buildBoat(scene,Batch,material,site.id),
    turret:turretView(scene,'boat',Batch,material),wake:wakeTrail(scene),
    foam:hullFoam(scene,{beam:.9,bow:-2.5,stern:2.2,top:10}),
  }));
  return (boats,dt,local)=>{
    for(const view of views){
      const boat=boats?.find(b=>b.id===view.id);
      view.root.visible=!!boat;
      view.foam(boat,dt,MAP.waterY);
      if(!boat) continue;
      view.setWrecked(boat.wrecked);
      const sink=sinkingHull(boat,3.55);
      view.root.position.set(boat.x,boat.y-sink.drop,boat.z);
      view.root.rotation.set(boat.pitch+sink.trim,-boat.yaw,boat.roll+sink.list,'YXZ');
      view.turret(boat);view.wake(boat,dt,local);
    }
  };
}
