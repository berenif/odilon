import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>+new Date(2026,1,7,12,10);
const rig=createCrow(undefined,{compact:true});
function crossing(site,face){
  const w=createWorld(now()),hits=[];
  w.bird={site,face,x:-.32*face,z:0};
  const life=new Odilon(w,frameOf(1366,800),{now,observe:false,random:()=>.42,
    sound:name=>{if(name==='step')hits.push(life.t)}});
  life.task={kind:site==='fer'?'marche':'pas'};
  life.sequence=[{go:{x:.32*face,z:0},pose:{},slow:true,face}];
  life.advance();
  return {life,hits};
}

test('La tête reste presque fixe pendant l’appui simple et avance au double appui',()=>{
  for(const site of ['pierre','fer'])for(const face of [-1,1]){
    const {life,hits}=crossing(site,face);
    const {steps}=life.path;
    let before=life.sample(rig),held=0,body=0,thrust=0;
    while(life.path&&life.t<8){
      const count=hits.length;
      life.update(1/120);
      if(!life.path)break;
      const q=life.sample(rig),{phase}=life.path;
      assert(q.a.feet.some(f=>f.planted));
      if(hits.length!==count)assert(q.a.feet.every(f=>f.planted));
      if(phase>1&&phase<steps){
        const beat=phase%1;
        if(beat>.34&&beat<.69){
          held+=Math.hypot(q.head.x-before.head.x,q.head.y-before.head.y);
          body+=Math.abs(q.body.x-before.body.x);
        }
        if(beat<.12||beat>.88)thrust+=(q.head.x-before.head.x)*face;
      }
      before=q;
    }
    assert(!life.path);
    assert(body>60&&held<body*.15&&thrust>body);
    assert.equal(hits.length,steps+1);
    const intervals=hits.slice(1).map((t,i)=>t-hits[i]);
    assert(Math.max(...intervals)-Math.min(...intervals)>.03);
  }
});

test('Le pas dépend du temps écoulé, même si plusieurs images ne sont pas rendues',()=>{
  for(const site of ['pierre','fer']){
    const a=crossing(site,1).life,b=crossing(site,1).life;
    for(let i=0;i<22;i++){
      a.update(1/12);
      for(let j=0;j<10;j++){
        b.update(1/120);
        b.sample(rig);
      }
      const low=a.sample(rig),high=b.sample(rig);
      for(const [p,q] of [[low.head,high.head],...low.toes.map((p,j)=>[p,high.toes[j]])]){
        assert(Math.hypot(p.x-q.x,p.y-q.y)<.001);
      }
    }
    assert.equal(a.steps,b.steps);
  }
});
