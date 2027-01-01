import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync,readdirSync} from 'node:fs';
import {modules} from '../scripts/modules.mjs';
import {collect} from '../le-quartier/scripts/modules.mjs';
import {fromParis,localDay,MATCH} from '../docs/le-quartier/app/time.js';
import {Simulation} from '../docs/le-quartier/app/simulation.js';
import {outfit} from '../docs/le-quartier/app/livery.js';
import {jourLocal} from '../docs/odilon-adresses.js';
import {identite} from '../docs/odilon-vestiaire.js';
import {cle} from '../docs/shared/random.js';
import {hourlyRain,rainIntensity} from '../docs/shared/weather.js';
import {carryingHands,foldRibs,opening,umbrellaNeed} from '../docs/shared/npc/umbrella.js';
import {dailyLook} from '../docs/shared/npc/wardrobe.js';
import catalog from '../docs/le-quartier/assets/actors.json' with {type:'json'};
import scene from '../docs/le-quartier/assets/scene.json' with {type:'json'};
import calendar from '../docs/le-quartier/assets/calendar.json' with {type:'json'};

test('Both entry points and the offline builds use the shared NPC modules',async()=>{
  const docs=new URL('../docs/',import.meta.url);
  const rue=modules(docs,'presence.js').imports;
  const quartier=await collect('main.js');
  const npc=readdirSync(new URL('shared/npc/',docs)).filter(f=>f.endsWith('.js'));
  for(const path of [...npc.map(name=>'shared/npc/'+name),'shared/driving.js','shared/vehicle.js']){
    assert.ok(rue['odilon/'+path],path+' missing on Rue Laffitte');
    assert.equal(quartier.filter(m=>m.rel===path).length,1,path+' missing in Le Quartier');
  }
  for(const name of ['index.html','app/main.js','assets/scene.json','assets/actors.gz']){
    assert.ok(!existsSync(new URL('../le-quartier/'+name,docs)),'Duplicated runtime '+name);
  }
  await assert.rejects(collect('../../presence.js'),/outside app/);
});

test('Each resident keeps one outfit from home to the street and back on the same Paris day',()=>{
  const sim=new Simulation(scene,calendar);
  const day=localDay(MATCH);
  const {commuting}=sim.pavement.special(day);
  let commuters=0;
  for(const {r,trips} of sim.houses.day(day)){
    const link=commuting[r.key];
    if(!link||!trips.length)continue;
    commuters++;
    const colour=dailyLook(r.salt,day,r.home.look);
    for(const t of [...trips,link.outward,link.homeward])assert.equal(t.colour,colour);
  }
  assert.ok(commuters>0);
  assert.equal(dailyLook(72,day,0),0);
  assert.ok(new Set(Array.from({length:7},(_,i)=>dailyLook(72,day+i,2))).size>1);
  for(const date of ['2026-03-29','2026-10-25']){
    for(const fold of ['earlier','later']){
      const ms=fromParis(date,'02:30',fold);
      assert.equal(jourLocal(ms/1000),localDay(ms));
    }
  }
});

test('Le Quartier and Rue Laffitte read the same clothing swatches before lighting',()=>{
  const p=identite({person:42});
  const slot=cle(p.person,18712);
  const colors=outfit(slot,p.style);
  const rgb=rgba=>rgba.slice(0,3).reduce((n,c)=>n*256+Math.round(c*255),0);
  assert.equal(rgb(colors[8]),p.colour);
  assert.equal(rgb(colors[11]),p.dark);
});

test('Rain, free hands, doorway timing and rib length agree across the two rigs',()=>{
  const rain=rainIntensity(hourlyRain(1,900));
  assert.ok(umbrellaNeed(rain,.5,3)>.35);
  assert.equal(umbrellaNeed(rain,.5,13),0);
  assert.equal(umbrellaNeed(rainIntensity(3,1),.5),0);
  for(const cargo of ['box','crate','parcels','tray','frame'])assert.equal(carryingHands(cargo,true).handle,0);
  for(const alreadyOpen of [false,true]){
    const {parcel,handle}=carryingHands('flowers',true,alreadyOpen);
    assert.equal(parcel,-handle);
    assert.equal(handle,alreadyOpen?1:-1);
  }
  const {spine,runner}=catalog.meshes.find(m=>m.key==='canopy').rig;
  const length=([x,z],[a,b])=>Math.hypot(x-a,z-b);
  assert.equal(opening(.25).open,0);
  assert.ok(opening(.25).lift>0);
  assert.equal(opening(1).open,1);
  for(let i=0;i<=24;i++){
    const rib=foldRibs(spine,runner,opening(i/24).open);
    for(let n=1;n<spine.length;n++)
      assert.ok(Math.abs(length(spine[n-1],spine[n])-length(rib.after[n-1],rib.after[n]))<1e-8);
    assert.ok(Math.abs(length(spine[2],[0,runner])-length(rib.after[2],[0,rib.runner]))<1e-8);
  }
});
