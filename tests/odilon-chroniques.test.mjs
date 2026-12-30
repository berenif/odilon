import test from 'node:test';
import assert from 'node:assert/strict';
import {jourLocal} from '../docs/odilon-adresses.js';
import {journal,reunis} from '../docs/odilon-souvenirs.js';
import {quartier} from '../docs/odilon-quartier.js';
import {programme} from '../docs/odilon-routines.js';
import {immeubles} from '../docs/odilon-foyers.js';
import {sources} from '../docs/odilon-echo.js';
import {seed,since,prises,chroniques} from '../atelier/voisins/prises.js';

const t=prises[9].at,day=jourLocal(t);
const sec={rain:0,wet:0,road:0};
const fait=(who,kind,other,trip=1)=>({day,at:t,who,kind,other,trip,place:null});
const monde=(n,events)=>programme(seed,t+n*86400,since,events);
const stockage=()=>{
  const data=new Map();
  return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
};

test('Journal · deux témoins, rechargement, doublons et stockage refusé',()=>{
  const local=stockage(),a=journal(seed,since,t,local),b=journal(seed,since,t,local);
  const x=fait('andre','met','madeleine'),y=fait('madeleine','met','andre');
  a.note([x,x,{...y,at:t+1}],t);
  assert.deepEqual(a.events,[x]);
  b.note([y],t);
  a.sync(t);
  assert.deepEqual(a.events,b.events);
  const rev=a.revision;
  a.note([x,y],t);
  assert.equal(a.revision,rev);
  assert.equal(journal(seed,since,t,local).events.length,2);
  assert.equal(journal(seed+1,since,t,local).events.length,0);
  assert.equal(journal(seed,since+1,t,local).events.length,0);
  local.setItem(a.key,'{');
  assert.equal(journal(seed,since,t,local).events.length,0);
  const prive=journal(seed,since,t,{getItem(){throw Error()},setItem(){throw Error()}});
  prive.note([x],t);
  assert.deepEqual(prive.events,[x]);
});

test('Journal · durée limitée des contrariétés et mémoire durable des premières fois',()=>{
  const jours=Array.from({length:1700},(_,i)=>fait('sam','soaked',null,i));
  const aide=fait('alma','help','pauline');
  const etat=reunis(day,[null,{},[],aide,...jours]);
  assert.equal(etat.length,1200);
  assert.deepEqual(reunis(day+366,etat),[aide]);
  const {alma,sam}=monde(923,etat).people;
  assert.equal(alma.milestones[0].other,'pauline');
  assert.deepEqual(sam.routes,{});
});

test('Histoire · une attente réellement manquée change le trajet du lendemain',()=>{
  const q=quartier(seed,undefined,since);
  const avant=q(t+5,sec);
  assert(!avant.events.some(e=>e.kind==='missed'));
  const apres=q(t+38,sec),e=apres.events.find(e=>e.kind==='missed');
  assert.equal(e.who,'andre');assert.equal(e.other,'madeleine');
  assert(e.at>t+5&&e.at<t+38);
  assert.deepEqual(q(t+5,sec),avant);
  const a=monde(1),b=monde(1,apres.events);
  assert.equal(a.list.find(p=>p.resident==='andre').kind,'meet');
  assert.equal(b.list.find(p=>p.resident==='andre').vers,'pain');
  assert.deepEqual(a.people.andre.character,b.people.andre.character);
  assert(b.people.andre.mood.stress>a.people.andre.mood.stress);
  assert(b.people.andre.memory.madeleine.resentment>b.people.madeleine.memory.andre.resentment);
  assert.equal(a.people.andre.memory.madeleine.missed,b.people.andre.memory.madeleine.missed);
  assert.deepEqual(monde(0,apres.events).list,monde(0).list);
  const pardon=fait('andre','met','madeleine');
  const c=monde(1,[pardon]);
  assert(c.people.andre.memory.madeleine.trust>b.people.andre.memory.madeleine.trust);
  const lendemain=quartier(seed,undefined,since,apres.events);
  const moments=chroniques[0].at;
  const seul=lendemain(moments+36,sec).actors;
  assert(seul.some(p=>p.resident==='madeleine'&&p.state==='wait'));
  assert(!seul.some(p=>p.resident==='andre'));
});

test('Histoire · deux souvenirs complémentaires font naître une sortie le dimanche',()=>{
  const merci=fait('pauline','thanks','alma'),aide=fait('alma','help','pauline');
  assert(!monde(2,[merci]).histoire.invitation);
  const c=monde(2,[merci,aide]);
  assert.deepEqual(c.histoire.invitation,['pauline','alma']);
  const sorties=c.list.filter(a=>a.invitation);
  assert.equal(sorties.length,2);
  const f=quartier(seed,undefined,since,[merci,aide])(sorties[1].at+43,sec);
  assert.equal(f.events.filter(e=>e.kind==='met'&&['pauline','alma'].includes(e.who)).length,2);
  assert(!monde(9,[merci,aide]).histoire.invitation);
});

test('Histoire · une porte tenue le samedi, un rendez-vous réel le dimanche',()=>{
  const samedi=chroniques.find(c=>c.titre==='La porte tenue');
  const dimanche=chroniques.find(c=>c.apres===samedi.titre);
  const q=quartier(seed,undefined,since);
  const {events}=q(samedi.at+samedi.duree,sec);
  assert(events.some(e=>e.who==='pauline'&&e.kind==='help'&&e.other==='madeleine'));
  assert(events.some(e=>e.who==='madeleine'&&e.kind==='thanks'&&e.other==='pauline'));
  assert(!programme(seed,dimanche.at,since).histoire.invitation);
  const f=quartier(seed,undefined,since,events)(dimanche.at+21,sec);
  assert.equal(f.actors.filter(a=>a.invitation&&a.state==='chat').length,2);
});

