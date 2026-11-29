import * as THREE from 'three';
import {streetLamps,lampDown} from './street-lamps.js';
import {skyDarkness} from './road-lighting.js';

// After dark each upright lamp throws a warm pool on the road and pavement and its head gets a halo.
// Pools are additive decals (no real lights), so the cost is one instanced draw and one sprite draw.
function glowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.35,'rgba(255,255,255,.55)');grad.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
export const lampPools=p=>[
  {x:p.x-p.side*2.3,y:.72,z:p.z,w:8.5,d:7.5},
  {x:p.x+p.side*.55,y:.83,z:p.z,w:2.6,d:5.4},
];

export function streetLampView(scene,Batch){
  const box=new THREE.BoxGeometry(),metal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64});
  const bulb=new THREE.MeshBasicMaterial({color:0xffefcc});
  const glow=glowTexture(),warm=0xffcf86;
  const poolMaterial=new THREE.MeshBasicMaterial({map:glow,color:warm,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2});
  const pools=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),poolMaterial,streetLamps.length*2);
  pools.name='Street lamp pools';pools.visible=false;pools.renderOrder=2;scene.add(pools);
  const haloMaterial=new THREE.SpriteMaterial({map:glow,color:warm,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
  const node=new THREE.Object3D(),hidden=new THREE.Matrix4().makeScale(0,0,0);
  const placePools=(i,p,on)=>lampPools(p).forEach((pool,k)=>{
    if(on){node.position.set(pool.x,pool.y,pool.z);node.scale.set(pool.w,1,pool.d);node.updateMatrix();}
    pools.setMatrixAt(i*2+k,on?node.matrix:hidden);
  });
  const lights=streetLamps.map((p,i)=>{
    const batch=new Batch(),group=new THREE.Group(),side=p.side;
    batch.add(box,0x596466,0,.14,0,.33,.28,.33);
    batch.add(box,0x657477,0,2.26,0,.15,4.34,.15);
    batch.add(box,0x586a6b,-side*.31,4.37,0,.73,.105,.12);
    batch.add(box,0x38484b,-side*.70,4.33,0,.51,.13,.31);
    batch.mesh(group,metal);
    const lens=new THREE.Mesh(box,bulb);lens.position.set(-side*.70,4.25,0);lens.scale.set(.44,.035,.24);
    const halo=new THREE.Sprite(haloMaterial);halo.position.set(-side*.70,4.1,0);halo.scale.setScalar(1.7);halo.visible=false;
    group.add(lens,halo);group.position.set(p.x,.81,p.z);scene.add(group);
    placePools(i,p,true);
    return {p,i,group,lens,halo,down:false};
  });
  let initialized=false;
  return (state,dt)=>{
    const dark=skyDarkness.value,lit=dark>.05;
    poolMaterial.opacity=.27*dark;haloMaterial.opacity=.75*dark;pools.visible=lit;
    for(const light of lights){
      const {p,group,lens,halo}=light,down=lampDown(state,p),angle=down?1.52:0;
      group.rotation.x=initialized?THREE.MathUtils.damp(group.rotation.x,angle,8,dt):angle;
      lens.visible=!down;halo.visible=lit && !down;
      if(down!==light.down){light.down=down;placePools(light.i,p,!down);pools.instanceMatrix.needsUpdate=true;}
    }
    if(state)initialized=true;
  };
}
