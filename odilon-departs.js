// Les rendez-vous suivent l'horloge de Paris comme les vitrines. Les trajets
// se mesurent en secondes réelles, même la nuit du changement d'heure.
import {distribuer,habiller,passagesFamiliers} from './odilon-sorties.js';
import {programme} from './odilon-routines.js';
import {clientsDuJour} from './odilon-commerces.js';
import {ouvert,lieux} from './odilon-adresses.js';
import {sun} from './odilon-soleil.js';
import {cle,tirage} from './odilon-hasard.js';
import {activity,vehicle} from './odilon-trafic.js';
import {cruiseSpeed} from './shared/driving.js';
import {figures,rythme} from './odilon-figures.js';
import {interventions} from './odilon-imprevus.js';

const pick=(list,r)=>list[Math.floor(r*list.length)];
const vitrines=[328.2,346.6,415.7,425.5,433.61,488.9,510.572,539.5];
const passages=[351.58,351.58,385.75,548.29];

export const habitues=(seed,sec,since)=>programme(seed,sec,since).list;

// Une occasion par créneau, à une seconde irrégulière. Les identifiants
// dépendent du créneau absolu et de la famille de trajet, jamais des voisins.
export function departs(seed,minute,since,events,settings,weather){
  const start=minute*60;
  const expanded=settings===true||settings?.expanded;
  const book=programme(seed,start,since,events,settings);
  const {plan,list:trips,visitors}=book;
  const scale=settings?.flowScale??1;
  const day=sun((start+30)*1000),flow=activity({...day,rain:0,snow:0});
  const traffic=weather??flow;
  const key=cle(seed,minute),list=[];
  const put=trip=>list.push({...trip,at:Math.floor(trip.at*8)/8,
    toDoor:trip.side===-1&&trip.kind!=='cross'&&trip.exitX>=302&&trip.exitX<550});
  const pulse=.78+.44*tirage(seed,Math.floor(minute/3));
  const flux=rythme(seed,minute);
  for(let i=0;i<10;i++){
    const id=cle(key,100+i),r=k=>tirage(id,300+k);
    if(r(0)>.69*traffic.cars*pulse*flux.voitures)continue;
    const at=start+6*i+.25+5.33*r(1);
    const type=r(2)<.066?'kick':vehicle(id,traffic);
    const speed=cruiseSpeed(type,r(3));
    const stopV=['car','compact','taxi','saloon'].includes(type)&&r(4)<.105?
      (r(5)<.5?496:524):undefined;
    put({at,id,type,speed,stopV});
  }
  const inbound=.53+.11*Math.cos((day.h-8)*Math.PI/12);
  const ouverts=Object.keys(lieux).filter(n=>ouvert(plan,n,start)).map(n=>lieux[n].v);
  const doors=[260,302,...ouverts,425.5,460,539.5,555].sort((a,b)=>a-b);
  const sortie=plan.scolaire&&(Math.abs(day.h-8.32)<.24||Math.abs(day.h-16.66)<.32);
  // Les huit créneaux d'origine conservent leurs tirages. Un second
  // passage indépendant permet de doubler le flux même aux heures pleines.
  const chance=Math.min(1,(sortie?1.05:plan.conges?.78:.92)*flow.people*pulse*flux.passants);
  const slots=scale>1?16:scale>0?8:0;
  for(let i=0;i<slots;i++){
    const id=cle(key,200+i),r=k=>tirage(id,400+k);
    if(r(0)>chance*(i<8?Math.min(scale,1):scale-1))continue;
    const dir=r(1)<inbound?1:-1,at=start+7.5*(i%8)+.14+7.1*r(2);
    const n=r(3);
    const kind=n<.19?'cross':n<.31?'groceries':n<.38?'phone':n<.45?'shop':
      n<.50?'run':n<.60?'shelter':n<.64?'dog':'walk';
    const side=r(4)<.76||['shop','shelter','dog'].includes(kind)?-1:1;
    // Deux arrivées en sens opposés se présentent à des potelets différents.
    const goalX=kind==='cross'?(r(5)<.095?pick([309,330,430],r(6)):pick(passages,r(6)))+.76*side:
      kind==='shop'?pick(vitrines,r(6)):kind==='phone'?pick([320,338,492],r(6)):
      kind==='dog'?329.948:kind==='shelter'?pick(ouverts,r(6)):undefined;
    const target=goalX??pick([312,330,350,399,420,480,520],r(7));
    const entries=doors.filter(x=>(target-x)*dir>10);
    const exits=doors.filter(x=>(x-target)*dir>10);
    const x=pick(entries,r(11))??(dir===1?260:555);
    const from=side===1||r(8)<.16?(dir===1?260:555):x;
    const exitX=side===1||!exits.length?undefined:pick(exits,r(9));
    const a={at,id,kind,goalX,dir,side,x:from,exitX,fromDoor:from!==260&&from!==555};
    if(kind==='walk'&&r(10)<.28){
      a.group=cle(id,600);
      put({...a,id:cle(id,601),index:1,x:from-1.22*dir});
    }
    put(a);
  }
  if(expanded&&since!=null)distribuer(plan,minute,list,events);
  // Un rendez-vous a une heure limite commune. Un contretemps peut
  // laisser le premier arrivé seul devant la vitrine.
  if(tirage(key,501)<.31*flow.people*flux.passants*scale){
    const group=cle(key,502),n=tirage(key,503)<.25?3:2;
    for(let i=0;i<n;i++){
      const id=cle(group,510+i),from=i!==0;
      put({id,group,index:i,at:start+(from?20+6*i:0)+6*tirage(id,511),
        x:from?346.6:302,dir:from?-1:1,fromDoor:true,side:-1,
        kind:'meet',goalX:342.4,until:start+73,exitX:from?260:425.5});
    }
  }
  const passant=a=>{
    if(a.resident||scale>=1||scale>0&&tirage(a.group??a.person??a.id,7884)<scale)put(a);
  };
  clientsDuJour(book,minute,passant);
  interventions(plan,minute,passant);
  for(const a of expanded?passagesFamiliers(plan):figures(plan))if(a.at>=start&&a.at<start+60)passant(a);
  for(const a of trips)if(a.at>=start&&a.at<start+60)put(a);
  for(const a of visitors)if(a.at>=start&&a.at<start+60)put(a);
  if(expanded)habiller(plan,list);
  return list.sort((a,b)=>a.at-b.at||a.id-b.id);
}
