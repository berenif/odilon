import test from 'node:test';
import assert from 'node:assert/strict';
import {quartier} from '../docs/odilon-quartier.js';
import {programme} from '../docs/odilon-routines.js';
import {echanges} from '../docs/odilon-trajets.js';
import {avancerTrafic,vehicule} from '../docs/odilon-file.js';
import {lengths,parked} from '../docs/odilon-trafic.js';
import {automobile,bodywork} from '../docs/odilon-vehicules.js';
import {ouvert} from '../docs/odilon-adresses.js';

const seed=71129,jour=Date.parse('2026-05-22T13:15:00+02:00')/1000;
const courses=programme(seed,jour).list.filter(a=>a.journey);
const temps={rain:0},dt=.125;
const fixes=parked.map(a=>({...a,half:lengths[a.type]/2,w:a.type==='scooter'?.45:bodywork(a.type).w}));

test('Trajets · un véhicule par usage, les mêmes personnes et les jours de fermeture',()=>{
  const carnet=new Map(),types=new Set();
  for(let d=0;d<120;d++){
    const {plan,list}=programme(seed,jour+86400*d);
    for(const a of list){
      if(!a.journey&&!a.delivery)continue;
      const {owner,vehicleId,type,id,colour}=a;
      const cle=type+'/'+owner;
      assert(vehicleId!=null&&owner!=null);
      assert.notEqual(vehicleId,id);
      types.add(type);
      if(carnet.has(cle))assert.deepEqual(carnet.get(cle),[vehicleId,colour]);
      carnet.set(cle,[vehicleId,colour]);
      if(a.delivery)continue;
      const {who,place}=a.journey;
      assert(ouvert(plan,place,a.at)&&ouvert(plan,place,a.at+240));
      assert.equal(a.owner===who.person,type!=='taxi');
      assert(!list.some(b=>b!==a&&(b.delivery??b).person===who.person&&Math.abs(b.at-a.at)<600));
    }
  }
  assert.deepEqual(types,new Set(['bike','compact','taxi','van']));
  assert.equal(new Set([...carnet.values()].map(v=>v[0])).size,carnet.size);
  const galerie=automobile('van',true,'frame'),table=automobile('van',true,'crate');
  assert.notDeepEqual(galerie.vertices,table.vertices);
  for(const mesh of [galerie,table]){
    assert(mesh.faces.length>automobile('van',true).faces.length);
    assert(mesh.vertices.every(Number.isFinite)&&mesh.normals.every(Number.isFinite));
  }
});

test('Trajets · le souvenir de l’averse et de la recherche d’une place infléchit les courses',()=>{
  const {plan}=programme(seed,jour);
  const hier={day:plan.day-1,at:jour-86400,trip:77};
  const events=[{...hier,kind:'soaked',who:'sam'},{...hier,kind:'delay',who:'ines',place:'table'}];
  const {list}=programme(seed,jour,undefined,events);
  const marche=list.filter(a=>a.adaptedFrom==='bike');
  assert(!list.some(a=>a.type==='bike'));
  assert.equal(marche.length,2);
  assert.equal(marche[0].exitX,marche[1].x);
  assert.equal(marche[1].cargo,'bread');
  assert.equal(courses.find(a=>a.type==='compact').stopV,524);
  assert.equal(list.find(a=>a.type==='compact').stopV,496);
});

function voyage(trip){
  const rue=quartier(seed),stages=[],poses={};
  let last,traffic=false;
  for(let t=trip.at;t<trip.at+410;t+=dt){
    const frame=rue(t,temps),{actors}=frame;
    const a=actors.find(a=>a.id===trip.id),p=actors.find(p=>p.ride===trip.id);
    if(!a){if(last&&!p)break;continue;}
    last=t;
    if(stages.at(-1)!==a.stage)stages.push(a.stage);
    assert.equal(a.vehicleId,trip.vehicleId);
    if(a.curbside){
      assert.equal(a.speed,0);
      assert(Math.abs(a.v-trip.stopV)<.01);
    }
    if(p){
      assert.equal(p.person,trip.person);
      assert.equal(p.vehicleId,a.vehicleId);
      assert.equal(a.person,null);
      poses[p.state]??=frame;
      if(p.entering)poses.porte??=frame;
      if(p.fromDoor)poses.retour??=frame;
    }
    if(a.stage==='inside'){
      assert(!p&&a.parked);
      poses.inside??=frame;
    }
    if(a.stage==='departed')poses.departed??=a;
    if(a.v>=554)continue;
    for(const b of [...fixes,...actors]){
      if(b===a||Math.abs(a.v-b.v)>6||!b.half&&b.type!=='walk')continue;
      if(a.parked&&b.half&&b.speed>1&&Math.abs(a.v-b.v)<1)traffic=true;
      assert(Math.abs(a.v-b.v)>a.half+(b.half??.2)||Math.abs(a.u-b.u)>a.w+(b.w??.2),
        'contact '+a.type+' / '+b.type+' à '+t);
    }
  }
  assert(last&&last<trip.at+409);
  return {stages,poses,traffic,rue};
}

