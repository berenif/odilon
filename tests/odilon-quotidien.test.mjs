import test from 'node:test';
import assert from 'node:assert/strict';
import {quartier} from '../docs/odilon-quartier.js';
import {programme} from '../docs/odilon-routines.js';
import {calendrier,jourLocal} from '../docs/odilon-adresses.js';
import {departs} from '../docs/odilon-departs.js';
import {familiers,figures,rythme} from '../docs/odilon-figures.js';
import {decider,priorites,ressortir} from '../docs/odilon-imprevus.js';
import {croiser} from '../docs/odilon-cercle.js';
import {pieton} from '../docs/odilon-trottoir.js';
import {tirage} from '../docs/odilon-hasard.js';
import {timeOutside} from '../docs/odilon-paris.js';
import {seed,since,quotidien} from '../atelier/voisins/prises.js';

const sec={rain:0},date=iso=>Date.parse('2026-'+iso+'Z')/1000;
function prise(slug){
  const scene=quotidien.find(a=>a.slug===slug),debut=scene.at;
  const rue=quartier(seed,undefined,since),temps=timeOutside(debut*1000);
  return t=>rue(debut+t,temps);
}

test('Continuité · le changement de tranche ne remplace jamais une marche encore en cours',()=>{
  const frontiere=date('05-22T06:26:31');
  assert.equal((frontiere+seed%180)%180,0);
  const at=Math.floor((frontiere-540)/60)*60;
  const lire=quartier(seed,(_,m)=>m===at/60?[{at,x:302,side:-1,dir:1,kind:'walk',
    speed:.25,id:481,exitX:539.5}]:[]);
  const a=lire(frontiere-.125,sec).actors[0];
  const b=lire(frontiere,sec).actors[0];
  assert.equal(a.id,b.id);
  assert.ok(a.distance>100&&b.distance>=a.distance&&b.distance-a.distance<.05);
  // Un bulletin peut arriver entre deux dessins d'un même pas de 125 ms.
  const bulletin={at:frontiere*1000,rate:2.6,temperature:12};
  const c=lire(frontiere+.04,{rain:.6},bulletin).actors[0];
  assert.equal(c?.id,b.id);
  assert.ok(c.distance>=b.distance&&c.distance-b.distance<.05);
  const d=lire(frontiere+.25,{rain:.6},bulletin).actors[0];
  assert.equal(d?.id,c.id);
  assert.ok(d.distance>=c.distance&&d.distance-c.distance<.1);
});

test('File du matin · passage du 22 mai sans disparition de la file ni saut de position',()=>{
  const lire=quartier(seed,undefined,since),t=date('05-22T06:26:31');
  let precedents=new Map(),nombre=0;
  for(let i=-54;i<=18;i+=.125){
    const f=lire(t+i,sec);
    const gens=new Map(f.actors.filter(a=>a.type==='walk').map(p=>[p.id,p]));
    for(const [id,p] of precedents){
      if(p.v<301||p.v>353||p.alpha<.05||p.done||p.entering||p.courier)continue;
      nombre++;
      const a=gens.get(id);
      assert.ok(a||Math.abs(p.v-p.exitX)<.9,'disparition de '+id);
      if(a)assert.ok(Math.hypot(a.v-p.v,a.u-p.u)<.6,'saut de '+id);
      assert.ok(p.blocked<61,'file bloquée au droit de '+p.v);
    }
    precedents=gens;
  }
  assert.ok(nombre>1000);
});

