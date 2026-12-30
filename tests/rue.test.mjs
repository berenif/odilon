import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import {objectif,chaussee} from '../atelier/cadrage/optique.js';
import {rushHour,sceneAt} from '../atelier/lumiere/sequences.js';
import {project,sensor,origin,section,sections,signals,lamps,lens,streetBox} from '../docs/odilon-voie.js';
import {activity,traffic,phaseAt,signalAt,lengths,parked} from '../docs/odilon-trafic.js';
import {automobile,bodywork,materials} from '../docs/odilon-vehicules.js';
import {traveller} from '../docs/odilon-passants.js';
import {indexOf} from '../docs/odilon-relief.js';
import {lightsOn} from '../docs/odilon-phares.js';
import {bays,circuits} from '../docs/odilon-horaires.js';
import {exposure} from '../docs/odilon-eclairement.js';
import {sources} from '../docs/odilon-lumiere.js';
import {sun} from '../docs/odilon-soleil.js';
import {illumination} from '../docs/odilon-paris.js';

const json=path=>JSON.parse(readFileSync(new URL('../blender/'+path,import.meta.url)));
const close=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b);
const evening=rushHour(0).light;
const dry={...evening,h:17,rain:0,snow:0,wind:0,road:0};

test('Rue · la projection des voies, boîtiers et consoles reprend le relevé',()=>{
  const survey=json('cadrage/prise.json'),photo=objectif(survey);
  assert.deepEqual(sections,survey.sections);
  assert.deepEqual(origin,survey.camera.position);
  for(let v=190;v<=590;v+=1.25){
    const row=section(v);
    for(const k of [0,.5,1]){
      const coords=chaussee(survey,v,k);
      close(coords[2],row.z);
      close(coords[0],row.west*(1-k)+row.east*k);
      const pos=project(...coords),ref=photo(coords);
      close(pos.x,sensor.width/2+(ref.photo[0]-survey.image[0]/2)*sensor.height/survey.image[1]);
      close(pos.y,ref.photo[1]*sensor.height/survey.image[1]);
      close(pos.depth,ref.depth);
    }
  }
  const fixtures=json('lumiere/lampes.json').positions.filter(l=>l[2]>260);
  assert.deepEqual(lamps,fixtures.map(([,u,v,h])=>({u,v,z:section(v).z+(h??6.4)})));
  for(const s of signals){
    const [green,amber,red]=[0,1,2].map(n=>lens(s,n));
    assert(green.y>amber.y&&amber.y>red.y);
    assert([green,amber,red].every(q=>indexOf(q.x,q.y)>=0));
  }
  const {x,y,w,h}=streetBox;
  assert.equal(indexOf(x-.1,y+1),-1);
  assert.equal(indexOf(x+w,y),-1);
  assert.equal(indexOf(x+.1,y+h),-1);
  assert.equal(indexOf(x,y),0);
});

test('Rue · une même file à 12 et 60 images par seconde, en pause et au retour en arrière',()=>{
  const slow=traffic(),fast=traffic();
  for(let i=0;i<72*60;i++){
    const t=i/60;
    const frame=fast(t,evening);
    if(i%5===0)assert.deepEqual(frame,slow(t,evening));
    if(i%303===0)assert.deepEqual(frame,fast(t,evening));
  }
  const result=slow(48.34,evening);
  assert.deepEqual(result,traffic()(48.34,evening));
  slow(7200,evening);
  assert.deepEqual(result,slow(48.34,evening));
  const other={...evening,h:3};
  assert.deepEqual(slow(48.34,other),traffic()(48.34,other));
  assert.deepEqual(sceneAt('rue',.5),{...rushHour(36),light:{...rushHour(36).light,travel:.042},t:36});
});

test('Rue · les traversées et les files restent séparées au sec et sous la pluie',()=>{
  const tally={stop:0,side:0,cross:0,amber:0,turn:0};
  const width=a=>a.type==='scooter'?.45:a.type==='bike'?.34:bodywork(a.type).w+.152;
  for(const light of [dry,{...dry,rain:.91}]){
    const simulate=traffic();
    let previous=new Map();
    for(let i=0;i<72*16*8;i++){
      const time=i/8,{actors,signals:state}=simulate(time,light);
      const row=actors.filter(a=>a.type!=='walk'&&Math.abs(a.angle)<1&&a.v<554);
      const next=new Map();
      for(const [index,a] of row.entries()){
        const front=a.v+lengths[a.type]/2;
        if(index){
          const lead=row[index-1];
          assert(lead.v-lengths[lead.type]/2-front>=1.519);
        }
        if(a.brake>.88&&a.speed<.085)tally.stop++;
        for(const [j,s] of signals.entries()){
          if(state[j]==='orange')tally.amber++;
          if(state[j]==='rouge'&&previous.get(a.id)<=s.line+.00001)assert(front<=s.line+.00001);
          if(phaseAt(time,s)>44)assert(Math.abs(a.v-s.side)>lengths[a.type]/2+1);
        }
        for(const b of parked)if(Math.abs(a.v-b.v)<(lengths[a.type]+lengths[b.type])/2)
          assert(b.u-a.u-width(a)-width(b)>.12);
        next.set(a.id,front);
      }
      previous=next;
      for(const a of actors){
        if(a.type==='walk'&&a.u<13){
          const s=signals.find(s=>Math.abs(a.v-s.crossing)<1);
          assert(s);
          assert.equal(signalAt(time,s),'rouge');
          tally.cross++;
        }else if(a.type!=='walk'&&Math.abs(a.angle)>1.56&&a.v<400){
          assert.equal(state[0],'rouge');
          tally.side++;
        }else if(a.type!=='walk'&&a.angle>.33&&a.angle<1.53)tally.turn++;
      }
    }
  }
  for(const n of Object.values(tally))assert(n>55);
});

