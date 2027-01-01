import test from 'node:test';
import assert from 'node:assert/strict';
import {city,illumination,passage,timeOutside} from '../docs/odilon-paris.js';
import {Weather,readWeather} from '../docs/odilon-meteo.js';
import {rooftop} from '../docs/odilon-soleil.js';
import {bulletinAt} from './bulletins.mjs';
import {wingAt} from '../docs/odilon-profils.js';
import {frameOf} from '../docs/odilon-stage.js';

const frame=frameOf(1600,900);
const june={...timeOutside(Date.UTC(2026,5,15,12)),wind:.43,rain:0,wet:0};
const evening={...june,h:june.dusk+.47};
const february={...june,calendar:215};
const sample=(t,sky=june,f=frame)=>passage(t,sky,f);
const series=(start,end,fps,sky,f)=>Array.from({length:Math.round((end-start)*fps)},
  (_,i)=>sample(start+i/fps,sky,f));
const visitors=(sky,f)=>[...new Set(series(0,71,30,sky,f).filter(p=>p.visible).map(p=>p.kind))];

test('Les visiteurs de la fenêtre dépendent du calendrier, de la lumière et de la pluie',()=>{
  assert.deepEqual(visitors(june),['martinet','pigeon','crecerelle']);
  assert.deepEqual(visitors(february),['crecerelle','pigeon']);
  assert.deepEqual(visitors(evening),['pipistrelle']);
  assert.deepEqual(visitors({...evening,calendar:215}),[]);
  assert.deepEqual(visitors({...evening,h:2}),[]);
  assert.deepEqual(visitors({...evening,rain:1}),[]);
  assert.deepEqual(visitors({...june,rain:1}),['pigeon']);
  assert.deepEqual(visitors({...june,wind:0}),['martinet','pigeon']);
  // Sans mouvement, aucune commande de dessin pour les passages.
  for(const [t,l] of [[3,june],[17.879,june],[38,june],[4,evening]])assert.equal(city(null,frame,l,t,true),undefined);
});

test('La remontée des pigeons commence au poignet, le bout de l’aile suit',()=>{
  const p=sample(17.879);
  assert.equal(p.x,.5);
  assert.equal(p.count,4);
  const rate=sample(18.35).phase-sample(17.35).phase;
  assert(rate>6.4&&rate<7);
  for(const side of [-1,1]){
    const poses=Array.from({length:200},(_,i)=>wingAt({...p,phase:i/200},side));
    const low=key=>poses.findIndex(w=>w[key][1]>Math.max(...poses.map(q=>q[key][1]))-.0001);
    assert(low('wrist')<low('tip'));
    assert(poses[0].recovery>.95&&poses[100].recovery===0);
    assert(poses[0].tip[0]<poses[100].tip[0]);
  }
});

test('Le martinet traverse le virage en plané puis bat de nouveau des ailes',()=>{
  const flight=series(2,6,120,june).filter(p=>p.visible);
  const glide=flight.filter(p=>p.flap===0);
  assert(glide.length>120&&glide.length<190);
  assert(glide.at(-1).x-glide[0].x>.3);
  assert(glide[0].bank>.7&&glide.at(-1).bank<-.7);
  assert(flight[0].flap===1&&flight.at(-1).flap===1);
});

test('Vent inversé, la crécerelle arrive de l’autre côté et reste face au vent',()=>{
  for(const wind of [-.78,.78]){
    const view=series(34,43,60,{...june,wind}).filter(p=>p.visible);
    const stop=view.filter(p=>p.hover===1);
    assert(stop.length>=168);
    assert(stop.every(p=>p.x===stop[0].x&&p.y===stop[0].y&&p.sign*wind<0));
    assert(stop.some(p=>p.flap===0)&&stop.some(p=>p.flap===1));
    assert((view.at(-1).x-view[0].x)*wind<-.5);
    assert(view.at(-1).y>stop[0].y);
  }
});

test('Les rafales dans la fenêtre ne font pas disparaître le faucon suivi par Odilon',()=>{
  const at=Date.UTC(2026,5,15,12),station=new Weather(at);
  const report=bulletinAt(at,{wind_speed_10m:6,wind_gusts_10m:14,wind_direction_10m:(rooftop.bearing+15)%360});
  station.record(at,readWeather(report,at));
  const weather=timeOutside(at+30000,station);
  // Le courant d'air local s'inverse pendant le vol sur place.
  assert(weather.wind<0&&illumination(weather,38).wind>0);
  assert.equal(sample(38,weather).hover,1);
  for(const f of [frame,frameOf(390,844)]){
    for(let i=0;i<45*12;i++){
      const t=i/12;
      assert.deepEqual(sample(t,illumination(weather,t),f),sample(t,weather,f));
    }
  }
});

test('Même pose à 30 et 60 i/s, pas de saut de trajectoire, même en portrait',()=>{
  for(const f of [frame,frameOf(390,844),frameOf(844,390)]){
    for(const light of [june,evening]){
      const a=series(0,71,30,light,f),b=series(0,71,60,light,f);
      for(const [i,p] of a.entries()){
        if(!p.visible)continue;
        assert.deepEqual(b[i*2],p);
        assert(p.x*f.w>f.left&&p.x*f.w<f.right&&p.y>.03&&p.y<.59);
        assert(wingAt(p,1).tip.every(Number.isFinite));
        if(a[i-1]?.visible)assert(Math.hypot(p.x-a[i-1].x,p.y-a[i-1].y)<.12);
      }
      assert.deepEqual(visitors(light,f),visitors(light,frame));
    }
  }
});
