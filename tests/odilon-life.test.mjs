import test from 'node:test';
import assert from 'node:assert/strict';
import {Odilon} from '../docs/odilon-life.js';
import {createCrow} from '../docs/odilon-model.js';
import {actions,allowed,choose,routines,intention} from '../docs/odilon-intentions.js';
import {absence,createWorld,readWorld,whereabouts} from '../docs/odilon-world.js';
import {frameOf,hideout,place} from '../docs/odilon-stage.js';
import {randomSource} from '../docs/odilon-feathers.js';
import {timeOutside} from '../docs/odilon-paris.js';

const noon=Date.UTC(2026,1,7,11,10),now=()=>noon;
const rig=createCrow(),desktop=frameOf(1366,800),mobile=frameOf(360,780);
const wet={...timeOutside(noon),rain:.92};
const dry={...wet,rain:0};
function wait(life,until,limit=40){
  const stop=life.t+limit;
  while(!until(life)&&life.t<stop)life.update(.025);
  assert(until(life),'bloqué dans '+(life.task?.kind??'une pause')+' à '+life.t);
}
function given(kind,alt=1,frame=desktop,miss=false,sound=()=>{}){
  const w=createWorld(noon);
  w.items.feuille.active=true;
  w.items.cerneau.active=true;
  if(kind==='reprise'){
    w.cache={...hideout};
    Object.assign(w.items.noisette,w.cache,{active:false});
  }
  if(kind==='descente'||kind==='marche')w.bird.site='fer';
  const life=new Odilon(w,frame,{now,random:randomSource(67119+alt),observe:false,sound});
  const p={...intention(kind,noon,life.random,w),alt,miss};
  if(kind==='eau')life.water=.85;
  assert(allowed(w,kind,wet));
  life.begin(p);
  return life;
}

test('144 observations de deux minutes sans aucun geste, au moins trois intentions distinctes achevées',()=>{
  let min=Infinity,largest=0;
  const seen=new Set(),variants=new Set();
  for(const [h,m] of [[9,11],[11,29],[14,50],[17,17]]){
    for(let i=0;i<36;i++){
      const started=Date.UTC(2026,1,1+i%19,h-1,m);
      let civil=started;
      const w=createWorld(civil);
      const l=new Odilon(w,i%2?desktop:mobile,{random:randomSource(i*197+h),now:()=>civil});
      const completed=new Set();
      for(let j=0;j<240;j++){
        civil+=500;
        l.update(.5);
        if(l.task)variants.add(l.task.alt);
        assert.equal(l.w.mode,'balcon');
      }
      assert(Math.abs(l.t-120)<.001);
      for(const row of l.finished){
        assert(row.at>row.started+5&&row.at<=120.001);
        assert(Object.hasOwn(routines,row.kind));
        seen.add(row.kind);completed.add(row.kind);
      }
      assert(completed.size>=3);
      min=Math.min(min,completed.size);
      largest=Math.max(largest,completed.size);
      assert(w.bond.history.length<=1);
      assert(l.steps>=0);
    }
  }
  assert(seen.size>=18&&variants.size===4);
  console.log('144 observations · '+min+' à '+largest+' routines distinctes par visite · '+seen.size+' au total');
});

test('Chaque séquence admet les quatre variantes et se termine, y compris les ratés',()=>{
  assert(Object.keys(routines).length>=12);
  for(const kind of Object.keys(routines)){
    const sequences=new Set();
    for(let alt=0;alt<4;alt++){
      const l=given(kind,alt,alt%2?desktop:mobile,alt===0);
      sequences.add(JSON.stringify(actions(l.w,l.task,wet)));
      wait(l,x=>x.finished.length===1);
      assert.equal(l.finished[0].kind,kind);
      assert.equal(l.w.recent[0],kind);
      assert.equal(l.w.pending,null);
      assert(!l.carry);
      assert.equal(l.site,['marche','perchoir'].includes(kind)?'fer':'pierre');
      if(['cache','reprise','transport'].includes(kind)){
        assert(l.contacts.some(q=>q.kind==='put'));
        assert(l.contacts.some(q=>q.kind==='take'));
        assert.equal(l.contacts.filter(q=>q.kind==='tap').length,
          (alt===0||kind==='reprise'?1:0)+(kind==='cache'?1:0));
      }
    }
    assert(sequences.size>1,kind+' est invariable');
  }
});

