import test from 'node:test';
import assert from 'node:assert/strict';
import {bulletinAt,shower,fog} from './bulletins.mjs';
import {conditions,moisture,readWeather,Weather,weatherKey,weatherURL} from '../docs/odilon-meteo.js';
import {Station} from '../docs/odilon-station.js';
import {bulletin} from '../docs/odilon-bulletin.js';
import {worldKey} from '../docs/odilon-world.js';

const start=Date.UTC(2026,8,21,13),min=60000;
const report=(time,data)=>readWeather(bulletinAt(time,data),time);
const close=(a,b,tol=.000001)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b);
const memory=()=>{
  const values=new Map();
  return {get length(){return values.size},key:i=>[...values.keys()][i]??null,
    getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
};

test('Un seul service, toit fixe et aucune donnée de visite',async()=>{
  let t=start;
  const calls=[],db=memory();
  db.setItem(worldKey,'carnet');
  const meteo=new Station({now:()=>t,storage:()=>db,request:async (url,options)=>{
    calls.push({url,options});
    return {ok:true,json:async()=>bulletinAt(t,shower)};
  }});
  const first=meteo.poll();
  assert(meteo.status().pending);
  assert.equal(meteo.poll(),undefined);
  await first;
  assert.equal(calls.length,1);
  const {url,options}=calls[0],p=new URL(url);
  assert.equal(url,weatherURL);
  assert.equal(p.origin+p.pathname,'https://api.open-meteo.com/v1/forecast');
  assert.equal(p.searchParams.get('latitude'),'48.870943');
  assert.equal(p.searchParams.get('longitude'),'2.336815');
  assert.equal(p.searchParams.get('timezone'),'UTC');
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.equal(options.redirect,'error');
  assert.equal(meteo.status().source,'live');
  assert.equal(db.getItem(worldKey),'carnet');
  assert.equal(JSON.parse(db.getItem(weatherKey)).data.current.time,start/1000);
  assert.equal(bulletin(meteo,t).heure,'15:00');
  assert.match(bulletin(meteo,t).actualisation,/15:00/);
  t+=14*min;
  assert.equal(meteo.poll(),undefined);
  t+=2*min;
  await meteo.poll();
  assert.equal(calls.length,2);
  meteo.setEnabled(false);
  t+=21*min;
  await meteo.poll();
  assert.equal(meteo.status().source,'local');
  assert.equal(calls.length,2);
  meteo.setEnabled(true);
  await meteo.poll();
  assert.equal(calls.length,3);
});

test('Les champs du bulletin ont une unité et un sens dans le repère de la rue',()=>{
  const rain=report(start,shower);
  assert.equal(rain.rate,7);
  assert.equal(rain.at,start);
  assert.equal(rain.clouds,.99);
  assert(rain.cross>7.9);
  const a=report(start,{wind_direction_10m:359.99}),b=report(start,{wind_direction_10m:.01});
  close(a.cross,b.cross,.002);
  close(a.along,b.along,.002);
  const d=bulletinAt(start);
  for(const invalid of [null,{},'météo',{...d,latitude:46},{...d,current_units:{}},
    {...d,current_units:{...d.current_units,wind_speed_10m:'km/h'}},
    {...d,current_units:{...d.current_units,temperature_2m:'°F'}},
    bulletinAt(start+121000),bulletinAt(start-91*min),bulletinAt(start,{interval:0}),
    bulletinAt(start,{visibility:null}),bulletinAt(start,{precipitation:-.1}),
    bulletinAt(start,{wind_direction_10m:Infinity}),bulletinAt(start,{cloud_cover:101}),
    bulletinAt(start,{direct_normal_irradiance_instant:NaN})])assert.equal(readWeather(invalid,start),undefined);
});

test('Averse, coupure, simulation, retour du beau temps et séchage différencié',()=>{
  const s=new Weather(start);
  s.water={at:start,stone:0,metal:0,road:0};
  const before=conditions(start,s);
  assert(s.record(start,report(start,shower)));
  assert.deepEqual(conditions(start,s),before);
  let t=start+4*min;
  let l=conditions(t,s);
  assert(l.rain>.95&&l.wet>.98&&l.zinc>.99&&l.road>.97);
  assert.equal(s.weight(t),1);
  assert.equal(s.weight(start+20*min),1);
  close(s.weight(start+50*min),.5);
  assert.equal(s.weight(start+80*min),0);
  for(;t<=start+83*min;t+=1000){
    const next=conditions(t,s);
    assert(Math.abs(l.rain-next.rain)<.02);
    assert(Math.abs(l.wet-next.wet)<.015);
    assert(Math.abs(l.altitude-next.altitude)<.005);
    assert(Math.abs(l.visibility/next.visibility-1)<.01);
    l=next;
  }
  const offline=conditions(t,s);
  assert(s.record(t,report(t)));
  assert.deepEqual(conditions(t,s),offline);
  assert(!s.record(t,report(start,shower)));
  let prior=offline;
  for(let n=1;n<=76;n++){
    const step=conditions(t+n*1000,s);
    assert(Math.abs(step.sky-prior.sky)<.025);
    assert(Math.abs(step.sunlit-prior.sunlit)<.04);
    assert(Math.abs(step.clouds-prior.clouds)<.022);
    prior=step;
  }
  assert.equal(prior.rain,0);
  close(prior.visibility,32000);
  const damp={at:t,stone:1,metal:1,road:1};
  const water=moisture(damp,t+14*min,prior);
  assert(water.metal<water.stone&&water.stone<water.road&&water.road<1);
  assert.deepEqual(moisture(water,t+14*min,prior),water);
});

test('Hors ligne, le bulletin et l’humidité sont repris une fois sous la clé d’Odilon',()=>{
  const db=memory(),storage=()=>db,now=()=>start+min;
  const key='ancien/odilon-meteo-v1',water={at:start,stone:.6,road:.7,metal:.4};
  const raw=JSON.stringify({data:bulletinAt(start,shower),water});
  db.setItem(key,raw);
  const station=new Station({now,storage,online:false});
  assert.equal(station.status().source,'cache');
  assert.deepEqual(station.water,water);
  station.water.stone=.3;
  station.remember();
  assert.equal(weatherKey,'odilon-meteo-v1');
  assert.equal(new Station({now,storage,online:false}).water.stone,.3);
  assert.equal(db.getItem(key),raw);
});

test('Un arrêt de plusieurs minutes conserve l’eau et le dernier bulletin séparément du carnet',async()=>{
  let t=start;
  const db=memory(),storage=()=>db,now=()=>t;
  const s=new Station({now,storage,request:async()=>({ok:true,json:()=>bulletinAt(t,shower)})});
  await s.poll();
  t+=8*min;
  const wet=conditions(t,s);
  s.remember();
  const next=new Station({now,storage,online:false});
  assert.equal(next.status().source,'cache');
  close(conditions(t,next).wet,wet.wet);
  assert.equal(next.poll(),undefined);
  t+=94*min;
  const expired=new Station({now,storage,online:false});
  assert.equal(expired.status().source,'simulation');
  assert.equal(expired.status().at,start);
  assert(Number.isFinite(conditions(t,expired).visibility));
  db.setItem(weatherKey,'{');
  assert.equal(new Station({now,storage}).status().at,null);
  db.setItem(weatherKey,JSON.stringify({water:{at:t,metal:9,road:2,stone:-1}}));
  assert(new Station({now,storage}).water.metal<=1);
});

test('Démarrage et interruption en attente, sans stockage ni réponse du réseau',async()=>{
  let t=start,done;
  const request=()=>new Promise(resolve=>{done=resolve});
  const s=new Station({now:()=>t,storage:()=>{throw Error('privé')},request});
  const work=s.poll();
  const light=conditions(t,s);
  assert(s.status().pending&&Number.isFinite(light.sky));
  s.connect(false);
  assert(!s.status().pending);
  done({ok:true,json:()=>bulletinAt(start)});
  await work;
  assert.equal(s.report,undefined);
  s.connect(true);
  s.request=async()=>({ok:false});
  await s.poll();
  assert.equal(s.failures,1);
  assert.equal(s.next,t+min);
  t+=min;
  s.request=async()=>({ok:true,json:()=>null});
  await s.poll();
  assert.equal(s.next,t+2*min);
  t+=2*min;
  s.request=async()=>({ok:true,json:()=>bulletinAt(t,fog)});
  await s.poll();
  assert.equal(s.failures,0);
  assert.equal(s.report.visibility,570);
  assert.equal(s.status().source,'live');
});

test('Un délai expiré libère le prochain essai et un retour en arrière ne garde pas une météo future',async()=>{
  let t=start;
  const s=new Station({now:()=>t,storage:memory,timeout:15,request:(_url,{signal})=>
    new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('délai'))))});
  await s.poll();
  assert(!s.status().pending&&s.failures===1);
  assert(s.record(t,report(t,fog)));
  t-=3600000;
  assert.equal(s.weight(t),0);
  assert(s.record(t,report(t,shower)));
  assert.equal(s.report.at,t);
  assert(Number.isFinite(conditions(t,s).wet));
});

test('Temps couvert, neige et pluie utilisent des flux du moment, sans soleil nocturne',()=>{
  const s=new Weather(start);
  s.record(start,report(start,{...shower,temperature_2m:-2,snowfall:.8,weather_code:75}));
  const l=conditions(start+min,s);
  assert(l.snow>.95&&l.rain===0);
  const n=Date.UTC(2026,8,21,23);
  s.record(n,report(n));
  const night=conditions(n+2*min,s);
  assert.equal(night.night,1);
  assert.equal(night.dni,0);
  assert.equal(night.dhi,0);
});