test('Figures · 112 places dans le calendrier, métiers, visites, séjours et binômes scolaires',()=>{
  const jour=jourLocal(date('05-10T12:00:00')),liste=familiers(seed);
  assert.equal(new Set(liste.map(p=>p.person)).size,112);
  assert.equal(new Set(liste.map(p=>p.figure)).size,7);
  const vus=new Set(),jours=new Map(),visiteurs=new Map(),ids=new Set();
  for(let d=0;d<76;d++){
    const plan=calendrier(seed,jour+d),trajets=figures(plan);
    for(const a of trajets){
      assert(!ids.has(a.id));ids.add(a.id);vus.add(a.i);
      assert.equal(jourLocal(a.at),jour+d);
      assert.equal(a.dir,Math.sign(a.exitX-a.x));
      if(a.figure==='family'){
        assert(plan.scolaire);
        const b=trajets.find(b=>a.group===b.group&&a.index!==b.index);
        assert(b&&b.profile.height!==a.profile.height);
      }
      if(a.figure==='guest'){
        if(!visiteurs.has(a.person))visiteurs.set(a.person,new Set());
        visiteurs.get(a.person).add(d);
      }else{
        assert.equal(a.person,liste[a.i].person);
        jours.set(a.person,(jours.get(a.person)??0)+1);
      }
      if(a.retour)assert(trajets.some(b=>b.person===a.person&&b.at===a.retour&&
        b.x===a.exitX&&b.exitX===a.x));
    }
  }
  assert.equal(vus.size,112);
  assert.ok([...jours.values()].every(n=>n>1));
  assert.ok([...visiteurs.values()].some(j=>j.size===5));
  assert.ok([...visiteurs.values()].every(j=>j.size<=5));
  const enfants=prise('ecole')(6).actors.filter(a=>a.figure==='family'&&a.v>332&&a.v<340);
  assert.equal(enfants.length,2);
  assert.equal(enfants[0].duoPartner,enfants[1].id);
});

test('Projets · l’oubli fait revenir au vrai seuil avant le second départ avec le cabas',()=>{
  const lire=prise('oubli');
  const personne=lire(6).actors.find(a=>a.detour==='oubli');
  assert.ok(personne&&!personne.cargo&&personne.exitX===personne.originX);
  const suivre=t=>lire(t).actors.filter(a=>a.person===personne.person);
  assert.equal(suivre(16).length,0);
  const [sortie]=suivre(33);
  assert.equal(sortie.recovered,'oubli');assert.equal(sortie.cargo,'shopping');
  assert.equal(sortie.dir,-personne.dir);assert.equal(sortie.originX,personne.exitX);
  assert.ok(sortie.id!==personne.id);
  assert.deepEqual(prise('oubli')(33).actors.find(a=>a.person===personne.person),sortie);
});

test('Trois personnes · reconnaître, présenter puis saluer de son propre chef le lendemain',()=>{
  const lire=prise('trois');
  const debut=lire(5).actors;
  assert.equal(debut.find(a=>a.resident==='rose').gesture,'wave');
  const f=lire(8.5);
  for(const [who,action] of [['rose','point'],['felix','nod'],['lila','talk']])
    assert.equal(f.actors.find(a=>a.resident===who).gesture,action);
  const presentation=f.events.filter(e=>e.kind==='introduce'&&['lila','felix'].includes(e.who));
  assert.equal(presentation.length,2);
  assert.equal(presentation[0].who,presentation[1].other);
  const jour=f.time+86400;
  const avant=programme(seed,jour,since,[]).people;
  const apres=programme(seed,jour,since,presentation).people;
  assert.ok(apres.felix.ties.lila>avant.felix.ties.lila);
  assert.equal(apres.lila.ties.felix,apres.felix.ties.lila);
  assert.equal(apres.felix.memory.lila.presentations,1);
});

test('Pluie · conversation sous le store et retour au porche pour le parapluie',()=>{
  const abri=prise('abri')(6.25);
  const deux=abri.actors.filter(a=>a.state==='shelter'&&a.confident);
  assert.equal(deux.length,2);
  assert.equal(deux[0].person,deux[1].confident);
  assert.deepEqual(deux.map(a=>a.gesture).sort(),['listen','talk']);
  assert.ok(deux.every(a=>a.umbrella===0));
  const averse=prise('averse'),a=averse(6).actors.find(a=>a.detour==='parapluie');
  assert.ok(a&&a.umbrella===0);
  assert.ok(!averse(20).actors.some(b=>b.person===a.person));
  const retour=averse(58).actors.find(b=>b.person===a.person);
  assert.ok(retour.umbrella>.35&&retour.ouverture>.9&&retour.recovered==='parapluie');
});

