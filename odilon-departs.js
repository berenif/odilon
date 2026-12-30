// Les rendez-vous suivent l'horloge de Paris comme les vitrines. Les trajets
// se mesurent en secondes réelles, même la nuit du changement d'heure.
import {sun} from './odilon-soleil.js';
import {cle,tirage} from './odilon-hasard.js';
import {activity,vehicle} from './odilon-trafic.js';

const pick=(list,r)=>list[Math.floor(r*list.length)];
const vitrines=[328.2,346.6,415.7,425.5,433.61,488.9,510.572,539.5];
const passages=[351.58,351.58,385.75,548.29];

export function habitues(seed,sec){
  const {h,yearDay,sunrise,offset}=sun(sec*1000);
  // Le passage à l'heure d'été ou d'hiver précède la première sortie.
  // Une consultation de nuit doit déjà donner le programme du matin.
  const jour=cle(seed,yearDay);
  const origine=Math.round(sec-h*3600)+(h<4?offset-sun(sunrise).offset:0)*3600;
  const weekend=[0,6].includes(new Date(sunrise).getUTCDay());
  const list=[];
  function outing(n,at,kind,x,options){
    const person=cle(seed,8101+n),id=cle(jour,8101+n);
    list.push({person,id,at,kind,x,side:-1,dir:x>337?-1:1,regular:true,...options});
  }
  const heure=(n,base,spread)=>origine+Math.round(3600*base+spread*(tirage(jour,n)-.5));
  if(tirage(jour,711)>.13)
    outing(1,heure(712,weekend?8.7:7.43,2220),'run',260,{exitX:488.9});
  const coffee=heure(713,weekend?10.4:8.56,1440);
  const group=cle(jour,714),until=coffee+116;
  outing(2,coffee,'meet',260,{group,until,goalX:342.4,exitX:415.7});
  if(tirage(jour,715)>.16)
    outing(3,coffee+42+Math.floor(12*tirage(jour,716)),'meet',346.6,
      {fromDoor:true,group,index:1,until,goalX:342.4,exitX:279});
  outing(4,heure(717,19.42,2860),'dog',260,{exitX:415.7});
  return list;
}

// Une occasion par créneau, à une seconde irrégulière. Les identifiants
// dépendent du créneau absolu et de la famille de trajet, jamais des voisins.
export function departs(seed,minute){
  const start=minute*60;
  const day=sun((start+30)*1000),flow=activity({...day,rain:0,snow:0});
  const key=cle(seed,minute),list=[];
  const put=trip=>list.push({...trip,at:Math.floor(trip.at*8)/8});
  const pulse=.78+.44*tirage(seed,Math.floor(minute/3));
  for(let i=0;i<10;i++){
    const id=cle(key,100+i),r=k=>tirage(id,300+k);
    if(r(0)>.69*flow.cars*pulse)continue;
    const at=start+6*i+.25+5.33*r(1);
    const type=r(2)<.066?'kick':vehicle(id,flow);
    const speed=(type==='bike'||type==='kick'?2.96+2.07*r(3):
      type==='scooter'?5.46+2.51*r(3):5.91+3.26*r(3));
    const stopV=['car','compact','taxi','saloon'].includes(type)&&r(4)<.105?
      (r(5)<.5?496:524):undefined;
    put({at,id,type,speed,stopV});
  }
  const inbound=.53+.11*Math.cos((day.h-8)*Math.PI/12);
  for(let i=0;i<8;i++){
    const id=cle(key,200+i),r=k=>tirage(id,400+k);
    if(r(0)>.92*flow.people*pulse)continue;
    const dir=r(1)<inbound?1:-1,at=start+7.5*i+.14+7.1*r(2);
    const n=r(3);
    const kind=n<.19?'cross':n<.31?'groceries':n<.38?'phone':n<.45?'shop':
      n<.50?'run':n<.60?'shelter':n<.64?'dog':'walk';
    const side=r(4)<.76||['shop','shelter','dog'].includes(kind)?-1:1;
    // Deux arrivées en sens opposés se présentent à des potelets différents.
    const goalX=kind==='cross'?(r(5)<.095?pick([309,330,430],r(6)):pick(passages,r(6)))+.76*side:
      kind==='shop'?pick(vitrines,r(6)):kind==='phone'?pick([320,338,492],r(6)):
      kind==='dog'?329.948:kind==='shelter'?pick([328.2,346.6,488.9],r(6)):undefined;
    const target=goalX??pick([312,330,350,399,420,480,520],r(7));
    const doors=[260,302,328.2,346.6,415.7,433.61,460,488.9,510.572,539.5,555];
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
  // Un rendez-vous a une heure limite commune. Un contretemps peut
  // laisser le premier arrivé seul devant la vitrine.
  if(tirage(key,501)<.31*flow.people){
    const group=cle(key,502),n=tirage(key,503)<.25?3:2;
    for(let i=0;i<n;i++){
      const id=cle(group,510+i),from=i!==0;
      put({id,group,index:i,at:start+(from?20+6*i:0)+6*tirage(id,511),
        x:from?346.6:302,dir:from?-1:1,fromDoor:true,side:-1,
        kind:'meet',goalX:342.4,until:start+73,exitX:from?260:415.7});
    }
  }
  for(const a of habitues(seed,start))if(a.at>=start&&a.at<start+60)put(a);
  return list.sort((a,b)=>a.at-b.at||a.id-b.id);
}
