import test from 'node:test';
import assert from 'node:assert/strict';
import {Triangle} from '../docs/vendor/three.module.min.js';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {createWorld} from '../docs/odilon-world.js';
import {frameOf} from '../docs/odilon-stage.js';
import {randomSource} from '../docs/odilon-feathers.js';

const stamp=Date.UTC(2026,5,21,10,25);
const birds=[false,true].map(compact=>createCrow(undefined,{compact}));
function study(action,face=1){
  const world=createWorld(stamp);
  world.mode='balcon';
  world.bird={site:'pierre',face,x:action==='pas'?-.32*face:0,z:0};
  const life=new Odilon(world,frameOf(1600,900),{now:()=>stamp,observe:false,random:randomSource(71129)});
  life.delay=life.check=life.streetAt=Infinity;
  if(action==='pas'){
    life.task={kind:action,alt:2};
    life.sequence=[{go:{x:.27*face,z:0},pose:{},face}];
    life.advance();
  }else life.begin({kind:action,alt:0,at:stamp});
  return life;
}
function clearance(mesh){
  const v=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements;
  let low=Infinity;
  for(let i=0;i<v.length;i+=3)low=Math.min(low,v[i]*m[1]+v[i+1]*m[5]+v[i+2]*m[9]+m[13]);
  return low;
}

test('La poitrine respire et la nuque retrouve ses plumes après un lissage sous la pluie',()=>{
  for(const bird of birds){
    const life=study('toilette'),start=life.sample(bird).a;
    const breast=bird.root.getObjectByName('poitrine et manteau');
    const parts=[breast,bird.root.getObjectByName('gorge'),bird.root.getObjectByName('calotte'),
      bird.root.getObjectByName('aile droite').children[0]];
    const snapshot=()=>parts.flatMap(({geometry:{attributes:{position,normal}}})=>
      [position.array.slice(),normal.array.slice()]);
    const original=snapshot(),feet=bird.toeEnds();
    bird.pose({...start,breath:.71});
    assert.notDeepEqual(breast.geometry.attributes.position.array,original[0]);
    assert.deepEqual(bird.toeEnds(),feet);
    for(let i=0;i<161;i++)life.update(1/60);
    const preen=life.sample(bird).a;
    assert.equal(preen.comb,1);
    const pose={...preen,wetness:.85,gust:-.51};
    bird.pose(pose);
    const wet=snapshot();
    assert(wet.every(data=>data.every(Number.isFinite)));
    bird.pose(start);
    assert.deepEqual(snapshot(),original);
    bird.pose(pose);
    assert.deepEqual(snapshot(),wet);
  }
});

test('Le corps avance sous le regard stabilisé et la queue reste au-dessus de la pierre',()=>{
  for(const bird of birds)for(const face of [-1,1]){
    const life=study('pas',face);
    const tail=bird.root.getObjectByName('queue').children[0];
    const eyes=[],body=[];
    for(let i=0;i<96;i++){
      const q=life.sample(bird);
      const low=clearance(tail);
      assert(low>0&&low<38);
      if(i>=25&&i<=33){eyes.push(q.eye.x);body.push(q.body.x)}
      life.update(1/60);
    }
    assert(Math.max(...eyes)-Math.min(...eyes)<2);
    assert((body.at(-1)-body[0])*face>6);
  }
});

test('La tête tourne avant la levée de l’aile et la seconde passe garde la nuque basse',()=>{
  for(const bird of birds)for(const face of [-1,1]){
    const life=study('toilette',face);
    let backwards=false,tucked=false,lifted=false,falling=false;
    const peaks=[0,0];
    for(let i=0;i<240;i++){
      const {a}=life.sample(bird);
      if(life.current?.stroke){
        const pass=life.t<3?0:1;
        peaks[pass]=Math.max(peaks[pass],bird.head().y);
      }
      if(life.t<3.25){
        if(a.look*face>2.3&&a.nod<-.095&&a.preenWing<.03)backwards=true;
        if(backwards&&a.comb>.98&&a.preenWing<.08)tucked=true;
        if(tucked&&a.preenWing>.85)lifted=true;
        if(lifted&&a.preenWing<.65&&a.comb>.84)falling=true;
      }
      life.update(1/60);
    }
    assert(backwards&&tucked&&lifted&&falling);
    assert(peaks[1]>200&&peaks[1]<peaks[0]-12);
  }
});

test('La griffe médiane suit la nuque inclinée sans allonger la patte',()=>{
  for(const bird of birds)for(const face of [-1,1]){
    const life=study('nuque',face),side=face>0?1:0;
    const crown=bird.root.getObjectByName('calotte'),skin=crown.geometry.attributes.position;
    const indices=crown.geometry.index.array,triangle=new Triangle();
    const support=()=>bird.claws()[1-side];
    life.sample(bird);
    const anchor=support(),stroke=[];
    for(let i=0;i<240;i++){
      life.update(1/60);
      if(!life.current?.scratch||i%3)continue;
      const {a}=life.sample(bird);
      const claw=crown.worldToLocal(bird.claws()[side]),p=claw.clone();
      let gap=Infinity;
      for(let j=0;j<indices.length;j+=3){
        triangle.setFromAttributeAndIndices(skin,indices[j],indices[j+1],indices[j+2]);
        gap=Math.min(gap,triangle.closestPointToPoint(claw,p).distanceTo(claw));
      }
      assert(gap<1,'griffe à '+gap+' de la nuque');
      assert(a.roll*face<0&&claw.z*face>0&&claw.x<0);
      assert(support().distanceTo(anchor)<.001);
      for(const bone of ['tibia','tarse']){
        const m=bird.root.getObjectByName(bone+(face>0?' droit':' gauche'));
        assert(Math.abs(m.scale.y-56)<.001);
      }
      stroke.push(claw.y);
    }
    assert(Math.max(...stroke)-Math.min(...stroke)>10);
  }
});
