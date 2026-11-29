import * as THREE from 'three';
import {club,clubFixtures,lucero,stageTop} from './club-lucero.js';
import {clubClock} from './club-lucero-dancer.js';

// Club Lucero is drawn in the club's local frame: x is the long axis (u),
// z runs from the bay wall to the street door (v), y is up from the floor.
// Everything is merged into a handful of meshes. Room light is computed in
// the shaders from a shared clock, so the washes, sweeping spots, chase LEDs
// and video wall move without any real lights or per-frame geometry work.
const {U,V,H}=lucero;
const quiet=typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function seeded(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

const roomLight=`
  vec3 pos=clubPosition,n=normalize(clubNormal);
  vec2 uv=abs(n.y)>.64?pos.xz:(abs(n.x)>.55?pos.zy:pos.xy);
  vec3 g=texture2D(luceroGrain,uv/vec2(2.1,1.35)).rgb;
  vec3 base=outgoingLight*mix(vec3(.80),vec3(1.18),clamp(g*1.65,0.,1.));
  float outside=max(max(step(${(U-.02).toFixed(2)},abs(pos.x)),step(${(V-.02).toFixed(2)},pos.z)),max(step(pos.z,${(-V+.02).toFixed(2)}),step(${(H+.1).toFixed(2)},pos.y)));
  float t=clubTime;
  vec3 col=diffuseColor.rgb;
  // Two slow colour washes trade places across the stage.
  float hue=.5+.5*sin(t*.35);
  vec3 washA=mix(vec3(1.25,.18,.62),vec3(.55,.22,1.3),hue),washB=mix(vec3(.25,.55,1.25),vec3(1.2,.42,.2),hue);
  float stageZone=smoothstep(-1.,-2.6,pos.z)*smoothstep(3.9,3.0,abs(pos.x));
  float tip=exp(-1.1*(pow(pos.x,2.)+pow(pos.z-${lucero.tip.v.toFixed(2)},2.)));
  float runway=exp(-2.*pow(pos.x,2.))*smoothstep(1.6,-1.,pos.z)*smoothstep(-5.,-2.,pos.z);
  vec3 light=vec3(.055,.045,.075);
  light+=stageZone*mix(washA,washB,.5+.5*sin(pos.x*.9+t*.6))*.8;
  light+=(tip*1.35+runway*.6)*mix(vec3(1.3,.35,.75),vec3(1.1,.75,.55),.5+.5*sin(t*.5));
  // Three spots sweep the floor and the guests.
  for(int i=0;i<3;i++){
    float k=float(i);
    vec2 c=vec2(sin(t*.31+k*2.1)*5.2,cos(t*.23+k*1.7)*2.4+.6);
    float d=length(pos.xz-c);
    vec3 tint=k<.5?vec3(.2,.9,1.2):(k<1.5?vec3(1.3,.2,.8):vec3(.7,.3,1.3));
    light+=tint*exp(-d*d*1.6)*.75;
  }
  // Warm bar, red VIP lounge, candlelit booths, DJ glow.
  light+=vec3(1.2,.62,.25)*exp(-.8*abs(pos.x-7.6))*smoothstep(3.3,.4,pos.y)*.75;
  light+=vec3(.95,.18,.38)*exp(-.18*pow(pos.x+7.5,2.)-.05*pow(pos.z,2.)-.25*pow(max(0.,pos.y-1.2),2.))*smoothstep(-4.6,-5.6,pos.x)*.6;
  light+=vec3(1.,.5,.22)*exp(-2.2*abs(pos.z-${(V-1.4).toFixed(2)}))*smoothstep(1.5,.6,pos.y)*step(1.5,abs(pos.x))*step(abs(pos.x),5.8)*.5;
  light+=vec3(.25,.6,1.2)*exp(-1.2*length(pos.xz-vec2(${lucero.dj.u.toFixed(2)},${lucero.dj.v.toFixed(2)})))*.7;
  // Gentle strobe bursts below the photosensitive range, off for reduced motion.
  float burst=${quiet?'0.':'step(14.,mod(t,16.))*pow(max(0.,sin(t*TAU_STROBE)),12.)'};
  light+=burst*vec3(.9,.9,1.)*stageZone*.8;
  vec3 inside=col*light;
  outgoingLight=mix(inside+base*.06,base,outside);
`.replace('TAU_STROBE',(Math.PI*2*2.2).toFixed(3));

function roomMaterial(grain){
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.luceroGrain={value:grain};shader.uniforms.clubTime=clubClock;
    shader.vertexShader='varying vec3 clubPosition,clubNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nclubPosition=position;clubNormal=normal;');
    shader.fragmentShader='uniform sampler2D luceroGrain;uniform float clubTime;varying vec3 clubPosition,clubNormal;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',roomLight+'#include <opaque_fragment>');
  };
  mat.customProgramCacheKey=()=>'lucero-room';
  return mat;
}
// Unlit tubes and LEDs with a slow chase along their length.
function neonMaterial(){
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.clubTime=clubClock;
    shader.vertexShader='varying vec3 neonPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nneonPosition=position;');
    shader.fragmentShader='uniform float clubTime;varying vec3 neonPosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float chase=.78+.32*sin((neonPosition.x+neonPosition.z)*2.3+neonPosition.y*1.7-clubTime*${quiet?'.6':'3.2'});
      outgoingLight*=chase*1.35;
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>'lucero-neon';
  return mat;
}

