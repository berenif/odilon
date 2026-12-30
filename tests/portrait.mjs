// Le même modèle et la même matière que sur le balcon, avec un cadrage
// orthographique serré pour contrôler les paupières et la ligne du bec.
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {blinkSweep,pulse} from '../docs/odilon-attitude.js';
const [step='current',...flags]=process.argv.slice(2);
assert.match(step,/^[a-zA-Z0-9_-]+$/);
const root=new URL('../docs/',import.meta.url),out=new URL('../dist/portrait/'+step+'/',import.meta.url);
await mkdir(out,{recursive:true});
const source=process.env.ODILON_SOURCE?new URL(process.env.ODILON_SOURCE,import.meta.url):root;
const files=new Set(['odilon-feathers.js','odilon-model.js','odilon-render.js']);
const browser=await chromium.launch();
try{
 const p=await browser.newPage();
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const url='https://balcon.test/';
 await p.route('**/*',async r=>{
   if(!r.request().url().startsWith(url))return r.abort();
   const path=r.request().url().slice(url.length)||'index.html';
   if(path==='presence.js')return r.fulfill({contentType:'text/javascript',body:'// test'});
   const file=new URL(path,files.has(path)?source:root);
   if(path==='odilon-render.js')return r.fulfill({contentType:'text/javascript',body:await readFile(file,'utf8')+'\nexport {coat};'});
   return r.fulfill({path:fileURLToPath(file)});
 });
 await p.goto(url);
 await p.evaluate(async compact=>{
   const {WebGLRenderer,Scene,OrthographicCamera,Color}=await import('./vendor/three.module.min.js');
   const {createCrow}=await import('./odilon-model.js');
   const {coat,featherLight}=await import('./odilon-render.js');
   const {featherAtlas}=await import('./odilon-feathers.js');
   const {balconyImages}=await import('./odilon-scene.js');
   const material=coat(featherAtlas(await balconyImages()));
   const bird=createCrow(material,{compact}),scene=new Scene();
   scene.add(bird.root);scene.background=new Color(0xb9c0bc);
   const renderer=new WebGLRenderer({antialias:true}),camera=new OrthographicCamera(-94,94,58.75,-58.75,.1,1400);
   renderer.setSize(1280,800,false);
   const c=document.createElement('canvas'),ctx=c.getContext('2d');
   c.width=640;c.height=400;
   const rest={lean:0,crouch:0,wing:0,flap:0,look:0,nod:0,roll:0,hop:0,step:0,stride:0,
     eyes:1,open:0,crest:0,gaze:0,aim:0,squint:0,tail:0,turn:0,wetness:0};
   window.draw=(pose,clip=false)=>{
     bird.pose({...rest,...pose});
     const ray=[.836,.385,-.391],water=pose.wetness??0;
     const lighting={direct:.56,sky:1.04,amber:.04,wet:water,night:0,water,ray,sun:featherLight(ray,.17)};
     for(const [name,value] of Object.entries(lighting))material.uniforms[name].value=value;
     const head=bird.head();
     camera.position.set(head.x+23*(1-Math.abs(pose.look??0)*.59),head.y-19,700);
     renderer.render(scene,camera);
     ctx.drawImage(renderer.domElement,0,0,640,400);
     return clip?c.toDataURL('image/webp',.94):c.toDataURL();
   };
 },flags.includes('--compact'));
 const parts=[];
 for(const [name,pose] of Object.entries({side:{},turn:{look:.71,nod:.085},front:{look:1.55},call:{open:.34,nod:-.165},
   blink:{membrane:.57},rest:{eyes:.45},wet:{wetness:.93},away:{look:-.48}})){
   const data=await p.evaluate(a=>window.draw(a),pose);
   const input=Buffer.from(data.split(',')[1],'base64');
   await writeFile(new URL(name+'.png',out),input);
   parts.push({input:await sharp(input).resize(432).png().toBuffer(),top:Math.floor(parts.length/2)*272,left:parts.length%2*434});
 }
 await writeFile(new URL('portrait.png',out),await sharp({create:{width:866,height:1086,channels:3,background:'#edeae4'}}).composite(parts).png().toBuffer());
 if(flags.includes('--clips')){
   const before=!!process.env.ODILON_SOURCE;
   const takes={
     gaze:t=>{
       const look=pulse(t,.405,.64,1.08,1.37),gaze=pulse(t,.31,.38,1.02,1.32);
       const dt=t-.392,membrane=before?pulse(dt,0,.045,.072,.143):blinkSweep(dt);
       return {look:look*.77,nod:.086*look,roll:.077*look,gaze:.53*gaze,aim:-.36*gaze,
         membrane,eyes:1-(before?.12*membrane:0)};
     },
     call:t=>{
       const voice=pulse(t,.35,.552,.699,.92);
       return {open:.335*voice,nod:-.17*pulse(t,.24,.46,.58,.966)+.14*pulse(t,.61,.867,.955,1.32),
         look:.05,crest:.078*voice};
     },
     rest:t=>({eyes:1-pulse(t,.38,.76,.966,1.38),look:.24,nod:.2*pulse(t,.3,.94,1.05,1.54)}),
     front:t=>({look:.22+1.35*pulse(t,.16,.68,1,1.52),roll:-.085*pulse(t,.51,.89,.93,1.34),wetness:.71})
   };
   for(const [name,pose] of Object.entries(takes)){
     const frames=[];
     for(let i=0;i<96;i++)frames.push(await p.evaluate(a=>window.draw(a,true),pose(i/60)));
     await writeFile(new URL(name+'.json',out),JSON.stringify(frames));
   }
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
