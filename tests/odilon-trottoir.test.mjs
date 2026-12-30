import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';
import {section} from '../docs/odilon-voie.js';

const dt=.125;
function suivre(gens,debut,fin,pluie=0){
  for(let t=debut;t<fin;t+=dt){
    const avant=gens.map(({x,y})=>({x,y}));
    avancerPietons(gens,t,dt,pluie);
    for(let i=0;i<gens.length;i++)for(let j=0;j<i;j++){
      const a=gens[i],b=gens[j],x=avant[i].x-avant[j].x,y=avant[i].y-avant[j].y;
      const dx=a.x-b.x-x,dy=a.y-b.y-y;
      const f=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
      assert(Math.hypot(x+f*dx,y+f*dy)>a.radius+b.radius,`Contact à ${t} s`);
    }
  }
}

test('Trottoir · trois manteaux identiques, trois allures, une même personne le lendemain',()=>{
  const trio=[1,2,3].map((id,i)=>pieton({id,x:312+i*5,coat:3}));
  const autre=pieton({id:320,person:1,x:312,coat:7});
  for(const key of ['height','width','stride','arm','lean','speed']){
    assert.equal(new Set(trio.map(p=>p[key])).size,3);
    assert.equal(autre[key],trio[0][key]);
  }
  const tailles=Array.from({length:1000},(_,id)=>pieton({id,x:300}).height);
  assert(tailles.filter(h=>h>1.55&&h<1.88).length>950);
  suivre(trio,0,3);
  suivre([autre],0,3);
  assert.equal(autre.step,trio[0].step);
  for(const p of trio)assert(Math.abs(p.step-p.speed*3)<.001);
});

test('Trottoir · les amis se retrouvent, le coureur attend un créneau',()=>{
  function depart(rencontre){
    const gens=[pieton({id:1,x:301,speed:1.1,group:10}),
      pieton({id:2,x:299.8,speed:1.28,group:10,index:1}),
      pieton({id:3,x:298,speed:2.9,kind:'run'})];
    if(rencontre)gens.push(pieton({id:4,x:323,dir:-1,speed:1.3}));
    return gens;
  }
  const a=depart(false),b=depart(true);
  for(const gens of [a,b]){
    suivre(gens,0,4);
    assert(gens[2].x<gens[1].x&&gens[2].v<1.5);
    assert(Math.abs(gens[0].offset-gens[1].offset)<.05);
    suivre(gens,4,9);
  }
  assert(a[2].x>a[0].x&&b[2].x<b[1].x);
  suivre(b,9,16);
  assert(b[2].x>b[0].x&&b[2].v>2.8);
  assert(Math.abs(b[0].x-b[1].x)<.35&&Math.abs(b[0].offset-b[1].offset)>.55);
  const seuls=[pieton({id:1,x:301,speed:1.28}),pieton({id:2,x:299.8,speed:1.1})];
  suivre(seuls,0,16);
  assert(seuls[0].x-seuls[1].x>3);
});

test('Trottoir · attendre en retrait, discuter puis repartir ou manquer le rendez-vous',()=>{
  const a=pieton({id:1,x:340.4,group:10,kind:'meet',until:18});
  const b=pieton({id:2,x:347.4,dir:-1,group:10,kind:'meet',index:1,until:18});
  const seul={...a};
  suivre([a,b],0,3);
  assert(a.state==='wait'&&a.offset>1.8);
  suivre([a,b],3,6);
  assert([a,b].every(p=>p.state==='chat'&&p.v===0));
  assert(a.faceX>.8&&b.faceX<-.8&&Math.abs(a.offset-b.offset)>.46);
  suivre([a,b],6,24);
  assert(a.x>345&&b.x<340);
  suivre([seul],0,24);
  assert(seul.visited&&seul.x>346);
});

