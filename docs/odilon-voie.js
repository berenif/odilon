// Rue Laffitte. Coordonnées U, V, NGF de blender/cadrage/prise.json.
// Une seule projection pour les prises fixes, le passage des roues et les feux.
import {axes} from './odilon-optique.js';
import {clamp,mix} from './odilon-stage.js';

export const sensor={width:3456,height:1440};
export const streetBox={x:1632,y:1088,w:256,h:352};
export const origin=[2.859232,-12.466573,63.337188];
const {forward,right,down,focus}=axes();

// V, hauteur d'asphalte et abscisses des deux bordures. Ville de Paris, ODbL.
export const sections=[
  [190,35.68,6.4,12.8],[265,35.22,5.15,13.25],[300,34.96,5.24,12.94],
  [311,34.88,6.71,12.94],[347,34.61,6.72,12.99],[361,34.36,6.7,13.05],
  [385,33.82,5.6,13.15],[400,33.43,5.67,13.24],[443,32.57,5.85,13.35],
  [455,32.35,7.49,11.16],[470,32.22,6.38,13.9],[490,32.37,6.43,13.97],
  [527,32.78,6.55,14.14],[545,32.98,6.63,14.22],[551,33.04,6.10,13.32],
  [566,33.44,5.94,13.54],[580,33.74,6,13.7],[590,34,6,13.7]
];
export function section(v){
  let i=1;
  while(i<sections.length-1&&v>sections[i][0])i++;
  const a=sections[i-1],b=sections[i],s=clamp((v-a[0])/(b[0]-a[0]));
  const west=mix(a[2],b[2],s),east=mix(a[3],b[3],s);
  return {z:mix(a[1],b[1],s),west,east,centre:(west+east)/2,half:(east-west)/2};
}

// Milieu des bandes de 2,98 m tracées dans blender/architecture/quartier.py.
export const bandes=[275.19,351.58,385.75,453.11,468.39,548.29,569];

export function project(u,v,z){
  const a=u-origin[0],b=v-origin[1],c=z-origin[2]-(u*u+v*v)/14600000;
  const depth=a*forward[0]+b*forward[1]+c*forward[2];
  const k=focus*sensor.height/depth;
  return {x:sensor.width*.5+k*(a*right[0]+b*right[1]+c*right[2]),
    y:sensor.height*.5+k*(a*down[0]+b*down[1]+c*down[2]),depth,k};
}

// Foyers à portée des passants, extraits de blender/lumiere/lampes.json.
// Les consoles ont la même hauteur estimée et le même flux que dans Cycles.
export const lamps=[
  [14.256,263.12],[14.648,279.368],[14.77,290.6],[14.493,310.424],
  [4.858,329.857],[14.452,347.142],[14.22,396.921,7],[3.956,408.833],
  [14.732,421.211],[3.732,437.237],[14.87,460.921],[3.796,473.522],
  [16.564,493.371],[3.878,510.261],[16.919,520.709],[4.06,541.519]
].map(([u,v,h=6.4])=>({u,v,z:section(v).z+h}));

// Même implantation des boîtiers et des trois lentilles que quartier.py.
// Un véhicule s'arrête avant le passage peint, en amont du boîtier.
export const signals=[
  {u:13.7,v:348.6,top:37.4,line:348.25,crossing:351.58,side:367.8,offset:0},
  {u:15.06,v:552.11,top:35.95,line:545.12,crossing:548.29,side:560.4,offset:25}
];
export const lensPosition=(s,level)=>[s.u,s.v-.225,s.top-.45+.241*level];
export const lens=(s,level)=>project(...lensPosition(s,level));
