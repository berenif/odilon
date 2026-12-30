import test from 'node:test';
import assert from 'node:assert/strict';
import {basin,dampFeathers,exposure,refuge} from '../docs/odilon-abri.js';
import {allowed,choose,intention} from '../docs/odilon-intentions.js';
import {Odilon} from '../docs/odilon-life.js';
import {Weather,readWeather} from '../docs/odilon-meteo.js';
import {createCrow} from '../docs/odilon-model.js';
import {city} from '../docs/odilon-paris.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';
import {bulletinAt,shower} from './bulletins.mjs';

const now=Date.UTC(2026,1,7,11,10),desktop=frameOf(1600,900),phone=frameOf(390,844);
const rig=createCrow();
function visit({frame=desktop,wet=0,stone=0,water=0,seed=1,rain=false,age=0,paused=false}={}){
  const station=new Weather(now);
  station.report=readWeather(bulletinAt(now,rain?shower:{}),now);
  station.water={at:now,stone,metal:0,road:0};
  const w=createWorld(now);
  w.bird={site:'pierre',x:-.55,z:.02,face:1};
  w.seed=seed;
  w.paused=paused;
  w.feathers={at:now-age*1000,wet,water};
  return new Odilon(w,frame,{now:()=>now,random:()=>.4,observe:false,station});
}
const begin=(l,k)=>l.begin(intention(k,now,l.random,l.w));
function until(l,condition){
  while(!condition()&&l.t<32)l.update(.01);
  assert(condition(),'Étape non atteinte en 32 secondes');
}
// Balayer les quantiles du tirage pour mesurer les poids sans bruit statistique.
function count(l,kind){
  const m=l.conditions();
  let hits=0;
  for(let i=0;i<512;i++)hits+=choose(l.w,now,()=>(i+.5)/512,m).kind===kind;
  return hits;
}

test('La pluie atteint le bord avant l’abri, puis le plumage sèche progressivement',()=>{
  const {w,weather:m}=visit({rain:true});
  const cover=exposure(refuge(w,desktop,m),m),edge=exposure({site:'fer'},m);
  const wet=dampFeathers(0,m,edge,10);
  assert(wet>dampFeathers(0,m,cover,10)&&wet<1);
  assert(Math.abs(dampFeathers(dampFeathers(0,m,edge,4),m,edge,6)-wet)<1e-8);
  const clear=visit().weather,after=dampFeathers(wet,clear,edge,10);
  assert(after>0&&after<wet&&dampFeathers(after,clear,edge,10)<after);
});

test('Face à la rafale, le corps s’abaisse sans déplacer les griffes. La chaleur prolonge la pause à couvert',()=>{
  const l=visit();
  Object.assign(l.weather,{wind:1,turbulence:0,gust:7});
  const calm=l.sample(rig);
  l.weather.gust=18;
  const gust=l.sample(rig);
  assert(gust.a.crouch>calm.a.crouch&&gust.a.lean<calm.a.lean);
  assert.deepEqual(gust.toes,calm.toes);
  const pause=(site,temperature)=>{
    const b=visit();
    Object.assign(b.weather,{temperature,sunlit:1});
    Object.assign(b.w.bird,{site,x:-.45,z:.82});
    b.task={kind:'guet'};
    b.sequence=[];
    b.advance();
    return b.delay;
  };
  assert(pause('pierre',36)>pause('pierre',16));
  assert.equal(pause('fer',36),pause('fer',16));
});

test('Une réouverture fait sécher les plumes sans recréer la goutte sur la pierre humide',()=>{
  const saved={wet:.95,stone:.8,water:0};
  for(const age of [2,299,301,900]){
    const l=visit({...saved,age});
    assert.equal(l.water,0);
    assert.equal(l.wetness,dampFeathers(saved.wet,l.weather,l.exposureAt(l.w.bird),age));
    assert(l.wetness<saved.wet);
    assert.equal(visit({...saved,age,paused:true}).wetness,saved.wet);
  }
});

test('Après la pluie, le plumage seul permet et favorise la secousse',()=>{
  const shelter=visit({rain:true,stone:1});
  assert(!allowed(shelter.w,'pluie',shelter.conditions()));
  assert(!allowed(shelter.w,'eau',shelter.conditions()));
  assert.equal(count(shelter,'eau'),0);
  for(const stone of [0,1]){
    const dry=visit({stone}),wet=visit({stone,wet:.9});
    assert.equal(dry.weather.rain,0);
    assert.equal(dry.weather.wet,stone);
    assert.equal(dry.sample(rig).a.wetness,0);
    assert.equal(wet.sample(rig).a.wetness,.9);
    assert(!allowed(dry.w,'pluie',dry.conditions()));
    assert(allowed(wet.w,'pluie',wet.conditions()));
    assert.equal(count(dry,'pluie'),0);
    assert(count(wet,'pluie')>count(visit({stone,wet:.26}),'pluie'));
    begin(wet,'pluie');
    until(wet,()=>!wet.task);
    const passive=dampFeathers(.9,wet.weather,1,wet.t);
    assert(wet.wetness>0&&wet.wetness<passive);
  }
});

