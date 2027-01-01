import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {intention} from '../docs/odilon-intentions.js';
import {createWorld} from '../docs/odilon-world.js';
import {frameOf} from '../docs/odilon-stage.js';
import {pigeonPose} from '../docs/odilon-visite.js';
import {createPigeon} from '../docs/odilon-pigeon.js';
import {FLASH} from '../docs/odilon-feathers.js';
import {Box3,Raycaster,Vector3} from '../docs/vendor/three.module.min.js';

const now=()=>Date.UTC(2026,5,15,12),f=frameOf(1600,900);
const rig=createCrow(undefined,{compact:true});
function balcon(seed=1){
  const w=createWorld(now()),sons=[];
  Object.assign(w,{seed,mode:'balcon',bird:{site:'pierre',x:-.27,z:0,face:1}});
  const l=new Odilon(w,f,{now,observe:false,random:()=>.18,sound:name=>sons.push(name)});
  l.check=l.delay=l.streetAt=Infinity;
  l.t=24;
  l.weather.rain=0;
  return {l,sons};
}

test('la visite suspend le guet puis rend la main au même geste',()=>{
  const {l,sons}=balcon();
  l.begin(intention('guet',now(),l.random,l.w));
  l.update(.22);
  const {elapsed,current}=l;
  assert(l.invitePigeon());
  assert(!l.invitePigeon());
  const {touch,end}=l.guest;
  assert(Math.abs(touch-l.t-1.65)<1e-8);
  l.update(touch-l.t+.01);
  assert.match(l.summary,/pigeon/i);
  l.update(end-l.t-.01);
  assert.equal(l.elapsed,elapsed);
  l.update(.05);
  assert(!l.guest&&l.current===current&&l.elapsed>elapsed);
  assert.deepEqual(sons,['in','step','out']);
});

test('certaines volées seulement donnent lieu à une visite, sans attente indéfinie',()=>{
  function passage(seed,durée,réduit=false){
    const {l}=balcon(seed);
    l.t=20;
    l.carry='noisette';
    l.update(durée,réduit);
    l.carry=null;
    assert(!l.guest);
    l.update(.2);
    return !!l.guest;
  }
  assert(passage(1,3));
  assert(!passage(14,3));
  assert(!passage(1,12));
  assert(!passage(1,3,true));
});

test('pas de visite pendant le repos, une autre activité, la nuit ou la pluie forte',()=>{
  for(const règle of [l=>l.w.mode='repos',l=>l.w.mode='absent',l=>l.visitor={},
    l=>l.trip={},l=>l.task={kind:'marche'},l=>l.attention={},l=>l.weather.h=0,
    l=>l.weather.rain=.9,l=>l.w.settings.motion='oui']){
    const {l}=balcon();
    règle(l);
    assert(!l.invitePigeon(),String(règle));
  }
  const {l}=balcon();
  assert(l.invitePigeon());
  l.update(.1,true);
  assert(!l.guest);
});

test('les yeux précèdent la tête, le recul augmente à courte distance',()=>{
  function recul(seed,côté){
    const {l}=balcon(seed);
    assert(l.invitePigeon());
    const {notice:signal,touch}=l.guest;
    function à(t){l.update(t-l.t);return l.sample(rig).a}
    assert.equal(à(signal-.01).gaze,0);
    const yeux=à(signal+.03);
    assert(yeux.gaze*côté>.1&&Math.abs(yeux.look)<.01);
    assert(Math.abs(à(signal+.28).look)>.1);
    const retrait=à(touch+.07);
    assert(côté*retrait.surge<0&&côté*à(touch+.86).surge>0);
    return -côté*retrait.surge;
  }
  assert(recul(8,-1)>recul(4,1));
});