test('Le bord de la pierre, la pluie et les actions précédentes restreignent les choix',()=>{
  const w=createWorld(noon),rng=randomSource(6173849);
  const seen=new Set();
  for(const site of ['pierre','fer']){
    w.bird.site=site;
    for(const light of [wet,dry]){
      for(let i=0;i<800;i++){
        const p=choose(w,noon,rng,light);
        assert(allowed(w,p.kind,light));
        assert(!w.recent.slice(0,2).includes(p.kind));
        if(!light.rain)assert(!['eau','pluie'].includes(p.kind));
        if(site==='fer')assert(!['perchoir','pas','transport','bec','cache','feuille'].includes(p.kind));
        else assert(!['descente','marche'].includes(p.kind));
        assert(p.kind!=='reprise'&&p.kind!=='feuille');
        w.recent.unshift(p.kind);w.recent.length=Math.min(6,w.recent.length);
        seen.add(p.kind);
      }
    }
  }
  assert(seen.has('eau')&&seen.has('pluie')&&seen.has('descente')&&seen.has('transport'));
});

test('Le bec touche la pierre ou l’objet avant toute modification du monde',()=>{
  for(const frame of [desktop,mobile,frameOf(844,390),frameOf(320,568)]){
    for(const kind of ['bec','pas','eau','transport','reprise','cache','feuille','noix','picorage']){
      const l=given(kind,1,frame);
      let latest=null;
      while(l.task&&l.t<32){
        l.update(.016);
        const event=l.contacts[0];
        if(!event||event===latest)continue;
        latest=event;
        const {tip}=l.sample(rig);
        const d=Math.hypot(event.x-tip.x,event.y-tip.y);
        assert(d<1e-4,kind+' · '+frame.w+' · erreur en pixels '+d);
        assert(tip.y>=frame.seam-8&&tip.y<=frame.apron);
        if(event.kind!=='wipe'&&event.kind!=='tap'&&event.kind!=='drink')assert(tip.x>=0&&tip.x<=frame.w);
        if(event.kind==='take')assert(l.carry&&!l.w.items[event.id].active&&l.task.carrying);
        if(event.kind==='put')assert(!l.carry&&!l.w.pending);
      }
      assert(latest&&l.finished.length);
    }
  }
});

test('Le pied d’appui est immobile pendant le pas, dans les deux sens et à deux échelles',()=>{
  for(const f of [mobile,desktop]){
    for(const face of [-1,1]){
      const l=given('pas',2,f);
      Object.assign(l.w.bird,{x:-face*.17,z:-.05,face:-face});
      l.current={go:place(face*.43,.24),slow:true,face,pose:{}};
      l.walk(l.current);
      let previous=[],checked=0;
      for(let i=0;i<400&&l.path;i++){
        l.update(.01);
        const pose=l.sample(rig),motion=pose.a.feet;
        if(!motion)break;
        const active=motion.map(m=>m.planted);
        assert(active.some(Boolean));
        for(const [k,toe] of pose.toes.entries()){
          const q=previous[k];
          if(q&&active[k]&&l.path.spin>=1){
            assert(Math.hypot(q.x-toe.x,q.y-toe.y)<.01,'Dérapage pendant le pas');
            checked++;
          }
          previous[k]=active[k]&&l.path.spin>=1?toe:null;
        }
      }
      assert(checked>=24);
    }
  }
});

test('Rechargement en pleine prise, changement de format et dépôt sans doublon',()=>{
  for(const kind of ['cache','transport','reprise']){
    const l=given(kind);
    wait(l,q=>q.carry);
    const original=structuredClone(l.w.pending);
    const saved=readWorld(JSON.stringify(l.w),noon+5700);
    absence(saved,noon+5700);
    const resumed=new Odilon(saved,mobile,{now,random:randomSource(4711)});
    assert.equal(resumed.carry,original.id);
    assert(!resumed.visitor);
    wait(resumed,q=>q.current?.go);
    resumed.update(.21);
    resumed.setFrame(desktop);
    wait(resumed,q=>q.current?.reach==='dest');
    resumed.setFrame(mobile);
    wait(resumed,q=>q.contacts.length===1);
    const event=resumed.contacts[0];
    const pose=resumed.sample(rig);
    assert(Math.abs(event.x-pose.tip.x)<.001);
    assert.equal(event.kind,'put');
    assert.equal(resumed.w.pending,null);
    assert.equal(resumed.w.items[event.id].active,kind!=='cache');
    assert.equal(resumed.w.items[event.id].x,original.dest.x);
    assert.equal(resumed.w.items[event.id].z,original.dest.z);
    const copy=readWorld(JSON.stringify(resumed.w),noon+7100);
    assert.deepEqual(copy.items,resumed.w.items);
    wait(resumed,q=>q.finished.length===1);
    assert.equal(resumed.contacts.filter(e=>e.kind==='put').length,1);
  }
});

