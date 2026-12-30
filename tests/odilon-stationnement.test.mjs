import test from 'node:test';
import assert from 'node:assert/strict';
import {jourLocal} from '../docs/odilon-adresses.js';
import {quartier} from '../docs/odilon-quartier.js';
import {stationner,rotations} from '../docs/odilon-stationnement.js';
import {avancerTrafic,vehicule} from '../docs/odilon-file.js';
import {section} from '../docs/odilon-voie.js';
import {quotidien,seed,since} from '../atelier/voisins/prises.js';

const jour=jourLocal(Date.UTC(2026,4,22,6)/1000);
const place=(liste,v)=>liste.find(a=>a.v===v);

test('Stationnement · séjours de plusieurs jours, visiteurs, places libres et retours du soir',()=>{
  const sejours=new Set();
  for(let j=jour;j<jour+15;j++){
    const {debut,mouvements}=rotations(seed,j);
    const matins=new Map(debut.map(a=>[a.bay.v,a.id]));
    const occupe=new Map(matins);
    for(const {entree,auto} of mouvements){
      const v=auto.bay.v;
      if(entree){
        assert(!occupe.has(v));
        occupe.set(v,auto.id);
      }else{
        assert.equal(occupe.get(v),auto.id);
        occupe.delete(v);
      }
      assert(!(occupe.has(295)&&occupe.has(301)));
    }
    assert.deepEqual(occupe,matins);
    if(mouvements.some(e=>e.auto.bay.v===316))sejours.add(j);
  }
  assert(sejours.size>=2&&sejours.size<=3);
  assert.notDeepEqual(rotations(seed,jour),rotations(seed+1,jour));
});

test('Stationnement · aucun coin sur le trottoir, aucun contact avec la place voisine',()=>{
  let entrees=0,sorties=0;
  for(let j=jour;j<jour+3;j++)for(const e of rotations(seed,j).mouvements){
    const etat={cars:[],pending:[]},id=e.auto.id;
    stationner(etat,seed,e.at-1);
    let clignotant=false,fini=false;
    for(let t=e.at;t<e.at+120;t+=.125){
      stationner(etat,seed,t);
      for(const demande of etat.pending)etat.cars.push(vehicule(demande));
      etat.pending.length=0;
      avancerTrafic(etat.cars,[],t,.125);
      const a=etat.cars.find(a=>a.id===id);
      if(!a){
        const gare=place(etat.cars.stationnes,e.auto.bay.v);
        assert(e.entree&&gare?.id===id&&gare.colour===e.auto.colour);
        entrees++;fini=true;break;
      }
      assert(!etat.cars.stationnes.some(q=>q.id===id));
      if(!e.entree&&a.maneuver==='cruise'){
        sorties++;fini=true;break;
      }
      if(a.blink&&a.signal===(e.entree?1:-1))clignotant=true;
      if(a.maneuver==='cruise')continue;
      const s=Math.sin(a.angle),c=Math.cos(a.angle);
      for(const signe of [-1,1]){
        const u=a.u+a.w*c+signe*a.half*s;
        const v=a.v-a.w*s+signe*a.half*c;
        assert(u<section(v).east);
      }
      // Séparer les rectangles sur les axes de chacune des carrosseries.
      for(const q of etat.cars.stationnes){
        const x=q.u-a.u,y=q.v-a.v;
        assert(Math.abs(y)>=q.half+a.half*c+Math.abs(a.w*s)||
          Math.abs(x)>=q.w+a.w*c+Math.abs(a.half*s)||
          Math.abs(c*y+s*x)>=a.half+q.half*c+Math.abs(q.w*s)||
          Math.abs(c*x-s*y)>=a.w+q.w*c+Math.abs(q.half*s));
      }
    }
    assert(fini&&clignotant,'Manœuvre incomplète à '+e.auto.bay.v);
  }
  assert(entrees>15&&sorties>15);
});

test('Stationnement · en circulation, le fourgon du matin revient après le départ de la berline',()=>{
  const rue=quartier(seed,undefined,since);
  const matin=quotidien.find(a=>a.slug==='depart-fourgon');
  const soir=quotidien.find(a=>a.slug==='retour-fourgon');
  const avant=rue(matin.at,{}).stationnes;
  const fourgon=place(avant,337);
  assert(fourgon.type==='van'&&fourgon.parked);
  const etapes=new Set();
  for(const prise of [matin,soir]){
    let precedent;
    for(let i=0;i<prise.duree;i+=.125){
      const frame=rue(prise.at+i,{});
      const vehicules=frame.stationnes.concat(frame.actors).filter(a=>a.id===fourgon.id);
      assert(vehicules.length<=1);
      const a=vehicules[0];
      if(!a)continue;
      if(precedent)assert(Math.hypot(a.v-precedent.v,a.u-precedent.u)<1.17);
      precedent=a;
      etapes.add(a.maneuver??'immobile');
      if(i===prise.pos)assert.equal(a.maneuver,prise===matin?'merge':'pull-over');
    }
    if(prise===matin){
      assert(!place(rue(prise.at+60,{}).stationnes,337));
      assert.equal(place(rue(Date.UTC(2026,4,22,11,45)/1000,{}).stationnes,337)?.type,'saloon');
      assert(!place(rue(soir.at-3600,{}).stationnes,337));
    }
  }
  for(const m of ['immobile','merge-signal','merge','pull-over','parked','cruise'])assert(etapes.has(m));
  const fin=soir.at+soir.duree;
  assert.deepEqual(place(rue(fin,{}).stationnes,337),fourgon);
  assert.deepEqual(rue(fin,{}).stationnes,quartier(seed,undefined,since)(fin,{}).stationnes);
  assert.deepEqual(place(avant,337),fourgon);
});
