import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {V} from '../docs/odilon-feathers.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>+new Date(2026,4,22,9,5);
const origin=group=>V().setFromMatrixPosition(group.matrixWorld);
const point=(mesh,index)=>V().fromBufferAttribute(mesh.geometry.attributes.position,index).applyMatrix4(mesh.matrixWorld);
function departure(compact,face,site,x=0){
  const world=createWorld(now());
  world.bird={site,face,x,z:0};
  const f=compact?frameOf(390,844):frameOf(1600,900);
  const life=new Odilon(world,f,{now,observe:false,random:()=>.42});
  life.weather.wind=face*.7;
  life.startTrip('depart');
  const rig=createCrow(undefined,{compact});
  const sample=dt=>{
    life.t=.18*life.trip.duration+dt;
    return life.sample(rig);
  };
  const pairs=[-1,1].map(side=>{
    const foot=rig.root.getObjectByName(side===1?'doigts droits':'doigts gauches');
    // Le doigt médian porte la griffe la plus avancée du pied à plat.
    const p=foot.geometry.attributes.position;
    let claw=0;
    for(let i=1;i<p.count;i++)if(p.getX(i)>p.getX(claw))claw=i;
    const arm=rig.root.getObjectByName(side===1?'secondaires droites':'secondaires gauches');
    const wrist=arm.children.find(m=>m.isGroup),hand=wrist.children[0];
    const tips=hand.geometry.userData.shafts.map(row=>row.first+4*(compact?5:13)+1);
    return {foot,claw,arm,wrist,hand,tips};
  });
  return {sample,rig,pairs,f};
}

test('La patte se déplie sur la griffe médiane et la poitrine garde son élan au lâcher',()=>{
  for(const compact of [false,true])for(const face of [-1,1])for(const site of ['pierre','fer']){
    const {sample,rig,pairs}=departure(compact,face,site);
    const base=sample(-.11);
    const screen=(q,p)=>V(q.feet.x+p.x*q.s,q.feet.y-p.y*q.s,0);
    const claws=q=>pairs.map(({foot,claw})=>screen(q,point(foot,claw)));
    const anchors=claws(base),lengths=pairs.map(({foot})=>origin(foot).distanceTo(rig.body()));
    for(let j=-20;j<=0;j++){
      const positions=claws(sample(j/200));
      for(const [i,p] of positions.entries())assert(p.distanceTo(anchors[i])<.6*base.s);
    }
    for(const [i,{foot}] of pairs.entries())assert(origin(foot).distanceTo(rig.body())>lengths[i]+10);
    const before=sample(-.002),off=sample(0),after=sample(.002);
    assert(!before.air&&after.air);
    for(const [i,p] of off.toes.entries()){
      assert(p.y<base.toes[i].y-20*base.s);
      for(const q of [before,after])assert(Math.hypot(q.toes[i].x-p.x,q.toes[i].y-p.y)<6*base.s);
    }
    const dx=off.body.x-before.body.x,dy=off.body.y-before.body.y;
    assert(dx*face>.22*base.s&&dy<-.7*base.s);
    assert(Math.hypot(after.body.x-off.body.x-dx,after.body.y-off.body.y-dy)<.35*base.s);
    for(const [i,p] of claws(sample(.03)).entries())assert(p.y<anchors[i].y-8*base.s);
  }
});

test('Le poignet monte avant que les rémiges extérieures ne s’écartent',()=>{
  for(const compact of [false,true])for(const face of [-1,1]){
    const {sample,pairs}=departure(compact,face,compact?'fer':'pierre');
    const measure=dt=>{
      sample(dt);
      return pairs.map(({arm,wrist,hand,tips})=>{
        assert(arm.visible);
        return {height:origin(wrist).y-origin(arm).y,
          width:point(hand,tips[0]).distanceTo(point(hand,tips[4]))};
      });
    };
    const raised=measure(-.08),off=measure(0),open=measure(.045);
    for(const [i,p] of raised.entries()){
      assert(p.height>18&&off[i].height>p.height+45);
      assert(open[i].width>100&&p.width<open[i].width*.5);
    }
  }
});

test('La lecture à rebours de l’envol restitue les doigts et les rémiges',()=>{
  for(const compact of [false,true]){
    const {sample,pairs}=departure(compact,1,'fer');
    const state=dt=>{
      sample(dt);
      return pairs.flatMap(({foot,hand,arm})=>[foot,hand,arm.children[0]].flatMap(mesh=>{
        const {normal,position}=mesh.geometry.attributes;
        return [position.array.slice(),normal.array.slice()];
      }));
    };
    const rising=state(-.056),air=state(.152);
    sample(.4);
    assert.deepEqual(state(-.056),rising);
    sample(-.29);
    assert.deepEqual(state(.152),air);
  }
});

test('Face au montant, il pivote avant de prendre appui et garde le bec dans l’ouverture',()=>{
  for(const compact of [false,true])for(const face of [-1,1]){
    const {sample,f}=departure(compact,face,'pierre',.92*face);
    let turn;
    for(let i=-77;i<=0;i++){
      const {tip,a}=sample(i/200);
      assert(tip.x>f.left&&tip.x<f.right);
      if(i===-20)turn=a.turn;
      if(i>-20)assert.equal(a.turn,turn);
    }
    assert(Math.sin(turn)<-.7);
  }
});
