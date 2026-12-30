import test from 'node:test';
import assert from 'node:assert/strict';
import {
  arrive,BalconyMemory,createWorld,readWorld,stormWeather,whereabouts,worldKey
} from '../docs/odilon-world.js';
import {sun} from '../docs/odilon-soleil.js';
import {Odilon} from '../docs/odilon-life.js';
import {Weather,readWeather} from '../docs/odilon-meteo.js';
import {frameOf} from '../docs/odilon-stage.js';
import {randomSource} from '../docs/odilon-feathers.js';
import {bulletinAt,shower} from './bulletins.mjs';

const minute=60000,noon=Date.UTC(2026,1,7,11,10),day=sun(noon);
const calm={code:1,gust:2,rate:0,rain:0,snow:0};
const rain={code:65,gust:12,rate:6,rain:.96,snow:0};
const storm={...rain,code:95};
const fresh=seed=>({...createWorld(day.sunrise),seed});
const sample=(w,t,m)=>w.mode=arrive(w,t,m);
const read=(w,at)=>readWorld(JSON.stringify(w),at);
const store=()=>{
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
};

test('Journées de Paris complètes, absences incluses, sur douze graines',()=>{
  let long=0,all=0,away=0,total=0;
  for(let seed=1;seed<=12;seed++){
    const a=fresh(seed),b=fresh(seed);
    let minutes=0,ordinary=0,bad=0,previous;
    for(let t=day.sunrise;t<day.sunset;t+=minute){
      minutes++;
      ordinary+=sample(a,t,calm)==='absent';
      bad+=sample(b,t,storm)==='absent';
      if(b.outing&&b.outing.slot!==previous){
        const {start,end,kind,slot}=b.outing;
        previous=slot;
        all++;
        if(kind==='long'){
          long++;
          assert(end-start>=8*minute&&end-start<=12*minute);
        }else assert(end-start>=92000&&end-start<=318000);
        assert(end<=day.sunset-.63*3600000);
      }
    }
    assert(ordinary>bad&&bad<minutes/2);
    total+=minutes;
    away+=bad;
  }
  assert(long>0&&long<all*.08);
  console.log('Orage · '+(total-away)+'/'+total+' minutes au balcon, '+long+' sorties longues sur '+all+' créneaux');
});

test('Le bulletin d’orage agit aussitôt, une pluie forte et venteuse doit durer',()=>{
  for(const code of [95,96,99])assert(stormWeather({...calm,code}));
  assert(!stormWeather({...rain,gust:5}));
  assert(!stormWeather({...rain,rate:1}));
  assert(!stormWeather({...rain,snow:.8}));
  // La graine 8 prolonge sa sortie si l'orage la surprend en vol.
  const w=fresh(8);
  arrive(w,noon,calm);
  const start=w.outing.start;
  w.outing=null;
  sample(w,start,calm);
  sample(w,start+1000,rain);
  sample(w,start+16000,calm);
  sample(w,start+20000,rain);
  sample(w,start+79000,rain);
  assert.equal(w.outing.kind,'usual');
  sample(w,start+80000,rain);
  assert.equal(w.outing.kind,'extended');
  const choice=structuredClone(w.outing);
  for(let t=start+81000;t<choice.end;t+=1000){
    assert.equal(sample(w,t,Math.floor(t/1000)%2?calm:storm),'absent');
    assert.deepEqual(w.outing,choice);
  }
  assert.equal(sample(w,choice.end,storm),'balcon');
});

test('Une annulation, un départ long et un chevauchement résistent aux nouveaux bulletins',()=>{
  const skip=fresh(1),long=fresh(49),overlap=fresh(244);
  const at=noon+3*minute;
  assert.equal(sample(skip,at,storm),'balcon');
  assert.equal(skip.outing.kind,'skip');
  assert.equal(sample(read(skip,at),at+1000,calm),'balcon');
  assert.equal(sample(long,at,storm),'absent');
  assert.equal(long.outing.kind,'long');
  const {start,end}=long.outing;
  assert.equal(sample(read(long,end-1),end-1,calm),'absent');
  assert(end-start>=8*minute&&end-start<=12*minute);
  sample(overlap,noon,calm);
  sample(overlap,noon+1000,storm);
  const back=overlap.outing.end;
  assert.equal(overlap.outing.kind,'extended');
  assert.equal(whereabouts({...overlap,outing:null},back),'absent');
  for(const t of [back,back+90000]){
    assert.equal(sample(read(overlap,t),t,calm),'balcon');
  }
});

