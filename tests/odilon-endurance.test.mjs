import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {absence,createWorld,readWorld,whereabouts} from '../docs/odilon-world.js';
import {frameOf,objects} from '../docs/odilon-stage.js';
import {randomSource} from '../docs/odilon-feathers.js';

const frames=[[390,844],[320,568],[1280,800],[844,390],[1920,816],[820,1180]].map(a=>frameOf(...a));
const rig=createCrow(undefined,{compact:true});

function check(life,reduce){
  const w=life.w,pose=life.sample(rig,reduce);
  if(life.absent)assert.equal(pose,null);
  else{
    for(const q of [pose.tip,pose.body,pose.head,...pose.toes]){
      assert(Number.isFinite(q.x)&&Number.isFinite(q.y),'Coordonnée non finie');
    }
    assert(pose.s>0&&pose.a.eyes>=0&&pose.a.eyes<=1.05);
    if(!life.trip&&!life.current?.jump){
      const frame=life.frame,at=frame.at(w.bird);
      assert(pose.feet.y>=frame.barY(pose.feet.x)&&pose.feet.y<=frame.apron);
      assert(Math.hypot(pose.feet.x-at.x,pose.feet.y-at.y)<1e-7);
      assert(Math.abs(pose.s-at.s)<1e-7);
      if(w.bird.site==='fer'){
        assert(Math.abs(pose.feet.y-frame.barY(pose.feet.x)-3.6*frame.sy)<1e-7);
        assert.equal(pose.a.grip,1);
      }
    }
  }
  for(const key of objects){
    const o=w.items[key];
    assert(Math.abs(o.x)<=1&&Math.abs(o.z)<=1);
    assert(typeof o.active==='boolean');
  }
  if(life.carry){
    assert(w.pending?.carrying&&!w.items[life.carry].active);
    assert.equal(w.pending.id,life.carry);
  }
  if(w.cache)assert(!w.items.noisette.active&&life.carry!=='noisette');
  assert(w.bond.history.length<=18&&w.recent.length<=6);
  assert(life.contacts.length<=12&&life.finished.length<=12);
}

test('Un mois de visites, de départs, de changements d’écran et de retours imprévus',()=>{
  const random=randomSource(176584987);
  let civil=Date.UTC(2026,1,7,7),now=()=>civil;
  let w=createWorld(now());
  const phases=new Set(),routines=new Set(),locations=new Set();
  for(let visit=0;visit<128;visit++){
    const prior=w.bond.trust;
    const expected=whereabouts(w,civil);
    absence(w,civil);
    const l=new Odilon(w,frames[visit%frames.length],{now,random});
    assert.equal(w.mode,expected);
    phases.add(l.phase);
    locations.add(l.site);
    for(let i=0;i<50;i++){
      const dt=random()*3+.06;
      civil+=Math.round(dt*1000);
      if(i%11===5)l.setFrame(frames[Math.floor(random()*frames.length)]);
      l.update(dt);
      check(l,i%2===0);
      locations.add(l.site);
      if(l.task)routines.add(l.task.kind);
    }
    assert(w.bond.trust>=prior);
    w.saved=now();
    const raw=JSON.stringify(w);
    assert(raw.length<8192&&!/NaN|Infinity|\[object /.test(raw));
    w=readWorld(raw,now());
    assert(w);
    civil+=Math.floor(4.5*3600000+random()*3*3600000);
  }
  assert.equal(phases.size,4);
  assert(routines.size>=20);
  assert.equal(w.bond.visits,128);
  for(const site of ['pierre','fer','absent','vol'])assert(locations.has(site));
});

test('À un rythme irrégulier, on observe le jour, le coucher, le sommeil et le réveil',()=>{
  const random=randomSource(16047);
  // Le 6 novembre, à 16 h 30 à Paris il ne reste qu'une vingtaine de
  // minutes avant les dernières sorties. Observer une heure de plein jour.
  const started=Date.UTC(2026,10,6,14,30),w=createWorld(started);
  let civil=started,now=()=>civil;
  while(whereabouts(w,started+8*3600000)!=='repos')w.seed++;
  const l=new Odilon(w,frames[2],{now,random});
  const seen=new Set(),flights=[];
  let previous;
  for(let i=0;i<3900;i++){
    civil+=Math.round(590+random()*490);
    l.update(.29+.27*random());
    if(i%11===0)check(l,false);
    seen.add(l.site);
    if(l.trip&&l.trip!==previous)flights.push(l.trip.kind);
    previous=l.trip;
  }
  assert(flights.length>=4&&flights.includes('depart')&&flights.includes('retour'));
  assert(seen.has('absent')&&seen.has('vol'));
  civil=started+8*3600000;
  l.update(60);
  assert(l.sleeping&&l.sample(rig).a.eyes<=.62&&!l.task);
  const rest=l.w.bond.trust;
  for(let i=0;i<100;i++){
    civil+=32000;
    l.update(3);
    check(l,false);
    assert(l.sleeping);
    assert.equal(l.w.bond.trust,rest);
  }
  civil=started+17*3600000;
  while(whereabouts(w,civil)!=='balcon')civil+=60000;
  l.update(45);
  check(l,false);
  assert(!l.sleeping&&!l.absent);
  assert(l.finished.some(e=>l.t-e.at<42));
});
