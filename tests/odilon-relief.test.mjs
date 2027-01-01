import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {relief,rgba} from '../docs/odilon-relief.js';
import {Volume} from '../docs/odilon-volumes.js';
import {mobilier} from '../docs/odilon-mobilier.js';
import {project,section,streetBox} from '../docs/odilon-voie.js';

test('Relief · les reprises du trottoir restent derrière les potelets à chaque grossissement',async()=>{
  const {x,y,w,h}=streetBox,previous=globalThis.OffscreenCanvas;
  const file=fileURLToPath(new URL('../docs/lumiere/relief.webp',import.meta.url));
  const map=await sharp(file).extract({left:x,top:y,width:w,height:h}).ensureAlpha().raw().toBuffer();
  for(let i=1;i<map.length;i+=4)map[i]%=100;
  let pixels;
  try{
    globalThis.OffscreenCanvas=class{
      getContext(){
        return {createImageData:(w,h)=>({data:pixels=new Uint8ClampedArray(4*w*h)})};
      }
    };
    for(const sample of [2,4,6]){
      const b=relief(sample);
      b.develop(map);
      for(const v of [315.737,334.685]){
        const {east,z}=section(v),p=project(east+.317,v,z+.4);
        assert.equal(b.coverage({...p,depth:p.depth-.5},.4),1);
        assert.equal(b.coverage({...p,depth:p.depth+.5},.4),0);
      }
      for(const v of [318.2,337.1,407.1,426.1]){
        const {mesh,pose}=mobilier({kind:'works',stage:'patch',v,start:0},1);
        b.draw(mesh,pose,1,()=>rgba(99,55,33));
      }
      let painted=0;
      for(let i=0;i<pixels.length/4;i++)if(pixels[4*i+3]){
        const col=Math.floor(i%b.paper.width/sample),row=Math.floor(i/b.paper.width/sample);
        assert.notEqual(map[4*(col+row*w)+1],19);
        painted++;
      }
      assert(painted>40*sample*sample);
    }
  }finally{
    if(previous)globalThis.OffscreenCanvas=previous;
    else delete globalThis.OffscreenCanvas;
  }
});

test('Relief · la même façade occulte la moitié du feu à chaque grossissement',()=>{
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
    for(const sample of [2,4,6]){
      const buffer=sample===2?relief():relief(sample);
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
    let lit=0;
    const draw=()=>b.draw(mesh,acteur,1,()=>{lit++;return rgba(128,75,31)});
    map.fill(120);b.develop(map);draw();
    let bords=0,centre=0;
    for(let i=0;i<pixels.length;i+=4){
      if(!pixels[i+3])continue;
      assert.deepEqual([...pixels.subarray(i,i+3)],[128,75,31]);
      if(pixels[i+3]<255)bords++;
      else centre++;
    }
    assert(centre>100&&bords>30);
    assert(lit>0);
    lit=0;
    map.fill(70);b.develop(map);draw();
    assert.equal(lit,0);
    assert(pixels.every(x=>x===0));
  }finally{
    if(previous)globalThis.OffscreenCanvas=previous;
    else delete globalThis.OffscreenCanvas;
  }
});

test('Performance · seule une silhouette entièrement occultée évite le tracé',()=>{
  const {w,h}=streetBox,previous=globalThis.OffscreenCanvas;
  let pixels;
  try{
    globalThis.OffscreenCanvas=class{
      getContext(){
        return {createImageData:(w,h)=>({data:pixels=new Uint8ClampedArray(4*w*h)})};
      }
    };
    const b=relief(),g=new Volume();
    g.panel(0,[-1,0,0],[1,0,0],[1,0,2],[-1,0,2]);
    const mesh=g.finish(),actor={u:8,v:322,z:35,angle:0};
    const map=new Uint8ClampedArray(4*w*h);
    const draw=cull=>b.draw(mesh,actor,1,()=>rgba(99,55,33),cull);
    map.fill(120);
    b.develop(map);
    draw(false);
    const visible=pixels.slice();
    const columns=[];
    for(let i=3;i<pixels.length;i+=4)if(pixels[i])columns.push((i>>2)%b.paper.width);
    assert(columns.length>0);
    const edge=Math.floor((Math.min(...columns)+Math.max(...columns))/4);
    for(let i=0;i<w*h;i++)if(i%w<edge)map[4*i]=70;
    b.develop(map);draw(false);
    const partial=pixels.slice();
    assert(partial.some(Boolean)&&partial.some((v,i)=>v!==visible[i]));
    b.develop(map);draw(true);
    assert.deepEqual(pixels,partial);
    map.fill(70);b.develop(map);
    assert.equal(draw(true),false);
    assert(pixels.every(v=>v===0));
    map.fill(120);b.develop(map);draw(true);
    assert.deepEqual(pixels,visible);
  }finally{
    if(previous)globalThis.OffscreenCanvas=previous;
    else delete globalThis.OffscreenCanvas;
  }
});

test('Performance · éclairer uniquement la dernière face à profondeur égale',()=>{
  const {w,h}=streetBox,previous=globalThis.OffscreenCanvas;
  let pixels;
  try{
    globalThis.OffscreenCanvas=class{
      getContext(){
        return {createImageData:(w,h)=>({data:pixels=new Uint8ClampedArray(4*w*h)})};
      }
    };
    const b=relief(),shape=new Volume(true);
    for(const material of [1,2,3])
      shape.panel(material,[-1,0,0],[1,0,0],[0,0,2]);
    const mesh=shape.finish(),actor={u:8,v:322,z:35,angle:0};
    for(let i=1;i<mesh.vertexNormals.length;i+=3)mesh.vertexNormals[i]=-1;
    const map=new Uint8ClampedArray(4*w*h).fill(120);
    const calls=[];
    const shade=mat=>{calls.push(mat);return rgba(mat,77,66)};
    b.develop(map);
    b.draw(mesh,actor,1,shade);
    const reference=pixels.slice(),total=calls.length;
    calls.length=0;
    b.develop(map);
    b.draw(mesh,actor,1,shade,true);
    assert.deepEqual(pixels,reference);
    assert(calls.length>0&&calls.length<total);
  }finally{
    if(previous)globalThis.OffscreenCanvas=previous;
    else delete globalThis.OffscreenCanvas;
  }
});
