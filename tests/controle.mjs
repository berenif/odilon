// Exercer le carnet sur écran étroit, sans ouvrir de lecteur extérieur.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdir,readFile} from 'node:fs/promises';
import {worldKey} from '../docs/odilon-world.js';
import {weatherURL} from '../docs/odilon-meteo.js';
import {addresses} from '../docs/controle/paris.js';
import {archiveFixture,bulletinAt} from './bulletins.mjs';

const root=new URL('../',import.meta.url);
const site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL('dist/controle/essai/',root);
const base='https://test.invalid/odilon/',single='https://test.invalid/Controle.html';
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
const headers={'Access-Control-Allow-Origin':'*'};
try{
  for(const disk of [false,true]){
    const tag=disk?'fichier':'site';
    const p=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844},
      locale:'fr-FR',timezoneId:'Asia/Tokyo',deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const errors=[],weather=[];
    let restored=false;
    p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
    await p.addInitScript(key=>localStorage.setItem(key,'intact'),worldKey);
    await p.route(/^https?:/,r=>{
      const url=r.request().url();
      if(disk&&url===single)return r.fulfill({path:fileURLToPath(new URL('dist/controle/Controle.html',root))});
      if(!disk&&url.startsWith(base)){
        const path=url.slice(base.length);
        return r.fulfill({path:fileURLToPath(new URL(path==='controle/'?path+'index.html':path,site))});
      }
      if([weatherURL,...Object.values(addresses)].includes(url)){
        weather.push(url);
        if(url===weatherURL)return r.fulfill({headers,json:bulletinAt(Date.now())});
        if(restored)return r.fulfill({headers,json:archiveFixture(url===addresses.satellite)});
        return r.fulfill({headers,status:503,body:''});
      }
      errors.push(url);
      return r.abort();
    });
    p.setDefaultTimeout(75000);
    await p.goto(disk?single:base+'controle/');
    await p.waitForFunction(()=>document.querySelector('#clock').textContent.length===8);
    assert.deepEqual(weather,[]);
    assert.equal(await p.locator('iframe,video').count(),0);
    assert.equal(await p.locator('nav a[href^="https://www.skylinewebcams.com/"]').count(),2);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.screenshot({path:fileURLToPath(new URL(tag+'.png',out)),fullPage:true});
    await p.locator('#manual summary').click();
    await p.click('#mark');
    await p.locator('#views button').first().click();
    assert.match(await p.locator('#hint').textContent(),/observation/);
    await p.fill('[name="heure0"]','20:14:32');
    await p.fill('[name="nuages0"]','0');
    await p.selectOption('[name="ombres1"]','Douces');
    await p.selectOption('[name="dome2"]','Début');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.locator('#views button').first().click();
    await p.click('#mark');
    assert.equal(await p.inputValue('[name="nuages0"]'),'');
    await p.selectOption('[name="dome2"]','Allumé');
    await p.locator('#views button').first().click();
    const [notes]=await Promise.all([p.waitForEvent('download'),p.locator('#notes button').click()]);
    const entries=JSON.parse(await readFile(await notes.path(),'utf8'));
    assert.equal(entries.zone,'Europe/Paris');
    assert.equal(entries.releves.length,2);
    const [a,b]=entries.releves;
    assert.deepEqual(a.vues,[{source:'Balcon',heure:'20:14:32',nuages:0},
      {source:'Tour Eiffel et Invalides',ombres:'Douces'},{source:'Sacré-Cœur',dome:'Début'}]);
    assert.deepEqual(b.vues,[{source:'Sacré-Cœur',dome:'Allumé'}]);
    assert(a.utc<=b.utc);
    assert.deepEqual(weather,[]);
    await p.locator('#manual summary').click();
    await p.click('#now');
    await p.waitForFunction(()=>!document.querySelector('#now').disabled);
    assert.match(await p.locator('#report').textContent(),/Bulletin validé/);
    await p.click('#past');
    await p.waitForFunction(()=>!document.querySelector('#past').disabled);
    assert.match(await p.locator('#archive').textContent(),/HTTP 503/);
    assert.equal(weather[0],weatherURL);
    assert.deepEqual(new Set(weather.slice(1)),new Set(Object.values(addresses)));
    restored=true;
    await p.click('#past');
    await p.waitForFunction(()=>!document.querySelector('#past').disabled);
    const archive=await p.locator('#archive').textContent();
    assert.match(archive,/Ciel dégagé .+12:00:00 .+14:00:00/);
    assert.match(archive,/Ciel couvert/);
    assert.match(archive,/Direct normal en W\/m² · balcon 762 · satellite 770/);
    const [past]=await Promise.all([p.waitForEvent('download'),p.locator('#archive button').click()]);
    const comparison=JSON.parse(await readFile(await past.path(),'utf8'));
    assert.equal(comparison.overcast.summary.dhi.mae,6);
    assert.equal(comparison.clear.first[0].utc,'2026-04-02T10:00:00.000Z');
    await p.locator('summary').first().click();
    await p.click('#switch');
    await p.waitForFunction(()=>document.querySelector('#stage').hidden);
    const msg=await p.locator('#results').textContent();
    assert.match(msg,/Secours Canvas 2D et retour de WebGL observés/,msg);
    const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#results button').click()]);
    const result=JSON.parse(await readFile(await download.path(),'utf8'));
    const phases=result.events.map(e=>[e.quality.mode,e.quality.fallback]);
    assert.deepEqual(phases,[['ultra',false],['ultra',true],['ultra',false],['standard',false]]);
    assert.equal(result.summary.takeoffs,1);
    assert.equal(result.summary.returns,1);
    assert(result.summary.street?.n>0,'La rue doit avancer pendant le vol.');
    assert(result.samples.every(k=>k.street>=0&&k.lag>=0));
    await download.saveAs(fileURLToPath(new URL(tag+'-reprise.json',out)));
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),worldKey),'intact');
    assert.equal(weather.length,5);
    assert.deepEqual(errors,[]);
    console.log(tag,'· carnet, refus archive, prise et secours, export OK');
    await p.close();
  }
}finally{await browser.close()}
