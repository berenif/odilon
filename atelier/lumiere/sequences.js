// Reconstitutions autonomes. Le jeu n'importe jamais ces bulletins.
import {sun} from '../../docs/odilon-soleil.js';
import {clamp,mix} from '../../docs/odilon-stage.js';
import {Weather,conditions} from '../../docs/odilon-meteo.js';
import {drift,shadeAt} from '../../docs/odilon-eclaircies.js';
import {sunVector} from '../../docs/odilon-eclairement.js';
import {origin} from '../../docs/odilon-voie.js';

import {report,dry,rushHour} from '../../docs/controle/pointe.js';
export {rushHour};

const minute=60000;
const start=Date.UTC(2026,8,14,14);
const summer=sun(Date.UTC(2026,5,21,12));
const winter=sun(Date.UTC(2026,11,21,12));

// Minutes depuis 16 h à Paris, fraction de nuages, visibilité, transmission,
// éclairement diffus de référence, précipitations (mm/h) et vent transversal.
const reports=[
  [0,.25,32900,.97,165,0,2.4],
  [15,.25,32900,.97,165,0,2.4],
  [30,.28,29500,.94,167,0,2.8],
  [45,.34,26800,.89,174,0,3.8],
  [60,.44,20700,.79,186,0,4.2],
  [75,.64,14200,.59,191,0,5.6],
  [90,.84,7690,.27,168,.19,7.3],
  [105,.96,4150,.01,151,1.63,7.9],
  [120,1,2420,0,105,6.7,7.5],
  [135,1,1810,0,112,8.5,6.1],
  // Coupure de 18 h 20 à 19 h 36. Dernière donnée à 18 h 15.
  [216,.43,22800,.82,168,0,3.6],
  [225,.36,24800,.89,148,0,3.9],
  [240,.38,26500,.93,152,0,3.2],
  [255,.41,24600,.92,171,0,3],
  [270,.38,23200,.92,174,0,2.3],
  [285,.32,21800,.95,169,0,1.9],
  [300,.34,19800,.95,173,0,2.3],
  [315,.37,21800,.95,173,0,2.1]
];

// Le défilement ralentit pendant l'arrivée de l'averse et le rétablissement.
// Ces repères conservent le temps réel de séchage et de perte du bulletin.
const timing=[[0,0],[.12,59],[.16,75],[.19,77],[.23,90],[.27,92],[.30,105],[.34,107],
  [.37,120],[.4,122],[.46,140],[.55,185],[.63,216],[.69,218],[.77,237],[.88,265],[1,324]];
function minutes(k){
  let i=1;
  while(i<timing.length-1&&k>timing[i][0])i++;
  const [a,b]=timing[i-1],[c,d]=timing[i];
  return mix(b,d,(k-a)/(c-a));
}

const copy=w=>Object.assign(Object.create(Weather.prototype),w);
function history(){
  const w=dry(start),store=[];
  for(let m=0;m<=324;m++){
    const at=start+m*minute;
    const values=reports.find(r=>r[0]===m);
    if(values){
      const data=report(at,...values.slice(1));
      if(!m)w.report=data;
      else w.record(at,data);
    }
    conditions(at,w);
    store.push(copy(w));
  }
  return store;
}

let days;
function rain(k){
  days??=history();
  const m=minutes(k),at=Math.round(start+m*minute);
  const w=copy(days[Math.floor(m)]);
  const weight=w.weight(at);
  const link=m<140?'Bulletins simulés':m>=216?'Connexion rétablie':
    weight===1?'Coupure · dernier bulletin':weight===0?'Simulation locale':
    'Coupure · '+Math.round(100*(1-weight))+' % de simulation';
  return {at,link,weight,received:w.report.at,light:conditions(at,w)};
}

const vis=[450,600,1000,1800,3000,8000,20000,45000];
function fog(k){
  const a=k*(vis.length-1),index=Math.min(vis.length-2,Math.floor(a));
  const visibility=Math.exp(mix(Math.log(vis[index]),Math.log(vis[index+1]),a-index));
  const at=start+45*minute,w=dry(at);
  w.report=report(at,.39,visibility,.69,165,0,1.5);
  return {at,link:'Lumière fixe',light:conditions(at,w)};
}

