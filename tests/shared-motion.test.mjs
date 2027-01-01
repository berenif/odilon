import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../docs/le-quartier/assets/actors.json' with {type:'json'};
import {pedestrian,strideOf} from '../docs/le-quartier/app/gait.js';
import {ik,point} from '../docs/le-quartier/app/pose.js';
import {allure,foulee,jambes,sol} from '../docs/odilon-appuis.js';
import {section} from '../docs/odilon-voie.js';
import {armReach} from '../docs/shared/npc/limbs.js';
import {canopyArch,canopyRunner} from '../docs/shared/npc/umbrella.js';
import {outfit} from '../docs/le-quartier/app/livery.js';
import {pigments} from '../docs/odilon-phares.js';
import {materials} from '../docs/odilon-vehicules.js';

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

test('Both rigs match rotation, toe roll and lift with and without a load',()=>{
  const yaw=m=>Math.atan2(m[4],m[0]);
  for(const seed of [51,52,71129])for(const load of [false,true]){
    for(let i=0;i<32;i++){
      const phase=i/32;
      const rue=foulee({person:seed,height:1.76,gait:phase,stride:strideOf(rig),drive:1,
        cargo:load?'crate':null});
      const {pose,contacts}=pedestrian(rig,{trip:{seed},speed:1.2,x:0,y:0,z:0,yaw:0,local:0,
        phase:{action:'walk'}},{cycle:phase-.5,cargo:load?'box':null});
      near(yaw(pose.Hips),rue.pelvis);
      near(yaw(pose.Chest),rue.shoulders);
      for(const [name,foot,index] of [['Foot.L',rue.gauche,0],['Foot.R',rue.droite,1]]){
        near(contacts[index].yaw,-foot.yaw);
        near(Math.asin(pose[name][8]),foot.pitch);
        const bottom=Math.min(...rig.sole.map(([x,z])=>point(pose[name],[x,rig.pivots[name][1],z])[2]));
        near(bottom-.00055,foot.air);
      }
    }
  }
});

test('A weight transfer at a stop moves the body and keeps the soles planted',()=>{
  const shift=balance=>pedestrian(rig,{trip:{seed:327},speed:0,x:0,y:0,z:0,yaw:0,local:0,
    phase:{action:'wait'}},{balance,cycle:.3});
  const left=shift(.75),right=shift(-.75);
  assert.ok(left.hip[1]>right.hip[1]);
  assert.notDeepEqual(left.hands,right.hands);
  for(const tag of ['Foot.L','Foot.R'])assert.deepEqual(left.pose[tag],right.pose[tag]);
});

test('The umbrella in Rue Laffitte follows Le Quartier’s exported rig and fabric',()=>{
  const canopy=catalog.meshes.find(m=>m.key==='canopy').rig;
  assert.deepEqual(canopyArch,canopy.spine);
  assert.equal(canopyRunner,canopy.runner);
  for(let person=0;person<9;person++){
    const palette=outfit(person+1,0,'umbrella');
    const colours=pigments({type:'walk',person,id:41});
    for(const [slot,mat] of [[8,materials.canopy],[9,materials.gore]])
      for(let i=0;i<3;i++)near(palette[slot][i]**2,colours[mat][i]);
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
