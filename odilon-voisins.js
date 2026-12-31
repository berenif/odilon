// La graine et la date d'origine redonnent les habitudes des jours absents.
// Le journal complète les jours vécus, du point de vue de chaque habitant.
import {annees,parcours} from './odilon-annees.js';
import {souvenirs} from './odilon-souvenirs.js';
import {cle,tirage} from './odilon-hasard.js';
import {calendrier,jourLocal,ouvert} from './odilon-adresses.js';

const portrait=(slug,nom,signature,accent,coat,speed,stride,lean,arm)=>({
  slug,nom,signature,accent,coat,profile:{speed,stride,lean,arm}
});
// La coupe, le port de tête, la cadence et l'accessoire survivent à
// plusieurs changements de manteau. Les quatre premiers gardent leur clé.
export const habitants=[
  portrait('nora','Nora','cap',0xf3c44c,0x35466b,1.58,1.53,.036,.31),
  portrait('andre','André','hat',0xcb9b5b,0x494941,1.18,1.29,.108,.16),
  portrait('madeleine','Madeleine','scarf',0xd95641,0x395b65,1.27,1.33,.047,.21),
  portrait('sam','Sam','pack',0xc57a32,0x364a3c,1.46,1.48,.058,.17),
  portrait('luc','Luc','cap',0xeddfb7,0x67503a,1.53,1.35,.076,.25),
  portrait('alma','Alma','bun',0x973b3c,0x353544,1.41,1.59,.005,.14),
  portrait('samir','Samir','scarf',0xdbbe62,0x425444,1.62,1.42,.09,.26),
  portrait('chiara','Chiara','hat',0xde9455,0x7d3649,1.29,1.21,.025,.32),
  portrait('yan','Yan','pack',0x698696,0x614032,1.55,1.57,.087,.19),
  portrait('pauline','Pauline','satchel',0xb75933,0x303c5e,1.37,1.29,.029,.27),
  portrait('abel','Abel','cap',0x417064,0x95764a,1.44,1.61,.045,.244),
  portrait('lila','Lila','scarf',0x489996,0x6e3b4c,1.61,1.54,.064,.23),
  portrait('mado','Mado','hat',0xaa5263,0x777152,1.16,1.18,.103,.155),
  portrait('emile','Émile','satchel',0xb78135,0x405971,1.31,1.58,.08,.134),
  portrait('solene','Solène','pack',0xf0af42,0x9f4b39,1.5,1.32,.014,.324),
  portrait('louise','Louise','bun',0xae9264,0x52505f,1.48,1.41,.03,.165),
  portrait('felix','Félix','cap',0x863a43,0x506651,1.64,1.57,.082,.231),
  portrait('rose','Rose','scarf',0xb4d0bd,0x754054,1.21,1.36,.008,.17),
  portrait('marcel','Marcel','cap',0xcc773e,0x345368,1.43,1.45,.085,.19),
  portrait('ines','Inès','bun',0xdfb251,0x3c563f,1.57,1.4,.046,.263)
];
const annuaire=new Map(habitants.map((p,i)=>[p.slug,{...p,index:i+1}]));
export const liens=[
  ['andre','madeleine',4],['andre','luc',2],['madeleine','mado',3],['madeleine','lila',2],
  ['nora','sam',2],['nora','felix',2],['sam','mado',3],['sam','luc',1],
  ['luc','chiara',3],['luc','samir',2],['samir','ines',3],['alma','marcel',3],
  ['alma','louise',4],['alma','chiara',2],['abel','emile',3],['emile','marcel',1],
  ['yan','pauline',4],['pauline','abel',2],['lila','felix',1],
  ['felix','rose',4],['louise','solene',2],['rose','chiara',1],['mado','luc',2]
];

// Une visite est un intervalle passé à l'intérieur. Les temps d'approche
// incluent le trajet depuis le domicile. Un jour de fermeture ne compte
// jamais dans l'histoire commune, ni une course sans l'autre personne.
function courses(plan,arrival){
  const {base,key,day,weekday,parti}=plan;
  const t=base+Math.round((weekday===0?9.5:8.06)*3600+(tirage(key,340)-.5)*1060);
  const visits={};
  if(!ouvert(plan,'pain',t))return visits;
  if(!parti(14)&&!(weekday===6&&tirage(key,341)<.26)&&tirage(key,342)<.91)
    visits.emile=[t,t+148+cle(key,343)%97];
  if(day>arrival&&!parti(15)&&tirage(key,344)<.83){
    const time=t+Math.round((tirage(key,345)-.5)*554);
    visits.solene=[time,time+119+cle(key,346)%103];
  }
  return visits;
}

