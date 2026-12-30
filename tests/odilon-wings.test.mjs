import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {createWorld} from '../docs/odilon-world.js';
import {frameOf} from '../docs/odilon-stage.js';
import {V} from '../docs/odilon-feathers.js';

const now=()=>Date.UTC(2026,5,21,10,25);
const rigs=[false,true].map(compact=>{
  const bird=createCrow(undefined,{compact});
  const tail=bird.root.getObjectByName('queue').children[0];
  const wings=['gauches','droites'].map(side=>{
    const arm=bird.root.getObjectByName('secondaires '+side);
    const wrist=arm.children.find(m=>m.isGroup),hand=wrist.children[0];
    const {shafts}=hand.geometry.userData;
    const tip=i=>V().fromBufferAttribute(hand.geometry.attributes.position,
      shafts[i].first+4*(compact?5:13)+1).applyMatrix4(hand.matrixWorld);
    return {hand,wrist,shafts,tip};
  });
  return {bird,tail,wings,compact};
});
function trip({bird,compact},kind,sign,site='pierre'){
  const world=createWorld(now()),f=compact?frameOf(390,844):frameOf(1600,900);
  world.bird={site,face:sign,x:0,z:0};
  if(kind==='retour')world.mode='absent';
  const life=new Odilon(world,f,{now,observe:false,random:()=>.42});
  life.weather.wind=-sign;
  life.startTrip(kind,{site,sign,drift:.28,launch:'climb',approach:'glide'});
  const t=life.trip.start+(life.trip.touchdown??life.trip.release);
  const sill=f.at(life.trip.bird).y;
  return dt=>{
    life.t=t+dt;
    const q=life.sample(bird);
    return {pose:q.a,height:(sill-q.feet.y)/q.s};
  };
}
function minimum(mesh){
  const a=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements;
  let low=Infinity;
  for(let i=0;i<a.length;i+=3)low=Math.min(low,a[i]*m[1]+a[i+1]*m[5]+a[i+2]*m[9]+m[13]);
  return low;
}

test('Les six paires de rectrices pivotent sans étirer la plume ni déplacer sa base',()=>{
  for(const rig of rigs){
    const {tail,bird}=rig,{position}=tail.geometry.attributes;
    const rows=tail.geometry.userData.rectrices;
    assert.equal(rows.length,12);
    const {pose}=trip(rig,'retour',1)(0);
    const measure=fan=>{
      bird.pose({...pose,fan});
      return rows.map(({first,last,root})=>{
        let reach=0,width=0;
        const v=V();
        for(let i=first;i<last;i++){
          v.fromBufferAttribute(position,i);
          reach=Math.max(reach,v.distanceTo(root));
          width=Math.max(width,Math.abs(v.z));
        }
        return {reach,width,base:V().fromBufferAttribute(position,first+2)};
      });
    };
    const closed=measure(0),open=measure(.95);
    assert.deepEqual(measure(0),closed);
    for(const [i,p] of open.entries()){
      assert(Math.abs(p.reach-closed[i].reach)<.001);
      assert(p.base.distanceTo(closed[i].base)<.5);
      if(i<2)assert(p.width>2*closed[i].width);
    }
  }
});

test('Le premier éventail précède la queue et se resserre après la descente du carpe',()=>{
  for(const rig of rigs)for(const sign of [-1,1]){
    const sample=trip(rig,'depart',sign);
    const width=()=>rig.wings.map(({tip})=>tip(1).distanceTo(tip(5)));
    sample(-.08);
    const closed=width();
    assert(sample(.012).pose.fan<.08);
    const opened=width();
    assert(sample(.142).pose.fan>.25);
    const folded=[Infinity,Infinity],loaded=[0,0];
    for(let i=0;i<60;i++){
      const {wingMotion:m}=sample(.38+i*.006).pose;
      width().forEach((w,k)=>{
        if(m.gatherTips>.8)folded[k]=Math.min(folded[k],w);
        if(m.pressure>.8)loaded[k]=Math.max(loaded[k],w);
      });
    }
    for(const [i,{shafts}] of rig.wings.entries()){
      assert.equal(shafts.length,10);
      assert(opened[i]>closed[i]*1.65);
      assert(folded[i]<loaded[i]*.78);
    }
  }
});

test('Freinage et repli gardent les pointes des deux ailes et la queue au-dessus de la pierre',()=>{
  for(const rig of rigs)for(const site of ['pierre','fer'])for(const sign of [-1,1]){
    const sample=trip(rig,'retour',sign,site);
    const {tail,wings}=rig;
    sample(-.11);
    for(const {tip,wrist} of wings)assert(V().setFromMatrixPosition(wrist.matrixWorld).y>tip(2).y+58);
    const drop=()=>V().setFromMatrixPosition(tail.matrixWorld).y-minimum(tail);
    const braking=drop();
    assert(sample(.06).pose.fan>.76);
    assert(drop()>75);
    sample(.3);
    assert(braking>drop()+54);
    for(let i=-21;i<=48;i++){
      const {height}=sample(i*.01);
      assert(minimum(tail)+height>0);
      for(const {hand} of wings)assert(minimum(hand)+height>0);
    }
  }
});
