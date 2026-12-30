import test from 'node:test';
import assert from 'node:assert/strict';
import {habitants} from '../docs/odilon-voisins.js';
import {quartier} from '../docs/odilon-quartier.js';
import {programme} from '../docs/odilon-routines.js';
import {facades,jourLocal,calendrier,ouvert} from '../docs/odilon-adresses.js';
import {devanture} from '../docs/odilon-devantures.js';
import {departs} from '../docs/odilon-departs.js';
import {seed,since,prises,portraits} from '../atelier/voisins/prises.js';
import {tirage} from '../docs/odilon-hasard.js';

const sec=(mois,jour)=>Date.UTC(2026,mois-1,jour,10)/1000;
const carnet=t=>programme(seed,t,since),temps={rain:0};

test('Habitants · une année entière, vingt identités, trajets distincts et absences',()=>{
  const noms=habitants.map(p=>p.slug);
  assert.equal(new Set(noms).size,20);
  const known=carnet(since).people,seen=new Set(),legs=new Set();
  assert.equal(new Set(Object.values(known).map(p=>p.person)).size,20);
  for(let i=0;i<365;i++){
    const t=since+i*86400,{list,plan,people,histoire}=carnet(t);
    const previous=new Map();
    for(const a of list){
      const who=a.delivery??a,n=who.resident;
      seen.add(n);
      assert(noms.includes(n));
      assert(!plan.parti(noms.indexOf(n)+1),n+' est en congé');
      assert(!legs.has(a.id));legs.add(a.id);
      assert.equal(who.person,known[n].person);
      assert.deepEqual(who.profile,known[n].profile);
      assert.equal(who.signature,known[n].signature);
      assert.equal(jourLocal(a.at),plan.day);
      if(previous.has(n))assert(a.at-previous.get(n).at>60,n);
      previous.set(n,a);
      if(n==='lila')assert(plan.scolaire);
      if(n==='solene')assert(plan.day>=histoire.arrival);
      if(a.delivery)assert(plan.ranges[who.place].length);
    }
    for(const a of Object.values(people))for(const [b,n] of Object.entries(a.ties))
      assert.equal(people[b].ties[a.resident],n);
  }
  assert.equal(seen.size,20);
  const autre=programme(seed+1,since,since).people;
  for(const n of noms)assert.notEqual(autre[n].person,known[n].person);
});

test('Habitants · les mêmes commissions font évoluer les gestes, même après un mois d’absence',()=>{
  const q=quartier(seed,undefined,since);
  const niveaux=[];
  for(const s of prises.slice(0,4)){
    const {histoire:h}=carnet(s.at);
    niveaux.push(h.niveau);
    const events=new Set(),met=new Set();
    for(let i=0;i<s.duree;i+=.5){
      const frame=q(s.at+i,temps);
      for(const a of frame.actors.filter(a=>['emile','solene'].includes(a.resident))){
        events.add(a.state);events.add(a.gesture);
        if(a.metWith)met.add(a.metWith);
        if(a.leftTogether)events.add('duo');
      }
    }
    assert.equal(events.has('wave'),h.niveau>=2);
    assert.equal(events.has('chat'),h.niveau>=3);
    assert.equal(met.size,h.niveau>=3?2:0);
    assert.equal(events.has('duo'),h.niveau===4);
  }
  assert.deepEqual(niveaux,[0,2,3,4]);
  const t=prises[3].at+25;
  assert.deepEqual(q(t,temps),quartier(seed,undefined,since)(t,temps));
  assert.equal(programme(seed,t,t).histoire.niveau,0);
  assert(carnet(sec(9,2)).histoire.services<carnet(sec(10,2)).histoire.services);
});

test('Habitants · seuils et sorties de boutique, deux passages à la même adresse',()=>{
  const p=carnet(sec(5,28)),a=p.list.filter(a=>a.resident==='pauline');
  const [aller,retour]=a.slice(-2);
  assert.equal(aller.exitX,retour.x);assert.equal(retour.cargo,'shopping');
  assert.equal(aller.person,retour.person);assert.notEqual(aller.id,retour.id);
  assert(ouvert(p.plan,'pain',retour.at));
  const q=quartier(seed,undefined,since);
  let arrivee,sortie;
  for(const [t,length] of [[aller.at,240],[retour.at,15]]){
    for(let j=0;j<length;j+=.25){
      const f=q(t+j,temps),clients=f.actors.filter(a=>a.resident==='pauline');
      assert(clients.length<=1);
      const porte=f.facades.find(a=>a.nom==='pain').porte;
      if(clients[0]?.entering&&porte>.35)arrivee=t+j;
      if(clients[0]?.cargo==='shopping'&&porte>.35)sortie=t+j;
    }
  }
  assert(sortie-arrivee>60);
  assert(!q(arrivee+30,temps).actors.some(a=>a.resident==='pauline'));
});