function canvasSign(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');draw(ctx,w,h);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
}
function neonText(ctx,text,x,y,font,color,glow,passes=4){
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<passes;i++){
    ctx.shadowColor=glow;ctx.shadowBlur=8+i*10;ctx.fillStyle=i===passes-1?'#fff8fb':color;
    ctx.fillText(text,x,y);
  }
  ctx.shadowBlur=0;
}
function star(ctx,x,y,r,color,glow){
  ctx.save();ctx.translate(x,y);ctx.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,len=i%2?r*.32:r;
    ctx.lineTo(Math.sin(a)*len,-Math.cos(a)*len);
  }
  ctx.closePath();ctx.shadowColor=glow;
  for(let i=0;i<3;i++){ctx.shadowBlur=10+i*14;ctx.fillStyle=i===2?'#fffaf0':color;ctx.fill();}
  ctx.restore();
}

// Additive glow cards and the cones of the moving heads.
const glowVertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
function glowMaterial(color,strength){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    uniforms:{tint:{value:new THREE.Color(color)},strength:{value:strength}},vertexShader:glowVertex,
    fragmentShader:`uniform vec3 tint;uniform float strength;varying vec2 vUv;
      void main(){float d=length(vUv-.5)*2.;gl_FragColor=vec4(tint*strength*pow(max(0.,1.-d),2.2),1.);}`});
}
function beamMaterial(color,strength){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false,
    uniforms:{tint:{value:new THREE.Color(color)},strength:{value:strength}},
    vertexShader:`varying float along;varying vec3 vN,vV;
      void main(){along=uv.y;vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 tint;uniform float strength;varying float along;varying vec3 vN,vV;
      void main(){float edge=abs(dot(normalize(vN),normalize(vV)));
      gl_FragColor=vec4(tint*strength*pow(along,1.6)*edge*edge,1.);}`});
}

// The LED wall behind the main stage: drifting colour fields, a light sweep,
// and the house star with the club name.
function videoWall(){
  const logo=canvasSign(1024,512,(ctx,w,h)=>{
    star(ctx,w/2,150,80,'#ffc8e6','#ff3d9a');
    neonText(ctx,'LUCERO',w/2,330,'italic 700 150px Georgia','#ff7fc4','#ff2d8f');
    neonText(ctx,'G E N T L E M E N’ S   C L U B',w/2,450,'600 34px sans-serif','#9fdcff','#3aa7ff',3);
  }).map;
  return new THREE.ShaderMaterial({toneMapped:false,uniforms:{clubTime:clubClock,logo:{value:logo}},vertexShader:glowVertex,
    fragmentShader:`uniform float clubTime;uniform sampler2D logo;varying vec2 vUv;
      void main(){
        vec2 p=vUv*vec2(1.8,1.);float t=clubTime*.35;
        float f=sin(p.x*3.+t*2.)+sin(p.y*4.-t*1.3)+sin((p.x+p.y)*2.5+t);
        vec3 a=vec3(.85,.05,.45),b=vec3(.25,.05,.75),c=vec3(.05,.35,.85);
        vec3 col=mix(mix(a,b,.5+.5*sin(f)),c,.5+.5*sin(f*.7+t))*.55;
        float sweep=exp(-pow(fract(vUv.x-clubTime*.12)-.5,2.)*90.);
        col+=vec3(.5,.3,.6)*sweep*.35;
        // LED pixel grid.
        vec2 cell=fract(vUv*vec2(140.,80.));col*=.7+.3*smoothstep(.0,.25,min(cell.x,cell.y));
        vec4 l=texture2D(logo,vec2(vUv.x,vUv.y*1.1-.02));
        col=mix(col,l.rgb*1.4,l.a*(.85+.15*sin(clubTime*2.)));
        gl_FragColor=vec4(col,1.);
      }`});
}