test('Rue · la fréquentation, les phares et les parapluies répondent au jour et à la pluie',()=>{
  const night={...dry,h:3,altitude:-25};
  const day={...dry,altitude:43,visibility:35000};
  assert(activity(dry).cars>4*activity(night).cars);
  assert(activity(dry).people>6*activity(night).people);
  assert(activity(evening).slow<activity(dry).slow);
  assert.equal(lightsOn(night),1);
  assert.equal(lightsOn(day),0);
  assert(lightsOn({...day,rain:.93})>.5);
  assert(lightsOn({...day,visibility:600})>.5);
  assert(traffic()(12,evening).actors.some(a=>a.umbrella>.35));
  assert(!traffic()(12,dry).actors.some(a=>a.umbrella>.35));
  assert(parked.every(a=>a.speed===0&&a.brake===0&&a.u<section(a.v).east));
});

test('Rue · appuis au sol, carrosseries et géométries articulées finies',()=>{
  for(const type of [...Object.keys(lengths),'walk']){
    const a={type,id:10,umbrella:1,distance:11,speed:1};
    const rider=['walk','bike','scooter','kick'].includes(type);
    const mesh=rider?traveller(a):automobile(type);
    const {faces,vertices,normals}=mesh;
    assert(vertices.every(Number.isFinite)&&normals.every(Number.isFinite));
    const heights=vertices.filter((n,i)=>i%3===2);
    close(Math.min(...heights),0,.017);
    for(let i=0;i<faces.length;i+=4){
      assert(Math.max(faces[i],faces[i+1],faces[i+2])*3<vertices.length);
      assert(faces[i+3]<Object.keys(materials).length);
    }
    if(!rider)close(Math.max(...heights),bodywork(type).roof,.2);
    if(type==='bike'||type==='walk'){
      assert.notEqual(mesh,traveller({...a,distance:11.35}));
      assert.equal(traveller({...a,speed:0}),traveller({...a,speed:0,distance:16}));
    }
  }
});

test('Éclairage · les carreaux de chaque grande baie partagent leur circuit sans filtrage',async()=>{
  const path=new URL('../docs/lumiere/circuits.webp',import.meta.url);
  const {data,info}=await sharp(readFileSync(path)).raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,sensor.width);assert.equal(info.height,sensor.height);
  assert.equal(info.channels,3);
  const homes=new Set(),city=new Set();
  for(let i=0;i<data.length;i+=3){
    homes.add(data[i]+256*data[i+1]);
    city.add(data[i+2]);
  }
  assert(homes.size>600&&Math.max(...homes)<1024);
  assert(city.size>105&&Math.max(...city)<256);
  for(const [id,x,y,right,bottom] of bays){
    for(let v=y;v<bottom;v+=9)for(let u=x;u<right;u+=9){
      const i=3*(v*sensor.width+u);
      assert.equal(data[i]+256*data[i+1],id);
    }
  }
});

test('Éclairage · les bureaux, la terrasse, les logements et les monuments ont des horaires distincts',()=>{
  const read=hour=>circuits({...evening,...sun(Date.UTC(2026,8,14,0,Math.round((hour-2)*60)))});
  const dusk=read(20.5),ten=read(22),late=read(2),morning=read(7);
  const count=p=>p.homes.filter(i=>i>.02).length;
  assert(count(dusk)>count(ten)&&count(ten)>count(late));
  assert(count(morning)>count(late));
  assert(dusk.homes[1]>0&&ten.homes[1]===0&&ten.homes[4]>0);
  assert(late.city[0]===1&&late.city[1]<.1&&late.city[3]>.3&&late.city[3]<.6);
  assert(late.city.slice(6).some(l=>l>0)&&late.city.slice(6).some(l=>l===0));
  const before=circuits({...evening,...sun(Date.UTC(2026,11,31,22,59,59,999))});
  const after=circuits({...evening,...sun(Date.UTC(2026,11,31,23))});
  for(const key of ['homes','city'])before[key].forEach((value,i)=>close(value,after[key][i],.0001));
  assert(sources(exposure(illumination(evening,0))).includes('circuits'));
  assert(!sources(exposure(illumination({...dry,altitude:40},0))).includes('circuits'));
});