test('Foyers · les occupants quittent la fenêtre avant la porte, lampes et rideaux indépendants',()=>{
  const avant=chroniques.find(c=>c.titre==='Avant le jour').at;
  const c=programme(seed,avant,since);
  const porte=c.list.find(a=>a.resident==='luc').at;
  const fenetre=(t,gens=[])=>immeubles(c,t,gens,{...sec,night:1},[])[0].rooms[0];
  assert.equal(fenetre(avant+19).person,'luc');
  assert.equal(fenetre(avant+19,[{resident:'luc'}]).person,null);
  assert(fenetre(avant+19).lit>.7);
  assert.equal(fenetre(porte+40).lit,0);
  const soir=chroniques.find(c=>c.titre==='Les rideaux').at;
  const rideau=t=>immeubles(c,t,[],{...sec,night:1},[])[1].rooms[0];
  assert.equal(rideau(soir+8).action,'close');
  assert(rideau(soir+20).curtain>.9&&rideau(soir+20).lit>.5);
  assert.equal(rideau(soir+38).lit,0);
});

test('Matières · la caisse doit atteindre la table, le cadre passe du camion à l’enseigne',()=>{
  const q=quartier(seed,undefined,since);
  const a=prises[5].at,b=prises[6].at;
  const cadre=q(a+29,sec);
  assert(cadre.events.some(e=>e.kind==='delivery'&&e.who==='marcel'&&e.other==='alma'));
  assert.equal(cadre.facades[4].parcels,1);
  const art=quartier(seed,undefined,since,cadre.events)(a+86400,sec).facades[4];
  assert(art.provenance.confirmed&&art.provenance.author==='marcel');
  assert.equal(art.provenance.day,jourLocal(a));
  const stock=q(b,sec).facades[5].stock;
  const livraison=q(b+33,sec).events.find(e=>e.kind==='delivery'&&e.place==='table');
  assert(livraison);
  const c=programme(seed,b,since,[livraison]);
  assert.equal(immeubles(c,b,[],sec,[])[5].stock,stock);
  assert(immeubles(c,b+136,[],sec,[])[5].stock>stock+.5);
  const mouille=immeubles(c,b,[],{...sec,wet:.65,road:.36},[]);
  assert(mouille[0].wet>.3&&mouille[0].growth>.4);
  assert(immeubles(c,c.plan.base+18500,[],sec,[])[0].bins>0);
});

test('Années · vacance, travaux, installation, reprise, mutation et retraite',()=>{
  const {life}=monde(0).plan;
  const livre=d=>programme(seed,d*86400+40000,since);
  for(const [delta,etat] of [[0,'vacant'],[15,'scaffold'],[36,'refit']]){
    const c=livre(life.chantier+delta);
    assert.equal(c.plan.life.works,etat);
    assert.equal(c.plan.ranges.galerie.length,0);
    assert(!c.list.some(a=>a.delivery?.place==='galerie'||a.journey?.place==='galerie'));
  }
  assert.equal(livre(life.retour).people.louise.job,'galeriste');
  assert.equal(livre(life.depart+1).people.solene.home,'cour');
  assert.equal(livre(life.depart-1).people.solene.home,'porche');
  assert(!livre(life.fin-1).list.some(p=>p.resident==='andre'));
  assert(livre(life.fin).people.andre.profile.speed<livre(life.fin+35).people.andre.profile.speed);
  const services=Array.from({length:24},(_,n)=>livre(life.retraite+n)).flatMap(c=>c.list);
  assert(!services.some(a=>a.delivery?.resident==='marcel'));
  assert(services.some(a=>a.delivery?.resident==='ines'&&a.delivery.place==='galerie'));
  const jour=livre(life.retraite+5);
  assert.equal(new Set(jour.list.map(a=>a.id)).size,jour.list.length);
  for(let n=0;n<366;n++){
    const c=livre(life.retraite+n),fourgon=c.list.filter(a=>a.delivery?.resident==='ines');
    if(fourgon.length===2)assert(fourgon[1].at-fourgon[0].at>=540);
  }
});

test('Années · Iris grandit, reconnaissable au même sac, sans vieillir à chaque relecture',()=>{
  const [a,b]=['À deux','Toute seule'].map(titre=>{
    const t=chroniques.find(c=>c.titre===titre).at+9;
    const frame=quartier(seed,undefined,since)(t,sec);
    return frame.actors.find(p=>p.resident==='iris');
  });
  assert.equal(a.person,b.person);assert.equal(a.signature,b.signature);
  assert(a.height<b.height&&a.age<b.age);
  assert(a.group!=null&&b.group==null);
});

test('Rue · l’origine de chaque son est un mouvement, plus lointain derrière le coude',()=>{
  const source=(v,u)=>sources({actors:[{id:7,u,v,z:33,type:'walk',state:'lock'}],time:t},sec)[0];
  const a=source(310,6),b=source(514,16);
  assert(a.d<b.d&&a.pan<b.pan&&!a.screened&&b.screened);
  assert.equal(a.kind,'chaine');
  assert.deepEqual(sources({actors:[],time:t},sec),[]);
});

test('Rue · les épisodes sans rendez-vous ont lieu dans le calendrier ordinaire',()=>{
  for(const [t,kind] of [[1779899211.125,'apple'],[1779440028.375,'directions']]){
    const f=quartier(seed,undefined,since)(t+.375,sec);
    const qui=f.actors.filter(a=>a.episode?.kind===kind);
    assert.equal(qui.length,2,kind);
  }
});