test('Un regard à l’arrivée ne peut être répété à volonté, ni interrompre un vol ou un repas',()=>{
  let civil=noon;
  const w=createWorld(civil);
  const l=new Odilon(w,desktop,{now:()=>civil,random:()=>.47});
  const first=l.sample(rig);
  l.update(1.33);
  assert.equal(w.bond.history[0].kind,'regard');
  const glance=l.sample(rig);
  assert(Math.abs(glance.a.look-first.a.look)>.46);
  const trust=w.bond.trust;
  for(let i=0;i<60;i++){
    l.windowOpened();l.update(.01);
  }
  assert.equal(w.bond.trust,trust);
  const back=readWorld(JSON.stringify(w),civil);
  const visit=new Odilon(back,mobile,{now:()=>civil,random:()=>.47});
  assert(!visit.visitor);
  visit.begin(intention('guet',civil,visit.random,visit.w));
  civil+=85000;
  visit.windowOpened();
  const elapsed=visit.elapsed;
  visit.update(1.47);
  assert.equal(visit.elapsed,elapsed);
  assert(visit.visitor.seen);
  assert(back.bond.trust>trust);
  wait(visit,q=>q.finished.length);
  assert.equal(visit.finished[0].kind,'guet');
  const flight=given('perchoir');
  wait(flight,q=>q.current?.jump);
  flight.windowOpened();
  assert(!flight.visitor);
});

test('Départ et retour ont une trajectoire continue, deux sons d’ailes et un seul atterrissage',()=>{
  const w=createWorld(noon),sounds=[];
  function change(from,kind){
    for(let t=from;t<=from+hour;t+=1000)if(whereabouts(w,t)===kind)return t;
    assert.fail('transition absente · '+kind);
  }
  const hour=3600000;
  let clock=change(noon,'absent');
  const l=new Odilon(w,desktop,{now:()=>clock,observe:false,sound:k=>sounds.push(k),random:()=>.3});
  const home=l.sample(rig);
  let prev=home,flutter=false;
  for(let i=0;i<148;i++){
    l.update(.016);const p=l.sample(rig);
    if(!p)break;
    assert(Math.hypot(prev.feet.x-p.feet.x,prev.feet.y-p.feet.y)<70);
    if(p.a.flight>.8&&p.air)flutter=true;
    prev=p;
  }
  assert(flutter&&l.absent);
  assert(prev.feet.x<0||prev.feet.x>desktop.w);
  assert.equal(l.sample(rig),null);
  l.windowOpened();
  assert(!l.visitor);
  clock=change(clock,'balcon');
  wait(l,q=>q.trip);
  assert.equal(l.site,'vol');
  wait(l,q=>!q.trip);
  assert.equal(l.site,'fer');
  const {feet}=l.sample(rig);
  assert(Math.abs(feet.y-desktop.barY(feet.x)-3.6*desktop.sy)<1e-7);
  assert(feet.y>desktop.seam&&feet.y<desktop.mid);
  assert.deepEqual(sounds,['out','in','step']);
});

test('Au dortoir, le visiteur ne réveille pas Odilon et les pauses respiratoires continuent',()=>{
  let evening=noon+10*3600000;
  const w=createWorld(noon);
  while(whereabouts(w,evening)!=='repos')evening+=24*3600000;
  absence(w,evening);
  const l=new Odilon(w,desktop,{now:()=>evening,random:()=>.45});
  assert(l.sleeping&&!l.visitor);
  const a=l.sample(rig);
  l.update(.52);
  const b=l.sample(rig);
  assert(a.a.eyes===0&&b.a.tuck>.95&&Math.abs(a.head.y-b.head.y)>.05);
  wait(l,q=>q.waking);
  l.update(1.25);
  assert(l.sample(rig).a.eyes>.5);
  l.windowOpened();assert(!l.visitor);
  wait(l,q=>!q.waking);
  assert(l.sample(rig).a.eyes===0);
  assert.equal(l.w.bond.history.filter(e=>e.kind==='regard').length,0);
  evening=noon;
  wait(l,q=>!q.sleeping);
  wait(l,q=>q.finished.length>0);
});

