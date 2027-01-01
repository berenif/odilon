// npm run test:regard · les deux vendredis de l'étude, dans le vrai quartier.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createWorld,worldKey} from '../docs/odilon-world.js';
import {jourLocal} from '../docs/odilon-adresses.js';
import {generation} from '../docs/odilon-population.js';

const root=new URL('../',import.meta.url),base='https://balcon.test/odilon/';
const standalone=new URL('dist/Odilon.html',root);
const file=process.argv.includes('--https')?'https://fichier.invalid/Odilon.html':standalone.href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
await mkdir(new URL('dist/regard/',root),{recursive:true});
const state=page=>page.evaluate(()=>window.__odilon.state);
const photo=(page,id)=>page.screenshot({path:fileURLToPath(new URL('dist/regard/'+id+'.png',root))});
const prior=(date,trip,other)=>{
  const at=Date.parse(date)/1000;
  return {type:'vue',day:jourLocal(at),at,who:other?'andre':'madeleine',trip,v:342,coat:0x494941,other};
};
async function vendredi(disk){
  const start=Date.parse(disk?'2026-05-29T06:39:16.900Z':'2026-05-22T06:39:28Z');
  const world=createWorld(start);
  world.seed=71129;world.bond.first=Date.UTC(2026,3,28,12);
  world.settings.localWeather=true;
  world.settings.descriptions=true;
  world.mode='balcon';world.firstDay=start;
  world.bird={site:'pierre',x:-.18,z:0,face:1};
  const key='odilon.vies.'+generation+'/'+world.seed+'/'+world.bond.first;
  // Deux matinées antérieures dans le carnet personnel. Aucun geste imposé.
  const history=disk?[
    prior('2026-05-17T08:36:29Z',2921430781,'madeleine'),
    prior('2026-05-23T08:34:03Z',4204619538,'madeleine')
  ]:[
    prior('2026-05-15T06:36:00Z',1,null),prior('2026-05-17T08:36:29Z',2253580780,null)
  ];
  const errors=[];
  const page=await browser.newPage({serviceWorkers:'block',hasTouch:true,viewport:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
  await page.route(/^https?:/,r=>{
    const url=r.request().url();
    if(disk&&url===file)return r.fulfill({path:fileURLToPath(standalone)});
    if(!disk&&url.startsWith(base))return r.fulfill({path:fileURLToPath(new URL('docs/'+(url.slice(base.length)||'index.html'),root))});
    errors.push(url);return r.abort();
  });
  await page.clock.install({time:start-30000});
  await page.clock.pauseAt(start);
  await page.addInitScript(({worldKey,world,key,history})=>{
    if(localStorage.getItem(worldKey))return;
    localStorage.setItem(worldKey,JSON.stringify(world));
    localStorage.setItem(key,JSON.stringify(history));
  },{worldKey,world,key,history});
  if(disk)await page.context().setOffline(true);
  await page.goto(disk?file:base);
  await page.waitForFunction(()=>window.__odilon?.state.ready||window.__odilon?.state.failed,null,{polling:100});
  const first=await state(page);
  assert(first.ready&&!first.failed,JSON.stringify(errors));
  assert.equal(first.view,null);
  for(let n=0;n<(disk?4:3);n++){
    await page.clock.fastForward(600);
    const s=await state(page);
    if(n<2)assert.equal(s.regard,null);
    assert.equal(s.street.sample,2);
  }
  const cue=await state(page);
  assert.equal(cue.regard,disk?'attente':'familier');
  const person=cue.street.visible.find(p=>p.who===(disk?'andre':'madeleine'));
  assert(person?.y>1300);
  await page.clock.fastForward(450);
  const before=await state(page);
  assert(before.tip.y>first.tip.y+15);
  await photo(page,disk?'attente':'familier');
  await page.keyboard.press('r');
  const close=await state(page);
  assert(close.view&&close.street.sample===6);
  assert.equal(close.street.time,before.street.time);
  assert(Math.abs((person.x-close.view.x)/close.view.w-.64)<.05);
  await photo(page,disk?'seul':'pluie');
  await page.keyboard.press('p');
  await page.clock.fastForward(3000);
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>window.__odilon.state.view.w<window.__odilon.state.view.h,null,{polling:100});
  await page.clock.fastForward(80);
  const paused=await state(page);
  assert.equal(paused.street.time,close.street.time);
  assert.equal(paused.t,close.t);
  assert(Math.abs(paused.view.w/paused.view.h-390/844)<.001);
  await photo(page,disk?'seul-mobile':'pluie-mobile');
  await page.keyboard.press('Escape');
  const wide=await state(page);
  assert.equal(wide.view,null);
  assert.equal(wide.street.sample,2);
  assert.equal(wide.street.time,paused.street.time);
  const {x,y,width,height}=await page.locator('#regard').boundingBox();
  await page.touchscreen.tap(x+width/2,y+height/2);
  const again=await state(page);
  assert.deepEqual(again.view,paused.view);
  assert.equal(again.street.sample,4);
  assert.equal(again.street.time,paused.street.time);
  await page.keyboard.press('g');
  await page.keyboard.press('Escape');
  assert((await state(page)).view);
  await page.keyboard.press('r');
  await page.keyboard.press('p');
  await page.clock.fastForward(800);
  const back=await state(page);
  assert(!back.paused&&!back.view&&back.street.time>close.street.time);
  assert.deepEqual(back.bond,first.bond);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.clock.fastForward(600);
  const still=await state(page);
  assert(still.reduced&&!still.regard);
  await page.keyboard.press('r');
  await page.clock.fastForward(600);
  const calm=await state(page);
  assert(calm.view&&calm.view.x<1812&&calm.view.x+calm.view.w>1812);
  assert.equal(calm.street.sample,4);
  assert.equal(calm.street.time,still.street.time);
  // Saisir le premier cadrage demandé pendant la rotation, avant même que
  // le nouveau tirage ne soit disponible. Le porche ne doit pas sauter.
  await page.waitForFunction(()=>!window.__odilon.state.light.waiting,null,{polling:100});
  await page.evaluate(()=>window.addEventListener('resize',()=>{
    window.firstView=window.__odilon.state.view;
  },{once:true}));
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>window.firstView&&!window.__odilon.state.light.waiting,null,{polling:100});
  await page.clock.fastForward(100);
  const firstView=await page.evaluate(()=>window.firstView);
  const rotated=await state(page);
  assert(Math.abs((1812-firstView.x)/firstView.w-.64)<1e-8);
  assert.deepEqual(rotated.view,firstView);
  assert(rotated.quality.width>rotated.quality.height);
  assert.deepEqual(errors,[]);
  console.log(disk?'29 mai · attente hors ligne':'22 mai · silhouette familière sur le site','· clavier, toucher, pause et mouvement réduit OK');
  await page.close();
}
try{
  await vendredi(false);
  await vendredi(true);
}finally{await browser.close()}
