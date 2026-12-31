import test from 'node:test';
import assert from 'node:assert/strict';
import {jourLocal,calendrier} from '../docs/odilon-adresses.js';
import {annees} from '../docs/odilon-annees.js';
import {population,age,groupes,identite} from '../docs/odilon-population.js';
import {sorties} from '../docs/odilon-sorties.js';
import {Archives,decoder} from '../docs/odilon-archives.js';
import {createWorld} from '../docs/odilon-world.js';
import {quartier} from '../docs/odilon-quartier.js';
import {timeOutside} from '../docs/odilon-paris.js';

const start=Date.UTC(2026,3,28,12),seed=71129,origin=jourLocal(start/1000);
test('Registre · identités, liens et foyers',()=>{
  for(const key of [1,seed,782349]){
    const {byId,people}=population(key,origin);
    assert.equal(byId.size,1200);
    assert.equal(new Set(people.map(p=>p.name)).size,1200);
    assert.deepEqual(groupes.map(g=>people.filter(p=>p.group===g).length),[20,180,350,300,250,100]);
    for(const p of people){
      assert.equal(age(p,origin),p.initial);
      assert.ok(p.ties.size>=2);
      for(const id of p.ties.keys())assert.ok(byId.get(id).ties.has(p.id));
      if(p.child)assert.ok(byId.get(p.home).initial-p.initial>=18);
      assert.equal(new Set(p.wardrobe).size,4);
    }
  }
});
test('Cinq années parisiennes · échéances et accès à la rue',()=>{
  for(let y=0;y<5;y++){
    const seen=new Set();
    for(let d=0;d<365;d++){
      const day=origin+y*365+d,plan=annees(calendrier(seed,day),origin);
      const schedule=sorties(plan),last=new Map();
      for(const [minute,trips] of schedule.slots){
        assert.equal(jourLocal(minute*60),day);
        for(const {p} of trips){
          assert.ok(!last.has(p.id)||Math.abs(last.get(p.id)-minute)>10);
          last.set(p.id,minute);
          seen.add(p.id);
        }
      }
    }
    const from=origin+y*365;
    for(const p of population(seed,origin).members.values()){
      if(p.i>=132&&p.arrival<=from&&p.departure>=from+365&&p.id!=='iris'&&(!p.child||age(p,from)>=3))
        assert.ok(seen.has(p.id),p.name+' · '+y);
    }
  }
});
test('Rue étendue · le rendez-vous des Marchand est visible et reproductible',()=>{
  const at=Date.UTC(2026,3,29,10,15,20)/1000;
  const lire=()=>quartier(seed,undefined,start/1000,[],true)(at,timeOutside(at*1000)).actors
    .filter(a=>[identite(132),identite(133)].includes(a.neighbor)).map(a=>[a.person,a.v]);
  const actors=lire();
  assert.equal(actors.length,2);
  assert.deepEqual(lire(),actors);
});
test('Archives · retour après cinq ans, observations séparées et export sans stockage',async()=>{
  const world=createWorld(start),b=new Archives(world);
  await b.ready;
  const t=start/1000;
  const visible=[{who:'alma',trip:21,v:342,coat:0xabcdef}];
  b.observe(t,visible,[]);
  b.observe(t+.5,[],[]);
  assert.equal(b.rows.size,0);
  for(const s of [1,2,3])b.observe(t+s,visible,[]);
  const now=start+1826*86400000;
  const data=await b.backup(world,now);
  assert.equal(data.records.filter(e=>e.type==='vue').length,1);
  const current=[...b.registry.members.values()];
  assert.equal(data.records.filter(e=>e.type==='vie').length,
    current.flatMap(p=>p.stages.filter(d=>d<=origin+1826&&d<p.departure)).length);
  assert.ok(data.records.some(e=>e.type==='famille'));
  assert.equal(data.records.filter(e=>e.type==='souvenir').length,0);
  assert.deepEqual(decoder(JSON.parse(JSON.stringify(data)),now).records,data.records);
  assert.throws(()=>decoder({...data,generation:99},now));
  assert.throws(()=>decoder({...data,records:[{who:'alma'}]},now));
});

test('Stockage de repli · recharge, élagage, séparation des carnets et effacement',async()=>{
  const existing=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const data=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v),removeItem:key=>data.delete(key)
  }});
  try{
    const w=createWorld(start),b=new Archives(w),t=start/1000;
    await b.ready;
    for(let i=0;i<60;i++){
      const row={who:'alma',trip:i,v:343,coat:0x345678};
      b.observe(t+2*i,[row],[]);
      b.observe(t+2*i+1,[row],[]);
    }
    await b.flush();
    assert.equal(b.mode,'localStorage');
    assert.ok(b.rows.size<=48);
    const copy=new Archives(w),other=new Archives(createWorld(start+1000));
    await Promise.all([copy.ready,other.ready]);
    assert.deepEqual(copy.rows,b.rows);
    assert.equal(other.rows.size,0);
    assert.equal([...copy.rows.values()].at(0).trip,0);
    assert.equal([...copy.rows.values()].at(-1).trip,59);
    await copy.erase();
    assert.equal(data.size,0);
  }finally{
    if(existing)Object.defineProperty(globalThis,'localStorage',existing);
    else delete globalThis.localStorage;
  }
});

