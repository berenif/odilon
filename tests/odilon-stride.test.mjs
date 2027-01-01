import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {V} from '../docs/odilon-feathers.js';
import {ankleDepth,frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>Date.UTC(2026,1,7,11,10);
const origin=mesh=>V().setFromMatrixPosition(mesh.matrixWorld);
const screen=(q,p)=>V(q.feet.x+p.x*q.s,q.feet.y-p.y*q.s,0);
function crossing(site,face,jump){
  const w=createWorld(now()),edge=site==='fer';
  w.bird={site,face,x:jump?0:-.22*face,z:edge?0:-.31};
  const life=new Odilon(w,frameOf(1366,800),{now,observe:false,random:()=>.42});
  life.task={kind:jump?(edge?'descente':'perchoir'):(edge?'marche':'pas')};
  life.sequence=[jump?{jump:{x:.17*face,z:edge?.24:0,site:edge?'pierre':'fer'},pose:{}}:
    {go:{x:.22*face,z:edge?0:.31},pose:{},slow:face===1,face}];
  life.advance();
  const rig=createCrow(undefined,{compact:face===1});
  const pelvis=rig.root.getObjectByName('queue').parent;
  const legs=[-1,1].map(side=>{
    const foot=rig.root.getObjectByName(side===1?'doigts droits':'doigts gauches');
    const i=rig.root.children.indexOf(foot);
    const [knee,,heel]=rig.root.children.slice(i-3,i);
    const p=foot.geometry.attributes.position;
    let claw=0;
    for(let j=1;j<p.count;j++)if(p.getX(j)>p.getX(claw))claw=j;
    return {side,foot,knee,heel,claw};
  });
  return {life,rig,pelvis,legs};
}

// Suivre la vraie pointe du doigt médian, même quand le coussinet
// décolle. Le plan de contact dépend de la profondeur de chaque pied.
function checkFeet(legs,q,extended){
  return legs.map((leg,i)=>{
    const {side,foot,knee,heel,claw}=leg,f=q.a.feet[i];
    if(extended){
      const joint=origin(heel);
      assert(Math.abs(joint.distanceTo(origin(knee))-56)<.01);
      assert(Math.abs(joint.distanceTo(origin(foot).add(V(0,5,0)))-56)<.01);
    }
    const p=foot.geometry.attributes.position,m=foot.matrixWorld.elements;
    const tip=screen(q,V().fromBufferAttribute(p,claw).applyMatrix4(foot.matrixWorld));
    const floor=f.depth+(1-q.a.perch)*ankleDepth(q.a.turn,side);
    let low=Infinity;
    for(let j=0;j<p.count;j++)low=Math.min(low,m[1]*p.getX(j)+m[5]*p.getY(j)+m[9]*p.getZ(j)+m[13]-floor);
    assert(low>-.3);
    if(f.touch){
      leg.anchor??=tip;
      assert(tip.distanceTo(leg.anchor)<.35*q.s);
      assert(Math.abs((q.feet.y-tip.y)/q.s-floor)<.5);
    }else{
      assert(!f.planted);
      leg.anchor=null;
    }
    return low;
  });
}

test('Le bassin passe sur la patte d’appui sans étirer le tarse ni déplacer les griffes',()=>{
  for(const site of ['pierre','fer'])for(const face of [-1,1]){
    const {life,rig,legs,pelvis}=crossing(site,face,false);
    const {steps}=life.path,heights=[0,0],supports=new Set(),transfer=[0,0];
    let rolls=0;
    while(life.path&&life.t<8){
      life.update(1/120);
      if(!life.path||life.path.phase<1||life.path.phase>=steps)continue;
      const q=life.sample(rig),low=checkFeet(legs,q,true);
      const support=q.a.feet.findIndex(f=>f.planted);
      assert(support>=0);
      const free=1-support,foot=q.a.feet[free];
      if(!foot.touch){
        supports.add(support);
        assert(pelvis.position.z*legs[support].side>0);
        transfer[support]=Math.max(transfer[support],pelvis.position.z*legs[support].side);
        heights[free]=Math.max(heights[free],low[free]);
      }else if(!foot.planted)rolls++;
    }
    assert.equal(supports.size,2);
    assert(transfer.every(z=>z>(site==='fer'?6.6:8.6)));
    assert(rolls>0&&heights.every(h=>h>5));
  }
});

test('Le bond décolle et se reçoit une patte après l’autre sans casser la course du bassin',()=>{
  for(const site of ['pierre','fer'])for(const face of [-1,1]){
    const {life,rig,legs,pelvis}=crossing(site,face,true);
    while(!life.current?.jump&&life.t<2)life.update(1/120);
    assert(life.current?.jump);
    const start=life.t,duration=life.current.time;
    const sample=u=>{
      life.elapsed=u*duration;
      life.t=start+life.elapsed;
      return life.sample(rig);
    };
    const contacts=[];
    const from=life.frame.at(life.current.from),to=life.frame.at(life.current.to);
    for(let j=0;j<=200;j++){
      const u=j/200,q=sample(u);
      // L'appui sous l'oiseau suit la profondeur du bond indépendamment
      // de la flexion des pattes et de la hauteur de la trajectoire.
      const progress=(q.feet.x-from.x)/(to.x-from.x);
      assert(Math.abs(q.floor-(from.y+(to.y-from.y)*progress))<1e-6);
      const low=checkFeet(legs,q,u>.14&&u<.86);
      const mask=q.a.feet.reduce((m,f,i)=>m+(f.touch?1<<i:0),0);
      if(mask!==contacts.at(-1))contacts.push(mask);
      if(Math.min(Math.abs(u-.22),Math.abs(u-.76))>.001)assert.equal(q.air,mask===0);
      if(u>.39&&u<.6)assert(q.air&&low.every(h=>h>12));
    }
    const first=contacts[1];
    assert(first===1||first===2);
    assert.deepEqual(contacts,[3,first,0,3-first,3]);
    for(const u of [.22,.76]){
      const dt=.001/duration;
      const before=sample(u-dt),a=screen(before,origin(pelvis));
      const at=sample(u),b=screen(at,origin(pelvis));
      const after=sample(u+dt),c=screen(after,origin(pelvis));
      assert.notEqual(before.air,after.air);
      const incoming=b.clone().sub(a),outgoing=c.sub(b);
      assert(incoming.x*face>.1*at.s);
      assert(incoming.y*(before.air?1:-1)>.15*at.s);
      assert(incoming.distanceTo(outgoing)<.15*at.s);
    }
  }
});
