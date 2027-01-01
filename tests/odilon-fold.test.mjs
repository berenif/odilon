import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {V} from '../docs/odilon-feathers.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>Date.UTC(2026,4,22,7,5);
function approach(compact,sign,wind){
  const world=createWorld(now());
  world.mode='absent';
  const f=compact?frameOf(390,844):frameOf(1600,900);
  const life=new Odilon(world,f,{now,observe:false,random:()=>sign===1?.1:.9});
  life.weather.wind=wind;
  life.startTrip('retour',{site:'fer'});
  const rig=createCrow(undefined,{compact});
  const sample=dt=>{
    life.t=life.trip.start+life.trip.touchdown+dt;
    return life.sample(rig);
  };
  const pairs=[-1,1].map(side=>{
    const arm=rig.root.getObjectByName(side===1?'secondaires droites':'secondaires gauches');
    const wrist=arm.children.find(m=>m.isGroup),hand=wrist.children[0];
    const mantle=rig.root.getObjectByName(side===1?'aile droite':'aile gauche');
    const closed=mantle.children.find(m=>m.isGroup).children[0];
    const tips=hand.geometry.userData.shafts.map(row=>row.first+4*(compact?5:13)+1);
    return {arm,wrist,hand,closed,tips,side};
  });
  return {sample,pairs};
}
const point=(mesh,index)=>V().fromBufferAttribute(mesh.geometry.attributes.position,index).applyMatrix4(mesh.matrixWorld);
const origin=group=>V().setFromMatrixPosition(group.matrixWorld);

test('Le carpe monte pendant la prise d’appui et les longues rémiges restent déployées',()=>{
  for(const compact of [false,true])for(const sign of [-1,1]){
    const {sample,pairs}=approach(compact,sign,.8);
    const touch=sample(0);
    const lift=()=>pairs.map(({wrist,arm})=>origin(wrist).y-origin(arm).y);
    const start=lift(),pressed=sample(.114);
    assert.deepEqual(touch.toes,pressed.toes);
    assert(pressed.body.y>touch.body.y);
    for(const [i,{arm,wrist,hand,tips}] of pairs.entries()){
      assert(lift()[i]>start[i]+6);
      assert(origin(wrist).distanceTo(origin(arm))>110);
      assert(point(hand,tips[2]).distanceTo(origin(arm))>325);
    }
  }
});

test('Les deux ailes se rangent sur le corps sans rétraction dans l’épaule ni contact avec le rebord',()=>{
  for(const compact of [true,false])for(const sign of [-1,1]){
    const {sample,pairs}=approach(compact,sign,sign);
    const {a:{skew},toes}=sample(0);
    for(const {hand,arm,closed,tips,side} of pairs){
      let prev,low=Infinity;
      for(let j=0;j<=110;j++){
        const q=sample(j/250);
        assert.deepEqual(q.toes,toes);
        if(!arm.visible)break;
        const tip=point(hand,tips[2]);
        low=Math.min(low,tip.y);
        if(prev)assert(tip.distanceTo(prev)<12);
        assert(tip.distanceTo(origin(arm))>234);
        prev=tip;
      }
      assert(low>16&&low<61);
      sample(.466+skew*side);
      assert(arm.visible);
      for(const index of tips){
        const tip=point(hand,index);
        let gap=Infinity;
        for(let j=0;j<closed.geometry.attributes.position.count;j++){
          gap=Math.min(gap,tip.distanceTo(point(closed,j)));
        }
        assert(gap<12,'écart entre les pointes et l’aile repliée de '+gap);
      }
      sample(.512);
      assert(!arm.visible);
    }
  }
});

test('Les primaires intérieures déjà rangées suivent le dernier mouvement du carpe',()=>{
  for(const compact of [false,true]){
    const {sample,pairs}=approach(compact,1,.8);
    const {a:{skew}}=sample(0);
    for(const {arm,wrist,hand,side} of pairs){
      const {attributes,userData}=hand.geometry;
      const roots=t=>{
        sample(t+skew*side);
        assert(arm.visible);
        return userData.shafts.slice(-2).map(r=>V().fromBufferAttribute(attributes.position,r.first+1));
      };
      const start=roots(.4),joint=wrist.position.clone(),end=roots(.466);
      assert(wrist.position.distanceTo(joint)>1);
      for(const [i,p] of end.entries())assert(p.distanceTo(start[i])<.1);
    }
  }
});

test('Le bec vise la pierre avant le contact et la main remonte au-dessus de la queue',()=>{
  for(const compact of [false,true])for(const sign of [-1,1]){
    const {sample,pairs}=approach(compact,sign,.8);
    const before=sample(-.076);
    assert(before.air&&before.tip.y>before.eye.y+9*before.s);
    const landing=sample(0);
    for(const {hand,tips,side} of pairs){
      const lift=dt=>{
        const q=sample(dt+landing.a.skew*side);
        assert.deepEqual(q.toes,landing.toes);
        return point(hand,tips[1]).y;
      };
      const low=lift(.228),high=lift(.37),rest=lift(.466);
      assert(high>low+30&&high>rest+12,[low,high,rest].join(' / '));
    }
  }
});

test('Un échantillon de repli ne laisse aucune déformation au vol suivant',()=>{
  const {sample,pairs}=approach(false,1,.6);
  const state=t=>{
    sample(t);
    return pairs.flatMap(({hand,arm})=>[arm.children[0],hand].flatMap(mesh=>{
      const {normal,position}=mesh.geometry.attributes;
      return [position.array.slice(),normal.array.slice()];
    }));
  };
  const flight=state(-.218),fold=state(.234);
  sample(.404);sample(.558);
  assert.deepEqual(state(-.218),flight);
  sample(.46);
  assert.deepEqual(state(.234),fold);
});