test('Trajets · du vélo à la boulangerie et de la voiture à la table, sans bloquer la file',()=>{
  for(const type of ['bike','compact']){
    const trip=courses.find(a=>a.type===type);
    const {poses,stages,traffic,rue}=voyage(trip);
    assert.deepEqual(stages,['approach','arrived','outbound','inside','returning','ready','departed']);
    assert(traffic&&poses.porte&&poses.retour&&poses.board);
    const retour=poses.retour.actors.find(p=>p.ride===trip.id);
    assert.equal(retour.cargo,type==='bike'?'bread':'shopping');
    assert.equal(poses.departed.person,trip.owner);
    assert.equal(poses.departed.loaded,retour.cargo);
    assert(poses.retour.time-poses.inside.time>=trip.journey.duration);
    assert.deepEqual(rue(poses.inside.time,temps),poses.inside);
    if(type==='bike'){
      assert.equal(poses.departed.lookbook.head,'helmet');
      assert.deepEqual(retour.lookbook,{...poses.departed.lookbook,head:'none'});
      assert.deepEqual(poses.lock.actors.find(p=>p.ride===trip.id).lookbook,retour.lookbook);
      assert(poses.lock.time<poses.porte.time&&poses.retour.time<poses.unlock.time);
      const velo=poses.inside.actors.find(a=>a.id===trip.id);
      assert(velo.locked&&!poses.departed.locked);
      assert.deepEqual(quartier(seed)(poses.unlock.time,temps),poses.unlock);
    }
  }
});

test('Trajets · Chiara descend avec sa valise, puis retrouve son taxi à la galerie',()=>{
  const [aller,retour]=courses.filter(a=>a.type==='taxi');
  assert.equal(aller.vehicleId,retour.vehicleId);
  assert.equal(aller.person,retour.person);
  assert.notEqual(aller.id,retour.id);
  const a=voyage(aller),b=voyage(retour);
  assert.deepEqual(a.stages,['approach','arrived','outbound','ready','departed']);
  assert.deepEqual(b.stages,['approach','arrived','returning','ready','departed']);
  assert(a.poses.porte.time<b.poses.retour.time);
  assert.equal(a.poses.porte.actors.find(p=>p.ride===aller.id).cargo,'luggage');
  assert.equal(a.poses.departed.person,null);
  assert.equal(b.poses.departed.person,aller.person);
  assert.equal(b.poses.departed.loaded,'luggage');
});

test('Trajets · seconde place, renoncement, portière encombrée et angle mort',()=>{
  const compact=courses.find(a=>a.type==='compact');
  const occupe=v=>Object.assign(vehicule({...compact,id:v,v,stopV:v}),{
    speed:0,u:12.87,curbside:true,parked:true,maneuver:'parked',stage:'inside',openAt:Infinity
  });
  for(const plein of [false,true]){
    const a=vehicule({...compact,v:472,stopV:496});
    const file=plein?[occupe(524),occupe(496),a]:[occupe(496),a];
    avancerTrafic(file,[],0,dt);
    assert.equal(a.missedV,496);
    assert.equal(a.stopV,plein?null:524);
    assert.equal(a.stage,plein?'missed':'approach');
    for(let t=dt;t<13;t+=dt)avancerTrafic(file,[],t,dt);
    if(plein){assert(a.v>530);continue;}
    assert(a.curbside);
    const passants=[{side:-1,x:523.6}];
    echanges(file,passants,13,dt,temps);
    echanges(file,passants,16,dt,temps);
    assert.equal(a.stage,'arrived');
    passants.length=0;
    echanges(file,passants,17,dt,temps);
    assert.equal(a.stage,'outbound');
  }
  const a=Object.assign(occupe(524),{stage:'ready',until:0,parked:false});
  const b=vehicule({id:68,v:516,speed:5,type:'scooter'});
  const file=[a,b];
  for(let t=0;t<6;t+=dt){
    avancerTrafic(file,[],t,dt);
    if(b.v<528)assert(a.curbside&&a.v===524);
  }
  assert(a.v>525&&a.stage==='departed');
});

test('Trajets · le passage reste protégé jusqu’à la bordure opposée, sans figer la file',()=>{
  const passage=(y,v)=>{
    const a=vehicule({id:322,v:384.56,type:'kick',speed:3.5});
    a.speed=0;
    const pietons=[{state:'cross',x:386.51,y,side:1,v},{state:'intent',x:384.99}];
    for(let t=0;t<3;t+=dt)avancerTrafic([a],pietons,t,dt);
    return a.v;
  };
  assert(passage(-3.65601,1e-14)>387);
  assert.equal(passage(-3.45,0),384.56);
  assert.equal(passage(-3.65601,1.1),384.56);
});
