// Les deux formats du site reçoivent le même bulletin de contrôle.
// La version autonome simule le temps sans jamais interroger la station.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright';
import {sun} from '../docs/odilon-soleil.js';
import {frameOf} from '../docs/odilon-stage.js';
import {region} from '../docs/odilon-lumiere.js';
import {cadrage} from '../docs/odilon-optique.js';
import {weatherURL,weatherKey} from '../docs/odilon-meteo.js';
import {worldKey} from '../docs/odilon-world.js';
import {bulletinAt,shower} from './bulletins.mjs';

const root=new URL('../',import.meta.url),docs=new URL(process.env.ODILON_SITE??'docs/',root);
const release=new URL('dist/lumiere/',root),images=new URL('vues/',release);
const base='https://odilon.invalid/odilon/';
// Permet aussi de vérifier les mêmes octets isolés sur un navigateur
// administré qui refuse les navigations file:. Les autres accès sont bloqués.
const isolated=process.argv.includes('--https');
const one=new URL('dist/Odilon.html',root),two=new URL('Lumiere.html',release);
const standalone=isolated?'https://fichier.invalid/Odilon.html':one.href;
const study=isolated?'https://fichier.invalid/Lumiere.html':two.href;
const results=[],minute=60000,initial=Date.UTC(2026,8,14,16,15);
const file=async name=>readFile(new URL(name,docs),'utf8');
const frames=process.argv.includes('--vues'),quick=process.argv.includes('--quick');
const state=p=>p.evaluate(()=>window.__odilon.state);
const close=(a,b,tol=1e-4)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b);
const error=e=>String(e).slice(0,320);
const enter=async(p,url)=>{
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__odilon?.state.ready||window.__odilon?.state.failed);
  assert((await state(p)).ready);
};
const ready=p=>p.waitForFunction(()=>document.querySelector('#stage')?.getAttribute('aria-busy')==='false');
const sel=(p,id)=>p.locator(id);
const content=(p,id)=>p.locator(id).textContent();

async function context(browser,{mobile=false,storage=true,local=false}={}){
  const c=await browser.newContext({locale:'fr-FR',serviceWorkers:'block',
    viewport:mobile?{width:390,height:844}:{width:1600,height:900},
    deviceScaleFactor:mobile?2:1,timezoneId:mobile?'Asia/Tokyo':'Pacific/Honolulu',hasTouch:mobile});
  const p=await c.newPage(),errors=[];
  if(isolated){
    await p.route(standalone,r=>r.fulfill({path:fileURLToPath(one)}));
    await p.route(study,r=>r.fulfill({path:fileURLToPath(two)}));
  }
  p.setDefaultTimeout(45000);
  p.on('pageerror',e=>errors.push(error(e)));
  await p.addInitScript(({local,storage})=>{
    if(local)Object.defineProperty(window,'Worker',{value:undefined});
    if(!storage)Object.defineProperty(window,'localStorage',{get(){throw Error('privé')}});
    window.geoCount=0;
    Object.defineProperty(navigator,'geolocation',{value:{
      getCurrentPosition(){window.geoCount++},watchPosition(){window.geoCount++}
    }});
  },{local,storage});
  return {c,p,errors};
}