test('les ailes se replient après le contact, les appuis tiennent par vent variable',()=>{
  const {l}=balcon();
  assert(l.invitePigeon());
  const v=l.guest,{touch,lift}=v,but=f.at(v.spot);
  const pose=(t,wind=0)=>pigeonPose(v,t,f,{...l.weather,wind});
  assert(pose(touch-.01).air&&pose(lift+.01).air);
  assert(pose(touch).opening>.9&&pose(touch+.45).opening===0);
  assert(pose(touch+.1).bodyY<pose(touch).bodyY&&pose(lift).opening>.9);
  for(let i=0;i<=120;i++){
    const p=pose(touch+(lift-touch)*i/120,Math.sin(i));
    assert(!p.air&&p.x===but.x&&p.y===but.y&&p.s===but.s);
  }
});

test('les rémiges conservent leur face pendant le pliage et le dépliage',()=>{
  const {l}=balcon(),pigeon=createPigeon(),plumes=[];
  assert(l.invitePigeon());
  pigeon.root.traverse(m=>{if(m.isMesh&&!m.matrixAutoUpdate)plumes.push(m)});
  assert(plumes.length>0);
  const {touch,lift}=l.guest;
  for(const [a,b] of [[touch,touch+.3],[lift-.17,lift]]){
    let avant;
    for(let i=0;i<=(b-a)*120;i++){
      pigeon.pose(pigeonPose(l.guest,a+i/120,f,l.weather));
      const normales=plumes.map(m=>new Vector3().setFromMatrixColumn(m.matrix,2));
      if(avant)normales.forEach((n,j)=>{
        assert(n.angleTo(avant[j])<Math.PI/18,`rotation de plus de 10° en 1/120 s, plume ${j}`);
      });
      avant=normales;
    }
  }
});

test('la paupière du pigeon recouvre la pupille sans aplatir le reflet',()=>{
  const {l}=balcon(),pigeon=createPigeon();
  assert(l.invitePigeon());
  const yeux=[];
  pigeon.root.traverse(m=>{
    if(m.geometry?.attributes.finish.array.includes(FLASH))yeux.push(m);
  });
  assert.equal(yeux.length,2);
  for(const eye of [1,.5,0,1]){
    pigeon.pose({...pigeonPose(l.guest,l.guest.touch,f,l.weather),eye});
    for(const iris of yeux){
      const d=Math.sign(iris.position.z);
      const axe=new Vector3(0,0,-d).transformDirection(iris.matrixWorld);
      const face=[];
      iris.parent.traverseVisible(m=>{if(m.isMesh)face.push(m)});
      function visible(y){
        const origine=iris.localToWorld(new Vector3(.3,y,d*20));
        return new Raycaster(origine,axe).intersectObjects(face,false)[0].object===iris;
      }
      assert.equal(visible(.1),eye>0,'visibilité de la pupille au centre');
      assert.equal(visible(4),eye===1,'bord supérieur masqué à mi-fermeture');
      assert.equal(visible(-4),eye===1,'bord inférieur masqué à mi-fermeture');
      assert(iris.getWorldScale(new Vector3()).distanceTo(new Vector3(1,1,1))<1e-6);
    }
  }
});

test('mêmes poses et mêmes sons à 30, 60 et 120 images par seconde',()=>{
  function prise(hz){
    const {l,sons}=balcon(),mesures=[];
    assert(l.invitePigeon());
    for(let i=1;i<=10*hz;i++){
      l.update(1/hz);
      if(i%(hz/10)||!l.guest)continue;
      const {x,y,opening}=pigeonPose(l.guest,l.t,f,l.weather);
      const {look,surge}=l.sample(rig).a;
      mesures.push(...[x,y,opening,look,surge].map(n=>Math.round(n*1e5)));
    }
    assert(!l.guest);
    assert.deepEqual(sons,['in','step','out']);
    return mesures;
  }
  const référence=prise(60);
  for(const hz of [30,120])assert.deepEqual(prise(hz),référence);
});

