import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {V} from '../docs/odilon-feathers.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>Date.UTC(2026,4,22,7,5);
const origin=node=>V().setFromMatrixPosition(node.matrixWorld);
function transit(kind,compact,face,wind,variation){
  const world=createWorld(now());
  world.bird.face=face;
  if(kind==='retour')world.mode='absent';
  const f=compact?frameOf(390,844):frameOf(1600,900);
  const life=new Odilon(world,f,{now,observe:false,random:()=>face===1?.9:.1});
  life.weather.wind=wind;
  life.startTrip(kind,{approach:'glide',drift:0});
  life.trip.variation=variation;
  const rig=createCrow(undefined,{compact}),segments=compact?5:13;
  const wings=['gauches','droites'].map(side=>{
    const arm=rig.root.getObjectByName('secondaires '+side);
    const wrist=arm.children.find(m=>m.isGroup),hand=wrist.children[0];
    const rows=hand.geometry.userData.shafts;
    const feather=(n,j)=>V().fromBufferAttribute(hand.geometry.attributes.position,rows[n].first+4*j+1);
    const tip=n=>feather(n,segments).applyMatrix4(hand.matrixWorld);
    return {arm,wrist,hand,rows,feather,tip};
  });
  const sample=u=>{
    life.t=u*life.trip.duration;
    return life.sample(rig);
  };
  return {sample,rig,wings,segments,life,duration:life.trip.duration};
}

test('Au retour, les deux ailes restent étendues et presque immobiles pendant le plané',()=>{
  for(const compact of [false,true])for(const wind of [-1,0,1]){
    const {rig,wings,life}=transit('retour',compact,compact?-1:1,wind,-wind);
    life.update(life.trip.touchdown-1.34);
    let held=0,longest=0,previous,delta;
    const heights=[[],[]];
    for(let i=0;i<190;i++){
      life.update(.006);
      const q=life.sample(rig);
      // Mesurer le déplacement projeté par rapport au bréchet pour
      // retirer la translation et la variation d'échelle de l'approche.
      const tips=wings.map(({tip})=>{
        const p=tip(2);
        return V(p.x+(q.feet.x-q.body.x)/q.s,p.y+(q.body.y-q.feet.y)/q.s,p.z);
      });
      if(previous){
        const step=tips.map((p,k)=>p.clone().sub(previous[k]));
        for(const [k,d] of step.entries()){
          assert(d.length()<95);
          if(delta)assert(d.distanceTo(delta[k])<48);
          if(held&&q.a.wingMotion?.glide===1)assert(Math.hypot(d.x,d.y)<8);
        }
        delta=step;
      }
      previous=tips;
      if(q.a.wingMotion?.glide!==1){held=0;continue}
      longest=Math.max(longest,++held);
      assert(tips[0].distanceTo(tips[1])>880);
      for(const [k,{tip}] of wings.entries()){
        assert(tip(0).distanceTo(tip(4))>145);
        heights[k].push(tips[k].y);
      }
    }
    assert(longest*.006>.32);
    for(const y of heights)assert(Math.max(...y)-Math.min(...y)<80);
  }
});

test('Contre le vent, les pointes suivent le poignet et les rachis fléchissent sans s’allonger',()=>{
  for(const compact of [false,true]){
    const face=compact?-1:1;
    const {sample,wings,segments,duration}=transit('depart',compact,face,-face,.32);
    const {wrist,tip,feather,rows}=wings[0];
    const carpus=[],primary=[],arches=[];
    let prev,delta;
    for(let i=0;i<320;i++){
      const q=sample(.39+i*.003/duration);
      assert.equal(q.a.wingMotion.glide,0);
      const p=tip(2);
      carpus.push(origin(wrist).y);
      primary.push(p.y);
      // À trois millisecondes d'intervalle, borner la vitesse et son
      // changement de direction, y compris à l'inversion de la battue.
      if(prev){
        const d=p.clone().sub(prev);
        assert(d.length()<47);
        if(delta)assert(d.distanceTo(delta)<12);
        delta=d;
      }
      prev=p;
      let length=0;
      for(let j=1;j<=segments;j++)length+=feather(2,j-1).distanceTo(feather(2,j));
      assert(Math.abs(length/rows[2].length-1)<.05);
      const root=feather(2,0),chord=feather(2,segments).sub(root);
      arches.push(feather(2,Math.floor(segments/2)).sub(root).cross(chord).length()/chord.length());
    }
    assert(Math.max(...arches)-Math.min(...arches)>15);
    const peaks=values=>values.flatMap((v,i)=>v>values[i-1]&&v>=values[i+1]?[i]:[]);
    const tips=peaks(primary),wrists=peaks(carpus).filter(i=>i+15<primary.length);
    assert(wrists.length>=3);
    for(const i of wrists)assert(tips.some(j=>j>i+1&&j<=i+15));
  }
});

test('Les sous-images et le repli ne laissent aucune déformation dans le vol de croisière',()=>{
  for(const compact of [false,true]){
    const {sample,wings,life,rig}=transit('retour',compact,1,.45,-.08);
    const state=u=>{
      sample(u);
      return wings.flatMap(({arm,hand,tip})=>[tip(2),...[arm.children[0],hand].flatMap(mesh=>{
        const {normal,position}=mesh.geometry.attributes;
        return [position.array.slice(),normal.array.slice()];
      })]);
    };
    const flight=state(.25),glide=state(.47),t=life.t;
    assert.notDeepEqual(flight[0],glide[0]);
    life.sample(rig,false,-.005);
    life.sample(rig,false,.005);
    assert.equal(life.t,t);
    assert.deepEqual(state(.47),glide);
    sample(.84);
    sample(.95);
    assert.deepEqual(state(.25),flight);
  }
});
