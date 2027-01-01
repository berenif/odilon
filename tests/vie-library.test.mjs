import test from 'node:test';
import assert from 'node:assert/strict';
import {library,observation,merge,parseTime,demo} from '../atelier/vie/library.js';
import {argumentsFor} from '../scripts/vie-media.mjs';
import {runReview} from '../atelier/vie/lab/review.js';

const row={id:'a',source:'take.webm',kind:'footage',split:'calibration',at:1779413400,
  durationS:60,crossings:0,recordingId:'recording-1'};
test('Bibliothèque · une prise entière reste dans un seul groupe',()=>{
  const first=merge(demo,row);
  assert.equal(first.observations.length,1);
  assert.equal(first.observations[0].confirmed,false);
  assert.deepEqual(library(JSON.parse(JSON.stringify(first))),first);
  const second={...row,at:row.at+60,startS:60,id:'b',source:'other filename.webm'};
  assert.equal(merge(first,[second]).observations.length,2);
  assert.throws(()=>merge(first,[{...second,split:'holdout'}]),/same split/);
  assert.throws(()=>merge(first,[row]),/Duplicate/);
  assert.throws(()=>merge(first,[{...second,startS:59}]),/Overlapping/);
  assert.equal(first.observations.length,1);
  assert.equal(observation({...row,kind:'synthetic',confirmed:true}).confirmed,false);
});
test('Bibliothèque · heure non ambiguë, chiffres finis et sources valides',()=>{
  assert.equal(parseTime('2026-05-22T08:30:00+02:00'),1779431400);
  assert.throws(()=>parseTime('2026-05-22T08:30:00'));
  for(const bad of [{at:1779431400000},{durationS:181},{crossings:-1},{crossings:.25},
    {medianSpeedMps:1},{events:[{t:61,direction:-1}]},{source:''},{roi:[0,1,1,0]},{line:[0,0,0,0]}])
    assert.throws(()=>observation({...row,...bad}));
});
test('Prises · seuls les arguments de mesure prévus atteignent Python',()=>{
  const options={at:'2026-05-22T08:30:00+02:00',roi:[0,0,1,1],line:[.4,0,.4,1],source:'--test.avi',
    output:'other.json',onnx:'not-a-model.onnx',cache:'other-path'};
  const args=argumentsFor('take.avi',options,'out.json');
  assert(args.includes('--source=--test.avi'));
  for(const value of [options.output,options.onnx,options.cache])assert(!args.includes(value));
  for(const bad of [{duration:1.2},{windows:601},{metersPerPixel:NaN},{line:[1,2,0,0]}])
    assert.throws(()=>argumentsFor('take.avi',{...options,...bad},'out.json'));
});
test('Laboratoire · une correction réutilise la simulation, un changement de rue la renouvelle',()=>{
  const memo=new Map(),sample={runs:3,observations:[row]};
  runReview(sample,undefined,memo);
  assert.equal(memo.size,3);
  const r=runReview({...sample,observations:[{...row,crossings:100}]},undefined,memo);
  assert.equal(memo.size,3);
  assert.equal(r.results[0].status,'review');
  runReview({...sample,profile:{gateM:335}},undefined,memo);
  assert.equal(memo.size,6);
});
