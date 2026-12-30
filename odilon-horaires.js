// Les heures sont des choix de mise en scène, sur l'horloge civile du balcon.
// Les identifiants viennent de circuits.webp, indépendants du recadrage.
import {clamp,smooth} from './odilon-stage.js';
import {hash} from './odilon-vent.js';

// Un même circuit pour les carreaux, la lampe et le retour sur le tableau.
// Le premier nombre identifie le circuit, les quatre suivants son emprise
// dans le capteur. Les horaires des grandes baies doivent rester lisibles.
export const bays=[
  [1,602,658,769,864,'bureau'],
  [2,460,1176,622,1434,'entretien'],
  [3,716,1166,867,1428,'bureau'],
  [4,2044,769,2126,878,'lucarne'],
  [5,2036,1030,2130,1153,'salon'],
  [6,2037,898,2085,1026,'cuisine'],
  [7,2212,894,2286,952,'salon'],
  [8,1775,994,1812,1047,'salon'],
  [9,1777,1159,1815,1215,'cuisine'],
  [10,1592,1341,1701,1440,'lucarne'],
  [11,2695,843,2867,1002,'bureau'],
  [12,2997,1180,3190,1440,'entretien'],
  [13,28,1010,118,1245,'bureau'],
  [14,1779,1267,1826,1359,'commerce']
];
const profiles=new Map(bays.map(([id,,,,,use])=>[id,use]));

// Garder les horaires de la veille après minuit. Une absence peut durer
// toute la soirée ou juste le temps d'un repas. Les quelques veilleuses
// ne dépendent pas de la date, y compris au changement de jour de service.
function roomLevel(i,use,clock){
  const {hour,date,weekend,late,altitude}=clock;
  const seed=i*353.01;
  const a=hash(seed+11),b=hash(seed+59),c=hash(seed+79);
  const day=hash(seed+date*13),shift=hash(seed+date*7)-.5;
  const nightlight=use==='veille'&&c<.31?.32+.53*a:0;
  let wake=5.52+2.42*a+shift*.77+(weekend?.83:0);
  let leave=wake+.55+b*1.14;
  let start=16.48+3.46*b+.88*shift;
  let end=21.14+3.66*c+1.12*shift+(late?.67:0);
  let away=false;
  switch(use){
    case 'bureau':
      wake=7.04+1.48*b;leave=12;
      start=12;end=18.41+2.63*a+shift;
      away=weekend&&day>.11;
      break;
    case 'entretien':
      wake=5.28+.86*a;leave=10;
      start=17+.66*b;end=20.88+1.87*c+shift;
      away=weekend&&day>.31;
      break;
    case 'commerce':
      wake=7.8+b;leave=12;
      start=12;end=21.95+1.51*c+shift;
      break;
    case 'salon':
      start=17.36+1.8*b;end=22.72+1.23*a+shift;
      break;
    case 'cuisine':
      start=18.17+1.22*b;end=20.59+1.5*b+shift;
      break;
    case 'lucarne':
      start=17.1+1.47*b;end=23.51+1.46*b+.7*shift;
      break;
    case 'veille':
      start=16+4*b;end=23.54+3.72*a+.4*shift;
      away=day<.085;
      break;
    default:
      away=day<.11;
  }
  if(away)return nightlight;
  const span=(from,to)=>smooth(from,from+.024,hour)*(1-smooth(to,to+.024,hour));
  const evening=span(start,end);
  const breakAt=19.93+2.12*b+shift;
  const quiet=!use&&a<.32?1-span(breakAt,breakAt+.17+c*.54):1;
  const daylight=1-smooth(-2+2*a,1.35+4.75*c,altitude);
  return Math.max(nightlight,(.71+.45*a)*daylight*Math.max(span(wake,leave),evening*quiet));
}

export function circuits(l){
  const previous=l.h<4;
  const date=previous?l.yesterday:l.yearDay,day=(new Date(l.sunrise).getUTCDay()+(previous?6:0))%7;
  const hour=l.h+(previous?24:0),altitude=l.altitude-.96*l.rain-.61*l.snow;
  const clock={hour,date,weekend:day===0||day===6,late:day===5||day===6,altitude};
  const lamps=(1-smooth(-5.3,1.72,altitude))*(1.17+.91*l.night);
  const rooms=(1-smooth(-4.3,6.1,altitude))*(.54+.89*l.night+.33*l.soleil);
  if(lamps<.00001&&rooms<.00001)return {lamps,rooms};
  const homes=new Float32Array(1024),city=new Float32Array(256);
  const rest=smooth(23.86,24.38,hour)+1-smooth(5.42,6.77,hour);
  // 0, éclairage de la chaussée. La terrasse, Lorette, le Sacré-Cœur
  // et le bandeau de pierre ont chacun une extinction ou une réduction.
  city[0]=1;
  city[1]=.055+.945*smooth(6.83,6.92,hour)*(1-smooth(23.17,23.28,hour));
  city[2]=1-.71*rest;
  city[3]=1-.59*rest;
  city[4]=1-.89*rest;
  city[5]=.14+.86*smooth(5.74,5.79,hour)*(1-smooth(24.72,24.83,hour));
  for(let i=6;i<city.length;i++)city[i]=roomLevel(i+1024,'veille',clock);
  for(let i=1;i<homes.length;i++)homes[i]=roomLevel(i,profiles.get(i),clock);
  // Le résidu diffus, hors de portée d'une baie identifiable.
  homes[0]=clamp((1-smooth(21.3,25.9,hour))*smooth(5.62,8.35,hour));
  return {lamps,rooms,homes,city};
}
