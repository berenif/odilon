// Comparer la même posture avec le ciel, le vent et l'eau du vrai moteur.
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {bulletinAt,shower} from './bulletins.mjs';
const [step='current',...flags]=process.argv.slice(2);
const original=process.env.ODILON_SOURCE;
const root=new URL('../docs/',import.meta.url),study=new URL('../dist/plumage/',import.meta.url);
assert.match(step,/^[a-zA-Z0-9_-]+$/);
const out=new URL(step+'/',study);
if(step==='compare'){
  const clips=[],parts=[];
  for(const name of ['cloud','sun','rain','after','dusk','night']){
    const pair=[];
    for(const version of ['before','final']){
      const base=new URL(version+'/',study);
      const frames=JSON.parse(await readFile(new URL(name+'.json',base),'utf8'));
      assert.equal(frames.length,64);
      assert(frames.every(frame=>/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/=]+$/.test(frame)));
      pair.push(frames);
      if(name==='sun'||name==='rain'){
        const input=await readFile(new URL(name+'.png',base));
        parts.push({input,top:name==='sun'?0:310,left:version==='before'?0:510});
      }
    }
    clips.push(pair);
  }
  const page=await readFile(new URL('plumage-light.html',import.meta.url),'utf8');
  await writeFile(new URL('Odilon-light.html',study),page.replace('/*CLIPS*/null',()=>JSON.stringify(clips)));
  await writeFile(new URL('Odilon.png',study),await sharp({create:{width:1016,height:616,channels:3,background:'#edeae4'}}).composite(parts).png().toBuffer());
  process.exit(0);
}
await mkdir(out,{recursive:true});
const source=original?new URL(original,import.meta.url):root;
const files=new Set(['odilon-feathers.js','odilon-model.js','odilon-render.js','odilon-scene.js','odilon-fenetre.js']);
const b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1600,height:900},timezoneId:'Europe/Paris'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));const url='https://balcon.test/';
 await p.route('**/*',r=>{
   if(!r.request().url().startsWith(url))return r.abort();
   const path=r.request().url().slice(url.length)||'index.html';
   if(path==='presence.js')return r.fulfill({contentType:'text/javascript',body:'// test'});
   return r.fulfill({path:fileURLToPath(new URL(path,files.has(path)?source:root))});
 });
 if(flags.includes('--canvas'))await p.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:get.call(this,t,...a)};
 });
 await p.goto(url);
 await p.evaluate(async()=>{
  const {Balcony,balconyImages}=await import('./odilon-scene.js'),{parisView}=await import('./odilon-lumiere.js');
  const {illumination}=await import('./odilon-paris.js'),{Weather,readWeather}=await import('./odilon-meteo.js');
  const {Odilon}=await import('./odilon-life.js'),{createWorld}=await import('./odilon-world.js');
  const {randomSource}=await import('./odilon-feathers.js'),{frameOf}=await import('./odilon-stage.js');
  const canvas=document.querySelector('#presence'),f=frameOf(1600,900);
  const [art,paris]=await Promise.all([balconyImages(),parisView()]);
  const scene=new Balcony(canvas,art,()=>{},paris);scene.resize(f);
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  c.width=506;c.height=306;
  window.prepare=async ({stamp,report,water})=>{
    const station=new Weather(stamp);station.report=readWeather(report,stamp);
    station.water={at:stamp,stone:water,metal:water,road:water};
    const world=createWorld(stamp);world.mode='balcon';world.seed=712;
    world.bird={site:'pierre',x:0,z:0,face:1};world.feathers={wet:water,water,at:stamp};
    const life=new Odilon(world,f,{now:()=>stamp,station,observe:false,random:randomSource(71129)});
    life.check=life.delay=life.streetAt=Infinity;
    life.task={kind:'guet',alt:1};
    life.sequence=[{time:.41,pose:{}},{time:.94,fixation:true,pace:.14,pose:{look:.63,roll:.14,nod:.16}},
      {time:1.55,fixation:true,pace:.15,pose:{look:-.22,roll:-.06,nod:-.13}}];
    life.advance();
    await paris.request(f,illumination(life.weather,life.t),{instant:true,t:life.t});
    window.snap=(n,lossless)=>{
      if(n)life.update(1/24);
      scene.draw(life,{managed:true});
      ctx.drawImage(canvas,583,594,506,306,0,0,c.width,c.height);
      const {sky,sunlit,bounce,clouds,night}=scene.foreground;
      return {data:c.toDataURL(lossless?'image/png':'image/webp',.94),light:{sky,sunlit,bounce,clouds,night,wet:life.wetness}};
    };
  };
 });
 const cloud={weather_code:3,cloud_cover:100,cloud_cover_low:98,direct_normal_irradiance_instant:0,diffuse_radiation_instant:174};
 const scenarios=[['cloud',10,cloud,0],['sun',6,{cloud_cover:3,cloud_cover_low:0},0],
  ['rain',10,shower,.91],['after',6,{cloud_cover:3,cloud_cover_low:0},.69],
  ['dusk',18,{cloud_cover:3,cloud_cover_low:0},0],['night',22,{direct_normal_irradiance_instant:0,diffuse_radiation_instant:0},0]];
 const parts=[],lighting={};
 for(const [name,h,values,water] of scenarios){
  const stamp=Date.UTC(2026,5,21,h,25);
  await p.evaluate(args=>window.prepare(args),{stamp,report:bulletinAt(stamp,values),water});
    const frames=[],record=flags.includes('--clips');
  for(let i=0;i<(record?64:1);i++){
    const {data,light}=await p.evaluate(i=>window.snap(i,!i),i);
    if(!i){
      const input=Buffer.from(data.split(',')[1],'base64');
      if(flags.includes('--check')){
        // Médianes locales dans le même cadrage, sans utiliser le ciel
        // ni les points très lumineux comme mesure d'exposition.
        const raw=await sharp(input).removeAlpha().greyscale().raw().toBuffer();
        const median=(x,y,w,h)=>{
          const sample=[];
          for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)sample.push(raw[506*j+i]);
          return sample.sort((a,b)=>a-b)[sample.length>>1];
        };
        lighting[name]={shoulder:median(255,131,34,16),head:median(300,74,25,7),
          breast:median(266,183,25,30),tail:median(90,234,16,11)};
      }
      await writeFile(new URL(name+'.png',out),input);
      parts.push({input,top:Math.floor(parts.length/2)*310,left:parts.length%2*510});
      console.log(name,Object.values(light).map(x=>x.toFixed(2)).join(' '));
    }
    if(record)frames.push(data);
  }
  if(record)await writeFile(new URL(name+'.json',out),JSON.stringify(frames));
 }
 await writeFile(new URL('light.png',out),await sharp({create:{width:1016,height:926,channels:3,background:'#edeae4'}}).composite(parts).png().toBuffer());
 if(errors.length)throw Error(errors.join('\n'));
 if(flags.includes('--check')){
   const {sun,cloud,rain,after,night}=lighting;
   assert(sun.shoulder>cloud.shoulder+5&&cloud.shoulder>night.shoulder);
   assert(sun.head>cloud.head+5&&after.head>sun.head);
   assert(rain.breast<cloud.breast&&rain.shoulder>rain.tail+5);
   assert(after.shoulder>rain.shoulder&&after.shoulder>after.tail+5);
 }
}finally{await b.close()}
