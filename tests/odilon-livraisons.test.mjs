import test from 'node:test';
import assert from 'node:assert/strict';
import {avancerTrafic,passageLibre,vehicule} from '../docs/odilon-file.js';
import {avancerPietons,pieton} from '../docs/odilon-trottoir.js';
import {livraisons} from '../docs/odilon-livraisons.js';
import {section} from '../docs/odilon-voie.js';

const dt=.125;
function service({stopV=496,rain=0,id=24,type='estate',delay=0,shortcut=false,delivery=true,
  receiver,occupants=[]}={}){
  const galerie=stopV===496,door=galerie?488.9:510.572;
  const a=vehicule({id:42,type:'van',speed:7.1,v:stopV-26,stopV,colour:2,
    delivery:delivery?{person:234,resident:galerie?'marcel':'ines',place:galerie?'galerie':'table',
      door,cargo:galerie?'frame':'crate',receiver}:undefined});
  const b=vehicule({id,type,v:stopV-37,speed:type==='bike'?3.7:7.1});
  const c=vehicule({id:83,type:'compact',v:stopV-55,speed:7.1});
  const cars=[a,b,c],walkers=[],at={},stops=[],hands=[];
  for(const [i,occupant] of occupants.entries()){
    const q=pieton({id:900+i,side:-1,fromDoor:true,kind:'phone',...occupant});
    q.state='phone';q.end=75;
    walkers.push(q);
  }
  if(delay){
    const p=pieton({id:77,x:door,side:-1,fromDoor:true,kind:'phone'});
    p.state='phone';p.end=delay;
    walkers.push(p);
  }
  for(let t=0;t<80;t+=dt){
    if(shortcut&&t===3)walkers.push(pieton({id:25,kind:'cross',x:stopV-15,
      dir:1,side:1,goalX:548.29,speed:1.32}));
    const p=walkers.find(q=>q.id===25);
    if(p?.state==='intent'&&passageLibre(cars,p.x))p.state='cross';
    const visible=walkers.filter(q=>q.state==='cross'||q.state==='intent');
    avancerTrafic(cars,visible,t,dt,1);
    livraisons(cars,walkers,t,dt,{rain,slow:1});
    avancerPietons(walkers,t,dt,rain);
    at[a.maneuver]??=t;
    at[a.service]??=t;
    if(b.maneuver==='bypass')at.bypass??=t;
    if(b.signal===-1&&b.blink)at.signal??=t;
    if(b.brake)at.brake2??=t;
    if(c.brake)at.brake3??=t;
    if(p?.shortcut===a.id&&p.state==='cross'){
      at.shortcut??=t;
      assert(Math.abs(p.x-stopV+4.6)<.01);
      for(const q of cars)assert(Math.abs(q.v-p.x)>q.half+.7);
    }
    for(let i=1;i<cars.length;i++){
      const prev=cars[i-1],next=cars[i];
      assert(prev.v>=next.v);
      if(prev.v-next.v<prev.half+next.half+.1)assert(Math.abs(prev.u-next.u)>prev.w+next.w+.15);
    }
    const livreur=walkers.find(q=>q.courier&&!q.done);
    const accueil=walkers.find(q=>q.receiver&&!q.done);
    if(receiver)assert(walkers.filter(q=>q.person===receiver.person&&!q.done).length<=1);
    if(accueil){
      assert.equal(accueil.receiving,a.id);
      assert.equal(accueil.person,receiver.person);
      assert.equal(accueil.resident,receiver.resident);
      assert.equal(accueil.id,receiver.id);
      assert.equal(livreur.state,'shop');
      assert(accueil.offset>1.95&&Math.abs(accueil.x-door)>.9);
      assert.equal([accueil,livreur].filter(p=>p.cargo===a.delivery.cargo).length,1);
      if(accueil.gesture==='wave'||accueil.gesture==='nod'){
        at.greeting??=t;
        assert(accueil.faceX*livreur.faceX<-.95);
      }
      if(accueil.cargo){
        at.accepted??=t;
        assert.equal(accueil.receivedAt,livreur.deliveredAt);
        assert.equal(at.accepted,accueil.receivedAt);
        assert.equal(livreur.cargo,null);
      }
    }else if(at.accepted)at.inside??=t;
    if(livreur){
      assert.equal(livreur.shipment,a.id);
      assert.equal(a.maneuver,'parked');
      assert(a.speed<.01&&Math.abs(a.v-stopV)<.01);
      assert(livreur.y< -section(livreur.x).half);
      if(livreur.state==='shop')assert(Math.abs(livreur.x-door)<.01);
      if(a.service==='outbound')assert.equal(livreur.cargo,galerie?'frame':'crate');
      if(a.service==='returning'){
        assert.equal(livreur.cargo,null);
        assert.equal(livreur.dir,1);
        hands.push(livreur.id);
      }
      if(a.service==='boarding')assert(Math.abs(livreur.x-stopV+1.98)<.01);
    }
    if(a.maneuver==='parked')stops.push(a.v);
    if(a.maneuver==='merge')break;
  }
  assert(stops.length>0&&at.merge>at.parked);
  if(delivery){
    assert(new Set(hands).size===1);
    assert(at.outbound<at.handoff&&at.handoff<a.deliveredAt&&a.deliveredAt<at.returning);
    assert(at.returning<at.boarding&&at.boarding<at.done&&at.done<at.merge);
  }
  return at;
}

