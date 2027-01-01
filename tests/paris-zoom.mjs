// Rejouer les mêmes mouvements dans les deux gros plans, sur Pages et en local.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,readdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createWorld,worldKey} from '../docs/odilon-world.js';
import {bookmark} from '../docs/le-quartier/app/takes.js';

const live=process.argv.includes('--live');
const motion=process.argv.includes('--motion');
const out='dist/paris-zoom/'+(live?'live':'local');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const errors=[];
const frames=[];
// Même cadence pour les deux moteurs, même si la prise WebGL prend
// plus de temps que la prise sur le balcon. Pas de poses interpolées.
async function record(page,id,at,draw){
  const count=motion&&['laffitte-conversation','quartier-queue6000'].includes(id)?40:1;
  for(let i=0;i<count;i++){
    await draw(at+i*80,i);
    if(i)await page.screenshot({path:out+'/'+id+'-'+i+'.jpg',quality:96});
    else await page.screenshot({path:out+'/'+id+'.png'});
  }
  frames.push([id,at,count]);
}
async function windowOn(url){
  const page=await browser.newPage({viewport:{width:1440,height:810},serviceWorkers:'block'});
  page.setDefaultTimeout(90000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)errors.push(r.url())});
  await page.route('https://api.open-meteo.com/**',r=>r.abort());
  return page;
}
async function rue(url){
  const page=await windowOn(url);
  // À heure figée, le worker attend le prochain tic pour remettre sa
  // réponse. Pour les petits pas, utiliser la voie synchrone native
  // du même moteur, sur le site publié comme sur le serveur local.
  if(motion)await page.addInitScript(()=>{delete OffscreenCanvas.prototype.transferToImageBitmap});
  const start=Date.parse('2026-05-22T06:39:28Z');
  const world=createWorld(start);
  world.seed=71129;
  world.bond.first=Date.UTC(2026,3,28,12);
  world.settings.localWeather=true;
  await page.addInitScript(({worldKey,world})=>localStorage.setItem(worldKey,JSON.stringify(world)),{worldKey,world});
  await page.clock.setFixedTime(start);
  await page.goto(url);
  await page.waitForFunction(()=>window.__odilon?.state.ready||window.__odilon?.state.failed);
  assert.ok(await page.evaluate(()=>window.__odilon.state.ready),JSON.stringify(errors));
  await page.keyboard.press('r');
  const june=Date.parse('2026-06-17T10:42:00Z');
  for(const [scene,at] of [['voisins',start],['pas',start+500],['famille',Date.parse('2026-06-17T06:15:55.500Z')],
    ['rue',june-1000],['attente',june+37000],
    ['passage',june+56000],['conversation',june+106000],['reponse',june+109000],['depart',june+121500]]){
    await record(page,'laffitte-'+scene,at,async (time,i)=>{
      await page.clock.setFixedTime(time);
      await page.waitForFunction(at=>{
        const {view,street,light}=window.__odilon.state;
        return view&&street?.time===at/1000&&street.sample>=4&&!light.waiting;
      },time);
      const {view,street}=await page.evaluate(()=>window.__odilon.state);
      if(!live)assert.equal(street.sample,6);
      assert.ok(street.walking>0);
      if(!i)console.log('Laffitte',scene,view,street.walking,street.cars);
    });
  }
  await page.close();
}
async function quartier(url){
  const page=await windowOn(url);
  await page.goto(url+'le-quartier/?review&take=queue&still&quality=high');
  await page.waitForFunction(()=>window.quartier||document.body.dataset.ready==='error');
  assert.ok(await page.evaluate(()=>!!window.quartier),JSON.stringify(errors));
  await page.waitForFunction(()=>document.getElementById('dawn').hidden);
  for(const [scene,offset=0,centre] of [['queue'],['queue',500],['queue',6000,[.536,.60]],['crossing'],
    ['cafe'],['rain'],['family',10000,[.49,.65]],['exchange'],['turns'],['loading']]){
    const {ms,focus,mode}=bookmark(scene);
    await record(page,'quartier-'+scene+(offset||''),ms+offset,async (time,i)=>{
      const {zoom,stats,tileErrors}=await page.evaluate(async opts=>{
        const {session,capture}=window.quartier;
        const {info}=await capture({...opts,save:false});
        return {zoom:session.view.zoom,stats:info.stats,tileErrors:info.tileErrors};
      },{ms:time,focus:[...(centre||focus.slice(0,2)),3],mode});
      assert.equal(zoom,3);
      assert.equal(tileErrors,0);
      assert.ok(stats.walkers>0);
      if(!i)console.log('Le Quartier',scene,offset,zoom,stats.walkers);
    });
  }
  await page.close();
}
let server;
try{
  let url='https://berenif.github.io/odilon/';
  if(!live){
    server=spawn(process.execPath,['le-quartier/scripts/serve.mjs','docs'],{
      env:{...process.env,PORT:'0',HOST:'127.0.0.1'},windowsHide:true,stdio:['ignore','pipe','inherit']
    });
    const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
    url=String(line).split(' ')[0].replace('localhost','127.0.0.1');
  }
  await rue(url);
  await quartier(url);
  assert.deepEqual(errors,[]);
  await writeFile(out+'/frames.json',JSON.stringify(frames));
  const dir='dist/paris-zoom';
  const available=await readdir(dir);
  if(available.includes('live')&&available.includes('local')){
    const {comparison}=await import('./paris-comparison.mjs');
    await comparison(dir);
  }
}finally{
  await browser.close();
  server?.kill();
}
