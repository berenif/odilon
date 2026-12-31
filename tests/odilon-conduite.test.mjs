import test from 'node:test';
import assert from 'node:assert/strict';
import {avancerTrafic,vehicule} from '../docs/odilon-file.js';
import {passing} from '../docs/odilon-trafic.js';
import {transversale,traverser} from '../docs/odilon-conduite.js';
import {signals} from '../docs/odilon-voie.js';

const dt=.125;
const voiture=(v,speed=8,type='car')=>vehicule({id:101,type,v,speed});

test('Conduite · au feu, relâcher le frein à l’arrêt puis reprendre progressivement',()=>{
  const a=voiture(315),ligne=signals[0].line;
  let precedent=0,frein=0,arrivee,depart;
  for(let t=64;t<79;t+=dt){
    const vitesse=a.speed;
    avancerTrafic([a],[],t,dt);
    const effort=(a.speed-vitesse)/dt;
    assert(Math.abs(effort-precedent)/dt<4);
    precedent=effort;
    frein=Math.min(frein,effort);
    if(t<72)assert(a.v+a.half<=ligne);
    if(!a.speed){
      arrivee??=t;
      assert(a.brake&&ligne-a.v-a.half<.03);
    }else if(arrivee&&!depart){
      depart=t;
      assert(effort>0&&effort<a.accel*.5);
    }
  }
  assert(arrivee<72&&depart>=72&&depart<73.25);
  assert(frein< -1.5&&frein> -3&&a.speed>7.8);
});

test('Lorette · raccords tangents, allure réduite en courbe et reprise en sortie',()=>{
  function tourner(type,slow){
    const a=voiture(531,type==='bike'?5:8,type);
    a.speed*=slow;
    let sommet,sortie,frein=false,avant=passing(a,0);
    for(let t=25;t<40&&a.v<574;t+=dt){
      const vitesse=a.speed;
      avancerTrafic([a],[],t,dt,slow);
      const p=passing(a,0),d=Math.hypot(p.u-avant.u,p.v-avant.v);
      if(a.v<554&&a.brake)frein=true;
      if(avant.distance>=554){
        const vitesseMoyenne=(vitesse+a.speed)*.5;
        assert(Math.abs(d-vitesseMoyenne*dt)<.001);
        assert(p.angle>=avant.angle&&p.angle<=Math.PI/2);
        assert((p.angle-avant.angle)*vitesseMoyenne/dt<3.35);
        if(p.angle>=Math.PI/4)sommet??=a.speed;
        if(p.angle===Math.PI/2)sortie??=a.speed;
      }
      avant=p;
    }
    assert(frein&&sortie>sommet&&a.speed>sortie);
    return sommet;
  }
  const sec=tourner('car',1);
  assert(sec>3&&sec<4);
  assert(tourner('car',.8)<sec&&tourner('van',1)<sec);
  assert(tourner('bike',1)<sec&&tourner('scooter',1)>sec);
});

test('Passage · attendre le second piéton sans démarrer entre deux traversées',()=>{
  const a=voiture(386.51-2.27-1.35,7,'estate');
  a.speed=0;
  const p={state:'cross',x:386.51};
  for(let t=0;t<6;t+=dt){
    const premier=t<1,second=t>=1+a.reaction+.125&&t<3;
    avancerTrafic([a],premier||second?[p]:[],t,dt,.86);
    if(t<3)assert(a.speed===0&&a.brake);
  }
  assert(a.speed>1&&a.v+a.half>p.x);
});

test('File · le vélo reste visible pour le troisième conducteur pendant le dépassement',()=>{
  const velo=vehicule({id:7,type:'bike',v:490.32,speed:3.08});
  const breakAuto=vehicule({id:4035948135,type:'estate',v:480.64,speed:8.6});
  const berline=vehicule({id:2964037376,type:'saloon',v:471.08,speed:8});
  Object.assign(breakAuto,{speed:3.95,target:velo.id,maneuver:'pass',startV:472,turn:8});
  breakAuto.u-=1.83;
  berline.speed=3.21;
  const file=[velo,breakAuto,berline];
  let pointe=0;
  for(let t=0;t<8;t+=dt){
    const avant=berline.speed;
    avancerTrafic(file,[],t,dt);
    assert((avant-berline.speed)/dt<1.6);
    assert(velo.v-velo.half-berline.v-berline.half>3);
    pointe=Math.max(pointe,berline.speed);
  }
  assert(file[0]===breakAuto&&file[1]===velo);
  assert(pointe>4&&pointe<6&&berline.speed<pointe);
});

test('Rue transversale · vitesse propre du vélo, réserve jusqu’à la sortie et roue libre',()=>{
  for(const slow of [.65,1])for(const dir of [-1,1]){
    const velo={id:82,dir,type:'bike',...transversale('bike',.47,slow,true)};
    const auto=transversale('car',.47,slow,true);
    assert(velo.cruise<auto.cruise&&velo.libre>auto.libre);
    const debut=traverser(velo,0),milieu=traverser(velo,velo.libre*.5);
    const avant=traverser(velo,velo.libre-dt),fin=traverser(velo,velo.libre);
    assert(debut.speed<milieu.speed&&debut.pedal<milieu.pedal);
    assert(Math.abs(fin.distance-24)<1e-6&&Math.abs(fin.u-11-dir*12)<1e-6);
    assert(fin.pedal===avant.pedal&&fin.distance>avant.distance);
  }
});
