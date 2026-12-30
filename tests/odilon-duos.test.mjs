import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';
import {tirage} from '../docs/odilon-hasard.js';

const dt=1/8;
function duo(group=2,dir=1,side=-1,x=dir>0?473:540){
  return [pieton({x,side,id:1,speed:1.55,group,dir}),
    pieton({x:x-1.12*dir,id:2,speed:1.19,group,side,index:1,dir})];
}

// Les poses intermédiaires sont dessinées par interpolation. Contrôler
// aussi la distance au passage le plus proche entre deux pas de calcul.
function suivre(gens,duree,voir,pluie=0){
  for(let t=0;t<duree;t+=dt){
    const avant=gens.map(({x,y})=>({x,y}));
    avancerPietons(gens,t,dt,pluie);
    for(let i=0;i<gens.length;i++){
      const p=gens[i];
      assert(Number.isFinite(p.x+p.y+p.v)&&Math.abs(p.look)<=1&&Math.abs(p.twist)<=1);
      for(let j=0;j<i;j++){
        const q=gens[j],x=avant[i].x-avant[j].x,y=avant[i].y-avant[j].y;
        const dx=p.x-q.x-x,dy=p.y-q.y-y;
        const u=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
        assert(Math.hypot(x+dx*u,y+dy*u)>p.radius+q.radius,'Contact à '+t);
      }
    }
    voir(t,...gens);
  }
}

test('À deux · chacun mène un instant, répond du regard et laisse des silences',()=>{
  const gens=duo();
  Object.assign(gens[0],{resident:'rose',ties:{felix:4}});
  Object.assign(gens[1],{resident:'felix',ties:{rose:4}});
  const voix=new Set(),devant=new Set();
  let silence=0,pause=0,regards=0;
  suivre(gens,15,(t,a,b)=>{
    assert(![a.gesture,b.gesture].includes('wave'));
    if(t<1.6)return;
    const parle=a.gesture==='talk',repond=b.gesture==='talk';
    assert(!(parle&&repond));
    if(parle||repond){
      voix.add(parle?a.id:b.id);
      if(a.look*b.look<0&&a.twist*b.twist<0)regards++;
      pause=0;
    }else if(voix.size===1)silence=Math.max(silence,pause+=dt);
    if(Math.abs(a.x-b.x)>.12)devant.add(a.x>b.x?a.id:b.id);
    assert(a.v>0&&b.v>0&&a.v<a.speed);
  });
  assert.equal(voix.size,2);
  assert.equal(devant.size,2);
  assert(silence>1&&regards>8);
  assert(gens.every(a=>a.encounter.kind==='talk'&&a.encounter.other!==a.resident));
});

test('À deux · s’écarter autour du passant et reprendre la phrase après son passage',()=>{
  const gens=[...duo(2,-1),pieton({id:3,x:528,speed:1.28})];
  let premier,regard=false,entre=false,repris=false;
  suivre(gens,9,(t,a,b,q)=>{
    if(a.duoMode==='split'){
      assert.notEqual(a.gesture,'talk');
      assert.notEqual(b.gesture,'talk');
      premier??=a.duoClock;
      assert.equal(a.duoClock,premier);
      if(a.gesture==='glance'&&Math.abs(a.twist)>.5)regard=true;
      if(q.x>a.x&&q.x<b.x&&a.offset<q.offset&&q.offset<b.offset)entre=true;
    }else if(entre&&a.gesture==='talk'&&b.gesture==='listen')repris=true;
    if(!entre&&a.gesture==='talk')assert.equal(a.duoTurn,0);
  });
  assert(premier>0&&regard&&entre&&repris);
  assert(Math.abs(gens[0].offset-gens[1].offset)<.75);
});

test('À deux · rester en file si le passant est déjà trop près pour changer de côté',()=>{
  const [a,b]=duo(2,-1);
  // Celui qui d'habitude prend le côté du mur mène momentanément la file.
  [a.index,b.index]=[1,0];
  const q=pieton({id:3,x:538.35,speed:1.08});
  suivre([a,b,q],4,()=>{
    if(q.x<b.x){
      assert.equal(a.duoMode,'file');
      assert(a.offset<q.offset&&b.offset<q.offset);
    }
    assert(a.v>.5&&b.v>.5&&q.v>.5);
  });
  assert(q.x>b.x&&a.offset>b.offset+.6);
});

test('À deux · le changement de côté commence par un décalage d’un pas',()=>{
  const gens=duo();
  let gauche,arc=false,passe=false;
  suivre(gens,25,(t,a,b)=>{
    if(t>3)gauche??=a.offset<b.offset;
    if(a.duoMode!=='exchange')return;
    if(Math.abs(a.offset-b.offset)<.46){
      assert(Math.abs(a.x-b.x)>.95);
      arc=true;
    }
    if(arc&&a.offset>b.offset)passe=true;
  });
  assert(gauche&&arc&&passe);
  assert(gens[0].offset-gens[1].offset>.58);
  const averse=duo();
  suivre(averse,25,(t,a)=>assert.notEqual(a.duoMode,'exchange'),.7);
  assert(averse[0].offset<averse[1].offset);
});

test('À deux · se mettre en file à temps quand le trottoir se rétrécit',()=>{
  const marche=duo(19,-1,-1,484);
  let large=false,rang=false;
  suivre(marche,20,(t,a,b)=>{
    if(a.x>478&&t>2&&Math.abs(a.offset-b.offset)>.54)large=true;
    if(a.x<469&&b.x<469){
      assert.equal(a.duoMode,'file');
      assert(Math.abs(a.offset-b.offset)<.03&&Math.abs(a.x-b.x)>.77);
      rang=true;
    }
  });
  assert(large&&rang);
});

test('À deux · deux sens, deux trottoirs, coureurs, chiens et piétons en sens inverse',()=>{
  for(let seed=1;seed<=256;seed++){
    const dir=seed%2?1:-1,x=dir===1?476:540,side=seed%4<2?-1:1;
    const r=i=>tirage(seed,i+42);
    const gens=duo(seed,dir,side,x);
    for(let i=0;i<2;i++)gens[i].speed=gens[i].v=1.02+.72*r(i);
    gens.push(pieton({id:3,x:x+dir*(9+35*r(2)),dir:-dir,side,speed:1.04+.63*r(3)}));
    if(seed%3===0)gens.push(pieton({id:4,x:x+5*dir,dir,side,speed:1.03+.29*r(4)}));
    if(seed%5===0)gens.push(pieton({id:5,x:x-3*dir,dir,side,kind:'run',speed:2.9}));
    if(seed%4===0)gens.push(pieton({id:6,x:gens[2].x+dir*(1.23+7*r(7)),dir:-dir,
      side,kind:seed%8?'walk':'dog',speed:1.03+.74*r(8)}));
    suivre(gens,30,()=>assert(gens.every(a=>a.blocked<4),'File bloquée, graine '+seed));
    assert(gens[0].step>20&&gens[1].step>20);
  }
});