export function clubInterior(scene,Batch){
  const root=new THREE.Group();root.name='Club Lucero';root.position.set(club.x,club.floor,club.z);root.rotation.y=club.yaw;scene.add(root);
  const room=new Batch(),neon=new Batch(),chrome=new Batch();
  const cube=new THREE.BoxGeometry(),drum=new THREE.CylinderGeometry(1,1,1,20),ball=new THREE.SphereGeometry(1,12,8),bead=new THREE.SphereGeometry(1,6,4);
  const disc=new THREE.CylinderGeometry(1,1,1,40);
  const rect=(b,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>b.add(cube,c,x,y,z,w,h,d,rx,ry,rz);
  const can=(b,c,x,y,z,r,h,seg=drum)=>b.add(seg,c,x,y,z,r,h,r);
  const dot=(b,c,x,y,z,r)=>b.add(bead,c,x,y,z,r,r,r);
  const rand=seeded(0x1ce);
  const pink=0xff3d9a,violet=0x9b4dff,cyan=0x37c8ff,amber=0xffa548,warm=0xffd2a0;

  // Shell from the shared solids (walls, roof, stage bodies, furniture blocks).
  for(const p of clubFixtures){
    if(p.role==='table')continue;
    rect(room,p.color,p.u,(p.bottom+p.h)/2,p.v,p.w,p.h-p.bottom,p.d);
  }
  // Floors: polished dark main floor, VIP carpet, bar duckboards.
  rect(room,0x16141b,0,.008,0,2*U-.3,.016,2*V-.3);
  rect(room,0x2a0a14,-7.15,.02,0,4.0,.012,2*V-.4);
  rect(room,0x231c19,8.0,.02,-.45,1.8,.012,8.4);
  // Ceiling with a field of tiny stars, the club's emblem.
  rect(room,0x0c0b10,0,H-.03,0,2*U-.3,.04,2*V-.3);
  for(let i=0;i<300;i++){
    const x=(rand()-.5)*(2*U-.6),z=(rand()-.5)*(2*V-.6);
    dot(neon,rand()>.8?0xffd6f0:0xfff3df,x,H-.06,z,.012+.012*rand());
  }

  // ---- Walls: velvet flutes, tufted VIP wall, LED pilasters. ----
  for(let x=-U+.4;x<U-.3;x+=.24){
    const vip=x<lucero.partition,bar=x>8.6;
    if(bar)continue;
    const behindStage=Math.abs(x)<3.3;
    if(!behindStage)rect(room,(Math.round(x/.24)%3===0)?0x3a1031:0x2a0b24,x,1.9,-V+.2,.2,3.3,.06+.03*Math.cos(x*5));
    if(Math.abs(x)>1.25)rect(room,vip?0x3a0d1c:0x260c22,x,2.25,V-.2,.2,2.9,.05+.03*Math.cos(x*5));
  }
  for(const x of [-8.2,-5.6,-3.6,3.6,6.0]){
    rect(neon,pink,x,2.0,-V+.18,.04,3.2,.03);
    if(x<5)rect(neon,pink,x,2.0,V-.18,.04,3.0,.03);
  }
  // Tufted crimson wall behind the VIP sofa.
  for(let i=0;i<28;i++)rect(room,i%2?0x3a0c1c:0x2c0915,-U+.2,2.1,-2.75+i*.2,.06+.03*Math.cos(i*1.3),1.9,.2);
  rect(neon,0xff2a5a,-U+.16,3.15,0,.03,.03,5.8);rect(neon,0xff2a5a,-U+.16,1.05,0,.03,.03,5.8);
  // Crown LED line around the whole room.
  rect(neon,violet,0,H-.18,-V+.18,2*U-.4,.03,.03);rect(neon,violet,0,H-.18,V-.18,2*U-.4,.03,.03);
  for(const s of [-1,1])rect(neon,violet,s*(U-.18),H-.18,0,.03,.03,2*V-.4);

  // ---- Main stage, runway and thrust. ----
  const st=lucero.stage,rw=lucero.runway,tip=lucero.tip;
  rect(room,0x1d1a26,(st.u0+st.u1)/2,stageTop+.005,(st.v0+st.v1)/2,st.u1-st.u0,.01,st.v1-st.v0);
  rect(room,0x1d1a26,0,stageTop+.005,(rw.v0+rw.v1)/2,rw.u1-rw.u0,.01,rw.v1-rw.v0);
  room.add(disc,0x15131a,tip.u,stageTop/2,tip.v,tip.r,stageTop,tip.r);
  room.add(disc,0x1d1a26,tip.u,stageTop+.006,tip.v,tip.r-.02,.01,tip.r-.02);
  // LED edges and a glowing skirt around the thrust.
  const edge=(x0,z0,x1,z1,c=pink)=>neon.beam(c,[x0,stageTop+.004,z0],[x1,stageTop+.004,z1],.035,.035);
  edge(st.u0,st.v1,rw.u0,st.v1);edge(rw.u1,st.v1,st.u1,st.v1);
  for(const u of [st.u0,st.u1])edge(u,st.v0,u,st.v1);
  for(const u of [rw.u0,rw.u1])edge(u,rw.v0,u,tip.v-Math.sqrt(tip.r*tip.r-u*u));
  for(let i=0;i<48;i++){
    const a=i/48*Math.PI*2,b=(i+1)/48*Math.PI*2;
    if(Math.cos(a)<-.95 && Math.abs(Math.sin(a))<.3)continue;
    const p=[tip.u+Math.sin(a)*tip.r,tip.v-Math.cos(a)*tip.r],q=[tip.u+Math.sin(b)*tip.r,tip.v-Math.cos(b)*tip.r];
    edge(p[0],p[1],q[0],q[1],i%2?pink:violet);
    neon.beam(0x8a2a80,[p[0]*1.02,.03,p[1]],[q[0]*1.02,.03,q[1]],.05,.02);
  }
  for(let x=st.u0+.2;x<st.u1;x+=.4)if(Math.abs(x)>rw.u1+.1)rect(neon,cyan,x,.06,st.v1+.012,.12,.03,.01);
  // Poles: floor flange, chrome tube, ceiling mount, light ring at the base.
  for(const p of [lucero.mainPole,...lucero.stagePoles,lucero.vipPole]){
    const base=p===lucero.vipPole?0:stageTop;
    can(chrome,0xe8e8f0,p.u,(base+H)/2,p.v,.024,H-base);
    can(chrome,0xd8d8e0,p.u,base+.012,p.v,.09,.024);
    can(chrome,0xd8d8e0,p.u,H-.05,p.v,.08,.06);
    neon.add(drum,p===lucero.mainPole?pink:violet,p.u,base+.03,p.v,.2,.012,.2);
  }
  // Fluted side curtains, valance and the LED wall.
  for(const s of [-1,1]){
    for(let i=0;i<9;i++)rect(room,i%2?0x6d0f2c:0x560a22,s*(3.0+i*.065),2.05,-4.1+i*.03,.09,3.9,.12+.04*Math.cos(i*1.7));
  }
  for(let i=0;i<36;i++)rect(room,i%2?0x6d0f2c:0x560a22,-3.5+i*.2,H-.4,-2.62,.2,.6,.08+.03*Math.cos(i));
  rect(neon,0xffc07a,0,H-.72,-2.56,7.1,.03,.03);
  rect(room,0x07070a,0,1.98,-V+.22,5.9,3.35,.08);
  // Lighting truss over the stage edge with par cans.
  for(const z of [-2.0,-2.4])rect(room,0x2c2c34,0,H-.42,z,7.0,.05,.05);
  for(let x=-3.4;x<=3.4;x+=.35)room.beam(0x2c2c34,[x,H-.42,-2.0],[x+.17,H-.42,-2.4],.02,.02);
  for(let x=-3.0;x<=3.01;x+=1.0){
    can(room,0x1b1b20,x,H-.58,-2.2,.08,.2);
    neon.add(drum,x%2?amber:pink,x,H-.69,-2.2,.065,.01,.065);
  }

  // ---- Bar. ----
  const bar=lucero.bar,bb=lucero.backBar,span=bar.v1-bar.v0,mid=(bar.v0+bar.v1)/2;
  rect(neon,0xb3641e,bar.u-.32,.62,mid,.02,.76,span-.08);
  for(let z=bar.v0+.4;z<bar.v1;z+=.8)rect(room,0x16120f,bar.u-.335,.62,z,.03,.8,.06);
  rect(room,0x0f0d10,bar.u,bar.top+.02,mid,.9,.05,span+.1);
  rect(neon,pink,bar.u-.44,bar.top-.02,mid,.02,.02,span+.06);
  can(chrome,0xc9a86a,bar.u-.5,.22,mid,.025,1);
  chrome.add(drum,0xc9a86a,bar.u-.5,.22,mid,.025,span,.025,Math.PI/2);
  for(let z=bar.v0+.35;z<bar.v1-.2;z+=.8){
    can(chrome,0xcfd0d8,bar.u-.78,.38,z,.03,.74);
    can(chrome,0xcfd0d8,bar.u-.78,.03,z,.2,.03);
    can(room,0x7a0f2a,bar.u-.78,.78,z,.19,.08);
  }
  for(let i=0;i<4;i++){
    const z=bar.v0+.8+i*1.7;
    room.beam(0x101012,[bar.u,H-.04,z],[bar.u,2.45,z],.01,.01);
    room.add(ball,0x2a1a10,bar.u,2.42,z,.13,.09,.13);
    dot(neon,warm,bar.u,2.36,z,.05);
  }
  for(const z of [-1.1,-.8,-.5])can(chrome,0xd9d9e2,bar.u+.05,bar.top+.18,z,.02,.28);
  // Back bar: mirror, lit glass shelves and a wall of bottles.
  rect(room,0x26222e,bb.u-.2,1.85,(bb.v0+bb.v1)/2,.03,1.5,bb.v1-bb.v0-.3);
  const bottles=[0x7a3b12,0x2f6b2a,0xc9d6d4,0x22448c,0x8c1d2e,0xd9a34a,0x5a2c6e];
  for(const y of [1.32,1.74,2.16]){
    rect(neon,amber,bb.u-.26,y,(bb.v0+bb.v1)/2,.18,.012,bb.v1-bb.v0-.4);
    for(let z=bb.v0+.35;z<bb.v1-.35;z+=.15+.05*rand()){
      const c=bottles[Math.floor(rand()*bottles.length)],h=.2+.1*rand();
      can(room,c,bb.u-.27,y+h/2+.01,z,.032,h);
      can(room,c,bb.u-.27,y+h+.05,z,.011,.08);
    }
  }
  rect(neon,warm,bb.u-.25,2.62,(bb.v0+bb.v1)/2,.02,.04,bb.v1-bb.v0-.3);

  // ---- Booths on the street wall, cocktail tables and the lounge sofa. ----
  const tableTop=(x,z,r=.3,h=.74)=>{
    can(chrome,0xbfa060,x,h/2,z,.03,h);can(chrome,0xbfa060,x,.02,z,.2,.03);
    can(room,0x120f12,x,h,z,r,.03);chrome.add(drum,0xc9a86a,x,h-.006,z,r+.012,.02,r+.012);
    dot(neon,amber,x,h+.06,z,.025);
  };
  for(const b of lucero.booths){
    for(let i=-3;i<=3;i++)rect(room,i%2?0x701a3a:0x5e1430,b.u+i*.21,.78,V-.33,.18,.9,.12);
    tableTop(b.u,V-1.42);
  }
  for(const t of lucero.tables){
    tableTop(t.u,t.v,.27);
    for(const a of [0,Math.PI*.9]){
      const x=t.u+Math.cos(a+t.v)*.6,z=t.v+Math.sin(a+t.v)*.6;
      can(chrome,0xcfd0d8,x,.22,z,.025,.44);can(room,0x6b1230,x,.46,z,.22,.08);
    }
  }
  for(let i=-5;i<=5;i++)rect(room,i%2?0x701a3a:0x5e1430,lucero.lounge.u+i*.21,.72,-V+.33,.18,.8,.12);

  // ---- DJ booth. ----
  const dj=lucero.dj;
  rect(neon,cyan,dj.u,.55,dj.v+.76,1.0,.85,.02);
  for(let i=0;i<12;i++)rect(room,0x05070a,dj.u-.45+i*.082,.55,dj.v+.78,.03,.9,.01);
  for(const s of [-1,1]){can(room,0x18181c,dj.u+s*.28,1.1,dj.v,.15,.02);dot(neon,cyan,dj.u+s*.28,1.12,dj.v,.02);}
  rect(room,0x222228,dj.u,1.1,dj.v,.22,.03,.3);

  // ---- VIP lounge. ----
  {
    const u=lucero.partition,[g0,g1]=lucero.vipGap;
    rect(neon,0xff2a5a,u+.09,2.58,(-V+g0)/2,.02,.03,g0+V-.2);
    rect(neon,0xff2a5a,u+.09,2.58,(g1+V)/2,.02,.03,V-g1-.2);
    for(const z of [g0+.12,g1-.12]){
      can(chrome,0xc9a86a,u+.25,.5,z,.025,1.0);dot(chrome,0xd8b875,u+.25,1.02,z,.045);
      can(chrome,0xc9a86a,u+.25,.02,z,.13,.03);
    }
    for(const [z0,z1] of [[g0+.12,g0-.6],[g1-.12,g1+.6]])for(let i=0;i<8;i++){
      const f=i/7;dot(room,0x8a0f22,u+.25-f*.15,.98-.2*Math.sin(f*Math.PI),z0+(z1-z0)*f,.022);
    }
    for(let i=-7;i<=7;i++)rect(room,i%2?0x4c0c24:0x3a0a1b,-9.0,.84,i*.21,.12,.95,.2);
    // Crystal chandelier.
    const cx=-7.5,cz=0;
    room.beam(0x18181c,[cx,H-.04,cz],[cx,H-.5,cz],.015,.015);
    chrome.add(drum,0xd8b875,cx,H-.52,cz,.42,.02,.42);
    for(let ring=0;ring<3;ring++)for(let i=0;i<14+ring*4;i++){
      const a=i/(14+ring*4)*Math.PI*2,r=.4-ring*.12;
      dot(neon,ring%2?0xfff0f6:0xffd6e8,cx+Math.cos(a)*r,H-.6-ring*.16-.05*(i%2),cz+Math.sin(a)*r,.025);
    }
    const p=lucero.vipPole;
    for(let i=0;i<40;i++){
      const a=i/40*Math.PI*2,b=(i+1)/40*Math.PI*2;
      neon.beam(i%2?0xff2a5a:violet,[p.u+Math.cos(a)*.75,.03,p.v+Math.sin(a)*.75],[p.u+Math.cos(b)*.75,.03,p.v+Math.sin(b)*.75],.04,.01);
    }
    // Champagne on ice.
    tableTop(-8.7,2.9,.25,.55);
    can(chrome,0xd9d9e2,-8.7,.67,2.9,.09,.2);
    can(room,0x183a1c,-8.7,.8,2.9,.03,.24);can(room,0xd9b25c,-8.7,.95,2.9,.012,.06);
  }

  // ---- Ambient crowd: seated guests in the booths, at tables and the bar. ----
  const shirts=[0x1c2333,0x3a2b2b,0x262626,0xb9b4ab,0x2d3b2e,0x3b1f3d,0x16161a],skins=[0xc58f74,0x8e5c45,0xe0b096,0x5e3b2b,0xd19b7c];
  function guest(x,z,face,seat=.46,lean=0){
    const fx=Math.cos(face),fz=Math.sin(face),rx=-fz,rz=fx;
    const shirt=shirts[Math.floor(rand()*shirts.length)],skin=skins[Math.floor(rand()*skins.length)],pants=rand()>.5?0x1a1c24:0x34302c;
    const hip=[x,seat+.1,z],chest=[x-fx*(.04+lean),seat+.62,z-fz*(.04+lean)];
    for(const s of [-1,1]){
      const h=[x+rx*s*.1,seat+.1,z+rz*s*.1],k=[h[0]+fx*.42,seat+.12,h[2]+fz*.42],f=[k[0]+fx*.04,.05,k[2]+fz*.04];
      room.beam(pants,h,k,.13,.14);room.beam(pants,k,f,.1,.11);
      room.beam(0x111111,[f[0],.04,f[2]],[f[0]+fx*.16,.04,f[2]+fz*.16],.09,.06);
      const sh=[chest[0]+rx*s*.19,chest[1]+.06,chest[2]+rz*s*.19],hand=[x+fx*.32+rx*s*.14,seat+.3,z+fz*.32+rz*s*.14];
      room.beam(shirt,sh,[(sh[0]+hand[0])/2,seat+.36,(sh[2]+hand[2])/2],.08,.08);
      room.beam(skin,[(sh[0]+hand[0])/2,seat+.36,(sh[2]+hand[2])/2],hand,.065,.065);
    }
    room.beam(shirt,hip,chest,.34,.22);
    room.add(ball,shirt,chest[0],chest[1]+.04,chest[2],.2,.09,.13);
    room.add(ball,skin,chest[0],chest[1]+.17,chest[2],.05,.07,.05);
    room.add(ball,skin,chest[0]+fx*.01,chest[1]+.31,chest[2]+fz*.01,.095,.12,.105);
    room.add(ball,rand()>.3?0x1d1612:0x5a4a3a,chest[0]-fx*.02,chest[1]+.37,chest[2]-fz*.02,.1,.08,.105);
  }
  const towardStage=(x,z)=>Math.atan2(tip.v-z-1.5,tip.u-x);
  for(const b of lucero.booths)for(const o of b.u>4?[0]:[-.38,.38])guest(b.u+o,V-.68,-Math.PI/2+o*.4,.46,.04);
  for(const t of [lucero.tables[0],lucero.tables[3],lucero.tables[5]]){
    const x=t.u+Math.cos(t.v)*.6,z=t.v+Math.sin(t.v)*.6;
    guest(x,z,towardStage(x,z),.46);
  }
  guest(lucero.bar.u-.95,-1.65,0,.78);guest(lucero.bar.u-.95,1.55,-.4,.78);
  // The DJ, standing at the decks.
  {
    const x=dj.u,z=dj.v-.45;
    for(const s of [-.1,.1])room.beam(0x15151a,[x+s,0,z],[x+s,.9,z],.12,.12);
    room.beam(0x101014,[x,.9,z],[x,1.45,z],.36,.22);
    room.add(ball,0x8e5c45,x,1.62,z,.095,.12,.105);
    room.add(ball,0x111111,x,1.68,z,.11,.06,.11);
    for(const s of [-1,1])room.beam(0x101014,[x+s*.2,1.4,z],[x+s*.26,1.12,z+.25],.08,.08);
  }

  // ---- Street front: canopy, marquee bulbs, carpet, rope line, neon. ----
  rect(room,0x121014,0,2.72,V+.6,3.4,.1,1.2);
  for(let i=0;i<14;i++)dot(neon,warm,-1.55+i*.24,2.65,V+1.18,.035);
  for(const s of [-1,1])for(let i=0;i<5;i++)dot(neon,warm,s*1.68,2.65,V+.18+i*.24,.035);
  rect(neon,pink,0,2.78,V+1.21,3.42,.05,.03);
  rect(room,0x6a0c1e,0,.01,V+1.6,1.5,.02,3.2);
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const z=V+.7+i*.75;
    can(chrome,0xc9a86a,s*1.1,.45,z,.025,.9);dot(chrome,0xd8b875,s*1.1,.92,z,.045);
    if(i<3)for(let k=1;k<6;k++){const f=k/6;dot(room,0x8a0f22,s*1.1,.86-.16*Math.sin(f*Math.PI),z+.75*f,.022);}
  }
  for(const s of [-1,1]){
    rect(neon,pink,s*(U+.02),H/2,V+.02,.04,H,.04);
    rect(neon,pink,s*(U+.02),H/2,-V-.02,.04,H,.04);
  }
  rect(neon,pink,0,H+.12,V+.12,2*U,.05,.04);rect(neon,violet,0,H-.05,V+.12,2*U,.04,.04);
  for(const s of [-1,1])rect(neon,pink,s*(U+.12),H+.12,0,.04,.05,2*V);

  const room_mat=roomMaterial((()=>{
    const grain=new THREE.TextureLoader().load('./storefront-oak.webp');
    grain.colorSpace=THREE.SRGBColorSpace;grain.wrapS=grain.wrapT=THREE.RepeatWrapping;return grain;
  })());
  const roomMesh=room.mesh(root,room_mat,false);
  neon.mesh(root,neonMaterial(),false);
  chrome.mesh(root,new THREE.MeshPhongMaterial({vertexColors:true,shininess:110,specular:0xb0b0c0,emissive:0x1a1020}),false);

  // Video wall and signs.
  const wall=new THREE.Mesh(new THREE.PlaneGeometry(5.8,3.25),videoWall());
  wall.position.set(0,1.98,-V+.27);root.add(wall);
  const outside=canvasSign(1024,320,(ctx,w,h)=>{
    star(ctx,120,150,70,'#ffd3ea','#ff3d9a');star(ctx,w-120,150,70,'#ffd3ea','#ff3d9a');
    neonText(ctx,'Club Lucero',w/2,135,'italic 700 120px Georgia','#ff7fc4','#ff2d8f');
    neonText(ctx,'LIVE DANCERS  •  COCKTAILS  •  VIP',w/2,258,'700 40px sans-serif','#a8e3ff','#2ea3ff',3);
  });
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.5,1.4),outside);sign.position.set(0,3.55,V+.1);root.add(sign);
  // The long side faces the south street: a vertical blade sign.
  const blade=canvasSign(256,1024,(ctx,w,h)=>{
    ctx.save();ctx.translate(w/2,h/2);ctx.rotate(-Math.PI/2);
    neonText(ctx,'LUCERO',0,0,'italic 700 150px Georgia','#ff7fc4','#ff2d8f');ctx.restore();
  });
  for(const s of [-1,1]){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.9,3.6),blade);
    m.position.set(s*(U+.1),2.3,V-1.2);m.rotation.y=s*Math.PI/2;root.add(m);
  }
  const vipSign=canvasSign(512,200,(ctx,w,h)=>{
    neonText(ctx,'V I P',w/2,h/2,'700 120px Georgia','#ff5a7d','#ff1f4f');
  });
  const vip=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.6),vipSign);
  vip.position.set(lucero.partition+.12,3.05,(lucero.vipGap[0]+lucero.vipGap[1])/2);vip.rotation.y=Math.PI/2;root.add(vip);
  const barSign=canvasSign(768,200,(ctx,w,h)=>{
    neonText(ctx,'Cocktails',w/2,h/2,'italic 700 120px Georgia','#ffc27a','#ff8a1f');
  });
  const barNeon=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.65),barSign);
  barNeon.position.set(lucero.backBar.u-.26,3.1,-.45);barNeon.rotation.y=-Math.PI/2;root.add(barNeon);

  // Glow cards around the brightest fixtures.
  const glow=(c,s,x,y,z,w,h,ry=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),glowMaterial(c,s));m.position.set(x,y,z);m.rotation.y=ry;root.add(m);return m;};
  glow(0xff3d9a,.6,0,3.55,V+.2,6.5,2.6);
  glow(0xff1f4f,.55,lucero.partition+.15,3.05,(lucero.vipGap[0]+lucero.vipGap[1])/2,2.6,1.4,Math.PI/2);
  glow(0xff9a3a,.45,lucero.backBar.u-.3,3.1,-.45,3.6,1.4,-Math.PI/2);
  const floorGlow=glow(0xff3da0,.5,tip.u,.04,tip.v,3.4,3.4);floorGlow.rotation.x=-Math.PI/2;

  // Moving heads on the truss and a fixed pink shaft on the centre pole.
  const heads=[];
  const cone=new THREE.ConeGeometry(.75,3.6,24,1,true).translate(0,-1.8,0);
  // Apex at the fixture, open base hanging down; uv.y is 1 at the apex.
  for(const [i,x] of [-2.6,-.9,.9,2.6].entries()){
    const pivot=new THREE.Group();pivot.position.set(x,H-.55,-2.2);root.add(pivot);
    const beam=new THREE.Mesh(cone,beamMaterial([cyan,pink,violet,0xffc07a][i],.22));
    const arm=new THREE.Group();arm.add(beam);pivot.add(arm);
    heads.push({arm,phase:i*1.7,side:Math.sign(x)});
    const body=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),new THREE.MeshBasicMaterial({color:0x222228}));pivot.add(body);
  }
  const shaft=new THREE.Mesh(new THREE.ConeGeometry(1.1,H-stageTop,24,1,true).translate(0,-(H-stageTop)/2,0),beamMaterial(0xff4fb0,.16));
  const shaftPivot=new THREE.Group();shaftPivot.position.set(tip.u,H-.05,tip.v);shaftPivot.add(shaft);root.add(shaftPivot);

  const start=performance.now();
  roomMesh.onBeforeRender=()=>{
    const t=(performance.now()-start)/1000;
    clubClock.value=t;
    const speed=quiet?.25:1;
    for(const h of heads){
      h.arm.rotation.set(-(.35+.3*Math.sin(t*.7*speed+h.phase)),0,h.side*(.25+.35*Math.sin(t*.5*speed+h.phase*1.3)));
    }
  };
  cube.dispose();drum.dispose();ball.dispose();bead.dispose();disc.dispose();
}
