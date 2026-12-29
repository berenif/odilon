import test from 'node:test';
import assert from 'node:assert/strict';
import {intention} from '../docs/odilon-intentions.js';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow,crowExtent,spreadExtent} from '../docs/odilon-model.js';
import {randomSource} from '../docs/odilon-feathers.js';
import {timeOutside,passage} from '../docs/odilon-paris.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>+new Date(2026,1,1,14);
const frame=frameOf(1280,800);
const full=createCrow(),lite=createCrow(undefined,{compact:true});

test('Les vues du même quartier se raccordent selon la saison et l’heure locale',()=>{
  let wet=0,dry=0;
  for(const month of [0,3,6,9]){
    const at=m=>+new Date(2026,month,17,0,m);
    let last=timeOutside(at(0));
    for(let i=1;i<=1440;i++){
      const light=timeOutside(at(i));
      const {day,soleil,blue,night,wind,rain,sky}=light;
      assert(Math.abs(day+soleil+blue+night-1)<1e-8);
      assert([day,soleil,blue,night,rain].every(x=>x>=0&&x<=1));
      assert(Math.abs(wind)<=1&&sky>0&&sky<1.3);
      assert(Math.abs(last.sky-sky)<.06);
      if(rain>.9)wet++;
      if(rain<.01)dry++;
      last=light;
    }
    assert.equal(timeOutside(at(12*60)).day,1);
    assert.equal(timeOutside(at(23*60)).night,1);
    assert.deepEqual(timeOutside(at(6*60+17)),timeOutside(at(6*60+17)));
  }
  assert(wet>0&&dry>0);
  assert(timeOutside(+new Date(2026,6,17,19)).night<timeOutside(+new Date(2026,0,17,19)).night);
  for(const [w,h] of [[320,720],[568,320],[412,915],[768,1024],[1366,800],[2560,1080]]){
    const f=frameOf(w,h);
    assert(f.x0<=0&&f.X(1536)>=w-.01&&f.y0<=0&&f.Y(1024)>=h-.01);
    assert(Math.abs(f.Y(735)-f.seam)<1e-7);
    for(const x of [-.9,-.13,0,.4,.87]){
      for(const z of [-1,-.38,.2,1]){
        const ground=f.at({x,z,site:'pierre'}),iron=f.at({x,z,site:'fer'});
        assert(iron.s<ground.s&&iron.x===ground.x&&iron.y<ground.y);
        assert(Math.abs(iron.y-f.Y(500))<5*f.sy);
        assert(ground.y>=f.seam&&ground.y<=f.apron);
        const p=f.ground(ground);
        assert(Math.abs(p.x-x)<1e-8&&Math.abs(p.z-z)<1e-8);
      }
    }
  }
});

test('Les deux niveaux de détail conservent les articulations et les matières',()=>{
  function inventory(rig){
    let meshes=0,faces=0;
    const finishes=new Set();
    rig.root.traverse(m=>{
      if(!m.isMesh)return;
      meshes++;
      const {index,attributes:a}=m.geometry;
      assert.equal(index.count%3,0);
      assert(index.array.every(i=>i>=0&&i<a.position.count));
      faces+=index.count/3;
      for(const attr of Object.values(a)){
        assert.equal(attr.count,a.position.count);
        assert(attr.array.every(Number.isFinite));
      }
      assert(a.uv.array.every(v=>v===-1||v>=0&&v<=1));
      for(const v of a.finish.array)finishes.add(v);
    });
    return {meshes,faces,finishes};
  }
  const a=inventory(full),b=inventory(lite);
  assert(a.faces>b.faces&&b.faces>0);
  assert.equal(a.meshes,b.meshes);
  assert.deepEqual(a.finishes,b.finishes);
  const life=new Odilon(createWorld(now()),frame,{now,random:randomSource(75)});
  life.begin(intention('perchoir',now(),life.random,life.w));
  for(let i=0;i<180;i++){
    life.update(.033);
    const detailed=life.sample(full),compact=life.sample(lite);
    for(const key of ['tip','eye','toes','wings','body','head'])assert.deepEqual(detailed[key],compact[key]);
  }
});