// Les permanences du mardi et du vendredi rapprochent deux familles.
// La fête de l'école et les congés d'été interrompent cette habitude.
function permanence(p){
  return p.scolaire&&(p.weekday===2||p.weekday===5)&&p.ranges.cour.length>0&&
    !p.parti(12)&&!p.parti(17)&&!p.parti(18)&&tirage(p.key,348)<.84;
}

export function memoire(plan,firstDay){
  const {seed,day}=plan;
  const arrival=firstDay+2+cle(seed,451)%5;
  const episodes=[];
  let points=0,rencontres=0,last,ensemble=0,services=0;
  // Sept semaines suffisent pour entretenir une amitié de voisinage.
  // Une longue absence espace les salutations. On ne recompte jamais
  // une rencontre quand la fenêtre est rouverte ou quand un onglet dort.
  for(let d=day-49;d<day;d++){
    const hier=calendrier(seed,d);
    // On estime une présence commune à partir des intervalles de visite.
    // Un retardataire et la personne qui l'attend n'en gardent pas le même souvenir.
    function rencontre(a,b,h,kind='met',both=true){
      if(d<firstDay)return;
      const e={day:d,at:hier.base+Math.round(h*3600),kind,estimated:true};
      episodes.push({...e,who:a,other:b});
      if(both)episodes.push({...e,who:b,other:a});
    }
    if(d>=firstDay){
      const {parti,ranges,weekday:j,key}=annees(hier,firstDay);
      if(!parti(2)){
        const venue=!parti(3)&&tirage(key,715)>=.16;
        rencontre('andre','madeleine',hier.weekend?10.4:8.56,venue?'met':'missed',venue);
      }
      if(permanence(hier))rencontre('lila','rose',j===3?12.68:16.87);
      if(!parti(9)&&!parti(10)&&ranges.bureau.length&&ranges.table.length&&j!==3&&j!==5)
        rencontre('yan','pauline',12.46);
      if(!parti(6)&&!parti(16)&&ranges.galerie.length&&ranges.table.length&&(j===4||j===6))
        rencontre('alma','louise',13.28);
      if(!parti(4)&&!parti(13)&&tirage(key,719)<.4)rencontre('sam','mado',19.45,'greet');
      if(!parti(5)&&!parti(8)&&ranges.pain.length&&j%2)rencontre('chiara','luc',7,'greet');
      if(!parti(17)&&!parti(18))rencontre('felix','rose',hier.weekend?12:19,'together');
      if(!parti(19)&&!parti(6)&&ranges.galerie.length&&(j===2||j===5||hier.vernissage))
        rencontre('marcel','alma',10.58,'greet');
      if(!parti(20)&&!parti(7)&&ranges.table.length&&j!==4)rencontre('ines','samir',11.24,'greet');
    }
    if(permanence(hier))services++;
    if(d<=arrival)continue;
    const {emile:a,solene:b}=courses(hier,arrival);
    if(!a||!b)continue;
    const overlap=Math.min(a[1],b[1])-Math.max(a[0],b[0]);
    if(overlap<42)continue;
    rencontre('emile','solene',(Math.max(a[0],b[0])-hier.base)/3600);
    last=d;rencontres++;ensemble+=overlap;
    points+=(overlap>95?1.3:1)*(day-d<=21?1:.5);
  }
  if(day-last>10)points*=.6;
  const niveau=points>=8?4:points>=4.5?3:points>=2.2?2:points>0?1:0;
  return {arrival,rencontres,ensemble,last,niveau,episodes,courses:courses(plan,arrival),
    permanence:permanence(plan),services};
}

export function voisinage(seed,sec,since,events){
  const day=jourLocal(sec);
  const firstDay=since==null?-100000:jourLocal(since);
  const plan=annees(calendrier(seed,day),firstDay);
  const histoire=memoire(plan,firstDay);
  const ties=Object.fromEntries(habitants.map(p=>[p.slug,{}]));
  const ecole=histoire.services>=6?3:histoire.services>=3?2:1;
  for(const [a,b,n] of liens.concat([['emile','solene',histoire.niveau],['lila','rose',ecole]])){
    ties[a][b]=n;ties[b][a]=n;
  }
  const people={};
  for(const [slug,{index,profile,signature,coat,accent}] of annuaire){
    const person=cle(seed,8101+index),id=cle(plan.key,8101+index);
    const outfit=plan.saison;
    const alternative=tirage(id,461)<.31;
    const teint=alternative?(outfit==='winter'?0x313947:outfit==='summer'?0xcac1a3:0x697077):coat;
    people[slug]={person,resident:slug,regular:true,profile,signature,coat:teint,accent,outfit,
      ties:ties[slug],id};
    parcours(people[slug],plan,histoire.arrival);
  }
  souvenirs(people,plan,histoire.episodes??[],events);
  return {histoire,people,plan};
}
