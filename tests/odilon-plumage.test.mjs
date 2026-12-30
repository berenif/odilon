import test from 'node:test';
import assert from 'node:assert/strict';
import {createCrow} from '../docs/odilon-model.js';
import {FRINGE,SHAFT,V} from '../docs/odilon-feathers.js';
import {featherLight} from '../docs/odilon-render.js';
import {blinkSweep} from '../docs/odilon-attitude.js';

const full=createCrow(),small=createCrow(undefined,{compact:true});
const rest={lean:0,crouch:0,wing:0,flap:0,look:0,nod:0,roll:0,hop:0,step:0,stride:0,
  eyes:1,open:0,crest:0,gaze:0,aim:0,squint:0,tail:0,turn:.29};
const landmarks=bird=>[bird.tip(),bird.head(),bird.eye(),...bird.feet(),...bird.claws(),...bird.wings()];
const vertices=mesh=>mesh.geometry.attributes.position.array.slice();

test('La membrane passe du bec à la nuque puis se retire sans déplacer la cornée',()=>{
  assert.equal(blinkSweep(0),0);
  assert.equal(blinkSweep(.04),1);
  assert.equal(blinkSweep(.09),0);
  for(const bird of [full,small]){
    for(const side of [1,-1]){
      bird.pose(rest);
      const eye=bird.root.getObjectByName(side===1?'cornée droite':'cornée gauche');
      const lid=bird.root.getObjectByName(side===1?'paupières droites':'paupières gauches');
      const {dye,position}=eye.geometry.attributes;
      const iris=dye.array.slice(),ball=vertices(eye),aperture=vertices(lid);
      const blue=dir=>{
        let sum=0,count=0;
        for(let i=0;i<position.count;i++){
          if(position.getX(i)*side*dir>1){
            sum+=dye.getZ(i)-iris[i*3+2];
            count++;
          }
        }
        return sum/count;
      };
      bird.pose({...rest,membrane:blinkSweep(.019)});
      assert(blue(1)>.38&&blue(-1)<.01);
      bird.pose({...rest,membrane:blinkSweep(.04)});
      assert(blue(-1)>.5);
      assert.deepEqual(vertices(eye),ball);
      assert.deepEqual(vertices(lid),aperture);
      bird.pose({...rest,eyes:.2});
      assert.notDeepEqual(vertices(lid),aperture);
      assert.deepEqual(vertices(eye),ball);
      assert.deepEqual(dye.array,iris);
      bird.pose({...rest,gaze:-.8,aim:.4});
      assert.notDeepEqual(dye.array,iris);
      bird.pose(rest);
      assert.deepEqual(dye.array,iris);
      assert.deepEqual(vertices(lid),aperture);
    }
  }
});

test('La direction spéculaire suit le soleil même en contre-jour',()=>{
  const ray=V(.836,.385,-.391).normalize();
  const [x,y,z,clouds]=featherLight(ray.toArray(),.83);
  const half=V(x,y,z);
  assert(z>0&&Math.abs(half.length()-1)<1e-8);
  assert(ray.clone().negate().reflect(half).distanceTo(V(0,0,1))<1e-8);
  assert.equal(clouds,.83);
  assert.deepEqual(featherLight([0,0,-1],1),[0,0,0,1]);
  assert(featherLight(ray.toArray(),.32,true)[3]<0);
});

test('Les reflets restent attachés aux mêmes mèches en séchant et au changement de détail',()=>{
  const selections=[];
  for(const bird of [full,small]){
    bird.pose(rest);
    const crown=bird.root.getObjectByName('calotte');
    const {sheenMap:glint,finish,normal}=crown.geometry.attributes;
    const dry=normal.array.slice(),tips=[];
    for(let i=0;i<finish.count;i++){
      if(glint.getX(i)<.5)continue;
      assert.equal(finish.getX(i),FRINGE);
      tips.push(glint.getX(i));
    }
    assert(tips.length>20&&tips.length<finish.count*.18);
    selections.push(tips);
    bird.pose({...rest,wetness:1});
    const soaked=normal.array.slice();
    assert.notDeepEqual(soaked,dry);
    assert(soaked.every(Number.isFinite));
    bird.pose({...rest,wetness:.54,quiver:.2});
    bird.pose({...rest,wetness:1});
    assert.deepEqual(normal.array,soaked);
    bird.pose(rest);
    assert.deepEqual(normal.array,dry);
    const wing=bird.root.getObjectByName('aile droite').children[0].geometry.attributes;
    assert(wing.finish.array.some((k,i)=>k===SHAFT&&wing.sheenMap.getX(i)>.3));
  }
  assert.deepEqual(selections[0],selections[1]);
});

test('La pluie rassemble les pointes voisines. Un nouveau dessin restitue aussi la pose sèche',()=>{
  for(const bird of [full,small]){
    const crown=bird.root.getObjectByName('calotte');
    const {position,finish}=crown.geometry.attributes;
    // Dans chaque mèche bifide, les deux pointes partagent leur base.
    const pairs=[];
    for(let i=2;i<finish.count;i++){
      if(finish.getX(i)===FRINGE&&finish.getX(i-2)===FRINGE)pairs.push(i);
    }
    assert(pairs.length>100);
    const distance=()=>pairs.reduce((total,i)=>total+V().fromBufferAttribute(position,i)
      .distanceTo(V().fromBufferAttribute(position,i-2)),0);
    bird.pose(rest);
    const dry=vertices(crown),apart=distance(),anchors=landmarks(bird);
    bird.pose({...rest,wetness:1});
    const wet=vertices(crown);
    assert(distance()<apart*.35);
    assert.deepEqual(landmarks(bird),anchors);
    bird.pose({...rest,wetness:.33,quiver:.2,cold:.8});
    bird.pose({...rest,wetness:1});
    assert.deepEqual(vertices(crown),wet);
    bird.pose(rest);
    assert.deepEqual(vertices(crown),dry);
  }
});

test('Le froid gonfle la poitrine et les rafales soulèvent les épaules sans déplacer les appuis',()=>{
  for(const bird of [full,small]){
    const body=bird.root.getObjectByName('poitrine et manteau');
    const shoulder=bird.root.getObjectByName('aile droite').children[0];
    bird.pose(rest);
    const breadth=body.scale.z,still=vertices(shoulder),anchors=landmarks(bird);
    bird.pose({...rest,cold:1});
    assert(body.scale.z>breadth*1.04);
    assert.deepEqual(landmarks(bird),anchors);
    bird.pose({...rest,gust:.7});
    assert.notDeepEqual(vertices(shoulder),still);
    assert.deepEqual(landmarks(bird),anchors);
    bird.pose(rest);
    assert.deepEqual(vertices(shoulder),still);
  }
});

test('La lumière glisse sur l’œil. La fermeture et les prises restent alignées à chaque définition',()=>{
  const glint=bird=>bird.root.getObjectByName('reflet droit');
  for(const bird of [full,small]){
    bird.pose(rest);
    const start=glint(bird).position.clone();
    bird.pose({...rest,look:-.56});
    assert(glint(bird).position.distanceTo(start)>1);
    bird.pose({...rest,eyes:0});
    assert(!glint(bird).visible);
  }
  for(const pose of [{eyes:.24,membrane:.4},{comb:1,preen:.9,patch:.5,draw:.72,open:.08},
    {open:.078,reach:{x:141,y:22,z:7,amount:1}}]){
    for(const bird of [full,small])bird.pose({...rest,wetness:.61,cold:.37,...pose});
    assert.deepEqual(landmarks(small),landmarks(full));
    assert.deepEqual(glint(small).position,glint(full).position);
  }
});
