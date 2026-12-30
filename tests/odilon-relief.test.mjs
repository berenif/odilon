import test from 'node:test';
import assert from 'node:assert/strict';
import {relief,rgba} from '../docs/odilon-relief.js';
import {Volume} from '../docs/odilon-volumes.js';
import {streetBox} from '../docs/odilon-voie.js';

test('Relief · la même façade occulte la moitié du feu aux deux grossissements',()=>{
  const {x,y,w,h}=streetBox;
  const map=new Uint8ClampedArray(4*w*h);
  for(let i=0;i<w*h;i++)map[4*i]=i%w<w/2?80:120;
  const previous=globalThis.OffscreenCanvas;
  try{
    globalThis.OffscreenCanvas=class {
      getContext(){
        return {createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})};
      }
    };
    for(const sample of [2,4]){
      const buffer=sample===2?relief():relief(4);
      assert.equal(buffer.paper.width,w*sample);
      assert.equal(buffer.paper.height,h*sample);
      buffer.develop(map);
      const visible=(dx,depth=300)=>buffer.coverage({x:x+w/2+dx,y:y+h/2,depth},.4);
      assert.equal(visible(-1),0);
      assert.equal(visible(1),1);
      assert(Math.abs(visible(0)-.5)<1e-6);
      assert.equal(visible(0,200),1);
      assert.equal(visible(0,500),0);
    }
  }finally{
    if(previous)globalThis.OffscreenCanvas=previous;
    else delete globalThis.OffscreenCanvas;
  }
});

test('Relief · la loupe adoucit les contours sans traverser un obstacle ou salir le fond',()=>{
  const {w,h}=streetBox,previous=globalThis.OffscreenCanvas;
  const map=new Uint8ClampedArray(4*w*h);
  let pixels;
  try{
    globalThis.OffscreenCanvas=class{
      getContext(){
        return {createImageData:(w,h)=>({data:pixels=new Uint8ClampedArray(4*w*h)})};
      }
    };
    const b=relief(4),g=new Volume(true);
    g.panel(0,[-.11,0,0],[.16,0,1.3],[.03,0,1.41]);
    const mesh=g.finish(),acteur={u:8,v:322,z:35,angle:0};
    const draw=()=>b.draw(mesh,acteur,1,()=>rgba(128,75,31));
    map.fill(120);b.develop(map);draw();
    let bords=0,centre=0;
    for(let i=0;i<pixels.length;i+=4){
      if(!pixels[i+3])continue;
      assert.deepEqual([...pixels.subarray(i,i+3)],[128,75,31]);
      if(pixels[i+3]<255)bords++;
      else centre++;
    }
    assert(centre>100&&bords>30);
    map.fill(70);b.develop(map);draw();
    assert(pixels.every(x=>x===0));
  }finally{
    if(previous)globalThis.OffscreenCanvas=previous;
    else delete globalThis.OffscreenCanvas;
  }
});
