import test from 'node:test';
import assert from 'node:assert/strict';
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js';
import {traveller} from '../docs/odilon-passants.js';
import {section} from '../docs/odilon-voie.js';
import {materials} from '../docs/odilon-vehicules.js';

const dt=.125;
const character={confidence:.85,curiosity:.91,sociability:.9,patience:.73,kindness:.8,caution:.9};
const mood={energy:.8,openness:.8,stress:.1};
const amis=()=>[
  pieton({x:322,id:1,speed:1.3,character,mood,ties:{al:3},resident:'jo'}),
  pieton({x:330,id:2,speed:1.45,character,mood,ties:{jo:3},resident:'al',dir:-1})];
function suivre(gens,debut,fin,pluie=0,cars=[]){
  const gestes=new Set(),evenements=[];
  for(let t=debut;t<fin;t+=dt){
    const avant=gens.map(({x,y})=>({x,y}));
    avancerPietons(gens,t,dt,pluie,cars);
    for(let i=0;i<gens.length;i++){
      const p=gens[i];
      if(p.done)continue;
      if(p.expression>.12)gestes.add(p.gesture);
      if(p.encounter?.at===t)evenements.push(p.encounter);
      assert(Math.abs(p.look)<=1&&Math.abs(p.twist)<=1&&p.expression>=0&&p.expression<=1);
      for(let j=0;j<i;j++){
        const q=gens[j];
        if(q.done)continue;
        const x=avant[i].x-avant[j].x,y=avant[i].y-avant[j].y;
        const dx=p.x-q.x-x,dy=p.y-q.y-y;
        const u=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
        assert(Math.hypot(x+dx*u,y+dy*u)>p.radius+q.radius);
      }
    }
  }
  return {gestes,evenements};
}

test('Regards · deux réponses sans rendez-vous, un mot, une seconde salutation en repartant',()=>{
  const [a,b]=amis();
  const {gestes,evenements}=suivre([a,b],0,10);
  const [premier,second]=evenements;
  assert.equal(premier.kind,'greet');assert.equal(second.kind,'return');
  assert(second.at>premier.at&&premier.other!==second.other);
  for(const g of ['wave','talk','listen','farewell'])assert(gestes.has(g));
  assert(a.x>328&&b.x<324&&!a.episode&&!b.episode);
  assert(!a.group&&!b.group&&!a.leftTogether);
});

test('Regards · une arrivée pendant la conversation libère immédiatement le passage',()=>{
  const [a,b]=amis();
  suivre([a,b],0,3);
  assert(a.episode&&b.episode);
  const c=pieton({x:a.x-1.82,id:19});
  suivre([a,b,c],3,3.25);
  assert(!a.episode&&!b.episode);
  suivre([a,b,c],3.25,10);
  assert(c.x>328&&b.x<322&&!a.blocked&&!b.blocked&&!c.blocked);
});

test('Regards · un ressentiment change la réponse, une journée stressante écourte l’échange',()=>{
  const [a,b]=amis();
  a.memory={al:{trust:.05,resentment:.91,affection:.15}};
  const {gestes,evenements}=suivre([a,b],0,6);
  assert(gestes.has('avert')&&!gestes.has('talk'));
  assert(evenements.some(e=>e.kind==='snub'&&e.other==='jo'));
  const gens=amis();
  gens[0].mood={energy:.15,stress:.96,openness:.08};
  const vite=suivre(gens,0,6).gestes;
  assert(vite.has('wave')&&!vite.has('talk'));
});

test('Regards · la silhouette et la camionnette masquent un visage, la pluie réduit la portée',()=>{
  const [a,b]=amis(),c=pieton({x:326,id:3,profile:{height:1.95}});
  c.y=(a.y+b.y)*.5;
  suivre([a,b,c],0,dt);
  assert(!a.recognized&&!b.recognized);
  suivre([a,b],dt,dt*2);
  assert.equal(a.recognized,'al');
  const pluie=amis();pluie[1].x+=2;
  suivre(pluie,0,dt,1);
  assert(!pluie[0].recognized);
  const vis=amis();vis[1].x=322.5;
  vis[1].y=section(322.5).half+.71;vis[1].side=1;
  const van={id:46,type:'van',v:322,u:9.78,w:1,half:2.6,speed:0};
  suivre(vis,0,dt,0,[van]);
  assert(!vis[0].recognized);
  suivre(vis,dt,dt*2);
  assert.equal(vis[0].recognized,'al');
});

