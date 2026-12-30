import test from 'node:test';
import assert from 'node:assert/strict';
import {commerces,comptoir,servir,admettre} from '../docs/odilon-commerces.js';
import {programme} from '../docs/odilon-routines.js';
import {quartier} from '../docs/odilon-quartier.js';
import {timeOutside} from '../docs/odilon-paris.js';
import {project} from '../docs/odilon-voie.js';
import {quotidien,seed,since} from '../atelier/voisins/prises.js';

const jour=j=>programme(seed,Date.UTC(2026,4,j,10)/1000,since);
const cumule=(liste,cle)=>liste.reduce((n,a)=>n+a[cle],0);
const trajets=r=>[...r.minute.values()].flat();

test('Commerces · chaque sortie suit sa visite, un détour peut mener à une autre adresse',()=>{
  const registre=commerces(jour(22)),passages=trajets(registre);
  const clients=registre.pain.visites,origines=new Set(),durees=new Set(),sorties=new Set();
  for(const c of clients){
    const jambes=passages.filter(a=>a.commerce===c);
    assert.equal(jambes.length,c.fin?2:1);
    const aller=jambes.find(a=>!a.retour),retour=jambes.find(a=>a.retour);
    origines.add(aller.x);
    assert.equal(aller.person,c.person);
    if(!retour){
      assert.notEqual(aller.exitX,c.v);
      continue;
    }
    assert.equal(retour.person,aller.person);assert.equal(retour.coat,aller.coat);
    assert.equal(aller.exitX,retour.x);assert.equal(retour.x,c.v);
    assert.equal(retour.cargo,'bread');assert.equal(retour.at,c.fin);
    assert.ok(retour.at>aller.at);
    sorties.add(retour.exitX);durees.add(c.fin-c.at);
  }
  assert.ok(origines.size>=5&&sorties.size>=5&&durees.size>40);
  assert.ok(clients.some(c=>c.raison==='file'));
  assert.ok(clients.some(c=>c.attente>30));
  assert.ok(clients.some(c=>c.habitue&&c.arrivee<c.appel&&c.debut>=c.appel));
  assert.equal(commerces(jour(25)).pain.visites.length,0);
});

test('Le four · les achats débitent les fournées, le comptoir peut se vider et une personne revient',()=>{
  const book=jour(24),{pain}=commerces(book),stock=t=>comptoir(book,'pain',t,[],Infinity);
  const ventes=pain.visites.filter(c=>c.fin).sort((a,b)=>a.fin-b.fin);
  let libre=0,vendus=0;
  for(const c of ventes){
    assert.ok(c.debut>=libre&&c.debut>=c.arrivee);
    assert.ok(c.pris>0&&c.pris<=c.demande);
    const cuits=cumule(pain.fournees.filter(f=>f.at<=c.fin),'quantite');
    vendus+=c.pris;
    assert.ok(cuits>=vendus);
    assert.equal(stock(c.fin).quantite,cuits-vendus);
    libre=c.fin;
  }
  for(const lot of pain.fournees){
    assert.equal(stock(lot.at-90).fournee,lot.quantite);
    assert.equal(stock(lot.at).fournee,0);
    const auFour=stock(lot.at-1),sorti=stock(lot.at);
    assert.equal(sorti.quantite-auFour.quantite,lot.quantite);
  }
  const retour=pain.visites.find(c=>c.essai&&c.pris);
  const essai=pain.visites.find(c=>c.person===retour.person&&!c.essai);
  assert.equal(essai.raison,'rupture');assert.equal(essai.detour,retour.x);
  assert.equal(stock(essai.arrivee).quantite,0);
  assert.ok(retour.at>essai.arrivee&&retour.cargo==='bread');
});

test('La salle · deux services, tables occupées puis rendues et délai de mise en place après livraison',()=>{
  const book=jour(22),{table}=commerces(book);
  const [midi,soir]=book.plan.ranges.table;
  const livre=midi[0]-1200;
  const salle=t=>comptoir(book,'table',t,[],livre);
  const couverts=table.visites.filter(c=>c.raison==='repas');
  assert.ok(salle(livre+100).quantite>salle(livre).quantite);
  assert.ok(couverts.some(c=>c.debut>soir[0]));
  assert.ok(couverts.some(c=>c.fin<midi[1]));
  assert.ok(table.visites.some(c=>c.raison==='complet'&&!c.fin));
  assert.equal(salle((midi[1]+soir[0])/2).service,0);
  for(const c of couverts){
    const f=salle(c.debut);
    assert.ok(f.service<=19&&f.service>=c.demande);
  }
  assert.equal(salle(soir[1]).quantite,table.cuisine.quantite-cumule(couverts,'pris'));
});