test('Un second onglet prolonge le retour sans interrompre une animation ni écraser les autres champs',()=>{
  const db=store(),a=new BalconyMemory(noon,()=>db);
  a.world=fresh(8);
  sample(a.world,noon,calm);
  assert(a.save(noon));
  const b=new BalconyMemory(noon+500,()=>db);
  const local=b.world,first=a.world;
  sample(local,noon+1000,storm);
  assert.equal(local.outing.kind,'extended');
  a.world.bird.x=.33;
  assert(a.save(noon+2000));
  assert(!b.refresh(noon+2100,{playing:true}));
  assert.notEqual(local.bird.x,.33);
  assert.equal(JSON.parse(db.getItem(worldKey)).bird.x,.33);
  assert(!a.refresh(noon+2200,{playing:true}));
  assert.equal(b.world,local);
  assert.equal(a.world,first);
  assert.deepEqual(a.world.outing,b.world.outing);
  const c=new BalconyMemory(noon+3*minute,()=>db);
  assert.equal(c.world.mode,'absent');
  assert.deepEqual(c.world.outing,local.outing);
  a.world=createWorld(noon+4000);
  assert(a.save(noon+4000));
  assert(b.refresh(noon+4100,{playing:true}));
  assert.equal(b.world.outing,null);
});

test('Le premier accueil, le crépuscule et les anciens carnets gardent leurs garanties',()=>{
  for(let seed=1;seed<=80;seed++){
    const w={...createWorld(noon),seed};
    for(const delta of [0,60000,144999])assert.equal(sample(w,noon+delta,storm),'balcon');
    for(let t=day.sunset-50*minute;t<=day.sunset;t+=10000){
      sample(w,t,storm);
      if(t>=day.sunset-.63*3600000)assert.equal(w.mode,'balcon');
    }
  }
  const w=fresh(8);
  delete w.outing;
  const old=read(w,noon);
  assert.equal(old.outing,null);
  assert(!('feathers' in old));
  w.feathers={at:noon,wet:.71,water:0};
  sample(w,noon,calm);
  assert.deepEqual(read(w,noon).feathers,w.feathers);
  w.outing.end+=24*3600000;
  w.feathers.wet=2;
  const bad=read(w,noon);
  assert.equal(bad.outing,null);
  assert(!('feathers' in bad));
  sample(old,noon,storm);
  assert.equal(old.outing.kind,'skip');
  assert.equal(read(old,noon+24*3600000).outing,null);
});

test('À l’abri en vue pendant la majorité des minutes d’orage, vols et absences compris',()=>{
  const covered=life=>!life.absent&&!life.trip&&!life.current?.jump&&life.exposureAt(life.w.bird)<=.45;
  for(const [seed,width,height,wind] of [[8,390,844,227],[49,1600,900,77]]){
    let t=day.sunrise;
    const station=new Weather(t);
    const life=new Odilon(fresh(seed),frameOf(width,height),{
      now:()=>t,station,observe:false,random:randomSource(seed)
    });
    let minutes=0,sheltered=0,away=0;
    // Deux fronts et une éclaircie. Les relevés se fondent progressivement
    // dans les précédents avec la même station que celle du balcon.
    for(let i=0;t<day.sunset;i++){
      if(i%15===0){
        const values=i>=60&&i<195||i>=270&&i<465?
          {...shower,weather_code:95,wind_direction_10m:i<195?wind:wind+110}:{};
        station.record(t,readWeather(bulletinAt(t,values),t));
      }
      for(let j=0;j<120;j++){
        t+=500;
        life.update(.5);
      }
      if(!stormWeather(life.weather))continue;
      minutes++;
      if(covered(life))sheltered++;
      if(life.absent)away++;
    }
    console.log(width+' px · '+sheltered+'/'+minutes+' minutes à l’abri · '+away+' minutes d’absence');
    assert(minutes>=320&&away>0);
    assert(sheltered>minutes/2);
  }
});
