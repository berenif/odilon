// Huit observations sans entrée, à vitesse réelle. Seule la date civile
// est décalée. Les planches de contrôle restent dans le dossier indiqué.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createWorld,worldKey} from '../docs/odilon-world.js';
const directory=resolve(process.argv[2]||'dist/prises');
await mkdir(directory,{recursive:true});
const docs=new URL('../docs/',import.meta.url),base='https://balcon.test/';
const views=[['desktop',1600,900,1],['phone',390,844,2]];
const times=[['jour',9,5],['pluie',15,5],['soir',21,5],['nuit',23,0]];
const browser=await chromium.launch({args:process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:[]});
async function watch([view,width,height,deviceScaleFactor],[sky,h,m]){
  const id=view+'-'+sky;
  const stamp=+new Date(2026,4,22,h,m),initial=sky==='nuit'?createWorld(stamp):null;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor,locale:'fr-FR'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',r=>{
    const url=r.request().url();
    if(!url.startsWith(base))return r.abort();
    return r.fulfill({path:fileURLToPath(new URL(url.slice(base.length)||'index.html',docs))});
  });
  await page.addInitScript(({stamp,initial,key})=>{
    const start=performance.now();
    Date.now=()=>stamp+Math.floor(performance.now()-start);
    if(initial)localStorage.setItem(key,JSON.stringify(initial));
  },{stamp,initial,key:worldKey});
  await page.goto(base);
  await page.waitForFunction(()=>window.__lhPresence?.state.ready);
  const started=Date.now();
  const data=await page.evaluate(async()=>{
    const canvas=document.querySelector('#presence');
    const horizontal=innerWidth>innerHeight;
    const w=horizontal?352:132,h=horizontal?198:286,cols=horizontal?4:8;
    const strips=document.createElement('canvas');
    strips.width=w*cols;strips.height=h*24/cols;
    const c=strips.getContext('2d');
    const frames=[],log=[],trips=[];
    let next=0,current='',changed=false,sample=0;
    for(;;){
      const time=await new Promise(r=>requestAnimationFrame(r));
      frames.push(time);
      if(time<next)continue;
      next=time+200;
      const s=window.__lhPresence.state;
      if(s.failed||s.reading||s.paused||s.away||s.audio!=='silencieux')throw new Error('Prise interrompue');
      const k=[s.site,s.intention,s.action,s.carry].join('/');
      if(k!==current){
        current=k;trips.push([+s.t.toFixed(2),k]);
      }
      if(s.t>=2+sample*5&&sample<24){
        c.drawImage(canvas,w*(sample%cols),h*Math.floor(sample/cols),w,h);
        sample++;
        log.push([s.t,s.site,s.intention,s.description,s.weather.rain,s.weather.sky,s.head]);
      }
      if(s.t>=120){
        const gaps=frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b);
        return {strip:strips.toDataURL(),t:s.t,log,trips,finished:s.finished,contacts:s.contacts,
          renderer:s.renderer,fps:(frames.length-1)*1000/(time-frames[0]),p95:gaps[Math.floor(gaps.length*.95)]};
      }
    }
  });
  data.elapsed=(Date.now()-started)/1000;
  await writeFile(resolve(directory,id+'.png'),Buffer.from(data.strip.split(',')[1],'base64'));
  delete data.strip;
  await writeFile(resolve(directory,id+'.json'),JSON.stringify(data,null,2));
  console.log(id,data.renderer,data.t.toFixed(2)+'s',data.elapsed+'s',data.fps.toFixed(1)+' fps',data.finished.map(a=>a.kind).join(', '));
  assert.equal(data.log.length,24);
  assert.deepEqual(errors,[]);
  await page.close();
}
try{
  if(process.argv.includes('--parallel'))await Promise.all(views.flatMap(view=>times.map(time=>watch(view,time))));
  else for(const view of views)await Promise.all(times.map(time=>watch(view,time)));
}finally{await browser.close()}
