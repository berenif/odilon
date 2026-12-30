import test from 'node:test';
import assert from 'node:assert/strict';
import {exercise} from '../docs/controle/charge.js';
import {rushHour,rushSeed,rushStart,rushStation} from '../docs/controle/pointe.js';
import {frameOf} from '../docs/odilon-stage.js';
import {signals} from '../docs/odilon-voie.js';
import {signalAt} from '../docs/odilon-trafic.js';

test('Pointe · les vols et les feux partagent les secondes du carnet sur les deux écrans',()=>{
  const epoch=Date.UTC(2026,9,19,17,18);
  assert.equal(rushStart,epoch);
  for(const [w,h] of [[1600,900],[390,844]]){
    const advance=exercise(frameOf(w,h));
    const bulletin=advance(0).station.report;
    assert.deepEqual(bulletin,rushStation().report);
    const states=[];
    for(const seconds of [0,4.615,4.615,4.835,24.96,25,36,39,61,64,72,97,108,111,119.96]){
      const life=advance(seconds);
      assert.equal(life.now(),epoch+seconds*1000);
      assert.equal(life.w.seed,rushSeed);
      assert.equal(life.w.bond.first,epoch);
      assert.equal(life.station.report,bulletin);
      assert.equal(life.station.weight(life.now()),1);
      assert.deepEqual(life.weather,rushHour(seconds).light);
      if(seconds>4&&seconds<5)assert.equal(life.trip.kind,'depart');
      const lamps=signals.map(s=>signalAt(life.now()/1000,s)).join('/');
      if(states.at(-1)!==lamps)states.push(lamps);
    }
    assert.deepEqual(states,['vert/rouge','vert/vert','orange/vert','rouge/vert',
      'rouge/orange','rouge/rouge','vert/rouge','vert/vert','orange/vert','rouge/vert']);
  }
});
