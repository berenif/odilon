// Six devantures de la maquette. Les métiers et les horaires sont fictifs.
// Les numéros V sont des mètres depuis le point de prise de vue.
import {sun} from './odilon-soleil.js';
import {cle,tirage} from './odilon-hasard.js';

export const lieux={
  pain:   {v:328.2,  u:15.394,nom:'Le Four du matin',color:0xb75436},
  porche: {v:346.6,  u:15.394,nom:'La porte verte',color:0x326358},
  cour:   {v:415.7,  u:14.621,nom:'La cour des ateliers',color:0x426580},
  bureau: {v:433.61, u:14.621,nom:'Le bureau de dessin',color:0x48586e},
  galerie:{v:488.9,  u:16.912,nom:'La petite galerie',color:0x923942},
  table:  {v:510.572,u:16.912,nom:'La table du passage',color:0x4e704b}
};
export const points=Object.keys(lieux);
// Le présentoir et la file sont exprimés dans le même repère le long
// de la façade. La file côté étal commence au-delà du dernier montant.
export const fournil={centre:1.332,bord:.797,demi:.402,depart:.629,arrivee:1.427,fond:2.274};
export const passagePorte=(v,age)=>v===lieux.pain.v?(age-.048)/.59:(age+.443)/.659;
const amont=[1.73,2.84,3.98],aval=amont.map(x=>x+.527);
export const fileAttente=(nom,dir)=>nom==='pain'&&dir<0?aval:amont;
// Travées proposées dans les emprises Est de quartier.py. Le décalage
// longitudinal garde les oriels hors des potences et du panneau du four.
// Appui du premier plancher, entre-deux et saillie en mètres.
export const travees={
  pain:   {decalage:-2.75,sol:3.98,pas:3.18,saillie:1.04},
  porche: {decalage: 2.26,sol:3.82,pas:3.42,saillie:.81},
  cour:   {decalage:-2.36,sol:4.08,pas:3.48,saillie:.61},
  bureau: {decalage: 1.71,sol:3.88,pas:3.40,saillie:.69},
  galerie:{decalage:-2.27,sol:3.76,pas:3.19,saillie:.94},
  table:  {decalage: 5.87,sol:3.64,pas:3.10,saillie:1.48}
};
export const jourLocal=sec=>Math.floor((sec+sun(sec*1000).offset*3600)/86400);

const cache=new Map();
export function calendrier(seed,day){
  const key=seed+'/'+day;
  if(cache.has(key))return cache.get(key);
  // Les sorties commencent après 4 h. Le décalage de midi reste correct
  // pour tous les départs du jour, même une nuit de changement d'heure.
  const midi=day*86400+43200,soleil=sun(midi*1000);
  const date=new Date(day*86400000),year=date.getUTCFullYear();
  const base=day*86400-soleil.offset*3600,month=date.getUTCMonth()+1;
  const weekday=date.getUTCDay(),weekend=weekday===0||weekday===6;
  const cycle=cle(seed,year),keyDay=cle(seed,soleil.yearDay);
  const mmdd=month*100+date.getUTCDate();
  const leave=(n,m,from,length)=>month===m&&date.getUTCDate()>=from+(cle(cycle,n)%5)&&
    date.getUTCDate()<from+(cle(cycle,n)%5)+length;
  // Vacances du quartier, sans dépendance à un calendrier téléchargé.
  const fete=[101,501,714,815,1225].includes(mmdd);
  const conges=mmdd>=707&&mmdd<=831||mmdd>=1221||mmdd<=104||leave(41,2,11,11)||leave(43,4,9,10);
  const scolaire=!weekend&&!conges&&!fete;
  const saison=month===12||month<=2?'winter':month>=6&&month<=8?'summer':'mid';
  const ranges={};
  function ouvre(name,on,...hours){
    const id=cle(keyDay,114+points.indexOf(name));
    ranges[name]=on?hours.map(([a,b],i)=>[
      base+Math.round(a*3600+350*(tirage(id,2*i)-.5)),
      base+Math.round(b*3600+460*(tirage(id,2*i+1)-.5))
    ]):[];
  }
  ouvre('pain',weekday!==1&&!fete&&!leave(39,8,2,14),[6.58,weekday===0?13.35:19.65]);
  ouvre('cour',weekday!==0&&!fete,[8.6,weekday===6?15:19.48]);
  ouvre('bureau',!weekend&&!fete&&!leave(40,8,7,9),[8.26,19.24]);
  ouvre('galerie',weekday>=2&&!fete&&!leave(38,8,4,19),[10.62,13.2],[14.25,weekday===4?20.72:18.9]);
  ouvre('table',weekday!==0&&!fete&&!leave(46,8,12,10),[11.7,14.67],[18.85,weekday>=5?23.53:22.98]);
  ranges.porche=[[day*86400-sun(day*86400000).offset*3600,base+86400]];
  const plan={seed,day,key:keyDay,base,month,year,mmdd,weekday,weekend,conges,scolaire,saison,ranges,
    expo:cle(seed,Math.floor((day+3)/28))%5,vernissage:weekday===4&&date.getUTCDate()<=7,
    parti:slug=>leave(slug,8,3+cle(seed,slug)%12,12+cle(seed,slug+83)%4)};
  if(cache.size>=100)cache.delete(cache.keys().next().value);
  cache.set(key,plan);
  return plan;
}

export function ouvert(plan,nom,t){
  return plan.ranges[nom].some(([a,b])=>t>=a&&t<b);
}

// Activité de chaque devanture au moment du dessin. Les clients font
// pivoter la porte. Les seuils restent libres devant le store déplié.
export function facades(plan,t,actors,portes){
  return points.map(nom=>{
    const {v}=lieux[nom],ranges=plan.ranges[nom];
    const open=ouvert(plan,nom,t);
    let porte=portes?.[v]??0,store=0,lampe=0;
    for(const [a,b] of ranges){
      store=Math.max(store,Math.min(1,(t-a+16)/16,(b-t+12)/12));
      const prep=nom==='pain'?4400:nom==='table'?3520:1400;
      if(t>=a-prep&&t<=b+1280)lampe=open?1:.54;
    }
    for(const p of actors){
      if(p.type!=='walk'||p.side!==-1)continue;
      if(nom==='pain'&&p.commerce?.nom==='pain'&&p.state==='shop'&&!p.courier&&!p.receiver)continue;
      if(p.fromDoor&&Math.abs(p.originX-v)<.4||Math.abs(p.exitX-v)<.4||p.receiver||
        p.courier&&p.state==='shop'){
        const sort=p.seuilSortie!=null&&p.rejoin&&p.state==='walk'&&p.originX===v;
        const entre=nom==='pain'&&p.entering&&p.exitX===v&&p.seuilU!=null;
        const course=sort?passagePorte(v,t-p.start):entre?(1.285-(p.u-p.seuilU))/.883:1;
        const age=Math.max(0,Math.min(1,course));
        porte=Math.max(porte,Math.min(age*age*(3-2*age),(1.82-Math.abs(p.v-v))/1.08));
      }
    }
    if(nom==='porche')lampe=.18+porte*.82;
    return {nom,open,porte,store,lampe,time:t,expo:plan.expo,season:plan.saison,
      guirlande:plan.month===12||plan.mmdd<=106};
  });
}