function solstice(k,date){
  const at=date.noon+Math.round((k*2-1)*(date.noon-date.sunrise+69*minute));
  const w=dry(at);
  w.report=report(at,.245,32800,.985,153,0,2.6);
  return {at,link:'Ciel dégagé',light:conditions(at,w)};
}

// Les repères de prise.json sont en mètres dans les axes de la rue.
// Fraction du soleil direct qui traverse le nuage, avant l'ombre du bâti.
const sightlines=[
  [12.88,133.4,60.09], // angle de la terrasse est
  [13.7,348.6,37.4],   // feu à mi-rue
  [10.64,582.7,54.64], // fronton de Notre-Dame-de-Lorette
  [36.26,1794.95,208.25] // croix du dôme
];
export function openings(light){
  const [x,y,z]=sunVector(light);
  return sightlines.map(([u,v,h])=>{
    const height=(h-origin[2])/z;
    return 1-.91*shadeAt(light.cloudsAbove,u-origin[0]-height*x,v-origin[1]-height*y);
  });
}
function clearings(k){
  const t=k*sequences.eclaircies.duration;
  const at=Date.UTC(2026,5,21,12)+Math.round(t*1000),w=dry(at);
  w.report={...report(at,.57,25500,.82,140,0,4),along:8,speed:Math.hypot(4,8),gust:12};
  const light=conditions(at,w);
  // Le curseur fixe le vent cumulé, même lors d'un saut en arrière.
  light.displacement=drift(light,t);
  light.travel=t*(light.cross+.31*light.wind)/3052;
  return {at,link:'Vent de 32 km/h',light};
}

export const sequences={
  pluie:{name:'Après l’averse',date:'14 septembre',duration:88,initial:0,
    stops:[[0,'Soleil'],[.19,'Nuages'],[.404,'Averse'],[.54,'Coupure'],[.69,'Éclaircie'],
      [.77,'Couchant'],[.88,'Heure bleue'],[1,'Nuit']],read:rain},
  rue:{name:'La rue au crépuscule',date:'19 octobre',duration:72,initial:0,
    stops:[[0,'Départ'],[.16,'Vélos'],[25/72,'Lorette'],[.5,'Orange'],
      [42/72,'Traversée'],[51/72,'Reflets'],[61/72,'File'],[1,'Vert']],read:k=>rushHour(k*72)},
  eclaircies:{name:'Éclaircies',date:'21 juin',duration:70,initial:0,
    stops:[[0,'Lorette'],[20/70,'Terrasse'],[38/70,'Rue'],[1,'Sacré-Cœur']],read:clearings},
  brume:{name:'Dans la brume',date:'14 septembre',duration:26,initial:4/7,
    stops:vis.map((v,i)=>[i/7,v<1000?v+' m':(v/1000).toLocaleString('fr-FR')+' km']),read:fog},
  juin:{name:'Solstice de juin',date:'21 juin',duration:108,initial:.5,
    stops:[[0,'Aube'],[.0623,'Lever'],[.215,'Appui'],[.5,'Midi solaire'],[.72,'Après-midi'],
      [.898,'Soir'],[1,'Nuit']],read:k=>solstice(k,summer)},
  decembre:{name:'Solstice de décembre',date:'21 décembre',duration:93,initial:.5,
    stops:[[0,'Aube'],[.1091,'Lever'],[.29,'Matin'],[.5,'Midi solaire'],[.72,'Après-midi'],
      [.862,'Soir'],[1,'Nuit']],read:k=>solstice(k,winter)}
};

export function sceneAt(name,k){
  const track=sequences[name];
  k=clamp(k);
  const state=track.read(k);
  // Même champ quand on revient au même point de lecture, dans les deux sens.
  state.light.travel??=name==='brume'?0:k*.084;
  return {...state,t:name==='brume'?1.25:k*track.duration};
}