test('Habitants · vitrines, rideau du lundi, calendrier d’été et les deux nuits de changement d’heure',()=>{
  for(const s of ['2026-03-28T23:30:00Z','2026-10-24T22:30:00Z']){
    const t=Date.parse(s)/1000;
    assert(ouvert(calendrier(seed,jourLocal(t)),'porche',t));
    assert.deepEqual(carnet(t).list,carnet(t+14400).list);
  }
  const vues=[[5,22],[5,25],[8,20],[12,17]].map(([m,j])=>facades(carnet(sec(m,j)).plan,sec(m,j),[]));
  const [normal,lundi,ete,noel]=vues;
  assert.equal(normal.length,6);
  assert(normal[0].open&&!lundi[0].open);
  assert(ete.every(a=>a.season==='summer'));
  assert(noel.every(a=>a.guirlande&&a.season==='winter'));
  assert.notDeepEqual(devanture(normal[0]).vertices,devanture(lundi[0]).vertices);
  for(const v of vues.flat()){
    const mesh=devanture(v);
    assert(mesh.vertices.every(Number.isFinite)&&mesh.normals.every(Number.isFinite));
  }
  const soir=Math.floor((carnet(sec(5,22)).plan.base+20*3600)/60);
  for(let m=soir;m<soir+180;m++)for(const p of departs(seed,m,since))
    if(p.visit==='table')assert(p.x!==433.61&&p.exitX!==433.61);
});

test('Habitants · l’averse retient un client au bord du porche, puis il repart',()=>{
  const t=sec(5,22);
  let person=1;
  while(tirage(person,516)>=.32)person++;
  const agenda=(_,m)=>m===t/60?[{id:92,person,x:346.6,at:t,side:-1,dir:-1,fromDoor:true,kind:'walk'}]:[];
  const pluie={at:t*1000,rate:6,temperature:5},secours={at:t*1000,rate:0,temperature:22};
  const vue=quartier(seed,agenda);
  const a=vue(t+1,{rain:1},pluie).actors[0];
  assert.equal(a.state,'threshold');assert.equal(a.umbrella,0);
  assert.equal(a.outfit,'winter');
  const b=vue(t+15,{rain:1},pluie).actors[0];
  assert(b.v<a.v-2&&b.hunch>.5);
  const autre=quartier(seed,agenda)(t+1,temps,secours).actors[0];
  assert.equal(autre.state,'walk');assert.equal(autre.outfit,'summer');
});

test('Habitants · un rendez-vous manqué et la fin de la course sous l’averse',()=>{
  const q=quartier(seed,undefined,since);
  const a=prises[9].at,b=prises[10].at;
  const qui=(t,n)=>q(t,{rain:.6}).actors.find(v=>v.resident===n);
  assert.equal(qui(a+10,'andre').state,'wait');
  assert.equal(qui(a+10,'madeleine'),undefined);
  assert(qui(a+32,'andre').missed);
  assert.equal(qui(b+3,'nora').kind,'run');
  const fin=qui(b+12,'nora');
  assert(fin.abandoned&&fin.kind==='walk'&&fin.umbrella===0);
});

test('Habitants · les vingt portraits correspondent à des passages ordinaires visibles',()=>{
  const q=quartier(seed,undefined,since);
  assert.equal(portraits.length,20);
  for(const s of portraits){
    let visibles=0;
    for(let i=0;i<s.duree;i++){
      const personnes=q(s.at+i,temps).actors.filter(a=>a.resident);
      assert.equal(new Set(personnes.map(p=>p.person)).size,personnes.length);
      const a=personnes.find(a=>a.resident===s.slug);
      if(a&&a.v>303&&a.alpha>.5)visibles++;
    }
    assert(visibles>5,s.slug);
  }
});
