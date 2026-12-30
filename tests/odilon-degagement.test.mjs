import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';
import {tirage} from '../docs/odilon-hasard.js';
import {section} from '../docs/odilon-voie.js';

const dt=1/8;

// Instant précédant la formation de la file du 22 mai, à la sortie du
// rétrécissement. Figer les positions plutôt que les horaires des commerces.
test('File du matin · la laisse raccourcie libère le compagnon qui doit se rabattre',()=>{
  const t=Date.parse('2026-05-22T06:20:11Z')/1000,group=1287673610;
  const a=pieton({id:81924964,group,dir:-1,x:311.95});
  const b=pieton({id:3087419975,index:1,group,dir:-1,x:313.77});
  const chien=pieton({id:1367332193,kind:'dog',dir:-1,x:314.61});
  const tiers=pieton({id:345535688,kind:'meet',dir:1,x:312.34});
  b.offset=1.145;b.y=-section(b.x).half-b.offset;
  const gens=[a,b,chien,tiers];
  let retour=false;
  for(let i=0;i<48;i++){
    const x=chien.dogX,y=chien.dogY;
    avancerPietons(gens,t+i*dt,dt);
    if(chien.x-chien.dogX<.5)retour=true;
    assert(Math.hypot(x-chien.dogX,y-chien.dogY)<.35);
    for(const p of [a,b,tiers])assert(Math.hypot(p.x-chien.dogX,p.y-chien.dogY)>p.radius+.165);
  }
  assert(retour&&chien.x-chien.dogX>.8);
  assert(a.x<308&&b.x<309&&chien.x<311&&tiers.x>318);
  assert(gens.every(p=>!p.done&&p.v>.33));
});

test('Carrefour · la bordure en biais ne doit pas fausser l’écart entre les épaules',()=>{
  const a=pieton({id:2882078838,x:469.54,dir:1});
  const b=pieton({id:613792391,x:469.95,dir:-1});
  for(const p of [a,b]){
    p.offset=p===a?1.41:1.39;
    p.y=-section(p.x).half-p.offset;
  }
  for(let i=0;i<32;i++){
    avancerPietons([a,b],i*dt,dt);
    assert(Math.hypot(a.x-b.x,a.y-b.y)>a.radius+b.radius);
  }
  assert(a.x>472&&b.x<468);
});

test('Deux battants · le chien et le passant qui sort se cèdent le passage',()=>{
  for(const x of [302,488.9]){
    const dir=x===302?-1:1;
    const chien=pieton({x,id:650555281,kind:'dog',dir,exitX:x,toDoor:true});
    chien.turn=chien.entering=chien.visited=true;
    const autre=pieton({x:x===302?x:x+.84,id:3203135107,kind:'meet',dir:-dir,fromDoor:true});
    for(let i=0;i<48;i++){
      const avant=autre.x;
      avancerPietons([chien,autre],i*dt,dt);
      assert(Math.abs(autre.x-avant)<.24);
      if(!chien.done){
        assert(Math.hypot(chien.dogX-autre.x,chien.dogY-autre.y)>autre.radius+.16);
        assert(Math.hypot(chien.x-autre.x,chien.y-autre.y)>autre.radius+chien.radius);
      }
    }
    assert(chien.done&&chien.offset>1.96&&!autre.rejoin);
    assert((x-autre.x)*dir>1);
  }
});

test('File dense · deux sens, chiens, vitrines, coureurs et groupes se dégagent sans contact',()=>{
  // Des cas de rencontre frontale, de laisse dans une file et de sortie en
  // biais, mêlés à des séquences ordinaires de chaque côté de la chaussée.
  let recul=false,regard=false;
  for(const seed of [1,2,3,4,13,14,15,42,60,157,249,417,782,822,865,997,1011,1130,1165]){
    const r=i=>tirage(seed,i+4721),offset=seed%4<2?301:475,side=seed%2?-1:1;
    const gens=[];
    for(let i=0;i<20;i++){
      const dir=i<10?1:-1,idx=i%10,avant=idx?gens.at(-1):null;
      const x=avant?avant.x-dir*(2.18+1.29*r(i*5+1)):dir>0?offset:offset+18;
      const f=r(i*5);
      let group,index=0;
      if(avant?.group&&!avant.index){group=avant.group;index=1}
      else if(f<.21&&idx<9)group=seed*100+i;
      const kind=group?'walk':f<.39?'dog':f<.52?'run':f<.61?'phone':f<.73?'shop':f<.84?'groceries':'walk';
      const goalX=['dog','phone','shop'].includes(kind)?offset+7+6*r(i*5+2):undefined;
      gens.push(pieton({x,side,dir,id:seed*20+i,kind,group,index,start:0,goalX}));
    }
    for(let i=0;i<410;i++){
      const avant=gens.map(({x,y})=>({x,y}));
      avancerPietons(gens,i*dt,dt);
      for(const [j,p] of gens.entries()){
        if(p.ecart&&p.gesture==='glance')regard=true;
        if(p.state==='walk'&&p.backward&&p.v>0)recul=true;
        assert(Math.hypot(p.x-avant[j].x,p.y-avant[j].y)<.52);
        assert(p.blocked<32,'Attente excessive, graine '+seed);
        for(let k=0;k<j;k++){
          const q=gens[k];
          if(Math.abs(p.x-q.x)>2.6)continue;
          const x=avant[j].x-avant[k].x,y=avant[j].y-avant[k].y;
          const dx=p.x-q.x-x,dy=p.y-q.y-y;
          const u=Math.min(1,Math.max(0,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
          assert(Math.hypot(x+u*dx,y+u*dy)>q.radius+p.radius,'Contact, graine '+seed);
        }
      }
    }
  }
  assert(recul&&regard);
});
