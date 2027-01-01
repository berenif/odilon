import test from 'node:test';
import assert from 'node:assert/strict';
import {calendrier,jourLocal} from '../docs/odilon-adresses.js';
import {familiers,figures} from '../docs/odilon-figures.js';
import {quartier} from '../docs/odilon-quartier.js';
import {tenue,identite,coupes} from '../docs/odilon-vestiaire.js';
import {materials} from '../docs/odilon-vehicules.js';
import {traveller} from '../docs/odilon-passants.js';
import {pieton} from '../docs/odilon-trottoir.js';
import {programme} from '../docs/odilon-routines.js';
import {seed,since,portraits} from '../atelier/voisins/prises.js';

const day=jourLocal(Date.UTC(2026,4,19,12)/1000),plan=calendrier(seed,day);
const dry={temperature:17,rain:0},wet={temperature:15,rain:.8};
const base=({p,top,bottom,shoes,inner})=>({p,top,bottom,shoes,inner});
test('Bureau et école · les deux trajets partagent une tenue, même sous la pluie',()=>{
  const trips=figures(plan);
  for(const figure of ['commuter','family']){
    const first=trips.find(a=>a.figure===figure&&(figure!=='family'||a.index===1));
    const [a,b]=trips.filter(t=>t.person===first.person);
    assert.notEqual(a.id,b.id);
    const out=tenue(a,plan,dry),back=tenue(b,plan,wet);
    assert.deepEqual(base(out),base(back));
    assert.equal(back.layer,'shell');
    if(figure==='family')assert.equal(out.p.beard,'none');
    for(const t of [a,b]){
      const q=quartier(seed,undefined,since);
      const at=t.at+26;
      const find=q=>q(at,dry).actors.find(p=>p.id===t.id);
      q(at-4,dry);
      const seen=find(q);
      assert.ok(seen);
      assert.deepEqual(base(seen.lookbook),base(out));
      assert.deepEqual(seen.lookbook,find(quartier(seed,undefined,since)).lookbook);
    }
  }
});
test('Quatre saisons · favoris, coupes, tenues de sport et accessoires indépendants',()=>{
  const crowd=familiers(seed);
  assert.equal(new Set(crowd.map(a=>identite(a).person)).size,112);
  const cuts=new Set(),shoes=new Set(),bottoms=new Set();
  for(const a of crowd){
    const week=new Set();
    for(const offset of [0,1,2,3,4,5,6,75,161,248]){
      const date=calendrier(seed,day+offset);
      for(const temperature of [5,14,18,26]){
        const look=tenue(a,date,{temperature,rain:0});
        cuts.add(look.cut);bottoms.add(look.bottom);shoes.add(look.shoes);
        if(offset<7&&temperature===18)week.add(look.top);
        assert.equal(look.p,identite(a));
      }
    }
    assert.ok(week.size<=2);
  }
  const who=programme(seed,since,since).people;
  const nora=tenue({...who.nora,kind:'run'},plan,wet);
  assert.equal(nora.top,'running');assert.equal(nora.bag,'none');
  cuts.add(nora.layer);cuts.add(nora.top);bottoms.add(nora.bottom);
  assert.deepEqual([...cuts].sort(),Object.keys(coupes).sort());
  assert.equal(shoes.size,7);assert.equal(bottoms.size,10);
  const look=tenue({...who.chiara,signature:'satchel'},plan,{temperature:6});
  assert.equal(look.head,'bun');assert.equal(look.scarf,true);assert.equal(look.bag,'satchel');
});
test('Portraits · vingt silhouettes et repères, sans changement de topologie au pas',()=>{
  const who=Object.values(programme(seed,since,since).people);
  assert.equal(new Set(portraits.map(p=>p.texte.split('.')[0])).size,20);
  assert.equal(new Set(who.map(p=>[p.profile.height,p.profile.width].join())).size,20);
  for(const a of who){
    const p=pieton({...a,id:a.person,x:340});
    const lookbook=tenue(p,plan,dry);
    const mesh=gait=>traveller({...p,type:'walk',distance:1,time:0,lookbook,gait});
    const start=mesh(0);
    assert.ok(start.vertices.every(Number.isFinite));
    assert.deepEqual(start.faces,mesh(.41).faces);
  }
});
test('Guidons · freinage, reprise et livreurs conservent le même modèle',()=>{
  for(const type of ['bike','kick','scooter']){
    const a={id:717,type,courier:true};
    const lookbook=tenue(a,plan,wet);
    assert.equal(lookbook.bag,'delivery');
    const render=(speed,angle)=>traveller({...a,lookbook,speed,pedal:angle/24},angle);
    const start=render(3,0);
    for(const [v,k] of [[1,3],[0,6],[2,11],[4,23]]){
      const mesh=render(v,k);
      assert.ok(mesh.vertices.every(Number.isFinite));
      assert.deepEqual(mesh.faces,start.faces);
      for(const side of [-1,1]){
        const kick=type==='kick',x=side*(kick?.256:.284),y=kick?.341:.411,z=kick?1.139:1.049;
        let gap=Infinity;
        const {faces,vertices}=mesh;
        for(let i=0;i<faces.length;i+=4)if(faces[i+3]===materials.face){
          const j=3*faces[i];
          gap=Math.min(gap,Math.hypot(vertices[j]-x,vertices[j+1]-y,vertices[j+2]-z));
        }
        assert.ok(gap<.05,type+' '+gap);
      }
    }
  }
});

test('Nora · retour du travail sous la pluie après la course du matin',()=>{
  const nora=programme(seed,since,since).people.nora;
  const sport=tenue({...nora,kind:'run'},plan,dry);
  const work=tenue({...nora,activity:'work'},plan,dry);
  const home=tenue({...nora,activity:'work',id:24},plan,wet);
  assert.deepEqual(base(work),base(home));
  assert.equal(home.layer,'shell');
  assert.equal(sport.p,home.p);
  assert.notEqual(sport.top,work.top);
  assert.equal(tenue({...nora,activity:'inconnue'},plan,dry).activity,0);
  for(const cargo of ['frame','shopping','crate','parcels','luggage'])
    assert.equal(tenue({...nora,signature:'satchel',cargo},plan,dry).bag,'none');
});
