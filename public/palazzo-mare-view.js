import * as THREE from 'three';
import {mareUpper,mareParts,mareFurniture,mareGuards,mareRoof} from './palazzo-mare.js';

const stone=0xd6c3a0,ivory=0xf1e5ca,walnut=0x80543d,teak=0xad805c,bronze=0x675240;
const brass=0xbd955d,green=0x466e66,blue=0x50657b,linen=0xdfcfb3;
// The reimagined villa: warm stucco walls, arched windows with louvred
// shutters, iron Juliet balconies and a terracotta hip roof.
const stucco=0xf2c9a1,shutter=0x5f8571,shutterSlat=0x4b6d5d,iron=0x2c2b28,keystone=0xece0c4;
function archHead(){
  const s=new THREE.Shape();
  s.moveTo(.5,0);s.lineTo(.5,.62);s.lineTo(-.5,.62);s.lineTo(-.5,0);s.absarc(0,0,.5,Math.PI,0,true);
  const g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:8});
  g.translate(0,0,-.5);return g;
}
export function furnishPalazzo({collection,scene,box,masonry,cyl,beam,leaf,pane,glowCyl=cyl,add,sill=(p,draw)=>draw()}){
  const arch=add && archHead();
  for(const p of mareParts){
    const {x,z,w,d,bottom,h,kind}=p;
    const mid=(h+bottom)/2,height=h-bottom,across=w>d;
    if(kind==='glass'){
      pane(x,mid,z,Math.max(w,d),height,across);
      box(bronze,x,mid,z,across?.045:.091,height,across?.091:.045);
      box(brass,x,bottom+.04,z,w+.025,.08,d+.025);
      if(p.window && arch)villaWindow(p);
    }else if(kind==='slab'){
      masonry(ivory,x,mid,z,w,height,d);
      box(0xcbbaa0,x,h-.033,z,w+.016,.045,d+.016);
    }else if(kind==='plaster'){
      box(0xc8b497,x,mid,z,w,height,d);
      for(const elevation of [bottom+.10,h-.10])box(ivory,x,elevation,z,w+.04,.17,d+.04);
    }else if(kind==='jamb' || kind==='lintel'){
      box(kind==='jamb'?walnut:stone,x,mid,z,w,height,d);
      if(kind==='lintel')box(brass,x,bottom+.04,z,w+.02,.07,d+.02);
    }else if(kind==='sill'){
      sill(p,()=>{masonry(ivory,x,mid,z,w,height,d);box(teak,x,h-.026,z,w+.06,.056,d+.06);});
    }else{
      masonry(stucco,x,mid,z,w,height,d);
    }
  }
  // Each window opening gets an arched stucco head with a keystone. Upper
  // windows add open louvred shutters and a wrought-iron Juliet rail.
  function villaWindow(p){
    const {alongX,side}=p,span=alongX?p.w:p.d,top=p.h,height=p.h-p.bottom;
    const rise=Math.min(span,1.3),out=side*.15;
    const at=(u,n,y,c,sx,sy,sz)=>box(c,p.x+(alongX?u:n),y,p.z+(alongX?n:u),alongX?sx:sz,sy,alongX?sz:sx);
    add(arch,stucco,p.x,top-.62*rise,p.z,span,rise,.27,0,alongX?0:Math.PI/2,0);
    at(0,out*.4,top-.5*rise+.02,keystone,.24,.36,.33);
    if(p.bottom<1)return;
    const leaf=Math.min(span/2,.82);
    for(const s of [-1,1]){
      const u=s*(span/2+leaf/2+.03);
      at(u,out,p.bottom+height/2,shutter,leaf,height-.12,.05);
      for(let k=0;k<9;k++)at(u,out+side*.03,p.bottom+.25+k*(height-.5)/8,shutterSlat,leaf-.1,.035,.03);
      at(u+s*(leaf/2-.03),out+side*.03,p.bottom+height/2,shutterSlat,.05,height-.12,.03);
    }
    const rail=out+side*.2,y=p.bottom+.95;
    at(0,rail,y,iron,span+.12,.045,.045);at(0,rail,p.bottom+.1,iron,span+.12,.04,.08);
    for(let u=-span/2;u<=span/2+.01;u+=span/8)at(u,rail,p.bottom+.52,iron,.022,.86,.022);
    for(const s of [-1,1])at(s*(span/2+.04),out+side*.1,p.bottom+.08,iron,.03,.03,.2);
  }
  if(add)hipRoof(scene,box,masonry,beam);
  finishUpperFloors(scene);
  collection.picture('mare',35.4,2.03,-444.985,2.95,1.93,1,collection.compass);
  collection.brassMobile('mare',33.4,3.86,-443.12,3.3);
  collection.picture('mare',28.34,5.82,-448.35,1.76,1.04,1,collection.botanical,Math.PI/2);
  collection.picture('mare',18.37,9.40,-443.0,1.28,.88,1,collection.harbor,Math.PI/2);
  for(const g of mareGuards){
    const across=g.w>g.d,span=Math.max(g.w,g.d),n=Math.ceil(span/.83);
    box(walnut,g.x,g.h,g.z,g.w+.035,.083,g.d+.035);
    box(brass,g.x,g.bottom+.31,g.z,g.w,.032,g.d);
    for(let i=0;i<=n;i++){
      const u=span*(i/n-.5);
      box(bronze,g.x+(across?u:0),g.bottom+.47,g.z+(across?0:u),.043,.94,.043);
    }
  }
  collection.carpet('mare',13.35,.07,-443.87,4.45,3.92,0x587d76,0xd5b88e);
  collection.carpet('mare',33.4,.07,-443.12,4.5,3.45,0xaa8470,0xe2ca9b);
  collection.carpet('mare',19.65,4.1,-441.62,5.35,3.69,0xb39275,0xe1c99c);
  collection.carpet('mare',27.05,7.9,-447.75,4.8,4.35,0x9c887b,0xe7d0ac);
  function lamp(x,y,z){
    cyl(brass,x,y+.043,z,.30,.086);cyl(bronze,x,y+.29,z,.06,.52);
    glowCyl(0xf2d4a0,x,y+.54,z,.40,.32);cyl(brass,x,y+.714,z,.09,.036);
  }
  for(const p of mareFurniture){
    if(p.kind==='console' && p.bottom<1)collection.objets('mare',p,'turntable');
    if(p.kind==='island')collection.objets('mare',p,'orchid');
    if(p.kind==='desk')collection.objets('mare',p,'editions');
    if(collection.furnish(p,'mare'))continue;
    if(p.kind==='console' || p.kind==='desk')collection.tabletop('mare',p);
    const {x,z,w,d,bottom:y,kind}=p,H=p.h-y;
    const b=(c,dx,dy,dz,width,height,depth)=>box(c,x+dx,y+dy,z+dz,width,height,depth);
    const legs=(height,width=.075)=>{
      for(const a of [-1,1])for(const s of [-1,1])b(walnut,a*(w/2-.09),height/2,s*(d/2-.09),width,height,width);
    };
    if(kind==='desk'){
      legs(H-.06);
      b(teak,0,H-.04,0,w,.08,d);
      b(green,.10,H+.017,.02,.86,.03,.5);
      b(ivory,.08,H+.044,0,.35,.022,.27);lamp(x-w*.35,y+H,z);
    }else if(kind==='library'){
      b(walnut,-w*.45,H/2,0,.06,H,d);
      for(const s of [-1,1])b(teak,0,H/2,s*(d/2-.04),w,H,.08);
      for(let row=0;row<5;row++){
        const yy=.13+row*.46;b(teak,0,yy,0,w,.06,d);
        for(let j=0;j<14;j++){
          const hz=.25+(row*3+j*7)%5*.032;
          if((j+row)%6===0)continue;
          b([green,blue,0x9a6e50,0xba9e72][(row+j)%4],.03,yy+.03+hz/2,-d/2+.20+j*.23,w*.72,hz,.17);
        }
      }
    }else{
      b(walnut,0,H/2,0,w-.08,H-.075,d-.08);
      b(kind==='kitchen'?ivory:teak,0,H-.025,0,w,.07,d);
      const n=Math.max(1,Math.round(w/.85)),cw=(w-.10)/n;
      for(let i=0;i<n;i++){
        const u=-w/2+.05+cw*(i+.5);
        b(kind==='wardrobe'?linen:teak,u,H*.49,.51*d,cw-.035,H-.14,.045);
        b(brass,u+.19*cw,H*.62,.51*d+.04,Math.min(.20,cw*.23),.035,.042);
      }
      if(kind==='console' && w>d){lamp(x-w*.31,y+H,z);b(blue,.27,H+.04,0,.48,.08,.30);}
      if(kind==='kitchen'){
        b(bronze,-.9,H+.018,0,.95,.034,.57);b(0x8d9590,-.9,H+.037,0,.77,.017,.42);
        b(brass,-.9,H+.22,-.30,.05,.44,.05);b(brass,-.9,H+.42,-.19,.05,.05,.24);
        b(0x3f4542,1.54,H+.021,0,.93,.042,.64);
        for(const s of [-1,1])for(const a of [-1,1])cyl(0x69716a,x+1.54+s*.22,y+H+.05,z+a*.15,.23,.015);
      }
    }
  }
  // Recessed plaster medallions, linen pendants and brass entry lanterns.
  for(const [x,y,z] of [[15,.07,-442.1],[19.7,4.1,-442.1],[32.55,4.1,-447.8],[23.1,7.9,-445.55]]){
    const ceiling=(y<1?4.1:y<5?7.9:10.9)-.24;
    cyl(ivory,x,ceiling-.025,z,.68,.05);cyl(brass,x,ceiling-.16,z,.045,.28);
    cyl(0xf3dcaf,x,ceiling-.36,z,.60,.19);cyl(brass,x,ceiling-.47,z,.57,.035);
  }
  function lantern(x,y,z){
    box(bronze,x,y,z,.20,.43,.20);box(0xffdfa4,x,y,z,.23,.30,.23);
    box(brass,x,y+.23,z,.25,.055,.25);
  }
  for(const x of [13.84,16.96,26.64,29.76])lantern(x,2.10,-436.80);
  for(const z of [-442.58,-439.42])lantern(39.70,2.10,z);
  // Paved approach joins the east sidewalk to the entrance.
  masonry(0xd7cbb4,42.06,.026,-441,5.16,.052,3.42);
  for(const z of [-442.59,-439.41])box(0xb29873,42.06,.055,z,5.16,.012,.065);
}