test('Livraisons · le temps du trajet, de la pluie et de l’attente à la porte compte',()=>{
  const libre=service(),attente=service({delay:19}),pluie=service({rain:.9});
  assert(attente.handoff>19&&attente.merge>libre.merge+4);
  assert(pluie.outbound>libre.outbound&&pluie.handoff>libre.handoff);
  assert(service({stopV:524}).returning>libre.returning);
  assert.deepEqual(service(),libre);
});

test('Livraisons · la file ralentit puis un vélo ou une voiture pressée contourne le fourgon',()=>{
  const patient=service(),presse=service({id:9}),cycliste=service({type:'bike'});
  assert(patient.brake2<patient.brake3);
  assert.equal(patient.bypass,undefined);
  assert(presse.signal<presse.bypass&&presse.bypass<presse.merge);
  assert(cycliste.bypass<cycliste.done);
});

test('Livraisons · un passage en amont de la livraison dépend de l’arrêt de la file',()=>{
  const charge=service({shortcut:true});
  assert(charge.shortcut>charge.parked&&charge.shortcut<charge.merge);
  assert.equal(service({shortcut:true,delivery:false}).shortcut,undefined);
});

test('Livraisons · un scooter arrêté peut repartir avant la réinsertion du livreur',()=>{
  const a=vehicule({id:47,type:'van',speed:7.1,v:496,stopV:496,delivery:{door:488.9}});
  const b=vehicule({id:474,type:'scooter',speed:7,v:487.9});
  Object.assign(a,{service:'done',maneuver:'parked',speed:0,until:1});
  avancerTrafic([a],[],0,dt);
  b.speed=0;
  const file=[a,b];
  for(let t=dt;t<16;t+=dt){
    avancerTrafic(file,[],t,dt);
    if(b.v-b.half<a.v+a.half+2)assert.equal(a.maneuver,'parked');
  }
  assert(b.v>a.v&&a.v>500);
});

test('Livraisons · Alma et Samir saluent, prennent le colis et rentrent avec lui',()=>{
  for(const [stopV,resident] of [[496,'alma'],[524,'samir']]){
    const receiver={id:340,person:40,resident,regular:true,ties:{marcel:3,ines:3}};
    const at=service({stopV,receiver});
    assert(at.greeting<at.accepted&&at.accepted<at.inside&&at.inside<at.returning);
    assert.equal(at.merge,service({stopV}).merge);
  }
});

test('Livraisons · aucun double ni apparition forcée sur un seuil encombré',()=>{
  const receiver={id:340,person:40,resident:'alma',regular:true};
  const unCote=service({receiver,occupants:[{x:487.92}]});
  assert(unCote.greeting<unCote.accepted);
  for(const occupants of [[{x:487.92},{x:489.88}],[{x:475,person:40,resident:'alma'}]]){
    const at=service({receiver,occupants});
    assert.equal(at.greeting,undefined);
    assert.equal(at.accepted,undefined);
    assert(at.returning<at.merge);
  }
});