test('Les yeux suivent la volée, sauf la nuit, en plein effort ou en mouvement réduit',()=>{
  let t=0;
  while(passage(t).at<.51)t+=.01;
  assert(passage(t).visible&&!passage(0).visible);
  assert.equal(passage(t).sign,-passage(t+71).sign);
  const look=(hour,reduced=false,held=false)=>{
    const clock=()=>+new Date(2026,1,1,hour);
    const w=createWorld(clock());
    if(!hour)w.mode='repos';
    const life=new Odilon(w,frame,{now:clock,random:randomSource(12),observe:false});
    life.t=t-.44;
    if(held)life.begin(intention('toilette',clock(),life.random,w));
    life.update(.44);
    return life.sample(lite,reduced).a;
  };
  assert(look(14).nod<-.4);
  assert(look(0).nod>-.1);
  assert(look(14,true).nod>-.1);
  assert(look(14,false,true).nod>-.1);
});

test('Les rémiges, la queue et le bec restent dans le tampon des deux moteurs',()=>{
  const random=randomSource(46);
  const actions=['toilette','etirement','nuque','eveil','pluie','appel','bord','repos',
    'transport','cache','marche','perchoir','descente','depart','retour'];
  let extended=0,compact=0;
  for(const kind of actions){
    const w=createWorld(now());
    if(kind==='descente'||kind==='marche'||kind==='retour')w.bird.site='fer';
    if(kind==='retour')w.mode='absent';
    const life=new Odilon(w,frame,{now,random,observe:false});
    if(kind==='depart'||kind==='retour')life.startTrip(kind);
    else life.begin({...intention(kind,now(),random,w),alt:3,miss:true});
    for(let i=0;(life.task||life.trip)&&i<480;i++){
      life.update(life.trip||life.current?.jump?.029:.094);
      const pose=life.sample(lite);
      if(!pose)break;
      const {top,w:width,h}=lite.spread?spreadExtent:crowExtent;
      if(lite.spread)extended++;else compact++;
      lite.root.traverseVisible(mesh=>{
        if(!mesh.geometry)return;
        const m=mesh.matrixWorld.elements,p=mesh.geometry.attributes.position.array;
        let sideways=0,low=Infinity,high=-Infinity;
        for(let j=0;j<p.length;j+=3){
          const x=p[j],y=p[j+1],z=p[j+2];
          const up=m[1]*x+m[5]*y+m[9]*z+m[13];
          sideways=Math.max(sideways,Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12]));
          low=Math.min(low,up);
          high=Math.max(high,up);
        }
        assert(sideways<width/2&&high<top&&low>top-h,kind+' à '+life.t+' · '+[sideways,high,low]);
        if(mesh.parent.name==='queue'&&!pose.air){
          assert(low>0,kind+' à '+life.t+' s, queue sous la pierre · '+low);
        }
      });
    }
    assert(!(life.task||life.trip));
  }
  assert(extended>84&&compact>750);
});

test('Une griffe recourbée sur le fer retrouve sa forme à plat sans dérive',()=>{
  function points(){
    const out=[];
    lite.root.traverseVisible(m=>{
      if(!m.geometry)return;
      const v=m.geometry.attributes.position.array;
      const e=m.matrixWorld.elements;
      for(let j=0;j<v.length;j+=3){
        const y=e[1]*v[j]+e[5]*v[j+1]+e[9]*v[j+2]+e[13];
        if(y<5)out.push(y);
      }
    });
    return out;
  }
  const life=new Odilon(createWorld(now()),frame,{now,random:randomSource(37)});
  life.sample(lite);
  const first=points();
  life.w.bird.site='fer';
  life.sample(lite);
  const iron=points();
  assert(Math.min(...iron)<Math.min(...first)-4);
  for(let i=0;i<20;i++){
    life.w.bird.site='fer';life.sample(lite);
    life.w.bird.site='pierre';life.sample(lite);
  }
  const last=points();
  assert.equal(first.length,last.length);
  assert(first.every((v,i)=>Math.abs(v-last[i])<.0001));
});
