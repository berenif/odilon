import test from 'node:test';
import assert from 'node:assert/strict';
import {calendrier,jourLocal} from '../docs/odilon-adresses.js';
import {programme} from '../docs/odilon-routines.js';
import {incidents} from '../docs/odilon-traces.js';
import {mobilier} from '../docs/odilon-mobilier.js';
import {immeubles} from '../docs/odilon-foyers.js';
import {devanture,seuil} from '../docs/odilon-devantures.js';
import {oriel,aLaFenetre,eau} from '../docs/odilon-oriels.js';
import {figures,familiers} from '../docs/odilon-figures.js';
import {quartier} from '../docs/odilon-quartier.js';
import {traveller} from '../docs/odilon-passants.js';
import {section} from '../docs/odilon-voie.js';
import {materials} from '../docs/odilon-vehicules.js';
import {timeOutside} from '../docs/odilon-paris.js';
import {gesteGant} from '../docs/odilon-gant.js';

const seed=71129,since=Date.UTC(2026,3,28,12)/1000;
const heure=s=>Date.parse('2026-'+s+'Z')/1000;
const traces=t=>incidents(calendrier(seed,jourLocal(t)),t);
const livre=t=>programme(seed,t,since);
const batiments=(t,gens=[],meteo={rain:0})=>immeubles(livre(t),t,gens,meteo,[]);
const clair=(t,gens,meteo)=>batiments(t,gens,meteo)[1].rooms[0];
function verifier(g){
  assert(g.vertices.length>0&&g.vertices.every(Number.isFinite));
  assert(g.normals.every(Number.isFinite));
  assert(g.faces.every((v,i)=>i%4===3||v*3<g.vertices.length));
  return g;
}

test('Objets · chaque histoire garde son adresse, sa couleur et ses dates à travers les saisons',()=>{
  const vus=new Map(),ordres=new Set(),formes=new Set();
  for(let n=0;n<400;n++){
    const plan=calendrier(seed,jourLocal(since)+n);
    for(let i=0;i<96;i++){
      const t=plan.base+900*i;
      for(const e of incidents(plan,t)){
        assert(t>=e.start&&t<e.end);
        const avant=vus.get(e.id);
        if(avant){
          assert.equal(avant.nom,e.nom);assert.equal(avant.v,e.v);
          assert.equal(avant.teinte,e.teinte);
          if(avant.stage!==e.stage){
            assert.equal(avant.end,e.start);
            ordres.add(avant.stage+'-'+e.stage);
          }
        }
        vus.set(e.id,e);
        const k=e.kind+'-'+e.stage;
        if(!formes.has(k)){
          const {mesh,pose}=mobilier(e,t);
          verifier(mesh);
          assert.equal(pose.v,e.v);
          assert.deepEqual(traces(t).find(a=>a.id===e.id),e);
          formes.add(k);
        }
      }
    }
  }
  for(const s of ['paint-barrier','barrier-patch','crack-board','board-repair','locked-flat',
    'flat-stripped','pasted-torn','torn-scrap','lost-rail','open-flat'])assert(ordres.has(s),s);
  assert(formes.has('chair-out'));
});

test('Objets · la dalle réparée reste en place, le vélo finit par disparaître',()=>{
  const t=heure('11-16T09:10:30'),b=traces(t).find(e=>e.stage==='barrier');
  const materiau=dt=>traces(dt).find(e=>e.id===b.id);
  assert.equal(materiau(b.start-1).stage,'paint');
  assert.equal(materiau(b.start).stage,'barrier');
  assert.equal(materiau(b.end).stage,'patch');
  const plusTard=b.end+230*86400;
  const pierre=jour=>mobilier(materiau(jour),jour).mesh;
  assert.deepEqual(pierre(b.end).vertices,pierre(plusTard).vertices);
  assert.notDeepEqual(pierre(b.end).faces,pierre(plusTard).faces);
  const a=traces(heure('08-03T09:10:30')).find(e=>e.kind==='bicycle');
  assert.equal(a.stage,'stripped');
  assert(!traces(a.end).some(e=>e.id===a.id));
  assert.deepEqual(traces(t).find(e=>e.id===b.id),b);
});

