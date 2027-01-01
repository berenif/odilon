// Replays a production bookmark frame by frame. The simulated time advances
// at the movie's presentation rate even on a software WebGL device.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {film} from './film.mjs';
import {chromium} from 'playwright';
import {bookmark} from '../docs/le-quartier/app/takes.js';
import calendar from '../docs/le-quartier/assets/calendar.json' with {type:'json'};

const [run,...names]=process.argv.slice(2);
assert(run&&names.length,'node scripts/raccords.mjs original crossing queue family cafe');
const dir='dist/raccords/'+run;
await mkdir(dir,{recursive:true});
const fps=+(process.env.FPS||20), width=+(process.env.WIDTH||1280), height=width*9/16;
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const server=spawn(process.execPath,['le-quartier/scripts/serve.mjs','docs'],{
  env:{...process.env,PORT:'0',HOST:'127.0.0.1'},windowsHide:true,stdio:['ignore','pipe','inherit']
});
const errors=[];
try {
  const [addr]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
  const url=String(addr).split(' ')[0].replace('localhost','127.0.0.1');
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://api.open-meteo.com/**',r=>r.abort());
  if(process.env.SNAPSHOT)await page.route(url+'**',route=>{
    const file=process.env.SNAPSHOT+'/docs/'+new URL(route.request().url()).pathname.slice(1);
    return /\.js$/.test(file)&&existsSync(file)?route.fulfill({path:file}):route.continue();
  });
  await page.goto(url+'le-quartier/?review&take=crossing&quality=high&still');
  await page.waitForFunction(()=>window.quartier||document.body.dataset.ready==='error');
  for(const name of names){
    const [key,offset=0,length]=name.split('/');
    const shots={
      terrasse:['17T10:34:38',17,'cafe'],
      pass:['17T13:53:47',16,[.771,.363,2.06]],
      window:['18T19:02:56',18,[.733,.397,2.18]],
      wide:['18T19:02:56',18,[.697,.546,1.13]],
      solo:['17T10:40:36',15,'crossing'],
      open:['17T10:30:57',15,'crossing'],
      west:['17T12:02:18',15,[.798,.555,1.55]],
      coast:['17T08:49:36',20,'crossing']
    };
    const [date,duration,crop]=shots[key]||[];
    const scene=bookmark(key)??(date?{key,mode:'clear',ms:Date.parse('2026-06-'+date+'Z'),
      focus:typeof crop==='string'?bookmark(crop).focus:crop,duration}:null);
    assert.ok(scene,key);
    const {mode,focus}=scene, start=scene.ms+1000*Number(offset);
    const frames=Math.round((length||scene.duration)*fps);
    const meta={key,start,utc:new Date(start).toISOString(),mode,focus,seed:calendar.seed,frames,fps,width,height,
      chromium:browser.version(),quality:'high',observations:[]};
    const path=dir+'/'+key;
    await film(path,meta,async(i,ms)=>{
      const {png,info}=await page.evaluate(opts=>window.quartier.capture(opts),
        {ms,mode,focus:i?null:focus,full:!i,reset:!i,save:true,reduced:false});
      assert.equal(info.ms,ms);
      assert.equal(info.tileErrors,0);
      assert.deepEqual(info.resolution,[width,height]);
      assert.deepEqual(errors,[]);
      if(!(i%fps)||i===frames-1)meta.observations.push({ms,rect:info.rect,active:info.active});
      return Buffer.from(png,'base64');
    });
  }
}finally{
  await browser.close();
  server.kill();
}
