// La graine et la date d'origine redonnent les habitudes des jours absents.
// Le journal complète les jours vécus, du point de vue de chaque habitant.
import {annees,parcours} from './odilon-annees.js';
import {souvenirs} from './odilon-souvenirs.js';
import {cle,tirage} from './odilon-hasard.js';
import {calendrier,jourLocal,ouvert} from './odilon-adresses.js';

// Garder les vitesses de trajet pour les rendez-vous, varier le geste et la posture.
function portrait(slug,nom,signature,speed,stride,lean,arm,height,width,cut,skin,hair,beard,glasses,style,coat,accent,repere){
  return {slug,nom,signature,accent,coat,repere,profile:{speed,stride,lean,arm,height,width,
    design:{cut,skin,hair,beard,glasses,style}}};
}
export const habitants=[
  portrait('nora','Nora','none',1.58,1.492,0.024,0.342,1.69,.381,'coils',2,0,'none',false,3,0x197679,0xe48152,'Boucles noires hautes'),
  portrait('andre','André','none',1.18,1.328,0.120,0.128,1.78,.404,'fade',5,7,'full',true,1,0x474638,0x8b9772,'Barbe blanche et lunettes'),
  portrait('madeleine','Madeleine','none',1.27,1.292,0.035,0.242,1.57,.46,'bob',6,7,'none',true,4,0x663852,0xd2a378,'Carré blanc et lunettes'),
  portrait('sam','Sam','none',1.46,1.518,0.070,0.138,1.84,.491,'short',1,0,'full',false,2,0x41475f,0x78977f,'Barbe noire et épaules larges'),
  portrait('luc','Luc','none',1.53,1.312,0.064,0.282,1.64,.482,'crop',4,2,'moustache',false,2,0x495d78,0xb98652,'Moustache brune et coupe courte'),
  portrait('alma','Alma','none',1.41,1.628,0.017,0.108,1.81,.378,'waves',5,4,'none',false,5,0x382f39,0xb86645,'Ondulations cuivrées'),
  portrait('samir','Samir','none',1.62,1.382,0.078,0.292,1.76,.463,'fade',3,0,'stubble',true,0,0x344e55,0xe5cfa5,'Tempes rasées et lunettes'),
  portrait('chiara','Chiara','none',1.29,1.248,0.037,0.288,1.59,.427,'bun',4,6,'none',true,6,0x734432,0x849d99,'Chignon gris et lunettes'),
  portrait('yan','Yan','none',1.55,1.532,0.075,0.222,1.89,.394,'waves',5,0,'none',true,3,0x3f495a,0xb46847,'Mèches noires et lunettes'),
  portrait('pauline','Pauline','satchel',1.37,1.328,0.041,0.238,1.72,.429,'bob',3,1,'none',false,1,0x57514c,0x91b4ba,'Carré brun très net'),
  portrait('abel','Abel','none',1.44,1.572,0.033,0.276,1.83,.506,'crop',4,6,'full',false,2,0x37504c,0xc5855f,'Barbe poivre et sel'),
  portrait('lila','Lila','none',1.61,1.578,0.076,0.198,1.61,.384,'tail',2,0,'none',true,4,0x734753,0x8a9873,'Queue de cheval noire et lunettes'),
  portrait('mado','Mado','none',1.16,1.142,0.091,0.187,1.53,.449,'coils',5,7,'none',false,5,0x484665,0xc77d68,'Boucles blanches'),
  portrait('emile','Émile','satchel',1.31,1.618,0.092,0.102,1.86,.413,'short',6,4,'moustache',true,0,0x524737,0x80a097,'Moustache rousse et lunettes'),
  portrait('solene','Solène','none',1.5,1.282,0.002,0.356,1.7,.397,'bob',6,5,'none',false,3,0x4a596d,0xc07582,'Carré blond'),
  portrait('louise','Louise','none',1.48,1.448,0.042,0.133,1.74,.401,'crop',1,0,'none',true,1,0x512e3b,0xd4a484,'Cheveux ras et lunettes'),
  portrait('felix','Félix','none',1.64,1.532,0.070,0.263,1.88,.448,'bun',4,2,'stubble',false,3,0x343739,0xa3795f,'Chignon brun et barbe courte'),
  portrait('rose','Rose','none',1.21,1.398,0.020,0.138,1.65,.418,'waves',6,5,'none',true,6,0x5a604d,0xce8259,'Ondulations blondes et lunettes'),
  portrait('marcel','Marcel','none',1.43,1.412,0.073,0.222,1.77,.512,'short',3,6,'moustache',false,2,0x604738,0x95abac,'Moustache grise et carrure large'),
  portrait('ines','Inès','none',1.57,1.438,0.058,0.231,1.68,.472,'tail',4,4,'none',false,0,0x314958,0xd48f69,'Queue de cheval cuivrée')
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
function courses(plan,arrival,delay){
  const {base,key,day,weekday,parti}=plan;
  const t=base+Math.round((weekday===0?9.5:8.06)*3600+(tirage(key,340)-.5)*1060);
  const visits={};
  if(!ouvert(plan,'pain',t))return visits;
  if(!parti(14)&&!(weekday===6&&tirage(key,341)<.26)&&tirage(key,342)<.91)
    visits.emile=[t,t+148+cle(key,343)%97];
  if(day>arrival&&!parti(15)&&tirage(key,344)<.83){
    const time=t+Math.round((tirage(key,345)-.5)*554)+delay;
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

export function memoire(plan,firstDay,settings){
  const {seed,day}=plan;
  // Le décalage d'une habitude s'applique aux jours absents et au jour courant.
  const delay=settings?.soleneDelaySeconds??0;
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
    const {emile:a,solene:b}=courses(hier,arrival,delay);
    if(!a||!b)continue;
    const overlap=Math.min(a[1],b[1])-Math.max(a[0],b[0]);
    if(overlap<42)continue;
    rencontre('emile','solene',(Math.max(a[0],b[0])-hier.base)/3600);
    last=d;rencontres++;ensemble+=overlap;
    points+=(overlap>95?1.3:1)*(day-d<=21?1:.5);
  }
  if(day-last>10)points*=.6;
  const niveau=points>=8?4:points>=4.5?3:points>=2.2?2:points>0?1:0;
  return {arrival,rencontres,ensemble,last,niveau,episodes,courses:courses(plan,arrival,delay),
    permanence:permanence(plan),services};
}

export function voisinage(seed,sec,since,events,settings){
  const day=jourLocal(sec);
  const firstDay=since==null?-100000:jourLocal(since);
  const plan=annees(calendrier(seed,day),firstDay);
  const histoire=memoire(plan,firstDay,settings);
  const ties=Object.fromEntries(habitants.map(p=>[p.slug,{}]));
  const ecole=histoire.services>=6?3:histoire.services>=3?2:1;
  for(const [a,b,n] of liens.concat([['emile','solene',histoire.niveau],['lila','rose',ecole]])){
    ties[a][b]=n;ties[b][a]=n;
  }
  const people={};
  for(const [slug,{index,profile,signature,coat,accent}] of annuaire){
    const person=cle(seed,8101+index),id=cle(plan.key,8101+index);
    const outfit=plan.saison;
    people[slug]={person,resident:slug,regular:true,profile,signature,coat,accent,outfit,
      ties:ties[slug],id};
    parcours(people[slug],plan,histoire.arrival);
  }
  souvenirs(people,plan,histoire.episodes??[],events);
  return {histoire,people,plan};
}
