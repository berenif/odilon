// Étude des appuis avec le modèle, les mouvements et la lumière du balcon.
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const [step='current',...flags]=process.argv.slice(2);
assert.match(step,/^[a-zA-Z0-9_-]+$/);
const root=new URL('../docs/',import.meta.url),out=new URL('../dist/feet/'+step+'/',import.meta.url);
await mkdir(out,{recursive:true});
const source=process.env.ODILON_SOURCE?new URL(process.env.ODILON_SOURCE,import.meta.url):root;
const files=new Set(['odilon-feathers.js','odilon-model.js','odilon-render.js','odilon-life.js','odilon-stride.js','odilon-launch.js']);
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
   const {WebGLRenderer,Scene,OrthographicCamera,Vector3}=await import('./vendor/three.module.min.js');
   const {createCrow}=await import('./odilon-model.js');
   const {coat,featherLight}=await import('./odilon-render.js');
   const {featherAtlas}=await import('./odilon-feathers.js');
   const {balconyImages}=await import('./odilon-scene.js');
   const material=coat(featherAtlas(await balconyImages()));
   const bird=createCrow(material,{compact}),scene=new Scene();
   scene.add(bird.root);
   const {Odilon}=await import('./odilon-life.js'),{createWorld}=await import('./odilon-world.js');
   const {frameOf,smooth}=await import('./odilon-stage.js');
   const {randomSource}=await import('./odilon-feathers.js');
   const renderer=new WebGLRenderer({antialias:true,alpha:true}),camera=new OrthographicCamera(-100,100,60,-60,.1,1400);
   renderer.setSize(1280,768,false);
   const c=document.createElement('canvas'),ctx=c.getContext('2d');
   c.width=640;c.height=384;
   const ground=ctx.createLinearGradient(0,0,0,c.height);
   ground.addColorStop(0,'#939f9e');ground.addColorStop(.64,'#c7c9c4');ground.addColorStop(1,'#e1dbcf');
   const feet=['doigts gauches','doigts droits'].map(n=>bird.root.getObjectByName(n));
   const point=new Vector3();
   // Sur fond neutre, projeter les sommets de chaque pied sur son propre
   // plan d'appui, avec la même caméra que celle de la vue rapprochée.
   const shade=document.createElement('canvas'),sctx=shade.getContext('2d');
   shade.width=c.width;shade.height=c.height;
   function shadow(q,edgeY){
     ctx.fillStyle=ground;ctx.fillRect(0,0,c.width,c.height);
     sctx.clearRect(0,0,c.width,c.height);
     for(const [i,foot] of feet.entries()){
       const floor=q.a.feet?.[i]?.floor??(q.air?edgeY:q.toes[i].y);
       const level=(q.feet.y-floor)/q.s;
       const pos=foot.geometry.attributes.position;
       for(let j=0;j<pos.count;j+=3){
         point.fromBufferAttribute(pos,j).applyMatrix4(foot.matrixWorld);
         const h=Math.max(0,point.y-level);
         if(h>26)continue;
         point.x-=h*.29;point.y=level;
         point.project(camera);
         sctx.fillStyle='rgba(36,31,33,'+(.34/(1+h*h*.23))+')';
         sctx.beginPath();
         sctx.ellipse(320+320*point.x,192-192*point.y,5+h*.35,2.4+h*.27,0,0,2*Math.PI);
         sctx.fill();
       }
     }
     ctx.save();
     ctx.globalAlpha=.6;ctx.filter='blur(3px)';ctx.drawImage(shade,0,0);
     ctx.globalAlpha=.29;ctx.filter='blur(11px)';ctx.drawImage(shade,0,0);ctx.restore();
   }
   const ray=[.824,.517,.232];
   const lighting={direct:.56,sky:1.04,amber:.04,wet:0,night:0,water:0,ray,sun:featherLight(ray,.17)};
   for(const [name,value] of Object.entries(lighting))material.uniforms[name].value=value;
   const stamp=Date.UTC(2026,5,21,10,25);
   window.take=name=>{
     const land=name==='land',walk=name==='walk',edge=name==='perch'||land;
     const w=createWorld(stamp),f=frameOf(1600,900);
     w.mode=land?'absent':'balcon';
     w.bird={site:edge?'fer':'pierre',x:walk?-.32:0,z:0,face:1};
     const life=new Odilon(w,f,{now:()=>stamp,observe:false,random:randomSource(71129)});
     life.check=life.delay=life.streetAt=Infinity;
     if(land){
       life.startTrip('retour',{approach:'glide',sign:1,site:'fer',drift:.12});
       life.update(life.trip.touchdown-.3);
     }else if(walk){
       life.task={kind:'pas',alt:2};
       life.sequence=[{go:{x:.27,z:0},pose:{},face:1}];
       life.advance();
     }else{
       life.task={kind:'guet',alt:1};life.sequence=[{time:4,pose:{}}];life.advance();
     }
     const edgeY=f.at(life.trip?.bird??w.bird).y;
     let last=0;
     window.draw=(i,clip)=>{
       if(i!==last)life.update((i-last)/60);
       last=i;
       const q=life.sample(bird),a=q.a;
       const angle=name==='perch'?1.55*smooth(0,77,i)-a.turn:land?.55-a.turn:name==='flat'?.73-a.turn:0;
       const y=land?32+Math.max(0,bird.feet()[0].y-6):32;
       const tilt=name==='perch'?.235:land?.13:.075;
       camera.position.set(6+700*Math.sin(angle),y+700*tilt,700*Math.cos(angle));
       camera.lookAt(6,y,0);
       renderer.render(scene,camera);
       shadow(q,edgeY);
       ctx.drawImage(renderer.domElement,0,0,c.width,c.height);
       return {image:clip?c.toDataURL('image/webp',.94):c.toDataURL(),contact:a.contact,grip:a.grip,
         ankles:bird.feet().map(v=>v.y),turn:a.turn,lift:a.feet?.map(f=>f.lift)};
     };
   };
 },flags.includes('--compact'));
 for(const [name,times] of Object.entries({flat:[0],walk:[6,14,20,24,28,32,38,44,50],land:[1,6,9,12,15,17,18,21,31],perch:[0,14,29,39,45,54,61,72,78]})){
   const parts=[],frames=[],log=[];
   await p.evaluate(n=>window.take(n),name);
   const record=flags.includes('--clips')&&name!=='flat';
   for(let i=0;i<=(record?95:times.at(-1));i++){
     const {image,...meta}=await p.evaluate(([i,clip])=>window.draw(i,clip),[i,record&&!times.includes(i)]);
     log.push(meta);
     if(record)frames.push(image);
     if(!times.includes(i))continue;
     const input=Buffer.from(image.split(',')[1],'base64');
     await writeFile(new URL(name+i+'.png',out),input);
     parts.push({input:await sharp(input).resize(334).png().toBuffer(),top:Math.floor(parts.length/3)*203,left:parts.length%3*336});
   }
   if(parts.length>1)await writeFile(new URL(name+'.png',out),await sharp({create:{width:1006,height:607,channels:3,background:'#edeae4'}}).composite(parts).png().toBuffer());
   if(record)await writeFile(new URL(name+'.json',out),JSON.stringify(frames));
   await writeFile(new URL(name+'-pose.json',out),JSON.stringify(log));
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