test('Accalmie · les vagues modulent le fond sans supprimer les obligations du jour',()=>{
  const t=date('05-22T12:22:00'),creux=rythme(seed,t/60);
  assert.equal(creux.calme,1);
  let haut=0,bas=0,n=0,m=0;
  for(let i=0;i<720;i++){
    const minute=t/60+i;
    const r=rythme(seed,minute),trajets=departs(seed,minute,since);
    const anonymes=trajets.filter(a=>!a.type&&!a.commerce&&!a.regular&&!a.resident&&!a.mission);
    if(r.calme>.9){bas+=anonymes.length;n++}
    else if(r.afflux>.9){haut+=anonymes.length;m++}
    for(const a of programme(seed,minute*60,since).list){
      if(Math.floor(a.at/60)===minute)assert(trajets.some(b=>a.id===b.id));
    }
  }
  assert.ok(n>0&&m>0&&bas/n<haut/m*.4);
  const lire=prise('silence');
  for(let i=3;i<40;i+=2)assert(!lire(i).actors.some(a=>
    a.type==='walk'&&a.side===-1&&a.v>307&&a.v<351));
});

test('Un détour par la galerie dépend du temps disponible et du passage de la porte',()=>{
  const t=date('05-22T13:25:00'),plan=calendrier(seed,jourLocal(t));
  let id=1;
  while(tirage(id,4513)>.5)id++;
  const passant=marge=>{
    const p=pieton({id,x:484,dir:1,side:-1,exitX:539.5,toDoor:true});
    priorites(p,t);p.projet={...p.projet,curiosite:.93,urgence:.17,limite:t+55.5/p.speed+marge};
    const state={walkers:[p],pending:[],flow:{rain:0}};
    decider(state,plan,t);
    return state;
  };
  assert.equal(passant(2).walkers[0].exitX,539.5);
  const etat=passant(60),p=etat.walkers[0];
  assert.equal(p.exitX,488.9);assert.equal(p.detour,'galerie');
  ressortir(etat,p,t+4);assert.equal(etat.pending.length,0);
  p.entering=true;p.done=true;ressortir(etat,p,t+7);
  assert.equal(etat.pending[0].exitX,539.5);
  assert.equal(etat.pending[0].person,p.person);
  assert.ok(etat.pending[0].at>=t+30);
});

test('Deux inconnus sous le store peuvent repartir à deux et éviter la flaque',()=>{
  const t=date('05-22T13:25:00'),plan=calendrier(seed,jourLocal(t));
  let id=17;
  while(tirage(16,id)<.28)id++;
  const marcheurs=[16,id].map((person,i)=>{
    const p=pieton({id:person,x:327.06+i*2.28,dir:1,side:-1,exitX:425.5,kind:'shelter'});
    priorites(p,t);
    p.end=t+11;p.state='shelter';p.visited=false;
    return p;
  });
  const state={walkers:marcheurs,flow:{rain:.67}};
  decider(state,plan,t);
  assert.equal(marcheurs[0].confident,id);
  for(const p of marcheurs){p.state='walk';p.visited=true}
  state.flow.rain=0;
  decider(state,plan,t+12);
  assert.ok(marcheurs[0].group!=null&&marcheurs[0].group===marcheurs[1].group);
  const seul=pieton({id:123123,x:330,dir:-1,side:-1,exitX:302});
  priorites(seul,t);seul.projet={...seul.projet,reserve:.9,curiosite:.2};
  state.walkers=[seul];decider(state,plan,t+16);
  assert.equal(seul.eviter,328.2-1.14);
});

test('Les visages familiers ne se reconnaissent pas grâce à une rencontre future',()=>{
  const t=date('05-22T13:25:00');
  const rencontre=at=>{
    const a=pieton({id:64,x:321,dir:1,side:-1,i:0,figure:'commuter',cercle:'dessin'});
    const b=pieton({id:65,x:324,dir:-1,side:-1,i:2,figure:'trade',cercle:'atelier'});
    const history=[{who:'habaa',other:'habac',kind:'recognize',trip:10,at}];
    croiser({walkers:[a,b],cars:[],history,flow:{rain:0},events:new Map()},t);
    return a.cercleActif;
  };
  assert.equal(rencontre(t+5),undefined);
  assert.equal(rencontre(t-5).action,'wave');
});
