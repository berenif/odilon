// Exercer les mêmes contrôles et les vrais événements WebGL sur les deux
// livraisons. Aucun bouton de test ni objet 3D n'est exposé par le balcon.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {weatherURL} from '../docs/odilon-meteo.js';
import {worldKey} from '../docs/odilon-world.js';

const root=new URL('../',import.meta.url),base='https://balcon.invalid/odilon/';
const site=new URL(process.env.ODILON_SITE??'docs/',root);
const standalone='https://autonome.invalid/Odilon.html';
const pictures=new URL('dist/controle/qualite/',root);
const now=Date.UTC(2026,5,21,12);
const state=p=>p.evaluate(()=>window.__odilon.state);
const driver=await chromium.launch();
const record=process.argv.includes('--vues');
if(record)await mkdir(pictures,{recursive:true});

async function session({disk,software=false}){
  const viewport=disk?{width:390,height:844}:{width:1600,height:900};
  const where=(disk?'autonome':'site')+(software?'-2d':'');
  const ctx=await driver.newContext({locale:'fr-FR',viewport,hasTouch:disk,serviceWorkers:'block',
    deviceScaleFactor:disk?3:2,reducedMotion:'reduce'});
  const errors=[];
  const p=await ctx.newPage();
  p.setDefaultTimeout(45000);
  p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
  const snap=async id=>{
    if(record)await p.screenshot({path:fileURLToPath(new URL(where+'-'+id+'.png',pictures)),scale:'css'});
  };
  await ctx.route(/^https?:/,r=>{
    const url=r.request().url();
    if(url===weatherURL)return r.abort();
    if(disk&&url===standalone)return r.fulfill({path:fileURLToPath(new URL('dist/Odilon.html',root))});
    if(!disk&&url.startsWith(base))return r.fulfill({path:fileURLToPath(new URL(url.slice(base.length)||'index.html',site))});
    errors.push(url.slice(0,120));
    return r.abort();
  });
  await p.addInitScript(deny=>{
    window.blockGL=deny;
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(which,...args){
      if(window.blockGL&&which==='webgl2')return null;
      const gl=get.call(this,which,...args);
      if(which==='webgl2'&&gl)window.probe=gl;
      return gl;
    };
  },software);
  await p.clock.setFixedTime(now);
  const enter=async()=>{
    await p.goto(disk?standalone:base);
    await p.waitForFunction(()=>window.__odilon?.state.ready||window.__odilon?.state.failed);
    const s=await state(p);
    assert(s.ready&&!s.failed);
    await p.keyboard.press('g');
    await p.locator('#qualite summary').click();
    assert.equal(await p.locator('#reglages').evaluate(e=>e.scrollWidth-e.clientWidth),0);
    return state(p);
  };
  const still=(a,b)=>{
    assert.equal(a.t,b.t);
    assert.deepEqual(a.bird,b.bird);
    assert.deepEqual(a.head,b.head);
    assert.deepEqual(a.feet,b.feet);
    assert.deepEqual(a.street.signals,b.street.signals);
    assert.equal(a.street.time,b.street.time);
    assert.deepEqual(a.bond,b.bond);
    assert.equal(a.weather.h,b.weather.h);
    assert.equal(a.weather.visibility,b.weather.visibility);
  };
  try{
    const first=await enter();
    assert(first.reduced&&first.reading&&first.head);
    assert.equal(first.settings.quality,'ultra');
    assert.equal(first.quality.fallback,software);
    assert.equal(await p.locator('#secours').isVisible(),software);
    const list=p.locator('#quality');
    const pixels=()=>p.locator('#presence').evaluateHandle(canvas=>
      canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data);
    assert.equal(first.quality.mode,'ultra');
    await list.selectOption('standard');
    const light=await state(p);
    still(first,light);
    assert.equal(light.quality.mode,'standard');
    const reference=await pixels();
    await list.selectOption('performance');
    const perf=await state(p);
    still(first,perf);
    assert.equal(perf.quality.mode,'performance');
    assert.equal(perf.quality.width,light.quality.width);
    const rendered=await pixels();
    assert(await p.evaluate(([a,b])=>a.length===b.length&&a.every((v,i)=>v===b[i]),
      [reference,rendered]),'La pose figée doit rester identique au pixel près');
    await reference.dispose();
    await rendered.dispose();
    const reloaded=await enter();
    assert.equal(reloaded.quality.mode,'performance');
    assert.equal(reloaded.street.cull,true);
    await list.selectOption('ultra');
    const ultra=await state(p);
    still(reloaded,ultra);
    assert.equal(ultra.quality.mode,'ultra');
    assert(ultra.reduced&&ultra.quality.detail===1&&ultra.quality.compact===software);
    if(!software)assert(ultra.quality.width>light.quality.width);
    assert.equal(await p.evaluate(k=>JSON.parse(localStorage[k]).settings.quality,worldKey),'ultra');
    await snap('ultra');
    if(!software){
      await p.evaluate(()=>{
        const gl=window.probe;
        window.fault=gl.getExtension('WEBGL_lose_context');
        if(!window.fault)throw Error('WEBGL_lose_context indisponible');
        window.fault.loseContext();
      });
      await p.waitForFunction(()=>window.__odilon.state.quality.fallback);
      const lost=await state(p);
      assert.equal(lost.renderer,'Canvas 2D');
      assert(lost.quality.compact&&lost.quality.mode==='ultra');
      assert.match(await p.locator('#secours').innerText(),/Canvas 2D/);
      still(ultra,lost);
      await snap('secours');
      await p.evaluate(()=>window.fault.restoreContext());
      await p.waitForFunction(()=>!window.__odilon.state.quality.fallback);
      const restored=await state(p);
      assert.equal(restored.renderer,'WebGL2');
      assert.deepEqual(restored.quality,ultra.quality);
      still(ultra,restored);
      assert(!await p.locator('#secours').isVisible());
      await snap('retour');
    }
    await p.locator('#access summary').click();
    await p.locator('#motion').selectOption('non');
    const normal=await state(p);
    assert(!normal.reduced&&normal.settings.quality==='ultra');
    await p.keyboard.press('Escape');
    await p.waitForFunction(t=>window.__odilon.state.t>t,normal.t);
    const again=await enter();
    assert(!again.reduced&&again.quality.mode==='ultra');
    await list.selectOption('standard');
    const standard=await state(p);
    still(again,standard);
    assert.equal(standard.settings.quality,'standard');
    assert.equal(standard.quality.width,light.quality.width);
    if(!software){
      const reopened=await enter();
      assert.equal(reopened.quality.mode,'standard');
      assert(!reopened.reduced);
    }
    if(software){
      await p.evaluate(()=>{window.blockGL=false});
      await list.selectOption('ultra');
      const restored=await state(p);
      still(standard,restored);
      assert.equal(restored.renderer,'WebGL2');
      assert.equal(restored.quality.mode,'ultra');
      assert(!restored.quality.fallback&&!restored.quality.compact);
      assert(restored.quality.width>light.quality.width);
      assert(!await p.locator('#secours').isVisible());
    }
    assert.deepEqual(errors,[]);
    console.log(where,first.renderer,light.quality.width,'→',ultra.quality.width,
      '· choix, pause, mouvements, mémoire, rendu et continuité OK');
  }finally{await ctx.close()}
}
try{
  await session({disk:false});
  await session({disk:true});
  await session({disk:true,software:true});
}finally{await driver.close()}
