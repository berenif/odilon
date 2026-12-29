import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {intention} from '../docs/odilon-intentions.js';
import {createCrow} from '../docs/odilon-model.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

// Mesurer les sommets projetés de la griffe elle-même. La cheville peut
// rester fixe alors qu'un doigt dérape en pivotant autour de celle-ci.
function project(mesh,{s,feet}){
  const m=mesh.matrixWorld.elements,p=mesh.geometry.attributes.position.array;
  const xy=new Float64Array(2*p.length/3);
  for(let i=0,k=0;i<p.length;i+=3){
    xy[k++]=feet.x+s*(p[i]*m[0]+p[i+1]*m[4]+p[i+2]*m[8]+m[12]);
    xy[k++]=feet.y-s*(p[i]*m[1]+p[i+1]*m[5]+p[i+2]*m[9]+m[13]);
  }
  return xy;
}

test('Les doigts restent à plat sur le bord de la pierre, même pendant le demi-tour',()=>{
  const now=()=>+new Date(2026,4,22,10,5);
  for(const compact of [true,false]){
    const rig=createCrow(undefined,{compact});
    const toes=['doigts gauches','doigts droits'].map(name=>rig.root.getObjectByName(name));
    const world=createWorld(now());
    const face=compact?1:-1;
    world.bird={site:'fer',x:.18*face,z:0,face};
    const frame=compact?frameOf(390,844):frameOf(1600,900);
    const sounds=[];
    const life=new Odilon(world,frame,{now,observe:false,random:()=>.42,sound:name=>sounds.push(name)});
    const rest=life.sample(rig);
    const edge=frame.seam+.003*frame.h+3.6*frame.sy;
    assert(Math.abs(rest.feet.y-edge)<1e-7);
    assert.equal(rest.a.grip,1);
    for(const [i,mesh] of toes.entries()){
      const ys=project(mesh,rest).filter((_,i)=>i%2);
      assert(Math.abs(Math.max(...ys)-rest.toes[i].y)<=rest.s);
      assert(Math.max(...ys)<=frame.h);
    }
    life.begin(intention('marche',now(),life.random,world));
    life.current={go:{x:-.23*face,z:0},pose:{},face:-face,slow:true};
    life.walk(life.current);
    const previous=[];
    let pivot=0,steps=0;
    while(life.path&&life.t<12){
      life.update(1/60);
      if(!life.path)break;
      const pose=life.sample(rig);
      for(const [i,foot] of pose.a.feet.entries()){
        const q=foot.planted?project(toes[i],pose):null,old=previous[i];
        if(q){
          const low=Math.max(...q.filter((_,j)=>j%2));
          assert(Math.abs(low-pose.toes[i].y)<=pose.s);
          assert(low>frame.seam&&low<frame.apron);
        }
        if(q&&old){
          let drift=0;
          for(let j=0;j<q.length;j++)drift=Math.max(drift,Math.abs(q[j]-old[j]));
          assert(drift<.01,'glissement de '+drift+' px');
          if(life.path.spin<1)pivot++;else steps++;
        }
        previous[i]=q;
      }
    }
    assert(!life.path&&pivot>5&&steps>10);
    assert(life.steps>0);
    assert.deepEqual(sounds,Array(life.steps).fill('step'));
  }
});
