import test from 'node:test';
import assert from 'node:assert/strict';
import {quartier} from '../docs/odilon-quartier.js';
import {departs,habitues} from '../docs/odilon-departs.js';
import {sun} from '../docs/odilon-soleil.js';
import {pieton} from '../docs/odilon-trottoir.js';
import {lengths} from '../docs/odilon-trafic.js';

const seed=71129,jour=Date.UTC(2026,4,22,10,5)/1000,sec={rain:0},dt=.125;
const horaire=sorties=>(_,minute)=>sorties.filter(a=>Math.floor(a.at/60)===minute);

test('Rue vivante · recharger pendant un passage puis après le dernier pas',()=>{
  const agenda=horaire([
    {at:jour,id:89,x:424,dir:1,kind:'cross',goalX:430,side:-1,speed:1.55},
    {at:jour,id:91,type:'car',v:390,speed:6},
    {at:jour,id:92,type:'taxi',v:378,speed:6}
  ]);
  const suivre=quartier(seed,agenda);
  let traverse=false,retard=false;
  for(let i=0;i<20;i+=dt){
    const t=jour+i,frame=suivre(t,sec);
    if(!frame.actors.length)continue;
    const [a,b,p]=frame.actors;
    assert(a.v>b.v);
    if(!traverse&&p.state==='cross'&&a.brake&&b.brake){
      assert.deepEqual(frame,quartier(seed,agenda)(t,sec));
      traverse=true;
    }
    if(!retard&&traverse&&p.visited&&b.speed<.5){
      assert.deepEqual(frame,quartier(seed,agenda)(t,sec));
      retard=true;
    }
  }
  assert(traverse&&retard);
  assert(suivre(jour+20,sec).actors[1].v>430);
});

test('Rue vivante · le carnet conserve les allures et permet de manquer une visite',()=>{
  const jours=[jour,jour+86400];
  const sorties=jours.map(t=>habitues(seed,t).find(a=>a.kind==='dog'));
  const [a,b]=sorties.map(pieton);
  assert.notEqual(a.id,b.id);
  assert.notEqual(a.at+86400,b.at);
  for(const key of ['person','arm','lean','height','speed','stride','width'])assert.equal(a[key],b[key]);
  assert.notEqual(a.person,habitues(seed+1,jour).find(p=>p.kind==='dog').person);
  const rue=quartier(seed);
  for(const trip of sorties){
    const seen=rue(trip.at+30,sec).actors.filter(p=>p.person===trip.person);
    assert.equal(seen.length,1);
    assert.equal(seen[0].id,trip.id);
    assert(!rue(trip.at+3600,sec).actors.some(p=>p.person===trip.person));
  }
});

test('Rue vivante · les absences, minuit et les deux changements d’heure',()=>{
  const dates=[Date.UTC(2026,2,29,1),Date.UTC(2026,9,25,1),Date.UTC(2026,11,31,23)];
  for(const ms of dates){
    const t=ms/1000;
    const agenda=horaire([{at:t-5,id:287,kind:'walk',dir:1,side:-1,x:312}]);
    const rue=quartier(seed,agenda);
    const a=rue(t-.5,sec).actors[0],b=rue(t+.5,sec).actors[0];
    assert(sun(ms-1).h>23||sun(ms-1).offset!==sun(ms).offset);
    if(sun(ms-1).offset!==sun(ms).offset)
      assert.deepEqual(habitues(seed,t-1),habitues(seed,t+1));
    assert.equal(a.id,b.id);assert.equal(a.stride,b.stride);
    assert(Math.abs(b.distance-a.distance-a.preferred)<.01);
    assert.deepEqual(rue(t+.5,sec),quartier(seed,agenda)(t+.5,sec));
    assert(!rue(t+86400*365,sec).actors.length);
    const first=departs(seed,t/60-1),after=departs(seed,t/60);
    assert(first.every(p=>p.at<t)&&after.every(p=>p.at>=t));
    assert(!first.some(a=>after.some(b=>a.id===b.id)));
  }
});

test('Rue vivante · même instant à 12 et 60 Hz, après une absence et au milieu du dépassement',()=>{
  const lent=quartier(seed),rapide=quartier(seed);
  let depasse=false;
  for(let i=0;i<=600;i++){
    const t=jour+184+i/60;
    const a=rapide(t,sec);
    if(i%5===0)assert.deepEqual(a,lent(t,sec));
    if(!depasse&&a.actors.some(v=>v.maneuver==='pass')){
      assert.deepEqual(a,quartier(seed)(t,sec));
      depasse=true;
    }
  }
  assert(depasse);
  const retour=jour+3600*24*71;
  assert.deepEqual(lent(retour,sec),quartier(seed)(retour,sec));
  assert.deepEqual(rapide(jour,sec),quartier(seed)(jour,sec));
});

test('Rue vivante · les départs varient, sans vague au changement d’heure',()=>{
  const counts=[0,0],arrivees=Array(6).fill(0);
  const seen=new Set();
  for(let j=0;j<7;j++)for(const nuit of [0,1]){
    const base=jour/60+j*1440+(nuit?-510:0);
    for(let i=-15;i<15;i++){
      const a=departs(seed,base+i);
      counts[nuit]+=a.length;
      for(const p of a){
        assert(!seen.has(p.id));
        seen.add(p.id);
        arrivees[Math.floor(p.at%60/10)]++;
      }
    }
  }
  assert(counts[0]>counts[1]*3);
  assert(Math.max(...arrivees)<Math.min(...arrivees)*1.6);
});

test('Rue vivante · visites ordinaires, continuité et dégagement de la chaussée',()=>{
  const rue=quartier(seed);
  const types=new Set(),gestes=new Set();
  for(const t of [jour,jour+11*3600,jour+3*86400-4*3600,Date.UTC(2026,4,22,6,39)/1000]){
    let prev=new Map();
    for(let i=0;i<200;i+=dt){
      const {actors}=rue(t+i,sec);
      const next=new Map(),residents=new Set();
      for(const a of actors){
        assert(Number.isFinite(a.u+a.v+a.z+a.angle+a.distance+a.speed));
        assert(!next.has(a.id));
        if(a.regular){
          assert(!residents.has(a.person));
          residents.add(a.person);
        }
        if(prev.has(a.id)){
          const b=prev.get(a.id);
          assert(Math.hypot(a.u-b.u,a.v-b.v)<1.6,'saut de '+a.id+' à '+(t+i));
        }
        next.set(a.id,a);
        types.add(a.type);
        if(a.state)gestes.add(a.state);
        if(a.half&&a.v<554)for(const b of actors){
          if(b===a||Math.abs(a.v-b.v)>6)continue;
          if(b.type==='walk'){
            assert(Math.abs(a.v-b.v)>lengths[a.type]/2+.16||Math.abs(a.u-b.u)>a.w+.19);
          }else if(b.half){
            assert(Math.abs(a.v-b.v)>a.half+b.half||Math.abs(a.u-b.u)>a.w+b.w);
          }
        }
      }
      prev=next;
    }
  }
  for(const type of ['walk','bike','kick','car'])assert(types.has(type),type);
  for(const action of ['walk','intent','cross','chat'])assert(gestes.has(action),action);
});