test('Trottoir · deux places au sec, passage libre devant la porte',()=>{
  const gens=[1,2,3].map((id,i)=>pieton({id,kind:'shelter',x:340-i*2}));
  const sec={...gens[0]};
  suivre(gens,0,11,.9);
  const abrites=gens.filter(p=>p.state==='shelter');
  assert.equal(abrites.length,2);
  assert(abrites.every(p=>Math.abs(p.x-346.6)>1&&p.offset>1.8));
  assert(gens[2].x>349);
  suivre([sec],0,11);
  assert(sec.x>350);
  suivre(gens,11,17,0);
  assert(gens.every(p=>p.x>349));
});

test('Trottoir · le chien renifle un potelet et son maître suspend sa marche',()=>{
  const a=pieton({id:1,x:326,kind:'dog'});
  suivre([a],0,4);
  const pas=a.step;
  assert.equal(a.state,'dog');
  assert(Math.abs(a.dogX-(311+4*4.737))<.01);
  assert(Math.abs(a.dogY)+.01>section(a.dogX).half+.65);
  suivre([a],4,5);
  assert.equal(a.step,pas);
  suivre([a],5,15);
  assert(a.x>331&&a.dogX>a.x);
});

test('Trottoir · la transversale attend le vert et la sortie du passage reste libre',()=>{
  const a=pieton({id:3,x:357.1});
  suivre([a],30,72);
  assert.equal(a.x,359);
  suivre([a],72,89);
  assert(a.x>375);
  const b=pieton({id:4,x:350.82,kind:'cross'});
  const c=pieton({id:5,x:353,dir:-1,kind:'groceries'});
  const d=pieton({id:6,x:342,side:1,speed:1.3});
  suivre([b,c,d],0,2);
  assert(b.state==='intent'&&b.faceY===1&&b.offset<.4);
  b.state='cross';
  suivre([b,c,d],2,14);
  assert(b.side===1&&b.visited&&!b.across&&b.x>351);
  assert(c.x<345&&d.x>351);
});

test('Trottoir · deux amis ne referment pas le passage sur un tiers à la fin de la conversation',()=>{
  const a=pieton({id:1,x:340.4,group:10,kind:'meet',until:10});
  const b=pieton({id:2,x:347.4,dir:-1,group:10,kind:'meet',index:1,until:10});
  suivre([a,b],0,8);
  assert.equal(a.state,'chat');
  const c=pieton({id:3,x:341.37,speed:1.27});
  const d=pieton({id:4,x:345,dir:-1,speed:1.38});
  suivre([a,b,c,d],8,10);
  assert(a.x<c.x&&c.x<b.x);
  suivre([a,b,c,d],10,18);
  assert(d.x<b.x&&b.x<337&&a.x>346&&a.x<c.x);
  assert([a,b,c,d].every(p=>p.v>1));
});

test('Trottoir · sortir dans l’ordre inverse ne laisse pas le groupe au ralenti',()=>{
  const a=pieton({id:5,x:471,side:1,index:1,group:3,speed:1.16});
  const b=pieton({id:6,x:469.8,side:1,index:0,group:3,speed:1.52});
  suivre([a,b],0,12);
  assert(a.x>484&&a.x-b.x>.65&&a.x-b.x<1.2);
});

test('Trottoir · les amis éloignés et le dépassement gardent leur repère',()=>{
  const a=pieton({id:1,group:0,x:328,speed:1.6});
  const b=pieton({id:2,group:0,x:308,speed:1.4});
  suivre([a,b],0,dt);
  assert(a.v<.42&&b.v>1.4);
  const coureur=pieton({id:1,x:310,kind:'run',speed:2.9});
  const marcheur=pieton({id:0,x:325,speed:1.25});
  coureur.pass=marcheur.id;
  suivre([coureur,marcheur],0,dt);
  assert.equal(coureur.pass,marcheur.id);
});

test('Trottoir · la laisse tient compte des passants proches du chien',()=>{
  const a=pieton({id:1,x:310,kind:'dog',speed:1.4});
  const seul={...a};
  const voisin=pieton({id:2,x:314.3,speed:1.4});
  assert(voisin.x-a.x>4&&voisin.x-a.dogX<4);
  suivre([a,voisin],0,dt);
  suivre([seul],0,dt);
  assert.equal(a.x,seul.x);
  assert(Math.abs(a.dogY)<Math.abs(seul.dogY)-.1);
});