// A clay barrel-tile hip roof over the penthouse, with fascia and ridge caps.
function hipRoof(scene,box,masonry,beam){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');
  for(let i=0;i<128;i++){
    const t=Math.sin((i%32)/32*Math.PI);
    c.fillStyle=`rgb(${Math.round(128+60*t)},${Math.round(62+34*t)},${Math.round(42+24*t)})`;c.fillRect(i,0,1,128);
  }
  for(let row=0;row<4;row++){
    c.fillStyle='rgba(60,28,18,.45)';c.fillRect(0,row*32+28,128,4);
    for(let col=0;col<4;col++){c.fillStyle=`rgba(255,220,180,${.05+.05*((row*3+col)%3)})`;c.fillRect(col*32+4,row*32+2,24,24);}
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const {x,z,w,d,bottom,pitch}=mareRoof,y=.80+bottom+.05;
  const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,half=d/2,rise=half*Math.tan(pitch),ridge=y+rise;
  const a0=x0+half,a1=x1-half,slope=Math.hypot(half,rise);
  const pos=[],uv=[];
  const tri=(...v)=>{for(const [px,py,pz,u,vv] of v){pos.push(px,py,pz);uv.push(u/1.15,vv/1.15);}};
  // North and south slopes, then the hipped ends.
  tri([x0,y,z0,x0,0],[a0,ridge,z,a0,slope],[x1,y,z0,x1,0]);tri([a0,ridge,z,a0,slope],[a1,ridge,z,a1,slope],[x1,y,z0,x1,0]);
  tri([x0,y,z1,x0,0],[x1,y,z1,x1,0],[a0,ridge,z,a0,slope]);tri([a0,ridge,z,a0,slope],[x1,y,z1,x1,0],[a1,ridge,z,a1,slope]);
  tri([x0,y,z1,z1,0],[a0,ridge,z,z,slope],[x0,y,z0,z0,0]);
  tri([x1,y,z0,z0,0],[a1,ridge,z,z,slope],[x1,y,z1,z1,0]);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const roof=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map,color:0xf0d0c0}));
  roof.castShadow=roof.receiveShadow=true;roof.name='Palazzo Mare tile roof';scene.add(roof);
  const ry=bottom+.05;
  masonry(0xece0c4,x,ry-.08,z,w,.16,d);
  for(const [px,pz,pw,pd] of [[x,z0,w+.04,.06],[x,z1,w+.04,.06],[x0,z,.06,d+.04],[x1,z,.06,d+.04]])box(0x7b4a33,px,ry+.02,pz,pw,.14,pd);
  const cap=0x9a5238;
  beam(cap,[a0,rise+ry+.04,z],[a1,rise+ry+.04,z],.2,.2);
  for(const [ex,ax] of [[x0,a0],[x1,a1]])for(const ez of [z0,z1])beam(cap,[ex,ry+.06,ez],[ax,rise+ry+.04,z],.16,.16);
}