test('Regards · le bruit derrière, les projections puis le remerciement au conducteur arrêté',()=>{
  const a=pieton({id:9,x:321,character});
  const car={id:1,type:'car',v:317,u:12.18,speed:7,w:.94};
  suivre([a],0,.625,.8,[car]);
  assert.equal(a.gesture,'shield');assert(a.twist<-.5);
  const b=pieton({id:2,x:350.82,kind:'cross'});
  suivre([b],0,1.5);
  const stop={...car,v:347,speed:0,brake:1};
  const {gestes}=suivre([b],1.5,2.4,0,[stop]);
  assert.equal(b.state,'intent');assert.equal(b.encounter.kind,'thanks');
  assert(gestes.has('nod')&&b.look<0);
});

test('Regards · suivre le regard vers une vitrine et jeter un dernier coup d’œil',()=>{
  const a=pieton({x:328.2,id:1,kind:'shop',character});
  const b=pieton({x:323,id:2,character});
  suivre([a,b],0,2);
  assert.equal(b.attention.source,'follow');assert.equal(b.attention.id,a.id);
  let retour=false;
  for(let t=2;t<13;t+=dt){
    suivre([a,b],t,t+dt);
    if(a.visited&&a.twist>.42&&a.x>328.2)retour=true;
  }
  assert(retour&&a.x>330);
});

test('Regards · demander son chemin, pointer la direction, ne pas s’arrêter dans une file',()=>{
  const gens=()=>[pieton({x:320,id:1,kind:'phone'}),pieton({x:325,id:2,character,dir:-1})];
  const [a,b]=gens();
  const {gestes}=suivre([a,b],0,10);
  assert(gestes.has('ask')&&gestes.has('point'));
  assert.equal(b.encounter.kind,'guide');assert(a.x>322&&b.x<316);
  const groupe=gens();groupe.push(pieton({x:327,id:3,dir:-1}));
  assert(!suivre(groupe,0,5).gestes.has('point'));
});

test('Regards · tenir la porte puis laisser le seuil libre, céder le passage à un sortant',()=>{
  const a=pieton({x:328.2,id:1,character,fromDoor:true,side:-1});
  const b=pieton({x:330.5,id:2,dir:-1,toDoor:true,exitX:328.2});
  const {gestes}=suivre([a,b],0,5);
  assert(gestes.has('hold')&&gestes.has('nod'));
  assert(a.x>329&&b.done);
  const c=pieton({x:325.4,id:3,character}),d=pieton({x:328.2,id:4,fromDoor:true});
  const signes=suivre([c,d],0,7);
  assert(signes.gestes.has('invite')&&signes.gestes.has('nod'));
  assert(c.x>330&&d.x>c.x);
});

function volume(a,t){
  const v=traveller({...a,type:'walk',angle:Math.atan2(-a.faceY,a.faceX),
    speed:a.v,distance:a.step,time:t,v:a.x,u:section(a.x).centre-a.y});
  assert(v.vertices.every(Number.isFinite)&&v.normals.every(Number.isFinite));
  return v;
}

test('Regards · le bagage, les mains au cadenas et le sac à dos suivent leur propriétaire',()=>{
  const a=pieton({x:322,id:41,cargo:'luggage'});
  const libre=volume({...a,cargo:null},0),valise=volume(a,0);
  assert(valise.vertices.length>libre.vertices.length);
  const velo={type:'bike',journey:{who:{signature:'pack'}},id:11,pedal:.8,speed:2.5};
  assert(traveller(velo).vertices.length>traveller({...velo,journey:{who:{}}}).vertices.length);
  for(const state of ['lock','unlock']){
    const b={...a,cargo:state==='unlock'?'bread':null,state,v:0,grasp:1};
    assert.deepEqual(volume(b,0).vertices,volume({...b,umbrella:1},0).vertices);
    assert.notDeepEqual(volume(b,0).vertices,volume({...b,grasp:0},0).vertices);
  }
});

test('Regards · un seul fruit, ramassé au sol puis rendu, ou récupéré sans aide',()=>{
  for(const seul of [false,true]){
    const a=pieton({x:322,id:1,kind:'groceries',spillAt:0});
    const b=pieton({x:323,id:2,character,dir:-1,resident:'al'}),gens=seul?[a]:[a,b];
    let bas=false,haut=false;
    for(let t=0;t<3.25;t+=dt){
      suivre(gens,t,t+dt);
      for(const q of gens){
        const m=volume(q,t);
        assert(Math.min(...m.vertices.filter((v,i)=>i%3===2))>-.001);
        assert.equal(m.faces.some((v,i)=>i%4===3&&v===materials.tail),q===a);
        assert(q.fruitZ>=.077&&q.fruitZ===a.fruitZ);
      }
      if(a.fruitZ<.09)bas=true;
      if(bas&&a.fruitZ>.97)haut=true;
    }
    assert(bas&&haut);
    if(!seul){
      assert.equal(a.encounter.kind,'thanks');assert.equal(a.encounter.other,'al');
      assert.equal(b.encounter.kind,'help');
    }
    suivre(gens,3.25,8);
    assert(!a.episode&&a.x>325&&(seul||b.x<320));
  }
});
