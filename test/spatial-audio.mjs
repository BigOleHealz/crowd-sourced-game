import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {placement,soundProfile,dopplerFactor,distantBlend,variation,roomImpulse,outdoorImpulse} from '../public/spatial-audio.js';
import {soundManifest} from '../public/sound-manifest.js';
import {createSoundBank} from '../public/sound-bank.js';

const ear={x:0,y:0,z:0},yaw=0; // facing -z, right is +x
const gun=soundProfile('carbine'),step=soundProfile('step/grass');
const right=placement(ear,yaw,{x:10,y:0,z:0},gun),ahead=placement(ear,yaw,{x:0,y:0,z:-60},gun),behind=placement(ear,yaw,{x:0,y:0,z:60},gun);
assert(right.pan>.9,'a source to the right pans right');
assert(behind.air<ahead.air,'sources behind are duller than sources ahead');
assert(placement(ear,yaw,{x:0,y:0,z:-300},gun).air<placement(ear,yaw,{x:0,y:0,z:-20},gun).air,'air absorbs highs with range');
assert(Math.abs(ahead.delay-60/343)<1e-9,'a far shot arrives at the speed of sound');
assert.equal(placement(ear,yaw,{x:0,y:0,z:-3},gun).delay,0,'no audible delay up close');
assert(placement(ear,yaw,{x:0,y:0,z:-100},gun).gain>placement(ear,yaw,{x:0,y:0,z:-100},soundProfile('impact')).gain*4,'gunfire carries much farther than impacts');
assert(placement(ear,yaw,{x:0,y:0,z:-20},step).gain<.08,'footsteps fade within a few metres');
assert(placement(ear,yaw,{x:0,y:0,z:-120},gun).wet>placement(ear,yaw,{x:0,y:0,z:-5},gun).wet,'distant sources are more reverberant');
assert(dopplerFactor(30)>1 && dopplerFactor(-30)<1 && dopplerFactor(0)===1,'approaching sources rise, receding fall');
assert(dopplerFactor(1e6)<=1.25 && dopplerFactor(NaN)===1);
assert.equal(distantBlend(10),0);assert.equal(distantBlend(500),1);
const rates=new Set([...Array(20)].map((_,i)=>variation(i).rate.toFixed(3)));
assert(rates.size>15 && [...rates].every(r=>Math.abs(r-1)<=.046),'repeats vary within a few percent');
const ctx={sampleRate:24000,createBuffer(ch,len){const d=[...Array(ch)].map(()=>new Float32Array(len));return {length:len,getChannelData:i=>d[i]};}};
for(const ir of [roomImpulse(ctx),outdoorImpulse(ctx,true),outdoorImpulse(ctx,false)]){
  const x=ir.getChannelData(0);assert(x.every(Number.isFinite));
  assert(Math.max(...x.slice(0,x.length>>2).map(Math.abs))>Math.max(...x.slice(-(x.length>>3)).map(Math.abs))*5,'reverb tails decay');
}

// Every recording referenced exists as Ogg Opus, and the whole set stays small.
let bytes=0;
for(const [name,entry] of Object.entries(soundManifest)){
  assert(entry.category && entry.files.length,name);
  for(const file of entry.files){
    const path=new URL('../public/audio/sfx/'+file+'.ogg',import.meta.url),head=readFileSync(path).subarray(0,64);
    assert.equal(head.toString('ascii',0,4),'OggS',file);assert(head.includes('OpusHead'),file);
    bytes+=statSync(path).size;
    const aac=readFileSync(new URL('../public/audio/sfx/'+file+'.m4a',import.meta.url)).subarray(0,12);
    assert.equal(aac.toString('ascii',4,8),'ftyp',file+' has an AAC copy for Safari');
  }
}
assert(bytes<3_000_000,'recorded effects stay under 3 MB, got '+bytes);
for(const name of ['carbine','sidearm','rifle','turret','explosion','bullet-ground'])assert(soundManifest[name],name);

// Categories load lazily on first use and picks never repeat back to back.
const fetched=[];
globalThis.fetch=async url=>{fetched.push(url);return {ok:true,arrayBuffer:async()=>url};};
const bank=createSoundBank({decodeAudioData:async url=>({url})});
assert.equal(bank.has('carbine'),false,'nothing is ready before its category loads');
await bank.load('weapons');
assert(fetched.every(u=>u.includes('/weapons/')),'only the requested category is fetched');
assert(bank.has('carbine') && !bank.has('step/grass'));
let last=null;for(let i=0;i<30;i++){const b=bank.pick('carbine',i%3);assert.notEqual(b,last);last=b;}

// A browser that can't decode Opus switches the whole bank to the AAC copies.
const asked=[];
globalThis.fetch=async url=>{asked.push(url);return {ok:true,arrayBuffer:async()=>url};};
const safari=createSoundBank({decodeAudioData:async url=>{if(url.endsWith('.ogg'))throw Error('EncodingError');return {url};}});
await safari.load('melee');
assert(safari.has('melee/bat-swing') && safari.pick('melee/bat-swing').url.endsWith('.m4a'),'falls back to AAC');
const later=asked.length;await safari.load('weapons');
assert(asked.slice(later).every(u=>u.endsWith('.m4a')),'after one failure only AAC is fetched');
console.log('PASS Safari AAC fallback');
console.log('PASS spatial falloff, air absorption, rear shadow, sound delay, Doppler, reverb tails, '+(bytes/1e6).toFixed(2)+' MB of lazy Opus samples');
