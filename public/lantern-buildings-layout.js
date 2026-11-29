import {mareBase,mareUpper,mareBarriers,mareLoggiaRoof} from './palazzo-mare.js';
import {villaWings} from './casa-luma.js';
export {villaWings};
// Lantern Point's three properties share their geometry with the collision and chart.
const volume=(id,x,z,w,d,h,bottom=0)=>({id,x,z,w,d,h,bottom});
export const limestoneBase=mareBase;
export const clubSalon=volume('club-salon',25,-395,24,10,4.4);
export const lanternBuildings=[...villaWings,limestoneBase,clubSalon];
export const upperFloors=mareUpper;
export {estatePools as pools} from './swimming-pools.js';
export const clubColumns=[-13.0,-6.5,0,6.5,13.0].map(u=>({x:25+u,z:-385.1,w:.48,d:.48,h:3.88}));
export const loggiaColumns=[-12.8,-6.4,0,6.4,12.8].map(u=>({x:25+u,z:-433.8,w:.54,d:.54,h:3.86}));
export const shadeColumns=[[-37.1,-381.6],[-12.9,-381.6]].map(([x,z])=>({x,z,w:.27,d:.27,h:3.9}));
export const hedges=[
  ...[-38,-12].map(x=>({x,z:-443,w:1.05,d:23,h:.86})),
  ...[-33.4,-16.6].flatMap(x=>[-454.1,-431.9].map(z=>({x,z,w:7.8,d:1.1,h:.86}))),
  {x:-13.1,z:-380.0,w:6.8,d:1.12,h:.76},{x:-36.9,z:-380.0,w:6.8,d:1.12,h:.76},
  {x:10.5,z:-443.8,w:.95,d:15.2,h:.75},
];
export const planters=[[-40,-386],[-10,-386],[-40,-398],[-10,-398],[11,-382.5],[39,-382.5],
  [40.4,-431],[9.5,-430],[12.5,-453.6],[35.6,-454.8],[-60.8,-448],[-60.8,-424]]
  .map(([x,z])=>({x,z,w:1.35,d:1.35,h:1.05}));
export const berthing={landing:{west:62.2,east:67,north:-382,south:-370},lip:{west:67,east:68.05,north:-376.8,south:-372.2},gangway:{x:66.38,z:-374.5}};
export const clubRoof=volume('club-loggia',25,-390.3,26.7,11.1,4.18,3.88);
export const loggiaRoof=mareLoggiaRoof;
// Lantern-topped gate piers at each estate's entrance and a row of Italian
// cypress on Palazzo Mare's north lawn. Both stand outside the ruin masks.
export const estatePiers=[[-33.0,-380.0],[-17.0,-380.0],[35.25,-425.3],[39.75,-425.3]]
  .map(([x,z])=>({x,z,w:.62,d:.62,h:1.45}));
export const cypresses=[16,22,28,34].map((x,i)=>({x,z:-455.6,h:7.4+(i%2)*.9,w:.3,d:.3}));
export const estateBarriers=[...mareBarriers,...estatePiers.map(p=>({...p,h:2.15})),...cypresses.map(t=>({...t,h:3})),...clubColumns,...loggiaColumns,...shadeColumns,...hedges,...planters,clubRoof,
  volume('luma-tablet',-12.9,-378.9,3.12,.58,1.34),volume('mare-tablet',37.5,-425.3,3.12,.58,1.34),
  volume('garden-sculpture',-25,-443,1.6,2.4,3.7)];