async function live(browser,desktop){
  const {c,p,errors}=await context(browser,{mobile:!desktop});
  const engine=browser.browserType().name(),url=base;
  const mode=desktop?'site paysage':'site portrait';
  let calls=0,t=initial;
  const output={engine,mode};
  // Saisir l'état au départ de la requête. Retenir la réponse pendant les
  // allers-retours de Playwright peut épuiser les neuf secondes de la station.
  await p.addInitScript(url=>{
    const request=window.fetch;
    window.fetch=function(resource,options){
      if(resource===url)window.firstWeatherRequest??=window.__odilon?.state??{ready:false};
      return request.call(this,resource,options);
    };
  },weatherURL);
  const move=async delta=>{
    t=initial+delta*minute;
    await p.clock.setFixedTime(t);
    const hour=sun(t).h;
    await p.waitForFunction(hour=>Math.abs(window.__odilon.state.weather.h-hour)<.00001,hour);
    return state(p);
  };
  await c.route(/^https?:/,async route=>{
    const req=route.request(),u=req.url();
    if(u===weatherURL){
      const n=++calls;
      assert.equal(req.method(),'GET');
      assert(!req.headers().referer);
      assert(!req.headers().cookie);
      return route.fulfill({json:bulletinAt(t,n===1?shower:{}),headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if(u.startsWith(base)){
      return route.fulfill({path:fileURLToPath(new URL(u.slice(base.length)||'index.html',docs))});
    }
    errors.push('Requête imprévue '+u.slice(0,135));
    return route.abort();
  });
  try{
    await p.clock.setFixedTime(t);
    await enter(p,url);
    const first=await p.evaluate(()=>window.firstWeatherRequest);
    assert.equal(first?.ready,true);
    assert(first.station.pending&&first.light.ready);
    assert.equal(first.weather.h,18.25);
    assert.equal(first.weather.offset,2);
    const policy=await sel(p,'meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    assert.equal(policy.split(';')[0],"connect-src 'self' https://api.open-meteo.com/v1/forecast");
    output.modeCalcul=first.light.mode;
    await p.waitForFunction(()=>window.__odilon.state.station.source==='live');
    const rain=await move(5);
    assert(rain.weather.rain>.94&&rain.weather.wet>.95);
    await p.waitForFunction(()=>window.__odilon.state.light.visibility===2550);
    await p.keyboard.press('g');
    await sel(p,'#meteo summary').click();
    assert.match(await content(p,'#actualisation'),/18:15/);
    assert.match(await content(p,'#origine'),/Open-Meteo/);
    assert.equal(await content(p,'#heure'),'18:20');
    if(frames&&engine==='chromium'&&desktop)
      await sel(p,'#reglages').screenshot({path:fileURLToPath(new URL('meteo.png',images))});
    await p.keyboard.press('Escape');
    await c.setOffline(true);
    await p.waitForFunction(()=>!window.__odilon.state.station.online);
    const lost=await move(50);
    assert.equal(lost.station.source,'cache');
    close(lost.station.weight,.5);
    assert(lost.weather.rain>.75&&lost.weather.road>.88);
    const fallback=await move(81);
    assert.equal(fallback.station.source,'simulation');
    assert.equal(fallback.station.weight,0);
    assert.equal(calls,1);
    await c.setOffline(false);
    await p.waitForFunction(()=>window.__odilon.state.station.source==='live');
    const connection=await state(p);
    assert.equal(connection.station.at,t);
    for(const key of ['visibility','wet','clouds','rain','altitude'])
      close(connection.weather[key],fallback.weather[key]);
    const clear=await move(83);
    assert.equal(clear.weather.visibility,32000);
    assert.equal(clear.weather.rain,0);
    const dry=await move(95);
    assert(dry.weather.zinc<dry.weather.wet&&dry.weather.wet<dry.weather.road);
    await p.waitForFunction(()=>window.__odilon.state.light.visibility===32000);
    assert.equal((await state(p)).light.error,null);
    assert.equal(await p.evaluate(()=>window.geoCount),0);
    assert.equal(calls,2);
    output.bulletins=calls;
    output.retour={visibilite:clear.weather.visibility,zinc:dry.weather.zinc,
      pierre:dry.weather.wet,rue:dry.weather.road};
    await p.keyboard.press('g');
    await sel(p,'#direct').uncheck();
    assert.equal((await state(p)).station.source,'local');
    const stored=await p.evaluate(keys=>keys.map(k=>JSON.parse(localStorage.getItem(k))),[worldKey,weatherKey]);
    assert(stored[0].settings.localWeather);
    assert.equal(stored[1].data.current.time,connection.station.at/1000);
    await p.keyboard.press('Escape');
    await enter(p,url);
    const restored=await state(p);
    assert.equal(restored.station.source,'local');
    assert.equal(restored.bond.first,first.bond.first);
    assert.equal(calls,2);
    if(desktop){
      for(const [width,height] of [[1920,540],[1280,540],[390,844],[1600,900]]){
        const serial=(await state(p)).light.serial;
        await p.setViewportSize({width,height});
        await p.waitForFunction(n=>window.__odilon.state.light.serial>n,serial);
        const rect=await sel(p,'#presence').boundingBox();
        const f=frameOf(Math.round(rect.width),Math.round(rect.height));
        const {x}=cadrage(f),sensor=region(f);
        const half=f.seam*sensor.width/(2*sensor.height);
        assert(f.left>=x-half-.01&&f.right<=x+half+.01,'bord du capteur');
        close(2*rect.x+rect.width,width,1);
        if(width/height<2.74)close(rect.width,width,1);
        close(rect.height,height,1);
      }
    }
    assert.deepEqual(errors,[]);
    results.push(output);
    console.log(engine,mode,'· attente, averse, coupure, séchage et option locale OK');
  }finally{await c.close()}
}

async function beforeOffline(c,browser){
  // Sur le port Windows de WebKit, setOffline(true) bloque même la navigation
  // file:/// vers un document vide. Dans ce cas, refuser toutes les requêtes
  // HTTP(S) et signaler la déconnexion à la page dès sa création.
  if(browser.browserType()===webkit&&process.platform==='win32'){
    await c.addInitScript(()=>Object.defineProperty(navigator,'onLine',{value:false}));
    return 'HTTP(S) bloqué et navigateur signalé hors ligne';
  }
  await c.setOffline(true);
  return 'contexte hors ligne';
}

async function disconnected(browser){
  const {p,c,errors}=await context(browser,{storage:false,local:true,mobile:true});
  await c.route(/^https?:/,r=>{errors.push(r.request().url().slice(0,70));return r.abort()});
  try{
    const reseau=await beforeOffline(c,browser);
    await p.clock.setFixedTime(Date.UTC(2026,11,31,22,59,59));
    await enter(p,standalone);
    const a=await state(p);
    assert(!a.storage&&!a.station.online&&a.light.mode==='canvas');
    assert.equal(a.station.source,'local');
    const policy=await sel(p,'meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    assert.equal(policy.split(';')[0],"connect-src 'none'");
    assert.equal(a.weather.calendar,1231);
    const times=[Date.UTC(2026,11,31,23),Date.UTC(2027,2,28,0,59,59),
      Date.UTC(2027,2,28,1),Date.UTC(2027,9,31,0,59,59),Date.UTC(2027,9,31,1)];
    for(const t of times){
      await p.clock.setFixedTime(t);
      const s=sun(t);
      await p.waitForFunction(([h,yearDay])=>{
        const w=window.__odilon.state.weather;
        return w.yearDay===yearDay&&Math.abs(w.h-h)<.00001;
      },[s.h,s.yearDay]);
      const b=await state(p);
      assert.equal(b.weather.offset,s.offset);
      assert.equal(b.bond.first,a.bond.first);
      close(b.weather.altitude,s.altitude);
      assert(!b.failed);
    }
    assert.deepEqual(errors,[]);
    results.push({engine:browser.browserType().name(),mode:'hors ligne, sans stockage ni Worker',reseau});
    console.log(browser.browserType().name(),'· hors ligne, minuit et deux changements d’heure OK');
  }finally{await c.close()}
}

async function review(browser,mobile){
  const {p,c,errors}=await context(browser,{mobile});
  const engine=browser.browserType().name();
  const shot=async label=>{
    if(!frames||engine!=='chromium')return;
    const url=new URL(label+(mobile?'-portrait':'')+'.png',images);
    const data=await sel(p,'#presence').evaluate(el=>el.toDataURL('image/png').split(',')[1]);
    await writeFile(url,Buffer.from(data,'base64'));
  };
  const measure=async()=>{
    const shape=await p.evaluate(()=>{
      const view=document.querySelector('#presence').getBoundingClientRect();
      const bounds=document.querySelector('#stage').getBoundingClientRect();
      return {min:view.top-bounds.top,max:bounds.bottom-view.bottom,width:view.width,height:view.height,
        overflow:document.documentElement.scrollWidth-innerWidth};
    });
    assert(shape.min>=-1&&shape.max>=-1&&shape.overflow<1,JSON.stringify(shape));
    close(shape.width/shape.height,mobile?390/844:1600/900,.002);
  };
  const press=async id=>{await sel(p,id).click();await ready(p)};
  await c.route(/^https?:/,r=>{errors.push(r.request().url().slice(0,70));return r.abort()});
  try{
    await beforeOffline(c,browser);
    await p.goto(study);
    await ready(p);
    await measure();
    assert.equal(await content(p,'#hour'),'16:00');
    await shot('01-soleil');
    const names=['02-nuages','03-averse','04-coupure','05-eclaircie','06-couchant','07-bleu','08-nuit'];
    for(const [i,n] of names.entries()){
      await press('#stops button:nth-child('+(i+2)+')');
      if(i===2)assert.match(await content(p,'#link'),/Coupure/);
      if(i===3)assert.match(await content(p,'#link'),/rétablie/);
      await measure();
      await shot(n);
    }
    await press('[data-seq="rue"]');
    await measure();
    assert.equal(await content(p,'#hour'),'19:18:00');
    assert.equal(await content(p,'#first'),'Vert');
    assert.equal(await content(p,'#second'),'Rouge');
    await press('#stops button:nth-child(4)');
    assert.equal(await content(p,'#first'),'Orange');
    await press('#stops button:nth-child(5)');
    assert.equal(await content(p,'#first'),'Rouge');
    assert.equal(await content(p,'#second'),'Vert');
    await shot('15-rue');
    await press('[data-seq="eclaircies"]');
    await measure();
    const sun=async id=>parseInt(await content(p,id),10);
    assert.equal(await content(p,'#hour'),'14:00:00');
    assert(await sun('#third')>90&&await sun('#last')<35);
    await shot('16-lorette');
    await press('#stops button:last-child');
    assert.equal(await content(p,'#hour'),'14:01:10');
    assert(await sun('#third')<20&&await sun('#last')>95);
    await shot('17-butte');
    await press('#stops button:nth-child(2)');
    assert(await sun('#first')>90);
    await press('#stops button:nth-child(3)');
    assert(await sun('#second')>95);
    await press('[data-seq="brume"]');
    assert.equal(await content(p,'#first'),'3 km');
    assert.match(await content(p,'#last'),/17/);
    await shot('09-brume');
    await press('#stops button:nth-child(2)');
    assert.match(await content(p,'#last'),/< 1/);
    await shot('10-brouillard');
    await press('#stops button:nth-child(7)');
    await shot('11-degage');
    await press('[data-seq="juin"]');
    assert.match(await content(p,'#third'),/^0,4[78]/);
    assert.match(await content(p,'#last'),/ombre/);
    await shot('12-juin');
    await press('#stops button:nth-child(3)');
    assert.match(await content(p,'#last'),/soleil/);
    await shot('13-appui');
    await press('[data-seq="decembre"]');
    assert.match(await content(p,'#third'),/^3,1/);
    await shot('14-decembre');
    await press('#bird');
    assert.equal(await sel(p,'#bird').getAttribute('aria-pressed'),'false');
    await press('#bird');
    // Simuler plusieurs glissements plus rapides que le développement d'une image.
    await sel(p,'#position').evaluate(el=>{
      for(const value of [.16,.67,.91,.95,.1,.047,.5]){
        el.value=value;
        el.dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
    await ready(p);
    assert.equal(await content(p,'#hour'),'12:48');
    await press('#full');
    await measure();
    await p.keyboard.press('Escape');
    await press('#info');
    assert(await sel(p,'#notes').isVisible());
    await p.keyboard.press('Escape');
    await sel(p,'#play').click();
    await p.waitForFunction(()=>Number(document.querySelector('#position').value)>.51);
    await press('#play');
    assert.equal(await sel(p,'#play').getAttribute('aria-label'),'Lire la séquence');
    if(mobile){
      for(const width of [320,375,430,768]){
        await p.setViewportSize({width,height:width<360?568:844});
        await p.waitForFunction(width=>innerWidth===width,width);
        await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
        await measure();
      }
    }
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),worldKey),null);
    assert.equal(await p.evaluate(()=>window.geoCount),0);
    assert.deepEqual(errors,[]);
    results.push({engine,mode:mobile?'étude portrait':'étude paysage',reseau:false});
    console.log(engine,mobile?'portrait':'paysage','· toutes les études, formats et commandes OK');
  }finally{await c.close()}
}

if(frames)await mkdir(images,{recursive:true});
assert((await file('index.html')).includes('https://api.open-meteo.com/v1/forecast'));
for(const engine of (quick?[chromium]:[chromium,firefox,webkit])){
  if(process.argv.includes('--webkit')&&engine!==webkit)continue;
  const browser=await engine.launch();
  try{
    await live(browser,false);
    await live(browser,true);
    await disconnected(browser);
    await review(browser,false);
    if(engine===chromium)await review(browser,true);
  }finally{await browser.close()}
}
if(!quick&&!process.argv.includes('--webkit'))
  await writeFile(new URL('controle-navigateurs.json',release),JSON.stringify(results,null,2)+'\n');
