import test from 'node:test';
import assert from 'node:assert/strict';
import {carnetVoisins} from '../docs/odilon-carnet.js';
import {dansLeCadre} from '../docs/odilon-familiers.js';
import {planRue,porche} from '../docs/odilon-regard.js';
import {region,sensor} from '../docs/odilon-lumiere.js';
import {createWorld} from '../docs/odilon-world.js';
import {jourLocal} from '../docs/odilon-adresses.js';
import {frameOf} from '../docs/odilon-stage.js';

const day=86400,t=Date.UTC(2026,4,29,6,39,19)/1000;
const f=frameOf(950,700);
const portrait={x:1800,y:1310,w:40,h:85};
const andre=trip=>({who:'andre',trip,x:1822,y:1347,v:342,coat:0x494941});
const duo=trip=>[{...andre(trip),group:trip},
  {who:'madeleine',trip:trip+100,group:trip,x:1844,y:1346,v:343,coat:0x395b65}];
const missed={kind:'missed',who:'andre',other:'madeleine',trip:3,day:jourLocal(t),at:t};

function observer(){
  const world=createWorld(Date.UTC(2026,1,1));
  world.seed=71129;
  const doc=globalThis.document;
  globalThis.document={getElementById:()=>({})};
  let carnet;
  try{carnet=carnetVoisins({world})}
  finally{
    if(doc)globalThis.document=doc;
    else delete globalThis.document;
  }
  const sample=(time,visible,{events=[],view=null,watch=true}={})=>
    carnet.sample({time,visible,events},f,view,()=>watch);
  const see=(time,visible,options)=>{
    assert.equal(sample(time,visible,options),null);
    assert.equal(sample(time+.5,visible,options),null);
    return sample(time+1,visible,options);
  };
  return {sample,see,flush:carnet.flush};
}

test('Regard · la rue garde sa perspective et sa cible jusqu’aux bords du capteur',()=>{
  for(const [w,h] of [[1600,900],[390,844],[844,390],[320,760],[2560,720],[240,1120]]){
    const frame=frameOf(w,h);
    for(const point of [porche,{x:1,y:1088},{x:sensor.width-1,y:sensor.height-1}]){
      const rect=planRue(frame,point),crop=region(frame,rect);
      assert(Math.abs(rect.w/rect.h-w/h)<1e-8);
      assert(crop.x0>=0&&crop.x0+crop.w<=sensor.width);
      assert(rect.x>=crop.x0&&rect.x+rect.w<=crop.x0+crop.w+1e-8);
      assert(rect.y>=0&&rect.y+rect.h<=sensor.height+1e-8);
      assert.deepEqual(dansLeCadre([point],frame,rect),[point]);
    }
  }
});

test('Regard · le tirage suit le cadrage sans élargir le balcon au repos',()=>{
  const narrow=frameOf(240,1120),base=region(narrow);
  assert(base.x0+base.w<porche.x);
  for(const target of [porche,{x:base.x0+1,y:1320},{x:base.x0+base.w-1,y:1320}]){
    const rect=planRue(narrow,target),crop=region(narrow,rect);
    assert(Math.abs((target.x-rect.x)/rect.w-.64)<1e-8);
    assert.equal(crop.x0,Math.min(base.x0,Math.floor(rect.x)-2));
    assert.equal(crop.x0+crop.w,Math.max(base.x0+base.w,Math.ceil(rect.x+rect.w)+2));
  }
  for(const frame of [frameOf(390,844),frameOf(844,390),frameOf(1600,900)]){
    assert.deepEqual(region(frame,planRue(frame,porche)),region(frame));
  }
});

test('Regard · le recadrage limite réellement les observations dans les deux axes',()=>{
  const narrow={left:0,right:40,seam:1440};
  const a=andre(1),b={...a,x:1728},c={...a,y:1395},d={...b,y:1440};
  assert.deepEqual(dansLeCadre([a,b,c,d],narrow,null),[b]);
  assert.deepEqual(dansLeCadre([a,b,c,d],narrow,portrait),[a]);
  const {see,sample}=observer();
  see(t,[a]);
  see(t+day,[{...andre(2),y:1395}],{view:portrait});
  assert.equal(see(t+2*day,[andre(3)]),null);
  const now=t+3*day;
  sample(now,[andre(4)]);
  sample(now+.5,[{...andre(4),x:1840}],{view:portrait});
  assert.equal(sample(now+1,[andre(4)]),null);
  assert.equal(sample(now+2,[andre(4)])?.kind,'familier');
});

