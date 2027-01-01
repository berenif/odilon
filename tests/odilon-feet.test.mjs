import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createWorld} from '../docs/odilon-world.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createCrow} from '../docs/odilon-model.js';
import {V} from '../docs/odilon-feathers.js';
import {stepArc} from '../docs/odilon-stride.js';

const now=()=>Date.UTC(2026,5,21,10,25);
const full=createCrow(),lite=createCrow(undefined,{compact:true});
const frame=frameOf(1600,900);
const feet=rig=>['doigts gauches','doigts droits'].map(name=>rig.root.getObjectByName(name));
const position=mesh=>V().setFromMatrixPosition(mesh.matrixWorld);
const lifeAt=(site,face=1)=>{
  const world=createWorld(now());
  world.bird={site,face,x:0,z:0};
  return new Odilon(world,frame,{now,observe:false,random:()=>.42});
};

test('De face les griffes internes se séparent et tous les coussinets distaux portent',()=>{
  for(const rig of [full,lite])for(const site of ['pierre','fer']){
    const pose=lifeAt(site).sample(rig).a;
    rig.pose({...pose,turn:Math.PI/2});
    const points=rig.toeEnds();
    assert(points[0][1].x-points[1][1].x>4);
    for(const foot of feet(rig)){
      const {attributes:{position:p},userData:{digits}}=foot.geometry;
      assert.equal(digits.length,4);
      for(const {first,nail,last,x,z,span} of digits){
        let contact=0;
        for(let i=first;i<nail;i++){
          if(p.getX(i)*x+p.getZ(i)*z>span*.55&&p.getY(i)<.21)contact++;
          assert(p.getY(i)>=0);
        }
        assert(contact>=2);
        assert(Math.abs(p.getY(last-1)-.17)<.001);
      }
    }
    rig.pose({...pose,turn:Math.PI/2,weight:-.67});
    assert.deepEqual(rig.toeEnds(),points);
  }
});

test('Les doigts se resserrent au passage et se relèvent avant le contact suivant',()=>{
  const path={origin:{site:'pierre',x:.1},reach:1,beats:[0,1,2],steps:3};
  const motion=t=>({...stepArc(path,1,t,false),size:1});
  for(const rig of [full,lite]){
    const pose=lifeAt('pierre').sample(rig).a;
    const step=t=>{
      rig.pose({...pose,feet:[motion(t),motion(t)]});
      return rig.toeEnds()[0];
    };
    const width=points=>points[1].distanceTo(points[3]);
    const start=step(0);
    assert(width(step(.47))<.75*width(start));
    const raised=step(.759);
    assert(raised[2].y>raised[0].y+3);
    assert.deepEqual(step(1),start);
  }
});

test('À l’étirement, le doigt médian quitte la pierre sans la traverser et l’autre pied reste fixe',()=>{
  for(const rig of [full,lite])for(const site of ['pierre','fer'])for(const face of [-1,1]){
    const rest=lifeAt(site,face).sample(rig).a;
    const i=face===1?1:0,base=rig.feet()[i].y,anchors=rig.toeEnds();
    const {h,top}=rig.extent;
    for(let j=1;j<=20;j++){
      const stretch=j/20;
      rig.pose({...rest,stretch,lean:.31*stretch});
      const tips=rig.toeEnds();
      assert.deepEqual(tips[1-i],anchors[1-i]);
      assert(tips[i].every(p=>p.y>base));
      assert.equal(rig.extent.h,h);
      assert.equal(rig.extent.top,top);
    }
    rig.pose(rest);
    assert.deepEqual(rig.toeEnds(),anchors);
  }
});

test('À la réception, les deux hallux arrivent avant les trois doigts et le tarse garde sa longueur',()=>{
  for(const rig of [full,lite])for(const site of ['fer','pierre']){
    const life=lifeAt(site);
    life.startTrip('retour',{site,approach:'glide',sign:1});
    const sample=t=>{
      life.t=life.trip.start+life.trip.touchdown+t;
      life.sample(rig);
      for(const foot of feet(rig)){
        const i=rig.root.children.indexOf(foot);
        const joint=position(rig.root.children[i-1]);
        assert(Math.abs(joint.distanceTo(position(foot).add(V(0,5,0)))-56)<.001);
        assert(Math.abs(joint.distanceTo(position(rig.root.children[i-3]))-56)<.001);
      }
      return rig.toeEnds();
    };
    for(const q of sample(-.12))assert(q[2].y>q[0].y+43);
    const touch=sample(0),settling=sample(.034),down=sample(.09);
    const gaps=touch.map(q=>q[2].y-q[0].y);
    assert(Math.min(...gaps)>1&&Math.abs(gaps[0]-gaps[1])>2);
    for(let i=0;i<2;i++){
      assert(touch[i][0].distanceTo(down[i][0])<.001);
      assert(settling[i][2].y<touch[i][2].y);
      for(const v of down[i])assert(Math.abs(v.y-down[i][0].y)<.001);
    }
    assert.deepEqual(sample(.2),down);
  }
});
