import * as THREE from 'three';
import {barFront,barMenu,beachClubFixtures,beachClubFloor,beachTempo,clubDeck,clubPool,clubStage,danceFloor,pourTicks,glassTicks} from './beach-club.js';
import {skyDarkness} from './road-lighting.js';

// Club palette: limestone, white stucco, teak, brass and canvas.
const stone=[0xe9e0cf,0xe3d8c5,0xede5d6,0xdfd3bf],stucco=0xf4efe6,teak=0x9a6a45,brass=0xc9a35a,canvas=0xf6f1e7;
const hedge=[0x3f6b37,0x48773c,0x386230],bloom=[0xd8427e,0xe25a92,0xc93670];

function signTexture(lines,w,h,{bg='#f4efe6',ink='#b48a3c',frame=true}={}){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=Math.round(1024*h/w);
  const ctx=cv.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,cv.width,cv.height);
  if(frame){ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.strokeRect(14,14,cv.width-28,cv.height-28);}
  ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [text,size,at,font] of lines){
    let px=size;
    do ctx.font=(font??'600 {}px Georgia').replace('{}',px--);while(ctx.measureText(text).width>cv.width*.86 && px>10);
    ctx.fillText(text,cv.width/2,cv.height*at);
  }
  const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return map;
}

export function addBeachClub(scene,Batch){
  const root=new THREE.Group();root.name='Harbor Key Beach Club';scene.add(root);
  const fixed=new Batch(),lights=new Batch(),cube=new THREE.BoxGeometry(),tube=new THREE.CylinderGeometry(1,1,1,14);
  const cone=new THREE.CylinderGeometry(.82,1,1,10),orb=new THREE.SphereGeometry(1,10,8),y=clubDeck.y;
  // Glow surfaces are unlit and brighten after dusk; the disco pair cycles with the beat.
  const glowMat=new THREE.MeshBasicMaterial({vertexColors:true});
  const discoA=new THREE.MeshBasicMaterial({vertexColors:true}),discoB=new THREE.MeshBasicMaterial({vertexColors:true});
  const fireMat=new THREE.MeshBasicMaterial({vertexColors:true});
  const solidMat=new THREE.MeshLambertMaterial({vertexColors:true});
  const discoFloorA=new Batch(),discoFloorB=new Batch();
  // Fixtures are drawn into their own batches so a vehicle strike can knock each over.
  let paint=fixed,glow=lights,disco=null,flame=null,base=y;
  const rect=(color,x,h,z,w,height,d,rx=0,ry=0,rz=0)=>paint.add(cube,color,x,base+h,z,w,height,d,rx,ry,rz);
  const round=(color,x,h,z,r,height,geo=tube)=>paint.add(geo,color,x,base+h,z,r,height,r);
  const lit=(color,x,h,z,w,height,d,batch=glow)=>batch.add(cube,color,x,base+h,z,w,height,d);
  const bulb=(color,x,h,z,r,batch=glow)=>batch.add(orb,color,x,base+h,z,r,r,r);
  const q=new THREE.Quaternion(),e3=new THREE.Euler(),upY=new THREE.Vector3(0,1,0),dir=new THREE.Vector3();
  const rod=(color,a,b,r)=>{
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=dir.length();
    e3.setFromQuaternion(q.setFromUnitVectors(upY,dir.normalize()));
    paint.add(tube,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,e3.x,e3.y,e3.z);
  };
  const wrecks=[];
  function fixture(p,build){
    paint=new Batch();glow=new Batch();disco=new Batch();flame=new Batch();base=beachClubFloor(p.x,p.z)??y;
    const extras=[];build(extras);
    const pivot=new THREE.Group();pivot.position.set(p.x,base,p.z);root.add(pivot);
    for(const [batch,mat,shadow] of [[paint,solidMat,true],[glow,glowMat,false],[disco,discoA,false],[flame,fireMat,false]]){
      const mesh=batch.mesh(pivot,mat,shadow);
      if(!mesh)continue;
      mesh.position.set(-p.x,-base,-p.z);
      mesh.userData.impactSurface=p.fireSite?'wood':'solid';
    }
    root.updateMatrixWorld(true);
    for(const mesh of extras){root.add(mesh);pivot.attach(mesh);}
    wrecks.push({p,pivot,base,progress:0,canopy:p.bottom!=null});
    paint=fixed;glow=lights;base=y;
  }
  function sign(extras,map,x,h,z,w,height,angle){
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,height),new THREE.MeshBasicMaterial({map}));
    mesh.position.set(x,base+h,z);mesh.rotation.y=angle;extras.push(mesh);
  }

  // Limestone plinth, laid in 1 m pavers around the pool, dance floor and stage.
  const {x:cx,z:cz,w:cw,d:cd}=clubDeck,west=cx-cw/2,north=cz-cd/2;
  const inside=(x,z,r,pad=0)=>Math.abs(x-r.x)<r.w/2+pad && Math.abs(z-r.z)<r.d/2+pad;
  {
    const {x,z,w,d}=clubPool,px0=x-w/2,px1=x+w/2,pz0=z-d/2,pz1=z+d/2,east=cx+cw/2,south=cz+cd/2;
    for(const [x0,x1,z0,z1] of [[west,px0,north,south],[px1,east,north,south],[px0,px1,north,pz0],[px0,px1,pz1,south]])
      rect(0xcfc3ad,(x0+x1)/2,-.2,(z0+z1)/2,x1-x0,.37,z1-z0);
  }
  for(let i=0;i<Math.round(cw);i++)for(let j=0;j<Math.round(cd);j++){
    const x=west+(i+.5)*cw/Math.round(cw),z=north+(j+.5)*cd/Math.round(cd);
    if(inside(x,z,clubPool,.15) || inside(x,z,danceFloor) || inside(x,z,clubStage))continue;
    rect(stone[(i*7+j*3)%4],x,-.008,z,cw/Math.round(cw)-.02,.02,cd/Math.round(cd)-.02);
  }
  // Step lights along the seaward and promenade risers.
  for(let j=0;j<10;j++){
    const z=north+(j+.5)*cd/10;
    for(const x of [west-.005,cx+cw/2+.005])lit(0xfff1d0,x,-.1,z,.02,.04,.1);
  }
  // Pool shell, coping, treads, wall lights and the lit water.
  {
    const {x,z,w,d,depth}=clubPool,south=z-d/2;
    rect(0x9fd9dc,x,-depth-.02,z,w,.04,d);
    for(const s of [-1,1]){
      rect(0xb7e4e4,x+s*w/2,-depth/2,z,.04,depth,d);
      rect(0xb7e4e4,x,-depth/2,z+s*d/2,w,depth,.04);
      rect(0xf6f1e8,x+s*(w/2+.15),.012,z,.3,.03,d+.6);
      rect(0xf6f1e8,x,.012,z+s*(d/2+.15),w,.03,.3);
    }
    for(const [k,h] of [[0,-.2],[1,-.4]])rect(0xe7f3f0,x,h-.02,south+.35+k*.7,w,.04,.7);
    for(let i=0;i<5;i++){
      const along=x-w/2+(i+.5)*w/5;
      lit(0x8ff3ff,along,-.42,z+d/2-.01,.22,.07,.02);
    }
    for(const s of [-1,1])for(let i=0;i<4;i++)lit(0x8ff3ff,x+s*(w/2-.01),-.42,south+1.6+i*1.5,.02,.07,.22);
  }
  // Dance floor: dark joints with glass tiles that pulse in two alternating hues.
  {
    const {x,z,w,d}=danceFloor,cols=11,rows=5;
    rect(0x1d1f24,x,-.02,z,w,.04,d);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const tx=x-w/2+(i+.5)*w/cols,tz=z-d/2+(j+.5)*d/rows,shade=.55+.45*((i*5+j*3)%4)/3;
      const c=new THREE.Color(shade,shade,shade).getHex();
      ((i+j)%2?discoFloorB:discoFloorA).add(cube,c,tx,y+.004,tz,w/cols-.06,.012,d/rows-.06);
    }
  }
  // Teak stage, with a lit fascia and a single tread up from the dance floor.
  {
    const {x,z,w,d,rise}=clubStage;
    rect(0x6d4a32,x,rise/2-.02,z,w,rise,d);
    for(let i=0;i<Math.round(w/.2);i++)rect([0xa87652,0x9c6b48,0xb07d58][i%3],x-w/2+(i+.5)*w/Math.round(w/.2),rise-.008,z,w/Math.round(w/.2)-.012,.02,d);
    lit(0xffe2b0,x,rise-.05,z+d/2+.006,w-.1,.03,.01);
  }
  // Festoon bulbs swagged between the poles over the dance floor, and palm uplights.
  const poles=beachClubFixtures.filter(p=>p.kind==='lightPost');
  const strings=[[0,2],[1,3],[0,3],[1,2]].map(([a,b])=>[poles[a],poles[b]]);
  for(const [a,b] of strings){
    const sag=t=>3.55-.5*Math.sin(t*Math.PI);
    for(let i=0;i<16;i++){
      const s=i/16,t=(i+1)/16,lerp=(u,k)=>a[k]+(b[k]-a[k])*u;
      fixed.beam(0x2b2a28,[lerp(s,'x'),y+sag(s),lerp(s,'z')],[lerp(t,'x'),y+sag(t),lerp(t,'z')],.016);
      bulb(0xffc777,lerp(t,'x'),sag(t)-.12,lerp(t,'z'),.06);
    }
  }
  for(const p of beachClubFixtures)if(p.kind==='palm')lit(0xffe0a8,p.x+.45,.02,p.z,.16,.03,.16);

  for(const p of beachClubFixtures)fixture(p,extras=>{
    const {x,z,w,d,h}=p;
    switch(p.kind){
      case 'pylon':
        rect(stucco,x,h/2,z,w,h,d);
        rect(brass,x,h-.06,z,w+.04,.06,d+.04);
        lit(0xffd590,x-w/2-.006,h/2+.2,z,.01,h-1.3,.08);
        lit(0xffd590,x+w/2+.006,h/2+.2,z,.01,h-1.3,.08);
        break;
      case 'lintel':
        rect(stucco,x,(p.bottom+h)/2,z,w,h-p.bottom,d+.9);
        rect(brass,x,p.bottom+.02,z,w+.03,.04,d+.92);
        sign(extras,signTexture([['HARBOR KEY',200,.5]],2.6,.36,{frame:false}),x-w/2-.006,(p.bottom+h)/2,z,2.6,.36,-Math.PI/2);
        sign(extras,signTexture([['BEACH CLUB',170,.5]],2.6,.36,{frame:false}),x+w/2+.006,(p.bottom+h)/2,z,2.6,.36,Math.PI/2);
        break;
      case 'planter': {
        rect(stucco,x,.22,z,w,.44,d);
        const along=w>d,n=Math.round(Math.max(w,d)/.32);
        for(let i=0;i<n;i++){
          const t=(i+.5)/n-.5,hx=x+(along?t*w:0),hz=z+(along?0:t*d);
          paint.add(orb,hedge[i%3],hx,base+.55,hz,.2,.15,.2);
          if(i%3===1)paint.add(orb,bloom[i%3],hx+(along?.06:.12),base+.66,hz+(along?.12:.06),.09,.07,.09);
        }
        break;
      }
      case 'shelf': {
        rect(stucco,x,h/2,z,w,h,d);
        rect(brass,x,h-.04,z,w+.06,.08,d+.04);
        // Lit niches with bottles on the bar side.
        for(const sh of [1.2,1.68,2.16]){
          lit(0xffc77e,x+w/2+.004,sh+.17,z,.008,.36,d-.3);
          rect(0xd8cdb8,x+w/2+.08,sh,z,.18,.035,d-.3);
          for(let i=0;i<13;i++){
            const bz=z-d/2+.3+i*(d-.6)/12,c=[0x2f7d6e,0xd8a35a,0x8d3d3a,0xc9d6c9,0x3a3f54][(i+Math.round(sh*10))%5];
            round(c,x+w/2+.1,sh+.13,bz,.045,.2);round(c,x+w/2+.1,sh+.27,bz,.018,.08);
          }
        }
        if(z>-207)sign(extras,signTexture([['HARBOR KEY',170,.38],['B E A C H   C L U B',70,.74,'500 {}px Georgia']],3.6,.9),x-w/2-.006,2.05,z,3.6,.9,-Math.PI/2);
        else sign(extras,signTexture([['MARISOL’S',120,.5]],2.4,.42,{frame:false}),x+w/2+.006,2.58,z,2.4,.42,Math.PI/2);
        break;
      }
      case 'counter': case 'return': {
        const front=p.kind==='counter';
        rect(0x2b2724,x,.06,z,w-.04,.12,d-.04);
        rect(front?0xe9dcc4:stucco,x,.6,z,w,.96,d);
        rect(0xf7f3ec,x+(front?.05:0),1.105,z,w+.12,.05,d+.06);
        if(front){
          lit(0xffd9a0,x+w/2+.004,.56,z,.008,.78,d-.12);
          for(let i=1;i<4;i++)rect(0xb08f5c,x+w/2+.008,.56,z-d/2+i*d/4,.012,.8,.03);
          paint.beam(brass,[x+w/2+.2,base+.22,z-d/2+.1],[x+w/2+.2,base+.22,z+d/2-.1],.035);
        }
        break;
      }
      case 'stool':
        round(brass,x,.02,z,.2,.03);
        round(brass,x,.38,z,.03,.72);
        round(teak,x,.76,z,.19,.05);
        paint.add(tube,brass,x,base+.28,z,.15,.015,.15);
        break;
      case 'post':
        rect(x<45?teak:0xf2ece0,x,h/2,z,w,h,d);
        break;
      case 'lightPost':
        round(0x23252a,x,h/2,z,.045,h);
        round(brass,x,h+.04,z,.06,.08);
        break;
      case 'pergola': {
        for(const bx of [39.75,44.35])rect(0x7d5536,bx,3.1,z,.2,.22,d);
        const n=Math.round(d/.3);
        for(let i=0;i<n;i++)rect(teak,x,3.24,z-d/2+(i+.5)*d/n,w,.08,.07);
        // Bougainvillea over the beams and rattan pendants above the counter.
        for(let i=0;i<44;i++){
          const bz=z-d/2+.2+((i*.377)%1)*(d-.4),bx=i%2?44.35:39.75;
          paint.add(orb,bloom[i%3],bx+(i%3-1)*.1,base+3.3+(i%4)*.02,bz,.11,.07,.12);
          if(i%2)paint.add(orb,hedge[i%3],bx-(i%3-1)*.08,base+3.27,bz+.14,.12,.06,.12);
          // A few blooms trail down the front beam.
          if(i%4===1)paint.add(orb,bloom[(i+1)%3],bx+.1,base+2.9-(i%3)*.08,bz,.07,.12,.07);
        }
        for(const bz of [-204.6,-206.2,-207.9,-209.6]){
          paint.beam(0x2b2a28,[42.6,base+3.2,bz],[42.6,base+2.62,bz],.012);
          paint.add(orb,0xc49a62,42.6,base+2.5,bz,.2,.17,.2);
          bulb(0xffcf8a,42.6,2.43,bz,.1);
        }
        break;
      }
      case 'cabana': {
        rect(canvas,x,2.62,z,w,.1,d);
        for(const s of [-1,1]){
          rect(teak,x+s*(w/2-.03),2.6,z,.07,.16,d);
          rect(teak,x,2.6,z+s*(d/2-.03),w,.16,.07);
          // Scalloped valance on the open sides.
          for(let i=0;i<9;i++)rect(canvas,x-w/2+(i+.5)*w/9,2.44,z+s*(d/2+.005),w/9-.04,.2-.06*(i%2),.015);
        }
        // Tied-back drapes at each corner.
        for(const sx of [-1,1])for(const sz of [-1,1]){
          const dx=x+sx*(w/2-.22),dz=z+sz*(d/2-.12);
          paint.add(cone,0xfbf8f1,dx,base+1.9,dz,.11,1.3,.035);
          paint.add(cone,0xfbf8f1,dx,base+.62,dz,.13,1.24,.04,Math.PI);
          rect(brass,dx,1.25,dz,.08,.03,.06);
        }
        break;
      }
      case 'daybed': {
        rect(teak,x,.12,z,w,.24,d);
        rect(0xfbf9f4,x+.05,.33,z,w-.12,.18,d-.1);
        rect(0xf1ebde,x-w/2+.2,.6,z,.2,.55,d-.1,0,0,-.35);
        for(const [k,c] of [[-1,0x2a9a9a],[1,0xe0866b]])for(const dz of [-.45,.45])
          rect(k<0?c:0xf6f1e7,x-w/2+.42+(k>0?.12:0),.52,z+dz+k*.08,.14,.3,.42,0,0,-.4);
        rect(0x2a9a9a,x+.55,.43,z,.5,.02,d-.14);
        // Ice bucket with a bottle on the foot tray.
        round(0xd8dde0,x+w/2-.14,.52,z+.5,.1,.18);
        round(0x1f3b2c,x+w/2-.14,.66,z+.5,.035,.24);
        break;
      }
      case 'sofa': {
        const back=Math.sign(z-(-216));
        rect(teak,x,.08,z,w,.16,d);
        rect(0xf7f4ee,x,.3,z-back*.05,w-.1,.28,d-.15);
        rect(0xf7f4ee,x,.58,z+back*(d/2-.1),w,.42,.2);
        for(const s of [-1,1])rect(0xf7f4ee,x+s*(w/2-.08),.5,z,.16,.24,d);
        for(let i=0;i<3;i++)rect([0x2a9a9a,0xe0866b,0xd9b26a][i],x-w/3+i*w/3,.55,z+back*(d/2-.28),.38,.3,.1,back*.25,0,0);
        break;
      }
      case 'table':
        round(p.fireBowl?0xbdb3a3:teak,x,.2,z,w/2,.4);
        if(p.fireBowl){
          round(0x2d2b2a,x,.42,z,w/2-.12,.04);
          for(let i=0;i<5;i++)flame.add(cone,[0xffa23a,0xff7a1c,0xffc45a][i%3],x+.18*Math.cos(i*1.26),base+.52,z+.18*Math.sin(i*1.26),.06,.18+.06*(i%2),.06);
        }else{
          round(0xd8dde0,x,.5,z,.09,.16);round(0x1f3b2c,x,.62,z,.03,.22);
        }
        break;
      case 'booth':
        rect(0x15161a,x,h/2,z,w,h,d);
        lit(0xffffff,x,.55,z+d/2+.004,w-.14,.06,.008,disco);
        lit(0xffffff,x,.82,z+d/2+.004,w-.14,.025,.008,disco);
        rect(0x2a2b30,x,h+.02,z,w-.1,.04,d-.1);
        for(const dx of [-.62,.62]){round(0x3a3c40,x+dx,h+.06,z,.17,.03);round(0x9aa0a6,x+dx,h+.08,z,.06,.012);}
        for(let i=0;i<6;i++)rect(0x8ac6c0,x-.2+i*.08,h+.06,z+(i%2)*.06,.03,.025,.14);
        break;
      case 'speaker':
        for(let i=0;i<5;i++){
          const sh=.3+i*.34;
          rect(0x1b1c1f,x,sh,z+i*i*.008,w,.3,d,(4-i)*-.03);
          rect(0x0f1012,x,sh,z+d/2+.006+i*i*.008,w-.08,.22,.01);
        }
        rect(0x1b1c1f,x,.07,z,w+.04,.14,d+.04);
        break;
      case 'portalPost':
        rect(0x16171b,x,h/2,z,w,h,d);
        lit(0xffffff,x,h/2,z+d/2+.006,.1,h-.2,.01,disco);
        break;
      case 'portal': {
        rect(0x16171b,x,(p.bottom+h)/2,z,w,h-p.bottom,d);
        lit(0xffffff,x,(p.bottom+h)/2,z+d/2+.006,w-.3,.1,.01,disco);
        // A sun ring hangs from the header behind the decks.
        for(const [r,n] of [[1.25,28],[.82,20]])for(let i=0;i<n;i++){
          const a=i/n*Math.PI*2;
          disco.add(cube,r>1?0xffffff:0xc8c8c8,x+r*Math.cos(a),base+2.5+r*Math.sin(a),z+.02,.2,.07,.05,0,0,a+Math.PI/2);
        }
        paint.beam(0x2b2a28,[x-.9,base+p.bottom,z],[x-.9,base+3.6,z],.015);
        paint.beam(0x2b2a28,[x+.9,base+p.bottom,z],[x+.9,base+3.6,z],.015);
        break;
      }
      case 'palm': {
        // A gently curved, ringed trunk with a crown of arching fronds.
        const lean=p.lean,segments=12;
        let px=x,py=base,pz=z;
        const at=t=>[x+lean*h*t*t*1.4,base+h*t,z+lean*.4*h*t*t];
        for(let i=0;i<segments;i++){
          const [ax,ay,az]=at(i/segments),[bx,by,bz]=at((i+1)/segments),r=.2-.07*i/segments;
          rod(i%2?0x8a7458:0x9a8466,[ax,ay,az],[bx,by,bz],r);
          paint.add(tube,0x6f5d45,bx,by-.01,bz,r+.012,.035,r+.012);
          [px,py,pz]=[bx,by,bz];
        }
        paint.add(orb,0x6b5a3e,px,py,pz,.26,.22,.26);
        for(let f=0;f<11;f++){
          const yaw=f/11*Math.PI*2+lean*3,droop=.15+(f%3)*.12;
          let fx=px,fy=py,fz=pz;
          for(let s=0;s<6;s++){
            const t=(s+1)/6,len=.42,pitch=droop+t*t*1.1;
            const nx=fx+Math.cos(yaw)*Math.cos(pitch)*len,ny=fy+.25*len-Math.sin(pitch)*len*.9,nz=fz+Math.sin(yaw)*Math.cos(pitch)*len;
            paint.beam(s<1?0x5d7a35:[0x3f7a34,0x4c8a3a,0x356b2d][f%3],[fx,fy,fz],[nx,ny,nz],.06+.4*Math.sin(t*Math.PI)*(1-t*.3),.025);
            [fx,fy,fz]=[nx,ny,nz];
          }
        }
        for(let i=0;i<4;i++)paint.add(orb,0x5a4524,px+.14*Math.cos(i*1.6),py-.2,pz+.14*Math.sin(i*1.6),.08,.09,.08);
        break;
      }
    }
  });
  fixed.mesh(root,solidMat).userData.impactSurface='solid';
  lights.mesh(root,glowMat,false);
  for(const [batch,mat] of [[discoFloorA,discoA],[discoFloorB,discoB]])batch.mesh(root,mat,false);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(clubPool.w,clubPool.d).rotateX(-Math.PI/2),
    new THREE.MeshLambertMaterial({color:0x3fbfd2,emissive:0x12a6c2,emissiveIntensity:.1,transparent:true,opacity:.72,depthWrite:false}));
  water.position.set(clubPool.x,y-.12,clubPool.z);water.renderOrder=1;root.add(water);
  const cups=barMenu.map(d=>{
    const parts=new Batch();
    parts.add(tube,0xffedd1,0,.02,0,.074,.04,.074);
    parts.add(tube,d.color,0,.115,0,.072,.18,.072);
    parts.add(tube,0xffebcc,0,.210,0,.076,.012,.076);
    parts.add(tube,0xeaddc3,.024,.24,.008,.009,.12,.009,.11);
    parts.add(orb,0x84a354,-.054,.217,.018,.044,.042,.012);
    const mesh=parts.mesh(root,new THREE.MeshLambertMaterial({vertexColors:true}),false);
    mesh.position.set(barFront-.15,y+1.13,d.z);mesh.visible=false;return mesh;
  });
  cube.dispose();tube.dispose();cone.dispose();orb.dispose();
  let first=true;
  const hue=new THREE.Color();
  return (local,remotes,tick,doors)=>{
    // A struck fixture topples away from the vehicle and skids; a roof that
    // lost its supports drops onto the deck and slumps. Late joiners see it down.
    for(const w of wrecks){
      const heading=doors?.beachWood?.[w.p.woodId];
      const next=heading==null?0:first?1:Math.min(1,w.progress+1/30*2.4);
      if(next===w.progress)continue;
      w.progress=next;
      const yaw=(heading??0)/1000,e=next*next,{p,pivot}=w;
      if(w.canopy){
        pivot.position.set(p.x+Math.sin(yaw)*.5*e,w.base-(p.bottom-.35)*e,p.z+Math.cos(yaw)*.5*e);
        pivot.rotation.set(Math.cos(yaw)*.28*e,0,-Math.sin(yaw)*.28*e);
      }else{
        const angle=(p.h>.8?1.48:1.05)*e,skid=(p.h>.8?1.1:1.6)*next;
        pivot.position.set(p.x+Math.sin(yaw)*skid,w.base,p.z+Math.cos(yaw)*skid);
        pivot.rotation.set(Math.cos(yaw)*angle,(next-e)*.9,-Math.sin(yaw)*angle);
      }
    }
    first=false;
    const dark=skyDarkness.value,beat=tick/30*beachTempo/60;
    glowMat.color.setScalar(.6+1.1*dark);
    const pulse=.75+.25*Math.max(0,Math.cos(beat*Math.PI*2)),level=(.45+1.05*dark)*pulse;
    discoA.color.copy(hue.setHSL((beat/16)%1,1,.5)).multiplyScalar(level);
    discoB.color.copy(hue.setHSL((beat/16+.5)%1,1,.5)).multiplyScalar(level);
    fireMat.color.setScalar(1+.25*Math.sin(tick*.7)+.15*Math.sin(tick*1.9));
    water.material.emissiveIntensity=.1+.9*dark;
    for(const [i,d] of barMenu.entries())cups[i].visible=[local,...remotes].some(p=>p.beachOrder?.drink===d.id &&
      tick-p.beachOrder.tick>=pourTicks && tick-p.beachOrder.tick<glassTicks);
  };
}
