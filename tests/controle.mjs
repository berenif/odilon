// Exercer le carnet sur écran étroit, sans ouvrir de lecteur extérieur.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdir,readFile} from 'node:fs/promises';
import {worldKey} from '../docs/odilon-world.js';
import {weatherURL} from '../docs/odilon-meteo.js';
import {addresses} from '../docs/controle/paris.js';
import {bulletinAt} from './bulletins.mjs';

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
    await p.click('#now');
    await p.waitForFunction(()=>!document.querySelector('#now').disabled);
    assert.match(await p.locator('#report').textContent(),/Bulletin validé/);
    await p.click('#past');
    await p.waitForFunction(()=>!document.querySelector('#past').disabled);
    assert.match(await p.locator('#archive').textContent(),/HTTP 503/);
    assert.equal(weather[0],weatherURL);
    assert.deepEqual(new Set(weather.slice(1)),new Set(Object.values(addresses)));
    await p.locator('summary').first().click();
    await p.click('#switch');
    await p.waitForFunction(()=>document.querySelector('#stage').hidden);
    const msg=await p.locator('#results').textContent();
    assert.match(msg,/Secours Canvas 2D et retour de WebGL observés/,msg);
    const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#results button').click()]);
    const result=JSON.parse(await readFile(await download.path(),'utf8'));
    assert(result.events.some(e=>e.quality.fallback));
    assert(result.summary.takeoffs&&result.summary.returns);
    assert.equal(result.events.at(-1).quality.mode,'auto');
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),worldKey),'intact');
    assert.equal(weather.length,3);
    assert.deepEqual(errors,[]);
    console.log(tag,'· carnet, refus archive, prise et secours, export OK');
    await p.close();
  }
}finally{await browser.close()}