test('Une promenade commune exige deux témoignages antérieurs',()=>{
  const plan=annees(calendrier(seed,origin+4),origin);
  const a=identite(136),b=identite(138);
  const match=events=>[...sorties(plan,events).slots.values()].some(list=>{
    const group=list.find(x=>x.p.id===a)?.group;
    return group!=null&&list.some(x=>x.p.id===b&&x.group===group);
  });
  const first={who:a,other:b,day:origin,kind:'introduce'};
  const second={...first,other:a,who:b};
  assert.equal(match([first]),false);
  assert.equal(match([first,{...second,day:origin+6}]),false);
  assert.equal(match([first,second]),true);
});

test('Les 132 clés historiques ont encore un passage et les biographies sont distinctes',async()=>{
  const {programme}=await import('../docs/odilon-routines.js');
  const {figures}=await import('../docs/odilon-figures.js');
  const keys=new Set(),people=population(seed,origin).people;
  for(let d=0;d<366;d++){
    const book=programme(seed,start/1000+d*86400,start/1000);
    for(const a of book.list)keys.add(a.resident??a.delivery?.resident);
    for(const f of figures(book.plan))keys.add(identite(20+f.i));
  }
  for(const p of people.slice(0,132))assert.ok(keys.has(p.id),p.name);
  const texts=people.map(p=>p.past.replace(p.first,'')+' '+p.project);
  assert.equal(new Set(texts).size,1200);
});

test('Deux cents récits · chaque étape et chaque dénouement sont écrits',async()=>{
  const {recits,motifs}=await import('../docs/odilon-recits.js');
  const {situation}=await import('../docs/odilon-population.js');
  assert.equal(recits.length,200);
  const textes=new Set();
  for(const p of population(seed,origin).people.slice(0,200)){
    const {past,project,turn,ends,theme}=p.story;
    assert.ok(motifs[theme]);
    for(const s of [past,project,turn,...ends]){
      assert.ok(s.length>12&&!textes.has(s),s);textes.add(s);
    }
    assert.equal(situation(p,origin).text,project);
    assert.equal(situation(p,p.stages[0]).text,turn);
    for(const outcome of [0,1])assert.equal(situation({...p,outcome},p.stages[1]).text,ends[outcome]);
  }
});

test('Familles · trois générations, départs, écoles et logements indépendants',async()=>{
  const {residence,anniversaire,carriere}=await import('../docs/odilon-generations.js');
  for(const key of [1,seed,782349]){
    const {members,added}=population(key,origin);
    for(const p of members.values()){
      for(const id of p.parents){
        const parent=members.get(id);
        assert.ok(parent.children.includes(p.id));
        assert.ok(age(parent,Date.parse(p.birth)/86400000)>=18);
      }
    }
    const baby=added.find(q=>q.id.startsWith('petit'));
    const parent=members.get(baby.parents[0]);
    assert.ok(parent.parents.length);
    assert.equal(residence(baby,baby.arrival-1),null);
    assert.equal(residence(baby,baby.arrival),residence(parent,baby.arrival));
    assert.equal(carriere(baby,anniversaire(baby,11)),'collège');
    assert.equal(carriere(baby,anniversaire(baby,15)),'lycée');
    assert.equal(residence(baby,anniversaire(baby,19)),baby.id);
    assert.equal(carriere(baby,anniversaire(baby,65)),'retraite');
    for(const day of [origin,origin+730,origin+1826,origin+8000]){
      assert.equal([...members.values()].filter(q=>q.id!=='iris'&&residence(q,day)).length,1200);
    }
  }
});

test('Garde-robe · coupes, temps, couleurs et maillages',async()=>{
  const {choisirTenue,vestiaire}=await import('../docs/odilon-vestiaire.js');
  const {traveller}=await import('../docs/odilon-passants.js');
  const {pieton}=await import('../docs/odilon-trottoir.js');
  const registry=population(seed,origin);
  for(const p of registry.members.values()){
    const tenues=vestiaire(p);
    assert.equal(new Set(tenues.map(o=>o.label+'/'+o.coat)).size,48,p.name);
  }
  const p=registry.people[132];
  for(const garment of vestiaire(p)){
    const actor={...pieton({x:322,id:42,person:p.person}),type:'walk',distance:0,outfit:garment.outfit,
      signature:p.signature,garment,infant:'petita'};
    const mesh=traveller(actor);
    assert.ok(mesh.vertices.every(Number.isFinite));
  }
  const weather={temperature:17,rain:0,gust:3};
  assert.equal(choisirTenue(p,origin,weather,'travail').label,'Veste de travail');
  assert.equal(choisirTenue(p,origin,{...weather,rain:.6}).label,'Imperméable');
  assert.equal(choisirTenue(p,origin,{...weather,gust:29}).outfit,'winter');
});
