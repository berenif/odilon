// Les heures entières ont été développées à part. Les retrouver à l'identique
// avant compression, sans déduire une couleur du film encodé en H.264.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {sun} from '../docs/odilon-soleil.js';
import {publishPair} from './duo.mjs';

const root=new URL('../',import.meta.url),out=new URL('dist/controle/',root);
const read=path=>readFile(new URL(path,out));
const json=async path=>JSON.parse(await read(path+'.json'));
const {measurements,fixed,homeCircuits,browser}=await json('heures');
const {days}=await json('continuite/mesures');
const curves=[],cues=[],names=[];
let checked=0;
for(const month of [6,12]){
  const solar=sun(Date.UTC(2026,month-1,21,11));
  const start=Date.UTC(2026,month-1,21)-solar.offset*3600000;
  const minute=at=>Math.round((at-start)/60000);
  const study=days.find(day=>day.month===month);
  const half=study.dusk.summary.half.split(' ')[1].split(':').map(Number);
  const dome=half[0]*60+half[1]+Math.round(half[2]/60);
  cues.push({Sunrise:minute(solar.sunrise),Noon:minute(solar.noon),Sunset:minute(solar.sunset),Dome:dome});
  const curve=Array.from({length:1440},(_,i)=>Number(sun(start+i*60000).altitude.toFixed(2)));
  curves.push(curve);
  for(const size of ['1600x900','390x844']){
    const name='solstices/'+(month===6?'Juin':'Decembre')+'-'+size;
    const film=await json(name);
    assert.equal(film.width+'x'+film.height,size);
    assert.equal(film.browser,browser);
    assert.equal(film.homeCircuits,homeCircuits);
    assert.deepEqual(film.fixed,fixed);
    assert.equal(film.series.length,1440);
    for(const [i,frame] of film.series.entries()){
      assert.equal(Date.parse(frame.at),start+i*60000);
      assert(Math.abs(frame.hour*60-i)<1e-5);
      assert(Math.abs(frame.altitude-curve[i])<.006);
      assert(frame.rooms>=0&&frame.rooms<=homeCircuits);
      assert(frame.dome.clipped===0&&frame.dome.sd>1&&frame.roofs.sd>2);
      if(i%60)continue;
      const shot=measurements.find(m=>m.tag.startsWith('heures/')&&m.at===frame.at&&m.width===film.width);
      assert(shot,name+' '+frame.at);
      assert.equal(frame.rooms,shot.rooms);
      for(const field of ['crop','feet','position'])assert.deepEqual(film[field],shot[field]);
      const png=shot.tag+'-'+size+'.png';
      assert.equal(createHash('sha256').update(await read(png)).digest('hex'),frame.checksum,png);
      checked++;
    }
    names.push(name+'.mp4');
  }
}
assert.equal(checked,96);
console.log(checked,'heures entières identiques aux prises séparées.');
await publishPair({page:'solstices',values:{SUN_DATA:curves,EVENT_DATA:cues},names,
  local:'Compare.html',standalone:'Solstices.html'});
