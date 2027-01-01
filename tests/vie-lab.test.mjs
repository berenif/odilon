import test from 'node:test';
import assert from 'node:assert/strict';
import {bakerySweep,sampleStreet,compareStreet} from '../atelier/vie/lab/index.js';
import {runReview} from '../atelier/vie/lab/review.js';
import {programme} from '../docs/odilon-routines.js';

const at=Date.UTC(2026,4,22,6,7,30)/1000,since=Date.UTC(2026,3,28,12)/1000;
const morning={seed:71129,at,since,durationS:60};
const row={id:'a',at:at-5*3600,durationS:60,crossings:0,medianSpeedMps:null,
  kind:'manual',confirmed:true,split:'calibration'};

test('Laboratoire · les deux calendriers retrouvent le résultat des cent graines',()=>{
  const normal=bakerySweep(),later=bakerySweep({profile:{soleneDelaySeconds:300}});
  assert.deepEqual(normal.levels,[0,0,1,5,94]);
  assert.deepEqual(later.levels,[0,8,26,44,22]);
  assert.equal(normal.medianOverlapDays,15);
  assert.equal(later.medianOverlapDays,7);
  for(const sample of [normal,later]){
    const seed=71129,{profile,at}=sample;
    const {levels}=bakerySweep({profile,runs:1,seed,since});
    const book=programme(seed,at,since,undefined,profile);
    assert.equal(levels[book.people.emile.ties.solene],1);
  }
});

test('Laboratoire · une ligne, deux sens, une mesure par trajet, preuve par les poses',()=>{
  const frames=[];
  const result=sampleStreet({...morning,durationS:15.25,onFrame:frame=>{
    const positions=new Map(frame.actors.filter(a=>a.type==='walk'&&a.side===-1&&!a.across)
      .map(a=>[a.id,a.x]));
    frames.push({time:frame.time,positions});
  }});
  assert.equal(frames[0].time,at);
  assert.equal(frames.at(-1).time,at+15.25);
  assert.equal(frames.length,32);
  assert.equal(result.crossings,3);
  assert.deepEqual(result.passages.map(p=>p.direction),[1,1,-1]);
  assert.equal(new Set(result.passages.map(p=>p.id)).size,result.crossings);
  for(const p of result.passages){
    const i=frames.findIndex(f=>f.time>=p.at),a=frames[i-1],b=frames[i];
    const x0=a.positions.get(p.id),x1=b.positions.get(p.id);
    assert(Math.min(x0,x1)<=334&&Math.max(x0,x1)>=334);
    assert.equal(p.speedMps,Math.abs(x1-x0)/(b.time-a.time));
    assert(Math.abs(x0+p.direction*p.speedMps*(p.at-a.time)-334)<1e-5);
  }
  assert.equal(result.medianSpeedMps,result.passages.map(p=>p.speedMps).sort((a,b)=>a-b)[1]);
  const silent=sampleStreet({...morning,durationS:15.25,profile:{flowScale:0}});
  assert.equal(silent.crossings,0);
  assert.equal(silent.medianSpeedMps,null);
});

test('Laboratoire · débit par minute et bande symétrique sans confondre absence et arrêt',()=>{
  const observation={at,durationS:30,crossings:4,medianSpeedMps:1.5};
  const samples=Array.from({length:10},(_,i)=>({...observation,seed:i+1,crossings:i,
    medianSpeedMps:i>7?1.5:null}));
  const a=compareStreet(observation,[...samples,samples[2]]);
  assert.deepEqual(a.metrics,[
    {key:'crossingsPerMinute',observed:8,n:10,low:2,median:9,high:16,status:'inside'},
    {key:'medianSpeedMps',observed:1.5,n:2,low:1.5,median:1.5,high:1.5,status:'insufficient'}
  ]);
  assert.equal(a.status,'insufficient');
  assert.equal(compareStreet({...observation,crossings:12},samples).status,'review');
  assert.equal(compareStreet({...observation,medianSpeedMps:null},samples).status,'inside');
  assert.equal(compareStreet(observation,[]).status,'insufficient');
  assert.throws(()=>compareStreet(observation,[{...samples[0],at:at+1}]),/window/);
  assert.throws(()=>compareStreet(observation,[samples[0],{...samples[1],profile:{gateM:400}}]),/settings/);
});

test('Laboratoire · ajuster sur la seule observation confirmée, rejouer les autres séparément',()=>{
  const other=[
    {...row,id:'b',kind:'synthetic',crossings:100},
    {...row,id:'c',split:'holdout',crossings:100},
    {...row,id:'d',confirmed:false,crossings:100}
  ];
  assert.throws(()=>runReview({observations:other,fit:true}),/calibration/);
  const progress=[];
  const r=runReview({observations:[row,...other],runs:3,fit:true},e=>progress.push(e));
  assert.deepEqual(r.fit.ids,['a']);
  assert.equal(r.fit.baselineScore,1);
  assert.equal(r.fit.score,0);
  assert.equal(r.profile.flowScale,.5);
  assert.equal(r.profile.speedScale,1);
  assert.deepEqual(r.results.map(item=>item.status),['inside','review','review','review']);
  assert.equal(r.results[0].typicalSeed,71129);
  assert.equal(r.results[0].outlierSeed,71131);
  assert.deepEqual(progress.at(-1),{done:15,total:15});
  const match=runReview({observations:[{...row,crossings:1}],runs:3,fit:true});
  assert.equal(match.profile.flowScale,1);
  assert.equal(match.fit.score,match.fit.baselineScore);
});

test('Laboratoire · refuser les paramètres impossibles avant simulation',()=>{
  for(const durationS of [NaN,0,-1,181])assert.throws(()=>sampleStreet({...morning,durationS}),/durationS/);
  assert.throws(()=>sampleStreet({...morning,at:at*1000}),/at/);
  assert.throws(()=>sampleStreet({...morning,since:at+1}),/since/);
  assert.throws(()=>bakerySweep({runs:5001}),/runs/);
  assert.throws(()=>bakerySweep({seed:0}),/seed/);
  assert.throws(()=>runReview({observations:[row],runs:0}),/runs/);
});
