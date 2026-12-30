import test from 'node:test';
import assert from 'node:assert/strict';
import {intention} from '../docs/odilon-intentions.js';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow,crowExtent,spreadExtent} from '../docs/odilon-model.js';
import {randomSource} from '../docs/odilon-feathers.js';
import {timeOutside,passage} from '../docs/odilon-paris.js';
import {frameOf} from '../docs/odilon-stage.js';
import {createWorld} from '../docs/odilon-world.js';

const now=()=>Date.UTC(2026,1,1,13);
const frame=frameOf(1280,800);
const full=createCrow(),lite=createCrow(undefined,{compact:true});

test('Les vues du même quartier se raccordent selon la saison et l’heure locale',()=>{
  let wet=0,dry=0;
  for(const month of [0,3,6,9]){
    const at=m=>Date.UTC(2026,month,17,month===0?-1:-2,m);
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
  assert(timeOutside(Date.UTC(2026,6,17,17)).night<timeOutside(Date.UTC(2026,0,17,18)).night);
});

test('Le bord extérieur et le milieu de l’appui de fenêtre restent sur la pierre à toute échelle',()=>{
  for(const [w,h] of [[320,720],[568,320],[390,844],[412,915],[768,1024],[1366,800],[1600,900],[2560,1080]]){
    const f=frameOf(w,h);
    const scale=Math.min(h/1190,w/675);
    assert(f.x0<=0&&f.X(1536)>=w-.01&&f.y0<=0&&f.Y(1024)>=h-.01);
    assert(Math.abs(f.Y(0)-f.y0)<1e-7);
    assert(Math.abs(f.Y(735)-f.seam)<1e-7);
    assert(Math.abs(f.Y(955)-h)<1e-7);
    assert(Math.abs(f.scaleAtCenter-scale)<1e-8);
    assert(Math.abs(f.mid/h-.981)<1e-7);
    assert(f.seam<f.mid&&f.mid<f.apron&&f.apron<=h);
    for(const x of [-.9,-.13,0,.4,.87]){
      for(const z of [-1,-.38,0,.2,1]){
        // Les visites sauvegardées identifient encore le bord extérieur par « fer ».
        const ground=f.at({x,z,site:'pierre'}),lip=f.at({x,z,site:'fer'});
        assert(lip.s<ground.s&&lip.x===ground.x&&lip.y<ground.y);
        assert(Math.abs(lip.s-scale*.91)<1e-8);
        assert(Math.abs(f.barY(lip.x)-f.seam-.003*h)<1e-7);
        assert(Math.abs(lip.y-f.barY(lip.x)-3.6*f.sy)<1e-7);
        assert(lip.y>f.seam&&ground.y<=f.apron);
        if(z===0){
          assert(Math.abs(ground.y-f.mid)<1e-7);
          assert.equal(ground.s,scale);
        }
        const p=f.ground(ground);
        assert(Math.abs(p.x-x)<1e-8&&Math.abs(p.z-z)<1e-8);
      }
    }
    // Même aux extrémités, le bec et la queue tiennent entre les montants.
    for(const site of ['pierre','fer'])for(const x of [-1,1]){
      for(const face of [-1,1])for(const z of [-1,0,1]){
        const safe=f.safe({site,x,z,face},face);
        const q=f.at(safe);
        const left=(q.x-f.left)/q.s,right=(f.right-q.x)/q.s;
        assert((face>0?right:left)>=219-1e-6);
        assert((face>0?left:right)>=(site==='fer'?226:282)-1e-6);
        assert(Math.abs(safe.x)<=.92&&safe.z===z&&safe.site===site);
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
    const clock=()=>Date.UTC(2026,1,1,hour-1);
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

test('La pression des doigts au bord de la pierre se relâche sans déformer les griffes',()=>{
  const toes=['doigts gauches','doigts droits'].map(name=>lite.root.getObjectByName(name));
  function points(){
    return toes.map(mesh=>mesh.geometry.attributes.position.array.slice());
  }
  const life=new Odilon(createWorld(now()),frame,{now,random:randomSource(37)});
  assert.equal(life.sample(lite).a.grip,0);
  const first=points();
  life.w.bird.site='fer';
  assert.equal(life.sample(lite).a.grip,1);
  const pressed=points();
  for(const [k,vertices] of pressed.entries()){
    assert(vertices.some((v,i)=>Math.abs(v-first[k][i])>.01));
    const y=vertices.filter((_,i)=>i%3===1);
    assert(Math.abs(Math.min(...y))<=1);
  }
  for(let i=0;i<20;i++){
    life.w.bird.site='fer';life.sample(lite);
    life.w.bird.site='pierre';life.sample(lite);
  }
  const last=points();
  for(const [k,vertices] of first.entries()){
    assert.equal(vertices.length,last[k].length);
    assert(vertices.every((v,i)=>Math.abs(v-last[k][i])<.0001));
  }
});