// Match the oak boards across all four pieces of a cut floor. The terrace
// outside the glazing retains its limestone finish.
function finishUpperFloors(scene){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle='#715640';c.fillRect(0,0,256,256);
  const colors=['#b89b78','#c1a381','#b79b7b','#bda080'];
  for(let row=0;row<8;row++){
    const offset=(row*71)%128;
    for(let board=-1;board<2;board++){
      const x=offset+board*128,y=row*32;
      c.fillStyle=colors[(row*3+board+5)%4];c.fillRect(x+1,y+1,127,31);
      for(let k=0;k<9;k++){
        const start=x+(row*7+k*19)%89,cy=y+3+(k*7)%25;
        c.strokeStyle='rgba(105,75,51,.16)';c.lineWidth=.65;c.beginPath();c.moveTo(start,cy);
        c.bezierCurveTo(start+7,cy-1,start+18,cy+1,start+29,cy);c.stroke();
      }
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const material=new THREE.MeshLambertMaterial({map});
  for(const floor of mareUpper){
    for(const p of mareParts){
      if(p.kind!=='slab' || p.h!==floor.bottom)continue;
      const west=Math.max(p.x-p.w/2,floor.x-floor.w/2),east=Math.min(p.x+p.w/2,floor.x+floor.w/2);
      const north=Math.max(p.z-p.d/2,floor.z-floor.d/2),south=Math.min(p.z+p.d/2,floor.z+floor.d/2);
      if(west>=east || north>=south)continue;
      const cx=(west+east)/2,cz=(north+south)/2;
      const geometry=new THREE.PlaneGeometry(east-west,south-north).rotateX(-Math.PI/2);
      const {position,uv}=geometry.attributes;
      for(let i=0;i<position.count;i++)uv.setXY(i,(cx+position.getX(i))/5,(cz+position.getZ(i))/1.9);
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(cx,.80+p.h+.004,cz);mesh.receiveShadow=true;scene.add(mesh);
    }
  }
}
