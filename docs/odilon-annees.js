// Une chronologie commune au bail, aux emplois et aux trajets. Les âges
// indiqués sont ceux du début de l'observation, pas ceux des interprètes.
import {cle} from './odilon-hasard.js';

export const vies={
  nora:[32,null,'coursière'],andre:[69,null,'ancien imprimeur'],
  madeleine:[66,'porche','ancienne bibliothécaire'],sam:[31,'cour','infirmier de nuit'],
  luc:[49,'porche','boulanger'],alma:[43,'porche','galeriste'],
  samir:[39,null,'cuisinier'],chiara:[56,'cour','fleuriste'],
  yan:[28,null,'dessinateur'],pauline:[35,'porche','architecte'],
  abel:[52,null,'encadreur'],lila:[34,'porche','institutrice'],
  mado:[72,'cour','ancienne couturière'],emile:[41,'cour','relieur'],
  solene:[24,'porche','apprentie'],louise:[29,'cour','assistante de galerie'],
  felix:[38,null,'photographe'],rose:[37,null,'traductrice'],
  marcel:[54,null,'transporteur'],ines:[46,null,'maraîchère']
};

export function annees(plan,firstDay){
  const {seed,day}=plan;
  const origine=firstDay<0?day-90:firstDay;
  const date=(n,after)=>origine+after+cle(seed,2520+n)%59;
  const chantier=date(1,553),retour=chantier+46;
  const depart=date(2,857),associee=date(3,419),retraite=date(4,1266);
  const convalescence=date(5,366),fin=convalescence+31;
  const enfant=date(6,395);
  const works=day<chantier?undefined:day<chantier+12?'vacant':day<chantier+33?'scaffold':
    day<retour?'refit':day<retour+90?'new':undefined;
  const ferme=day>=chantier&&day<retour;
  const relais=day>=retour;
  const ranges={...plan.ranges};
  if(ferme)ranges.galerie=[];
  if(relais&&ranges.galerie.length){
    // Louise rouvre en coopérative. La première heure est réservée à l'accrochage.
    ranges.galerie=ranges.galerie.map(([a,b],i)=>[i?a:a+1800,b]);
  }
  const parti=n=>plan.parti(n)||n===2&&day>=convalescence&&day<fin||
    n===19&&day>=retraite||n===6&&relais&&plan.weekday!==4;
  return {...plan,ranges,parti,vernissage:!ferme&&plan.vernissage,
    life:{origine,chantier,retour,depart,associee,retraite,convalescence,fin,enfant,
      works,relais,age:Math.max(0,day-origine)}};
}

export function parcours(p,plan,arrival){
  const {life,day}=plan,{origine,retour,chantier,associee,depart,convalescence,fin,retraite}=life;
  const [age,home,job]=vies[p.resident];
  const anniversaire=cle(p.person,94)%365;
  p.age=age+Math.max(0,Math.floor((day-origine+anniversaire)/365.2425));
  p.home=home;p.job=job;
  const histoire={
    andre:[[convalescence,'repos'],[fin,'retour']],
    solene:[[arrival,'emménagement','porche'],[associee+255,'qualification','porche','encadreuse'],
      [depart,'déménagement','cour','encadreuse']],
    pauline:[[associee,'association','porche','associée du bureau']],
    louise:[[chantier,'chantier','cour','accrochage'],[retour,'réouverture','cour','galeriste']],
    alma:[[chantier,'fermeture'],[retour,'transmission','porche','conseillère']],
    marcel:[[retraite,'retraite',null,'retraité']],
    ines:[[retraite,'reprise des livraisons',null,'responsable des tournées']],
    lila:[[life.enfant,'rentrée en famille']]
  };
  p.history=[{day:origine,kind:'origine',home,job}];
  for(const [at,kind,lieu=home,metier=job] of histoire[p.resident]??[]){
    if(day<at)break;
    p.history.push({day:at,kind,home:lieu,job:metier});
    p.home=lieu;p.job=metier;
  }
  if(p.resident==='solene'&&day<arrival)p.home=null;
  const vieillissement=Math.min(.22,Math.max(0,p.age-Math.max(58,age+1))*.012);
  const reprise=p.resident==='andre'&&day>=fin&&day<fin+24?(fin+24-day)*.009:0;
  if(vieillissement||reprise)p.profile={...p.profile,speed:p.profile.speed*(1-vieillissement-reprise),
    stride:p.profile.stride*(1-vieillissement*.76-reprise),lean:p.profile.lean+vieillissement*.14};
}

// Une visiteuse devient une habituée, grandit, passe le porche avec sa
// mère puis fait le chemin seule. L'identité ne dépend pas de la classe.
export function eleve(plan,people,list){
  const {day,life,seed,key}=plan;
  const age=5+Math.floor((day-life.enfant)/365.2425);
  if(age<5||age>17||!plan.scolaire)return [];
  const person=cle(seed,8310),child=[];
  const height=Math.min(1.7,1.08+.059*(age-5));
  for(const a of list.filter(a=>a.resident==='lila'&&a.leg<=2)){
    const ensemble=age<11;
    if(ensemble&&a.group!=null)continue;
    if(ensemble)a.group=cle(key,9160+a.leg);
    const at=a.at+(ensemble?1.8:age<14?-260:-1610);
    child.push({id:cle(key,8380+a.leg),at,person,resident:'iris',age,signature:'pack',accent:0xe69d47,
      coat:0x306c76,home:'porche',kind:'walk',fromDoor:a.fromDoor,x:a.x,exitX:a.exitX,side:-1,
      dir:a.dir,group:ensemble?a.group:undefined,index:1,ties:{lila:4},profile:{height,
        stride:height*.86,width:.23+.11*(height-1),speed:Math.min(1.54,height*1.04)}});
    if(ensemble)a.speed=Math.min(a.profile.speed,height*1.05);
    people.lila.ties.iris=4;
  }
  return child;
}
