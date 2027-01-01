import {cle} from './odilon-hasard.js';
import {annees} from './odilon-annees.js';
import {calendrier} from './odilon-adresses.js';

export const dateJour=day=>new Date(day*86400000).toISOString().slice(0,10);
export function age(p,day){
  const d=dateJour(day);
  return +d.slice(0,4)-Number(p.birth.slice(0,4))-Number(d.slice(5)<p.birth.slice(5));
}
// Le 29 février est fêté le 1er mars les années ordinaires.
export function anniversaire(p,years){
  const d=new Date(p.birth);
  return d.setUTCFullYear(d.getUTCFullYear()+years)/86400000;
}
export function residence(p,day){
  if(day<p.arrival||day>=p.departure)return null;
  let home=p.home;
  for(const move of p.moves)if(move.day<=day)home=move.home;
  return home;
}
export function carriere(p,day){
  const years=age(p,day);
  if(p.child&&years<23)return years<3?'petite enfance':years<6?'maternelle':years<11?'école primaire':
    years<15?'collège':years<18?'lycée':'études supérieures';
  if(years>=65&&p.i>=20)return 'retraite';
  if(p.i===133&&day>=p.stages[1])return 'emploi en librairie';
  if(p.child)return p.future;
  return p.job;
}

export function generations(registry){
  const {seed,origin,people,byId}=registry;
  const members=new Map(byId),added=[],calendar=annees(calendrier(seed,origin),origin).life;
  Object.assign(registry,{members,added});
  function prepare(p,arrival=origin){
    Object.assign(p,{parents:[],children:[],siblings:[],moves:[],arrival,departure:Infinity,
      future:['photographie','reliure','dessin technique','enseignement'][p.person%4]});
  }
  for(const p of people)prepare(p);
  function parent(a,b){
    if(a.children.includes(b.id))return;
    if(age(a,Date.parse(b.birth)/86400000)<18)throw Error('Filiation impossible');
    for(const id of a.children){
      const other=members.get(id);
      if(!b.siblings.includes(id)){b.siblings.push(id);other.siblings.push(b.id)}
    }
    a.children.push(b.id);b.parents.push(a.id);
    // Ne pas inscrire un enfant encore à naître dans les connaissances initiales.
    if(byId.has(b.id)){a.ties.set(b.id,'enfant');b.ties.set(a.id,'parent')}
  }
  function elder(p){
    return people.slice(850,1100).find(a=>a.initial-p.initial>=24&&a.initial-p.initial<=39&&!a.children.length);
  }
  for(const p of people.filter(p=>p.child)){
    const adult=byId.get(p.home);
    parent(adult,p);
    const grand=elder(adult);
    if(grand)parent(grand,adult);
    p.moves.push({day:anniversaire(p,19),home:p.id});
  }
  const marchand=elder(people[132]);
  if(marchand){parent(marchand,people[132]);parent(marchand,people[133])}
  people[133].moves.push({day:people[133].stages[1]+90,home:people[133].id});

  function newcomer(id,person,first,surname,birth,arrival,home,child){
    const coat=people[person%200].coat,accent=people[person%100].accent;
    const base=first;
    let suffix=0;
    while([...members.values()].some(q=>q.name===first+' '+surname)){
      const variants=['Camille','Lou','Sacha','Louison'];
      first=base+'-'+variants[suffix%4]+'e'.repeat(Math.floor(suffix/4));suffix++;
    }
    const p={id,i:people.length+added.length,person,first,surname,name:first+' '+surname,birth,home:home??id,
      child,city:'Paris',job:child?'école primaire':'restauration',signature:child?'pack':'satchel',coat,accent,
      wardrobe:[coat,0x52445d,0x34615b,0x80544f],profile:{height:1.72,width:.41,speed:1.34,stride:1.28},
      group:child?'Enfants du quartier':'Nouvelles installations',ties:new Map(),minute:550+person%275,
      stages:[arrival+90,arrival+400],outcome:person%2,
      past:child?'Les premières promenades passent sous les fenêtres de la cour.':'Un emploi au restaurant a motivé cette installation.',
      project:child?'explorer le passage':'prendre ses marques dans le quartier',
      ritual:child?'compter les fenêtres':'lire le menu en passant'};
    prepare(p,arrival);
    added.push(p);members.set(id,p);
    return p;
  }
  const lila=byId.get('lila');
  const iris=newcomer('iris',cle(seed,8310),'Iris',lila.surname,
    dateJour(anniversaire({birth:dateJour(calendar.enfant)},-5)),calendar.enfant,lila.id,true);
  Object.assign(iris,{coat:0x306c76,accent:0xe69d47});
  iris.wardrobe[0]=iris.coat;
  parent(lila,iris);
  iris.moves.push({day:anniversaire(iris,19),home:iris.id});

  // Former des couples adultes sans modifier les identités des carnets v1.
  // Les deux partenaires habitaient déjà la même colocation.
  const noms='Alix Abel Noé Éva Nina Lison Gabin Louis Naïm Juliette Rachid Lina'.split(' ');
  let k=0;
  for(let i=200;i<548&&k<noms.length;i+=3){
    const adults=people.slice(i,i+3).filter(p=>p.initial>=22&&p.initial<=40+k%2);
    if(adults.length<2)continue;
    const [a,b]=adults;
    const move=origin+30+cle(a.person,900)%360;
    const birth=move+300+cle(b.person,901)%900;
    const letter=String.fromCharCode(97+k);
    for(const [x,y] of [[a,b],[b,a]]){
      x.partner=y.id;x.union=move;
      x.moves.push({day:move,home:'foyer'+letter});
    }
    const baby=newcomer('petit'+letter,cle(seed,40100+k),noms[k],a.surname,dateJour(birth),birth,'foyer'+letter,true);
    parent(a,baby);parent(b,baby);
    const grand=elder(a);
    if(grand)parent(grand,a);
    baby.moves.push({day:anniversaire(baby,19),home:baby.id});
    // Départs et arrivées partagent leur date, jamais leur identifiant.
    people[1199-2*k].departure=birth;
    const when=birth+180;
    people[1198-2*k].departure=when;
    const adult=newcomer('arrivee'+letter,cle(seed,41100+k),noms[(k+5)%12],people[700+k].surname,
      dateJour(anniversaire({birth:dateJour(when)},-27)),when,null,false);
    adult.ties.set('samir','collègue');adult.ties.set('ines','fournisseur');
    k++;
  }
  // Une partie de la classe que l'on a vue franchir le porche fonde à
  // son tour un foyer. Chaque paire vient de deux familles différentes.
  const promotion=people.filter(p=>p.child);
  for(let j=0;j<4;j++){
    const a=promotion[2*j],b=promotion[2*j+1];
    const union=Math.max(anniversaire(a,24),anniversaire(b,24))+cle(a.person,604)%550;
    const birth=union+440+cle(b.person,605)%900;
    const suffix=String.fromCharCode(97+j),home='classe'+suffix;
    for(const [x,y] of [[a,b],[b,a]]){
      x.partner=y.id;x.union=union;x.moves.push({day:union,home});
    }
    const baby=newcomer('cadet'+suffix,cle(seed,45100+j),['Zoé','Lou','Robin','Romane'][j],
      b.surname,dateJour(birth),birth,home,true);
    parent(a,baby);parent(b,baby);
    baby.moves.push({day:anniversaire(baby,19),home:baby.id});
    people[1150+j].departure=birth;
  }

  // Un lien de parenté n'implique pas que les deux personnes cohabitent.
  const kin=people.slice(550,1100);
  for(const p of people.slice(0,200)){
    if(p.parents.length||p.children.length)continue;
    const relative=kin.find(q=>!q.parents.length&&!q.children.length&&
      (p.initial<44?q.initial-p.initial:p.initial-q.initial)>=21&&
      (p.initial<44?q.initial-p.initial:p.initial-q.initial)<=42);
    if(relative)p.initial<44?parent(relative,p):parent(p,relative);
  }
  for(const p of members.values()){
    const events=[];
    const note=(day,text)=>events.push({day,text});
    if(p.arrival>origin)note(p.arrival,p.child&&p.id!=='iris'?'Naissance à Paris':'Arrivée dans le quartier');
    if(p.id===people[132].id)note(people[133].moves[0].day,'Mathieu prend son propre logement');
    if(p.union)note(p.union,'Installation avec '+members.get(p.partner).first);
    for(const id of p.children){
      const child=members.get(id);
      if(child.arrival>origin)note(child.arrival,(id==='iris'?'Rentrée avec ':'Naissance de ')+child.first);
    }
    for(const id of p.children){
      for(const grandchild of members.get(id).children){
        const q=members.get(grandchild);
        if(q.arrival>origin&&q.id!=='iris')note(q.arrival,'La famille accueille '+q.first+', petit-enfant');
      }
    }
    if(p.child){
      for(const y of [3,6,11,15,18,23]){
        const d=anniversaire(p,y);
        if(d>p.arrival)note(d,carriere(p,d));
      }
    }
    for(const m of p.moves)if(m.home===p.id)note(m.day,'Premier logement indépendant');
    const retirement=anniversaire(p,65);
    if(p.i>=20&&retirement>p.arrival&&retirement<p.departure)note(retirement,'Départ en retraite');
    if(Number.isFinite(p.departure))note(p.departure,'Départ du quartier');
    p.timeline=events.sort((a,b)=>a.day-b.day);
  }
}
