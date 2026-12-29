import {test} from 'node:test';
import assert from 'node:assert/strict';
import {circulation,vue} from '../docs/odilon-boulevard.js';

test('La rue partage le repère du décor, les roues restent sur la chaussée',()=>{
  assert.deepEqual(vue(0,0),[996,857]);
  const [x,y]=vue(1,0);
  assert(x>1004&&y>858);
  const a=circulation(0),b=circulation(1);
  assert.deepEqual(a,circulation(0));
  for(const dir of [-1,1]){
    const c=a.cars.find(c=>c.dir===dir&&Math.abs(c.x)<15);
    const next=b.cars.find(d=>d.id===c.id);
    assert((next.x-c.x)*dir>4.5);
    assert(c.y*c.dir<0);
    assert(a.walkers.some(w=>w.dir===dir&&Math.abs(w.x)<19));
  }
});

test('Les deux files laissent passer les piétons sur les bandes blanches',()=>{
  const ids=new Set();
  for(let i=0;i<12000;i++){
    const t=i/10,{cars,walkers}=circulation(t);
    for(const a of cars){
      assert(Math.abs(a.y)<2 && a.brake>=0 && a.brake<=1);
      for(const b of cars)if(a!==b&&a.dir===b.dir)assert(Math.abs(a.x-b.x)>5.5);
      for(const p of walkers){
        assert(Math.abs(a.x-p.x)>3 || Math.abs(a.y-p.y)>1.4);
        if(Math.abs(p.y)<3.68){
          assert(p.across&&p.x>=-3.2&&p.x<=.53);
          ids.add(p.id);
        }
      }
    }
  }
  assert(ids.size>30);
});

test('Les feux de freinage et les appuis changent au fil du passage',()=>{
  const first=circulation(11),middle=circulation(12),last=circulation(19);
  for(const dir of [-1,1]){
    const car=first.cars.find(c=>c.dir===dir&&c.brake>.95);
    assert(car);
    assert.equal(car.x,middle.cars.find(c=>c.id===car.id).x);
    const moving=last.cars.find(c=>c.id===car.id);
    assert(moving.brake===0&&dir*(moving.x-car.x)>4);
  }
  const p=first.walkers.find(p=>p.across);
  const q=middle.walkers.find(w=>w.id===p.id);
  assert(q.step>p.step+1.4&&q.y>p.y+1.4);
});