test('La salle · la caisse en retard change une décision, le soir les convives repartent ensemble',()=>{
  const book=jour(22),r=commerces(book),rue=trajets(r);
  const c=r.table.visites.find(c=>c.livraison);
  const entree=rue.find(a=>a.commerce===c&&!a.retour);
  const t=c.arrivee-4;
  const p={...entree,x:c.v-4*entree.dir,state:'walk'};
  const state={walkers:[p],pending:[],events:new Map([
    ['table',{kind:'delivery',place:'table',at:t-5}]
  ])};
  servir(state,t);
  assert.equal(p.decision,'renonce');
  assert.notEqual(p.exitX,c.v);
  const diner=r.table.visites.find(a=>a.partenaire);
  const trajet=rue.filter(a=>a.person===diner.person||a.person===diner.partenaire);
  const [un,deux]=trajet.filter(a=>a.retour);
  assert.equal(trajet.length,4);
  assert.notEqual(un.person,deux.person);
  assert.ok(un.group!=null&&un.group===deux.group);
  assert.equal(un.exitX,deux.exitX);
  assert.equal(Math.abs(un.at-deux.at),2);
});

test('La galerie · l’amateur revient et une seule vente retire le tableau de la vitrine',()=>{
  const book=jour(29),r=commerces(book),{vente}=r.galerie;
  const galerie=t=>comptoir(book,'galerie',t,[],Infinity);
  assert.ok(vente);
  assert.equal(r.galerie.visites.filter(c=>c.raison==='vente').length,1);
  assert.equal(galerie(vente.fin-1).vendu,false);
  assert.ok(galerie(vente.fin).vendu&&galerie(vente.fin).changement);
  assert.equal(galerie(vente.fin+800).changement,false);
  const sorties=trajets(r).filter(a=>a.commerce===vente&&a.retour);
  assert.equal(sorties.length,1);assert.equal(sorties[0].cargo,'frame');
  const amateurs=new Set();
  let revu=false;
  for(let j=12;j<31;j++)for(const c of commerces(jour(j)).galerie.visites){
    if(c.habitue){if(amateurs.has(c.person))revu=true;amateurs.add(c.person)}
  }
  assert.ok(revu);
});

test('Seuil · un client retardé ne peut pas ressortir avant d’avoir été servi',()=>{
  const book=jour(22),r=commerces(book);
  const c=r.pain.visites.find(c=>!!c.fin);
  const aller=trajets(r).find(a=>a.commerce===c&&!a.retour);
  const retour=trajets(r).find(a=>a.commerce===c&&a.retour);
  const state={walkers:[],pending:[],flow:{rain:0}};
  servir(state,c.at);
  const p={...aller,entering:false};
  state.walkers.push(p);state.pending.push({...retour});
  servir(state,c.fin);
  assert.ok(state.pending[0].at>c.fin);
  const avant=comptoir(book,'pain',c.fin,[],Infinity,state.comptoir).quantite;
  p.entering=true;admettre(state,p,c.fin+5);admettre(state,p,c.fin+7);
  state.walkers.pop();
  servir(state,c.fin+8);
  const fin=state.pending[0].at;
  assert.equal(fin,c.fin+5+c.fin-c.debut);
  assert.equal(comptoir(book,'pain',fin,[],Infinity,state.comptoir).quantite,avant-c.pris);
  assert.equal(state.comptoir.entrees.size,1);
  servir(state,book.plan.base+86400);
  assert.equal(state.comptoir.entrees.size,0);
  const vide={walkers:[],pending:[]};
  servir(vide,c.at);
  vide.pending.push({...retour});servir(vide,c.fin);
  assert.equal(vide.pending.length,0);
});

test('Le carnet · le balai, les deux visites du même client et la vente se voient aux heures prévues',()=>{
  const q=quartier(seed,undefined,since);
  const cibles={
    balai:a=>a.resident==='luc'&&a.commerce?.tache==='balai'&&a.state==='shop',
    rupture:a=>a.person===165602843&&a.decision==='rupture'&&!a.cargo,
    fournee:a=>a.person===165602843&&a.commerce?.essai&&!a.retour,
    baguettes:a=>a.person===165602843&&a.commerce?.essai&&a.cargo==='bread',
    vendu:a=>a.commerce?.raison==='vente'&&a.cargo==='frame'
  };
  for(const [slug,filtre] of Object.entries(cibles)){
    const {at,pos,cadre:[x,y,k]}=quotidien.find(v=>v.slug===slug);
    const f=q(at+pos,timeOutside(at*1000));
    const a=f.actors.find(filtre);
    assert.ok(a&&a.alpha>.5,slug);
    for(const z of [a.z,a.z+a.height]){
      const p=project(a.u,a.v,z);
      assert.ok(p.x>x&&p.x<x+400/k&&p.y>y&&p.y<y+360/k,slug);
    }
    if(slug==='rupture')assert.equal(f.facades[0].stock,0);
    if(slug==='fournee')assert.ok(f.facades[0].stock>.8);
    if(slug==='vendu')assert.equal(f.facades[4].vendu,true);
  }
});
