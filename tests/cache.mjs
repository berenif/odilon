// Une vraie origine, un sous-dossier et un serveur indisponible après le premier
// affichage. Les requêtes de la station météo restent interceptées pour l'essai.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {bulletinAt} from './bulletins.mjs';
import {weatherURL} from '../docs/odilon-meteo.js';
import {sun} from '../docs/odilon-soleil.js';

const root=fileURLToPath(new URL('../docs/',import.meta.url));
const shared=new Set();
const dest=new URL('../dist/lumiere/',import.meta.url);
const prefix='/odilon/';
const mime={'.html':'text/html;charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.webp':'image/webp','.mp3':'audio/mpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
let stopped=false,served=0,bulletins=0,time;
const site=createServer((req,res)=>{
  if(stopped){res.destroy();return}
  const path=req.url.split('?')[0];
  const file=resolve(root,path.slice(prefix.length)||'index.html');
  if(!path.startsWith(prefix)||!file.startsWith(resolve(root)+sep)||!statSync(file,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404);res.end();return;
  }
  served++;
  if(path.startsWith(prefix+'shared/'))shared.add(path.slice(prefix.length));
  // Empêcher une réponse du cache HTTP ordinaire de masquer une omission.
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  createReadStream(file).pipe(res);
});
const browser=await chromium.launch();
try{
  await new Promise(resolve=>site.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+site.address().port+prefix;
  const c=await browser.newContext({timezoneId:'Pacific/Honolulu',viewport:{width:1024,height:660}});
  const page=await c.newPage(),errors=[];
  // Forcer la découverte par les imports, même pour les modules partagés
  // que le navigateur n'a pas conservés dans le journal de performance.
  await page.addInitScript(()=>performance.setResourceTimingBufferSize(0));
  page.on('pageerror',err=>errors.push(err.message));
  await c.route(/^https?:/,route=>{
    const url=route.request().url();
    if(url.startsWith(base))return route.continue();
    if(url===weatherURL&&!stopped){
      bulletins++;
      return route.fulfill({json:bulletinAt(time),headers:{'Access-Control-Allow-Origin':'*'}});
    }
    errors.push(url);
    return route.abort();
  });
  const state=()=>page.evaluate(()=>window.__odilon.state);
  async function waitLight(){
    await page.waitForFunction(angle=>{
      const s=window.__odilon?.state;
      return s?.ready&&s.light.ready&&Math.abs(s.light.elevation-angle)<.001;
    },sun(time).altitude);
    const s=await state();
    assert.equal(s.light.error,null);
    assert.equal(s.station.online,!stopped);
    return s;
  }
  async function enter(t){
    await page.goto('about:blank');
    await page.clock.setFixedTime(time=t);
    const r=await page.goto(base);
    if(stopped)assert(r.fromServiceWorker());
    return waitLight();
  }

  const first=await enter(Date.UTC(2026,8,14,16,15));
  assert.ok(shared.size,'Modules communs de Paris absents du premier affichage');
  const paths=await page.evaluate(async shared=>{
    // La première image arrive avant l'installation du service worker.
    const expected=['index.html','presence.js','odilon-lumiere.js','odilon-rue.js',
      'odilon-familiers.js','odilon-regard.js',...shared,
      'odilon-trafic.js','odilon-relief.js','lumiere/circuits.webp','lumiere/annee.webp'];
    const timeout=performance.now()+20000;
    while(performance.now()<timeout){
      const names=await caches.keys();
      const entries=await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(q=>q.url)));
      const all=entries.flat();
      if(navigator.serviceWorker.controller&&expected.every(f=>all.includes(new URL(f,location.href).href))&&
          all.filter(path=>path.includes('/soleil-')).length===4)return all;
      await new Promise(resolve=>setTimeout(resolve,80));
    }
    throw Error('Réserve du balcon incomplète');
  },[...shared]);
  assert(paths.every(path=>path.startsWith(base)&&!path.includes('?')));
  assert.equal(bulletins,1);
  stopped=true;
  const before=served;
  await c.setOffline(true);
  const night=await enter(Date.UTC(2026,8,14,19,15));
  assert(night.weather.night>.7);
  assert.equal(night.station.source,'simulation');
  await page.clock.setFixedTime(time=Date.UTC(2026,8,14,11,45));
  const day=await waitLight();
  assert(day.light.elevation>35&&!day.light.coarse);
  const november=await enter(Date.UTC(2026,10,14,11,45));
  assert(november.light.coarse);
  assert.equal(november.bond.first,first.bond.first);
  assert.equal(served,before);
  assert.equal(bulletins,1);

  stopped=false;
  await c.setOffline(false);
  await page.waitForFunction(()=>{
    const s=window.__odilon.state;
    return s.station.source==='live'&&!s.light.coarse&&!s.light.waiting;
  });
  const restored=await waitLight();
  assert.equal(restored.light.elevation,november.light.elevation);
  assert(restored.light.serial>november.light.serial);
  assert.equal(bulletins,2);
  assert.deepEqual(errors,[]);
  const report={navigateur:'Chromium',ressources:paths.length,bulletins,
    cacheExterne:0,serveurHorsLigne:{requetesServies:0,nuit:night.light,midi:day.light,autreSaison:november.light},
    reconnexion:restored.light};
  await mkdir(dest,{recursive:true});
  await writeFile(new URL('controle-cache.json',dest),JSON.stringify(report,null,2)+'\n');
  console.log('Site hors ligne ·',paths.length,'fichiers locaux · nuit, jour, changement de saison et reconnexion OK');
}finally{
  await browser.close();
  site.closeAllConnections();
  site.close();
}