test('Regard · trois passages distincts, un seul geste même si Odilon est occupé',()=>{
  const {sample,see}=observer();
  assert.equal(see(t,[andre(1)]),null);
  assert.equal(see(t+12,[andre(1)]),null);
  assert.equal(see(t+30,[andre(2)],{watch:false}),null);
  assert.equal(see(t+60,[andre(3)],{watch:false}),null);
  const moving={...andre(3),x:1816,y:1342};
  assert.deepEqual(sample(t+61.5,[moving]),{kind:'familier',who:'andre',trip:3,x:1816,y:1342});
  assert.equal(sample(t+62,[moving]),null);
  assert.equal(see(t+70,duo(3)),null);
});

test('Regard · l’heure de Paris, une habitude stable et une semaine sans passage',()=>{
  const first=Date.UTC(2026,2,27,7)/1000;
  function third(second,third){
    const {see}=observer();
    see(first,[andre(1)]);
    see(second,[andre(2)]);
    return see(third,[andre(3)])?.kind;
  }
  // Le 29 mars, 6 h UTC correspondent à 8 h à Paris.
  assert.equal(third(first+day,first+2*day-7200),'familier');
  assert.equal(third(first+day,first+2*day+3600),'changement');
  assert.equal(third(first+day+7200,first+2*day+14400),'familier');
  assert.equal(third(first+day,first+8*day),'retour');
});

test('Regard · seul un rendez-vous manqué sous nos yeux interrompt l’attente',()=>{
  const {see,sample}=observer(),solo=[duo(3)[0]];
  see(t-2*day,duo(1));
  see(t-day,duo(2));
  assert.equal(see(t-3,solo),null);
  assert.equal(sample(t-1,solo,{events:[missed,{...missed,at:t-5},
    {...missed,at:t-1,trip:4},{...missed,at:t-1,other:'nora'}]}),null);
  assert.deepEqual(sample(t,solo,{events:[missed]}),{kind:'attente',who:'andre',trip:3,x:1822,y:1347});
  assert.equal(sample(t+.5,solo,{events:[missed]}),null);
});

test('Regard · ni le journal de la rue ni une silhouette hors champ ne révèlent un duo',()=>{
  const {see}=observer();
  for(const trip of [1,2]){
    const time=t-(3-trip)*day;
    const met={...missed,trip,at:time+.5,day:jourLocal(time),kind:'met'};
    see(time,duo(trip),{view:portrait,events:[met]});
  }
  assert.equal(see(t-1,[duo(3)[0]],{events:[missed]})?.kind,'familier');
});

test('Regard · les retrouvailles et un trajet en solitaire restent reconnaissables',()=>{
  const {see,sample}=observer();
  see(t-2*day,duo(1));
  see(t-day,duo(2));
  assert.equal(see(t,[duo(3)[0]]),null);
  assert.equal(sample(t+2,duo(3))?.kind,'familier');
  assert.equal(see(t+day,[andre(4)])?.kind,'familier');
});

test('Regard · le cadrage et les réactions restent hors de la sauvegarde',async()=>{
  const existing=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),data=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v)
  }});
  try{
    const first=observer();
    for(let i=1;i<=3;i++)first.see(t+i*10,[andre(i)]);
    first.flush();
    await new Promise(setImmediate);
    const rows=JSON.parse([...data.values()][0]).filter(e=>e.type==='vue');
    assert.equal(rows.length,3);
    assert.deepEqual(Object.keys(rows[0]).sort(),['at','coat','day','other','trip','type','v','who']);
    const next=observer();
    next.sample(t+32,[]);
    await new Promise(setImmediate);
    assert.equal(next.see(t+33,[andre(3)]),null);
    assert.equal(next.see(t+40,[andre(4)])?.kind,'familier');
  }finally{
    if(existing)Object.defineProperty(globalThis,'localStorage',existing);
    else delete globalThis.localStorage;
  }
});