// Tracer la goutte de la cuvette parmi les autres reflets de la pierre.
function visible(l){
  const p=l.frame.floor(basin);
  let seen=false;
  const c={save(){},restore(){},beginPath(){},fill(){},ellipse(x,y){if(x===p.x&&y===p.y)seen=true}};
  city(c,l.frame,{...l.weather,basinWater:l.water},l.t,true);
  return seen;
}
test('Une seule goutte après l’averse, au contact du bec et sans réapparition au dessin',()=>{
  for(const [frame,resize] of [[desktop],[phone],[frameOf(844,390)],[frameOf(320,568)],[desktop,phone]]){
    const l=visit({frame,water:.7,stone:1});
    assert(visible(l)&&allowed(l.w,'eau',l.conditions())&&count(l,'eau')>0);
    begin(l,'eau');
    until(l,()=>l.current?.mode==='drink');
    if(resize)l.setFrame(resize);
    assert(visible(l));
    until(l,()=>l.contacts.length);
    const target=l.frame.floor(basin);
    for(let i=0;i<3;i++){
      const {tip,toes}=l.sample(rig);
      assert(Math.hypot(tip.x-target.x,tip.y-target.y)<1e-4);
      for(const p of toes)assert(p.x>l.frame.left&&p.x<l.frame.right&&p.y>=l.frame.seam&&p.y<l.frame.apron);
      assert(!visible(l));
      assert.equal(l.water,0);
      assert.equal(l.w.feathers.water,0);
    }
    until(l,()=>!l.task);
    assert.deepEqual(l.contacts.map(c=>c.kind),['drink']);
    assert(!allowed(l.w,'eau',l.conditions()));
    assert.equal(count(l,'eau'),0);
  }
});

test('Une goutte disparue avant contact ne donne lieu ni à une prise ni à une déglutition',()=>{
  for(const reaching of [false,true]){
    const l=visit({water:.7});
    begin(l,'eau');
    until(l,()=>reaching?l.current?.mode==='drink':l.current?.go==='goutte');
    l.water=0;
    until(l,()=>{
      assert(!l.current?.swallow);
      return !l.task;
    });
    assert.equal(l.contacts.length,0);
  }
});

test('Le côté protégé suit le vent, à protection égale le refuge proche est préféré',()=>{
  const l=visit({rain:true});
  l.w.bird.site='fer';
  assert.equal(l.exposureAt(l.w.bird),1);
  assert(!allowed(l.w,'abri',l.conditions()));
  l.update(3.1);
  assert(allowed(l.w,'abri',l.conditions())&&count(l,'abri')>0);
  for(const side of [-1,1]){
    l.w.bird.x=side*.55;
    for(const cross of [-7,0,7]){
      const m={...l.weather,cross,along:0},p=refuge(l.w,desktop,m);
      assert.equal(Math.sign(p.x),cross?-Math.sign(cross):side);
      assert(exposure(p,m)<=.45);
      const opposite={...p,x:-p.x};
      if(cross)assert(exposure(p,m)<exposure(opposite,m));
    }
  }
});

test('Odilon marche vers le refuge puis se retourne pour regarder la rue',()=>{
  for(const frame of [desktop,phone])for(const side of [-1,1]){
    const l=visit({frame,rain:true});
    l.w.bird.x=.4*side;
    l.weather.cross=7*side;
    l.weather.along=0;
    begin(l,'abri');
    until(l,()=>l.path);
    const {turn,finish,heading,to,origin,end}=l.path;
    const facing=l.task.shelter.face;
    if(frame===desktop)assert.equal(facing,side);
    const dx=to.x-origin.x;
    assert(dx*side<0);
    assert(Math.cos(heading)*dx>0);
    l.update(turn+(l.current.time-turn-finish)/2);
    assert(Math.cos(l.headTurn)*dx>0);
    until(l,()=>!l.path);
    assert(Math.cos(end)*facing>0);
    assert.equal(l.w.bird.face,facing);
  }
});

test('Pour la même noisette, trajet direct ou pause sur les deux pieds sans glissement',()=>{
  const direct=visit(),slow=visit({seed:4});
  for(const l of [direct,slow]){
    begin(l,'noix');
    until(l,()=>l.path);
  }
  assert.equal(direct.path.wait,0);
  assert.deepEqual(direct.path.to,slow.path.to);
  const {turn,pauseAt,wait}=slow.path;
  assert(wait>0);
  slow.update(turn+pauseAt+.1*wait);
  const a=slow.sample(rig);
  slow.update(.7*wait);
  const b=slow.sample(rig);
  for(const pose of [a,b])assert(pose.a.feet.every(f=>f.planted));
  assert.deepEqual(a.toes,b.toes);
  for(const l of [direct,slow])until(l,()=>l.contacts.some(c=>c.kind==='nudge'));
});