test('Logements · l’aération en deux temps s’interrompt sous la pluie, une jardinière déborde et sèche',()=>{
  const t=heure('04-29T05:04:16');
  const r=clair(t);
  assert.equal(r.action,'air');
  assert(r.aile>.8&&r.battant===0);
  assert(clair(t+8).battant>.8);
  assert.equal(clair(t,[],{rain:.7}).aile,0);
  const arrose=heure('04-29T05:17:04');
  const f=batiments(arrose)[0];
  assert(f.rooms[1].gouttes);
  verifier(aLaFenetre(f,1));
  assert(batiments(arrose+6)[0].splash>.99);
  verifier(seuil(batiments(arrose+6)[0]));
  assert.equal(batiments(arrose+180)[0].splash,0);
  assert.equal(batiments(arrose,[],{rain:.8})[0].splash,0);
});

test('Logements · un proche franchit le porche avant que la lumière ne passe dans la pièce et le rejoint',()=>{
  const t=heure('04-29T16:13:03'),r=clair(t);
  assert.equal(r.action,'greet');assert.equal(r.person,'madeleine');
  const proche=figures(livre(t).plan).find(a=>a.person===r.invite&&a.retour);
  assert(proche.at<t&&proche.retour>t);
  const couloir=clair(t-24);
  assert(couloir.second>couloir.lampe);
  assert(r.lampe>r.second);
  assert(!clair(t,[proche]).invite);
  assert.equal(clair(t,[{resident:'madeleine'}]).person,null);
  assert(!clair(proche.retour).invite);
  const f=batiments(t)[1],ensemble=verifier(aLaFenetre(f,0));
  const seul=verifier(aLaFenetre({...f,rooms:[{...r,action:'look'}]},0));
  assert(ensemble.vertices.length>seul.vertices.length);
});

test('Logements · le bruit des travaux attire Pauline, une absence l’empêche de se pencher',()=>{
  const t=heure('06-03T05:24:34'),f=batiments(t)[3];
  assert(f.traces.some(e=>e.stage==='barrier'&&t>e.start));
  assert.equal(f.rooms[0].action,'lean');
  assert.equal(f.rooms[0].person,'pauline');
  assert.equal(batiments(t,[{resident:'pauline'}])[3].rooms[0].person,null);
  assert.notEqual(batiments(t+30)[3].rooms[0].action,'lean');
  verifier(aLaFenetre(f,0));
});

test('Bail · entre deux occupants la pièce sombre se vide, puis les cartons laissent place à un pot',()=>{
  const depart=livre(since).plan.life.depart;
  const facade=jour=>batiments((depart+jour)*86400+39000)[1];
  const vide=facade(7);
  assert(vide.rooms[1].vacant&&vide.rooms[1].lit===0);
  let pose=18;
  while(pose<=40&&!facade(pose).rooms[1].tenant)pose++;
  assert(pose<=38);
  const cartons=facade(pose),range=facade(pose+16);
  assert.equal(cartons.rooms[1].boxes,3);
  assert.equal(range.rooms[1].boxes,0);assert(range.rooms[1].newPot);
  const formes=[vide,cartons,range].map(f=>verifier(oriel(f,1)).vertices.length);
  assert.equal(new Set(formes).size,3);
  const voisin=familiers(seed).find(a=>a.figure==='neighbour');
  assert.equal(batiments((depart+pose+16)*86400+39000,[voisin])[1].rooms[1].lit,0);
});

test('Bail · pas d’arrosage ni de flaque avant l’arrivée du nouveau pot',()=>{
  const matin=Date.UTC(2028,10,21,6,11)/1000;
  for(const delta of [0,6,16]){
    const r=batiments(matin+delta)[1].rooms[1];
    assert(r.tenant&&!r.newPot);
    assert.notEqual(r.action,'water');
    assert(!r.gouttes&&!r.flaque);
  }
});