test('Le changement de format préserve le point de contact et la longueur du cou',()=>{
  const sizes=[desktop,mobile,frameOf(812,375),frameOf(320,690),frameOf(2078,844)];
  for(const kind of ['bec','pas','noix','transport','cache','reprise','feuille','picorage']){
    const l=given(kind,2,desktop,true);
    let count=0,start;
    while(l.task&&l.t<40){
      l.update(.021);
      if(!l.current?.reach||!l.reach){
        if(l.mark&&!l.path)l.setFrame(sizes[1]);
        continue;
      }
      if(start!==l.current){
        count++;
        start=l.current;
      }
      for(const f of sizes){
        l.setFrame(f);
        const {head,tip,feet,s,a}=l.sample(rig);
        assert(Math.abs(head.x-feet.x)/s<210,kind+' · cou trop long');
        assert(Math.abs(a.reach.x)<233,kind+' · bec hors de portée');
        if(l.reach>.999999){
          const q=l.project(start.reach,start.anchor);
          assert(Math.hypot(q.cx-tip.x,q.cy-tip.y)<.001);
          assert(tip.x>=0&&tip.x<=f.w);
        }
      }
    }
    assert(count&&l.finished.length);
  }
});

test('Il fait face au vent et pivote pour prendre une trouvaille sous ses pieds',()=>{
  for(const f of [desktop,mobile]){
    const l=given('vent',2,f);
    l.weather.wind=l.w.bird.face;
    const goal=-l.w.bird.face;
    const p=l.task;
    l.begin(p);
    wait(l,q=>!q.task);
    assert.equal(l.w.bird.face,goal);

    const other=given('noix',1,f);
    other.w.items.noisette.x=.04;
    other.w.bird.x=.04;
    wait(other,q=>q.path?.pivot>.01);
    const prev=other.w.bird.x;
    wait(other,q=>q.current.reach);
    assert(Math.abs(prev-other.w.bird.x)<1e-6);
    assert.equal(other.w.bird.face,1);
    const along=Math.cos(other.headTurn);
    if(!f.portrait)assert(along>.9);
    else{
      // Sur téléphone il présente le corps en biais pour garder la queue
      // dans l'ouverture. La portée du bec ne change pas pour autant.
      assert(along>.39&&along<.8);
      const {cx}=other.project('source');
      assert(Math.abs((cx-other.feet.x)/other.scale-216*along)<.001);
    }
  }
});


test('Il ne ramasse le fragment qu’au contact et ne réclame jamais autre chose',()=>{
  const l=given('picorage');
  wait(l,q=>q.current?.mode==='pick');
  assert(l.w.items.cerneau.active);
  wait(l,q=>q.contacts.some(e=>e.kind==='pick'));
  const {tip}=l.sample(rig),contact=l.contacts[0];
  assert(Math.hypot(contact.x-tip.x,contact.y-tip.y)<.001);
  assert(!l.w.items.cerneau.active&&!l.w.pending);
  assert(!allowed(l.w,'picorage',l.weather));
  wait(l,q=>!q.task);
  const restored=readWorld(JSON.stringify(l.w),noon);
  assert(!restored.items.cerneau.active);
  assert(!allowed(restored,'picorage',l.weather));
  assert.equal(restored.bond.trust,createWorld(noon).bond.trust);
});

test('Le saut entre le bord et le milieu de la pierre prolonge le mouvement de tête',()=>{
  for(const kind of ['perchoir','descente']){
    for(const f of [mobile,desktop]){
      const sounds=[];
      const l=given(kind,1,f,false,name=>sounds.push(name));
      let before=l.sample(rig),rise=0;
      while(!l.current?.touched&&l.t<8){
        const air=l.current?.jump;
        const previousSounds=sounds.length;
        l.update(1/60);
        const p=l.sample(rig);
        if(air||l.current?.jump){
          assert(Math.hypot(p.tip.x-before.tip.x,p.tip.y-before.tip.y)/f.scaleAtCenter<24);
          assert(Math.abs(p.a.turn-before.a.turn)<.01);
          if(l.current.touched)assert.deepEqual(sounds.slice(previousSounds),['step']);
          else assert(!sounds.slice(previousSounds).includes('step'));
          if(p.air){
            assert(!rig.spread);
            assert.equal(p.a.grip,0);
            rise=Math.max(rise,(f.seam-p.feet.y)/p.s);
          }
        }
        before=p;
      }
      assert(l.current?.touched);
      const target=f.at(l.current.to);
      assert(Math.hypot(before.feet.x-target.x,before.feet.y-target.y)<1e-7);
      assert(rise>0&&rise<45);
      assert(target.y>f.seam&&target.y<f.apron);
    }
  }
});
