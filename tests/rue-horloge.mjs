// Deux vues autonomes du même carnet. L'une reste ouverte pendant que
// l'autre rejoint la scène puis la recharge au milieu du dépassement.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {createWorld,worldKey} from '../docs/odilon-world.js';

const start=Date.UTC(2026,4,22,10,8,6);
const standalone=new URL('../dist/Odilon.html',import.meta.url);
const isolated=process.argv.includes('--https');
const url=isolated?'https://fichier.invalid/Odilon.html':standalone.href;
const world=createWorld(start);
world.bond.first=Date.UTC(2026,3,28,12);
world.seed=71129;
world.settings.localWeather=true;
const browser=await chromium.launch();
try{
  const context=await browser.newContext({offline:true,serviceWorkers:'block'});
  const errors=[];
  if(isolated)await context.route(url,r=>r.fulfill({path:fileURLToPath(standalone)}));
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message.slice(0,200))));
  await context.addInitScript(({key,world,url})=>{
    if(location.href===url&&!localStorage.getItem(key))
      localStorage.setItem(key,JSON.stringify(world));
  },{key:worldKey,world,url});
  const clock=ms=>context.clock.setFixedTime(start+ms);
  const snapshot=async(page,ms)=>{
    await page.waitForFunction(time=>window.__odilon?.state.street?.time===time,(start+ms)/1000);
    const {cars,walking,riding,signals,time}=await page.evaluate(()=>window.__odilon.state.street);
    return {cars,walking,riding,signals,time};
  };
  await clock(0);
  const a=await context.newPage();
  await a.goto(url);
  await snapshot(a,0);
  await clock(1500);
  const first=await snapshot(a,1500);
  const b=await context.newPage();
  await b.setViewportSize({width:390,height:844});
  await b.goto(url);
  assert.deepEqual(await snapshot(b,1500),first);
  await clock(3000);
  await b.reload();
  assert.deepEqual(await snapshot(b,3000),await snapshot(a,3000));
  await a.keyboard.press('p');
  await a.waitForFunction(()=>window.__odilon.state.paused);
  await clock(21000);
  await a.setViewportSize({width:1040,height:700});
  const later=await snapshot(b,21000);
  await snapshot(a,3000);
  await a.keyboard.press('p');
  assert.deepEqual(await snapshot(a,21000),later);
  await a.emulateMedia({reducedMotion:'reduce'});
  await a.waitForFunction(()=>window.__odilon.state.reduced);
  await clock(3621000);
  const after=await snapshot(b,3621000);
  assert.deepEqual(await snapshot(a,21000),later);
  await a.emulateMedia({reducedMotion:'no-preference'});
  assert.deepEqual(await snapshot(a,3621000),after);
  // Le vendredi suivant, André attend sans succès. Les deux onglets
  // et la relecture du même pas ne doivent conserver qu'un seul fait.
  const vendredi=Date.UTC(2026,4,29,6,39,29)-start;
  await clock(vendredi);
  await snapshot(a,vendredi);
  await snapshot(b,vendredi);
  const journal=(page,kind='missed')=>page.evaluate(kind=>{
    const k=Object.keys(localStorage).find(s=>s.startsWith('odilon.rue.1/71129/'));
    return JSON.parse(localStorage.getItem(k)??'[]').filter(e=>e.who==='andre'&&e.kind===kind);
  },kind);
  const faits=await journal(a);
  assert.equal(faits.length,1);
  await a.reload();
  await snapshot(a,vendredi);
  assert.deepEqual(await journal(a),faits);
  const samedi=Date.UTC(2026,4,30,8,19,51)-start;
  await clock(samedi);
  assert.deepEqual(await snapshot(b,samedi),await snapshot(a,samedi));
  const arrivees=await journal(a,'home');
  assert(arrivees.some(e=>e.place==='pain'&&e.at*1000>start+vendredi));
  assert.deepEqual(errors,[]);
  console.log('Rue Laffitte · deux onglets hors ligne, rechargement, pause, mouvement réduit et retour OK');
}finally{await browser.close()}
