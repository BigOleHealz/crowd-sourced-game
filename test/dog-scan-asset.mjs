import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

// The scanned dog must stay as light as a pedestrian scan and carry every
// joint public/dog-scan.js drives.
const bytes=readFileSync(new URL('../public/dog-scan.glb',import.meta.url));
assert.equal(bytes.toString('ascii',0,4),'glTF');
const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
assert(bytes.length<700_000,'dog scan under 700 KB');
assert.equal(gltf.skins.length,1);
assert(gltf.skins[0].joints.length<=48,'dog scan keeps only body joints');
const triangles=gltf.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+gltf.accessors[p.indices].count/3,0);
assert(triangles<=8500,`dog scan has ${triangles} triangles`);
assert(!gltf.animations?.length,'dog scan is posed procedurally');
const names=new Set(gltf.skins[0].joints.map(i=>gltf.nodes[i].name.replace(/(_jnt)[.\d].*$/,'$1')));
const needed=['neck_base_jnt','neck_mid_jnt','head_jnt','jaw_jnt',...[1,2,3,4,5,6,7].map(i=>`tail_${i}_jnt`),
  ...['L','R'].flatMap(s=>['ear_base','shoulder','elbow','wrist','hand','hip','knee','ankle','foot'].map(j=>`${s}_${j}_jnt`))];
for(const name of needed)assert(names.has(name),`dog scan joint ${name}`);
assert(existsSync(new URL('../public/dog-credits.txt',import.meta.url)),'CC BY credit for the dog scan');
console.log('PASS Dog scan GLB is light, single-skinned, credited and has every driven joint.');