test('Bail · les gouttes tombent au-dessus du terreau après le déménagement',()=>{
  const matin=Date.UTC(2028,11,6,6,1,45)/1000;
  const f=batiments(matin)[1];
  assert(f.rooms[1].newPot&&f.rooms[1].gouttes);
  const xs=(mesh,m)=>{
    const {faces,vertices}=mesh,x=[];
    for(let i=0;i<faces.length;i+=4)if(faces[i+3]===m)
      for(let j=0;j<3;j++)x.push(vertices[3*faces[i+j]]);
    return x;
  };
  const terreau=xs(oriel(f,1),materials.bag);
  const eauVersee=[];
  for(let n=0;n<40;n++)eauVersee.push(...xs(aLaFenetre({...f,time:matin+n/10},1),eau));
  assert(terreau.length&&eauVersee.length);
  assert(Math.min(...eauVersee)>Math.min(...terreau)&&Math.max(...eauVersee)<Math.max(...terreau));
  const rue=batiments(matin+6)[1];
  const flaque=seuil({...rue,leaves:0,bins:0,wet:0});
  const centre=(Math.min(...terreau)+Math.max(...terreau))/2;
  assert(Math.abs(flaque.vertices[0]-centre)<1e-5);
});

test('Commerces · la vente, les préparatifs du four et la fin du service modifient les enseignes',()=>{
  const f=batiments(heure('05-22T11:00:00'));
  const empreinte=(i,delta)=>verifier(devanture({...f[i],...delta})).vertices;
  assert.notDeepEqual(empreinte(0,{complet:true}),empreinte(0,{complet:false,fournee:8}));
  assert.notDeepEqual(empreinte(4,{vendu:true,changement:false}),empreinte(4,{changement:true}));
  assert.notDeepEqual(empreinte(5,{complet:true}),empreinte(5,{complet:false,service:1}));
});

test('Un gant tombe, passe du sol au potelet dans la main d’un tiers et retrouve son propriétaire',()=>{
  const q=quartier(seed,undefined,since);
  const observer=t=>{
    const f=q(t,timeOutside(t*1000));
    const p=f.actors.find(a=>a.objet?.kind==='glove');
    const gant=f.facades.flatMap(a=>a.traces).find(e=>e.kind==='glove');
    return {p,gant};
  };
  const t=heure('12-09T08:20:45'),chute=observer(t);
  assert.equal(chute.p.mission,'drop');
  assert(chute.gant.h>observer(t+.375).gant.h);
  assert.equal(observer(t+1).gant.stage,'lost');
  const a=heure('12-09T08:32:28'),b=heure('12-09T10:21:44');
  for(const s of [a,b]){
    const {p}=observer(s);
    assert.equal(p.objet.id,chute.gant.id);
    assert.equal(p.person===chute.p.person,s===b);
    assert.equal(p.gesture,'collect');
    const {east,z}=section(p.objet.v);
    for(let i=0;i<5;i++){
      const {p:a,gant}=observer(s+i*.125);
      assert(gant&&gant.id===p.objet.id);
      const {x,h}=gesteGant(a,a.time);
      assert.equal(gant.x,x);assert.equal(gant.h,h);
      const g=verifier(traveller(a));
      const c=Math.cos(a.angle),si=Math.sin(a.angle),k=a.height/1.76;
      let ecart=Infinity;
      for(let j=0;j<g.faces.length;j+=4){
        if(g.faces[j+3]!==materials.face)continue;
        const n=g.faces[j]*3,u=g.vertices[n],v=g.vertices[n+1];
        ecart=Math.min(ecart,Math.hypot(a.u+k*(c*u+si*v)-east-x,
          a.v+k*(c*v-si*u)-gant.v,a.z+k*g.vertices[n+2]-z-.14-h));
      }
      assert(ecart<.065);
    }
    if(s===a)assert.equal(observer(s+4).gant.stage,'rail');
    else assert.equal(observer(s+4).gant,undefined);
  }
});
