import test from 'node:test';
import assert from 'node:assert/strict';
import {transfer} from '../docs/odilon-fil.js';
import {modules} from '../scripts/modules.mjs';

test('Les workers du balcon et des ateliers chargent leurs dépendances sans table d’imports',async()=>{
  for(const [base,main] of [['../docs/','presence.js'],['../','atelier/lumiere/atelier.js']]){
    const {imports}=modules(new URL(base,import.meta.url),main);
    for(const name of ['odilon-rue.js','odilon-air.js']){
      const key=Object.keys(imports).find(path=>path.endsWith('/'+name));
      const source=Buffer.from(imports[key].split(',')[1],'base64').toString();
      const worker=source.match(/parallel\("(data:text\/javascript;base64,[^"]+)"/)?.[1];
      assert.ok(worker,key);
      await import(worker);
    }
  }
});

test('Les calques d’un passage arrivent ensemble ou repassent au rendu local',async t=>{
  const sent=[],closed=[];
  for(const name of ['self','createImageBitmap']){
    const saved=Object.getOwnPropertyDescriptor(globalThis,name);
    t.after(()=>{
      if(saved)Object.defineProperty(globalThis,name,saved);
      else delete globalThis[name];
    });
  }
  globalThis.self={postMessage:(frame,images)=>sent.push({frame,images})};
  globalThis.createImageBitmap=async c=>c.snapshot();
  const image=id=>({id,close:()=>closed.push(id)});
  const a=image(1),b=image(2),later=Promise.withResolvers();
  const job=transfer({time:1},{road:{snapshot:()=>a},water:{snapshot:()=>later.promise},linen:null});
  await Promise.resolve();
  assert.equal(sent.length,0);
  later.resolve(b);
  await job;
  assert.deepEqual(sent[0].frame,{status:{time:1},road:a,water:b});
  assert.deepEqual(new Set(sent[0].images),new Set([a,b]));

  const c=image(3);
  await transfer({time:2},{road:{transferToImageBitmap:()=>c}});
  assert.equal(sent[1].frame.road,c);
  assert.deepEqual(closed,[]);

  const d=image(4);
  await transfer({time:3},{road:{snapshot:()=>d},water:{}});
  assert.deepEqual(sent[2].frame,{failed:true});
  assert.deepEqual(closed,[4]);
});
