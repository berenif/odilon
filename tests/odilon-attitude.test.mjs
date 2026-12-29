import test from 'node:test';
import assert from 'node:assert/strict';
import {Watch} from '../docs/odilon-attitude.js';
import {Odilon} from '../docs/odilon-life.js';
import {intention} from '../docs/odilon-intentions.js';
import {createCrow} from '../docs/odilon-model.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>+new Date(2026,4,22,10,5);
const rig=createCrow(undefined,{compact:true});
function start(face=1){
  const w=createWorld(now());
  w.bird={site:'pierre',x:0,z:0,face};
  w.mode='balcon';
  const life=new Odilon(w,frameOf(1672,941),{now,random:()=>.42,observe:false});
  life.check=life.streetAt=Infinity;
  return life;
}
function read(watch){
  const a={gaze:0,look:0,aim:0,nod:0,roll:0,weight:0,surge:0,lean:0,tail:0,membrane:0};
  watch.apply(a,1,1);
  return a;
}

test('L’œil précède la tête, puis le poids change de patte',()=>{
  const w=new Watch(347);
  w.update(w.next+.036,true,false);
  const start=read(w);
  assert(Math.abs(start.gaze)>.1&&Math.abs(start.look)<.05);
  assert.equal(start.weight,0);
  w.update(.18,true,false);
  const turned=read(w);
  assert(Math.abs(turned.look)>.2);
  w.update(.23,true,false);
  const held=read(w);
  assert.equal(turned.look,held.look);
  assert(Math.abs(held.weight)>Math.abs(turned.weight));
  w.update(.2,false,false);
  assert.equal(read(w).look,0);
});

test('Le regard est reproductible à différentes fréquences et indépendant du dessin',()=>{
  const a=new Watch(56),b=new Watch(56);
  for(let i=0;i<720;i++){
    a.update(1/24,true,true);
    for(let j=0;j<5;j++){
      b.update(1/120,true,true);
      read(b);
    }
    const low=read(a),high=read(b);
    for(const key of Object.keys(low))assert(Math.abs(low[key]-high[key])<1e-8,key);
  }
});

test('Le bec suit la surface de chaque aile, de la base vers la pointe de la plume',()=>{
  for(const face of [-1,1]){
    const life=start(face);
    life.begin(intention('toilette',now(),life.random,life.w));
    const arm=rig.root.getObjectByName(face>0?'aile droite':'aile gauche');
    const pos=arm.children[0].geometry.attributes.position;
    const points=[];
    for(let i=0;i<380;i++){
      life.update(1/120);
      if(!life.current?.stroke){
        if(points.length)break;
        continue;
      }
      const {a}=life.sample(rig);
      if(a.comb<1)continue;
      const tip=arm.worldToLocal(rig.tip()),v=tip.clone();
      let near=Infinity;
      for(let j=0;j<pos.count;j++)near=Math.min(near,tip.distanceTo(v.fromBufferAttribute(pos,j)));
      assert(near<12,'écart à l’aile '+near);
      points.push(tip);
    }
    assert(points.length>15);
    assert(points[0].x-points.at(-1).x>25);
    assert(points[0].y-points.at(-1).y>25);
  }
});

test('Le regard décroche sans saut à l’envol et ne reprend pas une cible disparue',()=>{
  for(const follow of [0,1]){
    const life=start();
    life.expression.nod=.37;
    life.skyLook={follow,x:.35};
    const before=life.sample(rig).tip;
    life.startTrip('depart');
    const launch=life.sample(rig).tip;
    assert(Math.hypot(before.x-launch.x,before.y-launch.y)<.01);
    life.update(.8);
    assert.equal(life.skyLook.follow,0);
    const {t,tip}=life;
    life.sample(rig,false,-.002);
    life.sample(rig,false,.002);
    assert.equal(life.t,t);
    assert.deepEqual(life.tip,tip);
    life.update(life.trip.duration-life.t+.001);
    life.startTrip('retour');
    life.check=Infinity;
    life.update(life.trip.duration-.0001);
    const last=life.sample(rig).tip;
    life.update(.0002);
    const after=life.sample(rig).tip;
    assert(Math.hypot(last.x-after.x,last.y-after.y)<1);
  }
});