test('en portrait, réserver la place à nouveau sans superposer les deux oiseaux',()=>{
  const phone=frameOf(390,844);
  const {l}=balcon();
  assert(l.invitePigeon());
  l.update(2);
  l.setFrame(phone);
  assert(l.guest);
  const p=phone.at(l.guest.spot);
  assert(p.x-l.feet.x>=262*l.scale);
  assert(phone.right-p.x>80*l.scale);
  const autre=balcon(8).l;
  assert(autre.invitePigeon()&&autre.guest.sign===-1);
  autre.setFrame(phone);
  assert(!autre.guest);
});

test('la poursuite au décollage traverse l’axe du corps sans demi-tour instantané',()=>{
  for(const seed of [1,8]){
    const {l}=balcon(seed);
    assert(l.invitePigeon());
    l.update(l.guest.lift-l.t);
    let angle=l.sample(rig).a.look;
    for(let i=0;i<116;i++){
      l.update(1/60);
      const next=l.sample(rig).a.look;
      assert(Math.abs(next-angle)<.32);
      angle=next;
    }
  }
});

test('par vent de travers, les battements bas dégagent le bord de la pierre',()=>{
  const pigeon=createPigeon(),box=new Box3();
  for(const [seed,start,wind] of [[8,23,-1],[1,45,1],[349,24,-1],[44,24,1]]){
    const {l}=balcon(seed);
    l.t=start;
    assert(l.invitePigeon());
    const v=l.guest;
    for(let i=-60;i<=60;i++){
      const t=(i<0?v.touch:v.lift)+i/120;
      const p=pigeonPose(v,t,f,{wind,turbulence:1.31});
      assert.equal(p.floor,f.at(v.spot).y);
      pigeon.pose(p);
      box.setFromObject(pigeon.root,true);
      const limit=Math.max(p.y,f.seam);
      assert(p.y-box.min.y*p.s<=limit+.01,`aile sur la pierre, graine ${seed}, temps ${t}`);
    }
  }
});

test('le roulis dépend du dégagement relatif et reste identique à résolution double',()=>{
  const {l}=balcon();
  assert(l.invitePigeon());
  const v=l.guest;
  const angle=(frame,dt)=>pigeonPose(v,v.lift+dt,frame,{wind:1}).bank;
  const phone=frameOf(390,844);
  assert(angle(phone,.22)>angle(f,.22));
  assert.equal(angle(phone,.22),angle(frameOf(780,1688),.22));
  assert.equal(angle(phone,.5),angle(f,.5));
});

test('le volume des ailes dégage la pierre et les deux griffes restent au sol',()=>{
  const pigeon=createPigeon(),box=new Box3();
  for(const [seed,wind] of [[1,-1],[8,1]]){
    const {l}=balcon(seed);
    assert(l.invitePigeon());
    const v=l.guest,goal=f.at(v.spot);
    function measure(t){
      const p=pigeonPose(v,t,f,{wind});
      pigeon.pose(p);
      box.setFromObject(pigeon.root,true);
      assert(p.y-box.min.y*p.s<=goal.y+.01,'pénétration de la pierre à '+(t-v.touch));
      const wide=p.opening>.61;
      assert(box.max.y<(wide?414:352)&&box.min.y>(wide?-228:-76));
      assert(Math.max(-box.min.x,box.max.x)<(wide?474:316));
    }
    for(let i=-54;i<=42;i++)measure(v.touch+i/120);
    for(let i=-20;i<=38;i++)measure(v.lift+i/120);
    measure(v.touch+.04);
    const claws=pigeon.claws();
    for(let i=1;i<=60;i++){
      const t=v.touch+.04+(v.lift-v.touch-.08)*i/60;
      pigeon.pose(pigeonPose(v,t,f,{wind:Math.sin(i)}));
      pigeon.claws().forEach((q,j)=>assert(q.distanceTo(claws[j])*goal.s<.001));
    }
  }
});
