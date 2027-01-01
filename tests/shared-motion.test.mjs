import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../docs/le-quartier/assets/actors.json' with {type:'json'};
import {pedestrian,strideOf} from '../docs/le-quartier/app/gait.js';
import {ik,point} from '../docs/le-quartier/app/pose.js';
import {allure,foulee,jambes,sol} from '../docs/odilon-appuis.js';
import {section} from '../docs/odilon-voie.js';
import {armReach} from '../docs/shared/npc/limbs.js';

const rig=catalog.meshes.find(m=>m.key==='ines').rig;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);
function walk(seed,phase){
  const stride=strideOf(rig),x=phase*stride;
  const rue=foulee({person:seed,height:1.76,gait:phase,stride,drive:1});
  // The Blender rig starts half a stride later, at the left heel strike.
  const quartier=pedestrian(rig,{trip:{seed},speed:1.2,x,y:0,z:0,yaw:0,local:x/1.2,
    phase:{action:'walk'}},{cycle:phase-.5});
  return {rue,quartier};
}

test('Both rigs lift the same foot at the same phase of each person’s stride',()=>{
  const lifts=new Set();
  for(const seed of [51,52,71129]){
    const style=allure(seed);
    const replay=walk(seed,.72);
    for(let i=0;i<120;i++){
      const {rue,quartier}=walk(seed,i/120);
      assert.ok(rue.gauche.contact||rue.droite.contact);
      for(const [name,foot] of [['Foot.L',rue.gauche],['Foot.R',rue.droite]]){
        const transform=quartier.rec.pose[rig.joints.indexOf(name)];
        const bottom=Math.min(...rig.sole.map(([x,z])=>point(transform,[x,rig.pivots[name][1],z])[2]));
        const lift=bottom/rig.scale-.00055;
        assert.ok(lift>=-1e-8);
        assert.equal(lift<1e-8,foot.contact);
        if(i===90&&name==='Foot.R')lifts.add(lift);
      }
    }
    const mid=.5+style.asym;
    assert.ok(walk(seed,mid-.005).rue.gauche.air>0);
    assert.equal(walk(seed,mid+.005).rue.gauche.air,0);
    assert.deepEqual(walk(seed,.72),replay);
  }
  assert.equal(lifts.size,3);
});

test('Rue Laffitte checks heel and toe against the raised pavement during swing',()=>{
  const v=322,u=section(v).east-.13,angle=Math.PI/2,z=sol(u,v);
  const foot={u,v,z,yaw:angle};
  for(const gait of [.78,.81,.84,.86]){
    const {droite}=foulee({person:51,v,u,z,angle,gait,height:1.76,drive:1,stride:1.42,
      rightFoot:foot,leftFoot:foot});
    assert.ok(!droite.contact);
    for(const [x,y,h] of [droite.heel,droite.toe])assert.ok(z+h-sol(u+y,v-x)>.01);
  }
});

test('The shared solver keeps rigid limbs with an aligned pole and preserves fixed grips',()=>{
  const root=[0,0,0],target=[.62,0,0];
  const {shoulder,wrist}=armReach(root,target,.592,1,false);
  assert.ok(shoulder[0]>0&&shoulder[0]<.048);
  assert.deepEqual(wrist,target);
  const elbow=ik(shoulder,wrist,.308,.284,[1,0,0]);
  near(distance(shoulder,elbow),.308);
  near(distance(elbow,wrist),.284);
  const free=armReach(root,[1,0,0],.592,1,true);
  assert.ok(distance(free.shoulder,free.wrist)<.592);
  const {rue}=walk(51,.23);
  for(const {root,knee,foot} of jambes(rue,.21,rue.hip,rue.shift,0).legs){
    near(distance(root,knee),.447);
    near(distance(knee,foot.ankle),.438);
  }
});
