import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
// Cadre de contrôle partagé par les études de vol et de posture.
export async function renderStudy(folder,shots,prepare){
const [step='current',...flags]=process.argv.slice(2);
assert.match(step,/^[a-zA-Z0-9_-]+$/);
const root=new URL('../docs/',import.meta.url),out=new URL('../dist/'+folder+'/'+step+'/',import.meta.url);
await mkdir(out,{recursive:true});
const source=process.env.ODILON_SOURCE?new URL(process.env.ODILON_SOURCE,import.meta.url):root;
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
   const file=new URL(path,path.startsWith('odilon-')&&path.endsWith('.js')?source:root);
   if(path==='odilon-render.js')return r.fulfill({contentType:'text/javascript',body:await readFile(file,'utf8')+'\nexport {coat};'});
   return r.fulfill({path:fileURLToPath(file)});
 });
 await p.goto(url);
 await p.evaluate(async ({compact})=>{
   const {WebGLRenderer,Scene,OrthographicCamera}=await import('./vendor/three.module.min.js');
   const {createCrow}=await import('./odilon-model.js');
   const {coat,featherLight}=await import('./odilon-render.js');
   const {featherAtlas}=await import('./odilon-feathers.js');
   const {balconyImages}=await import('./odilon-scene.js');
   const material=coat(featherAtlas(await balconyImages()));
   const bird=createCrow(material,{compact}),scene=new Scene();
   scene.add(bird.root);
   const {Odilon}=await import('./odilon-life.js'),{createWorld}=await import('./odilon-world.js');
   const {frameOf}=await import('./odilon-stage.js');
   const {randomSource}=await import('./odilon-feathers.js');
   const renderer=new WebGLRenderer({antialias:true,alpha:true}),camera=new OrthographicCamera(-586,586,476,-476,.1,3100);
   renderer.setSize(1280,1040,false);
   const c=document.createElement('canvas'),ctx=c.getContext('2d');
   c.width=640;c.height=520;
   const ground=ctx.createLinearGradient(0,0,0,c.height);
   ground.addColorStop(0,'#939f9e');ground.addColorStop(.64,'#c7c9c4');ground.addColorStop(1,'#e1dbcf');
   ctx.fillStyle=ground;
   const ray=[.46,.83,.31];
   const lighting={direct:.62,sky:1.04,amber:.04,wet:0,night:0,water:0,ray,sun:featherLight(ray,.17)};
   for(const [name,value] of Object.entries(lighting))material.uniforms[name].value=value;
   const stamp=Date.UTC(2026,5,21,10,25);
   window.study={Odilon,createWorld,frameOf,randomSource,stamp,bird,camera,renderer,scene,ctx,c};
 },{compact:flags.includes('--compact')});
 await p.evaluate(prepare,{alternate:flags.includes('--alternate')});
 for(const [name,times] of Object.entries(shots)){
   if(flags.includes('--fold-only')&&name!=='fold')continue;
   const parts=[],frames=[],log=[];
   await p.evaluate(n=>window.take(n),name);
   const record=flags.includes('--clips');
   for(const i of record?Array.from({length:96},(_,i)=>i):times){
     const {image,...meta}=await p.evaluate(([i,clip])=>window.draw(i,clip),[i,record&&!times.includes(i)]);
     log.push(meta);
     if(record)frames.push(image);
     if(!times.includes(i))continue;
     const input=Buffer.from(image.split(',')[1],'base64');
     await writeFile(new URL(name+i+'.png',out),input);
     parts.push({input:await sharp(input).resize(360,293,{fit:"contain",background:"#edeae4"}).png().toBuffer(),top:Math.floor(parts.length/3)*295,left:parts.length%3*362});
   }
   if(parts.length>1)await writeFile(new URL(name+'.png',out),await sharp({create:{width:1084,height:883,channels:3,background:'#edeae4'}}).composite(parts).png().toBuffer());
   if(record)await writeFile(new URL(name+'.json',out),JSON.stringify(frames));
   await writeFile(new URL(name+'-pose.json',out),JSON.stringify(log));
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
}
