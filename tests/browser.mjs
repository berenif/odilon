// Exécuter avec npm run test:browser. Aucun contact avec un site distant.
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium,firefox,webkit} from 'playwright';
import {weatherURL} from '../docs/odilon-meteo.js';
import {whereabouts,worldKey} from '../docs/odilon-world.js';

const root=new URL('../',import.meta.url);
const docs=new URL(process.env.ODILON_SITE??'docs/',root);
const files=new Set((await readdir(docs,{recursive:true})).map(name=>name.replaceAll(sep,'/')));
const standalone=new URL('dist/Odilon.html',root);
const isolated=process.argv.includes('--https');
const offline=isolated?'https://fichier.invalid/Odilon.html':standalone.href;
const base='https://berenif.github.io/odilon/';
const noon=Date.UTC(2026,4,22,10,5);
const state=page=>page.evaluate(()=>window.__odilon.state);
async function open(page,url){
  await page.goto(url);
  if(url===base+'presence.html')await page.waitForURL(base);
  await page.waitForFunction(()=>window.__odilon?.state.ready||window.__odilon?.state.failed);
  const s=await state(page);
  assert(s.ready&&!s.failed&&s.automatic);
  return s;
}

// La page et ses modules doivent fonctionner dans le sous-répertoire du projet.
// Servir les vrais fichiers sous leurs URL publiques.
async function session(browser,disk=false,reduced=false){
  const viewport=disk?{width:1280,height:800}:{width:390,height:844};
  const context=await browser.newContext({locale:'fr-FR',viewport,hasTouch:true,deviceScaleFactor:1.5,
    reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
  const errors=[],requested=new Set();
  context.on('page',page=>page.on('pageerror',err=>errors.push(err.message.slice(0,200))));
  context.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url().slice(0,140)])});
  await context.route(/^https?:/,route=>{
    const url=route.request().url();
    if(isolated&&disk&&url===offline)return route.fulfill({path:fileURLToPath(standalone)});
    if(url===weatherURL)return route.abort();
    if(!disk&&url.startsWith(base)){
      const name=url.slice(base.length)||'index.html';
      if(files.has(name)&&name!=='vendor'){
        requested.add(name);
        return route.fulfill({path:fileURLToPath(new URL(name,docs)),
          headers:{'X-Content-Type-Options':'nosniff'}});
      }
    }
    errors.push('Requête imprévue '+url.slice(0,180));
    return route.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(45000);
  return {page,context,errors,requested};
}

async function controls(browser,disk){
  const {page,context,errors,requested}=await session(browser,disk,true);
  try{
    await page.clock.setFixedTime(noon);
    const first=await open(page,disk?offline:base);
    if(disk)await context.setOffline(true);
    assert(first.head&&first.feet&&first.reduced);
    assert.equal(await page.title(),'Le balcon d’Odilon');
    // Le regard spontané à l’ouverture peut modifier le carnet jusqu’à
    // 0,21 + 1,73 s. Mesurer ensuite le seul effet du geste sur la fenêtre.
    await page.waitForFunction(()=>window.__odilon.state.t>2);
    const entry=await state(page);
    // Le port Windows de WebKit fourni avec Playwright peut être livré
    // sans Web Audio. Vérifier alors le repli silencieux après le geste.
    const silent=process.platform==='win32'&&browser.browserType()===webkit&&
      await page.evaluate(()=>typeof AudioContext==='undefined');
    await page.touchscreen.tap(entry.head.x,entry.head.y);
    if(silent){
      const muted=await state(page);
      assert.equal(muted.audio,'indisponible');
      assert(!muted.ambienceReady&&!muted.failed);
      console.log('WebKit Windows sans Web Audio · repli silencieux vérifié');
    }else{
      await page.waitForFunction(()=>window.__odilon.state.audio==='prêt'&&window.__odilon.state.ambienceReady);
    }
    await page.mouse.move(entry.head.x,entry.head.y);
    assert.deepEqual((await state(page)).bond,entry.bond);
    await page.tap('#fixture');
    assert((await state(page)).reading);
    // Seule la page en ligne propose les autres vues. Les sources restent repliées.
    const expected=disk?[]:['new-york/','le-quartier/'];
    for(const selector of ['#reglages a:not(details a)','#reglages a:visible']){
      const links=await page.locator(selector).evaluateAll(items=>items.map(a=>a.getAttribute('href')));
      assert.deepEqual(links,expected);
    }
    await page.tap('#sound');
    assert.equal((await state(page)).settings.sound,false);
    if(disk)await page.keyboard.press('Escape');
    else await page.tap('#close');
    await page.waitForFunction(()=>!window.__odilon.state.reading);
    await page.keyboard.press('p');
    assert((await state(page)).paused);
    await page.keyboard.press('p');
    assert(!(await state(page)).paused);
    if(!disk){
      for(const map of ['nuages','ciel','versants','relief'])assert(requested.has('lumiere/'+map+'.webp'));
      assert(Array.from(requested).filter(p=>p.startsWith('lumiere/soleil-')).length<=4);
      for(const path of files){
        if(path==='balcon-sw.js')continue; // vérifié sur un serveur local avec les Service Workers activés
        if(path.startsWith('controle/')||path.startsWith('new-york/')||path.startsWith('le-quartier/')||/^odilon-(central|camera|manhattan|mobilite|projection|prise|avenue)\.js$/.test(path)){
          assert(!requested.has(path),'Outil de contrôle chargé dans le jeu · '+path);
          continue;
        }
        if(path.startsWith('lumiere/')&&path.endsWith('.webp'))continue;
        if(silent&&path.endsWith('.mp3'))continue;
        if(/\.(?:js|css|mp3|webp)$/.test(path))assert(requested.has(path),path);
      }
      const back=await open(page,base+'presence.html');
      assert.equal(back.settings.sound,false);
      assert.equal(back.bond.visits,1);
      // Relever la toute première image de la rotation, avant le retour
      // du calcul de lumière. Aucune façade ne doit céder la place au ciel.
      await page.keyboard.press('p');
      await page.evaluate(()=>{
        const c=document.querySelector('#presence');
        const portrait=c.toDataURL();
        window.addEventListener('resize',()=>{window.portraitIntact=c.toDataURL()===portrait},{once:true});
      });
      await page.setViewportSize({width:844,height:390});
      await page.waitForFunction(()=>window.portraitIntact!=null);
      assert(await page.evaluate(()=>window.portraitIntact));
      await page.waitForFunction(()=>document.querySelector('#presence').width===844*devicePixelRatio);
      const landscape=await state(page);
      assert(landscape.paused&&landscape.light.crop.w>back.light.crop.w);
      await page.keyboard.press('p');
      await page.keyboard.press('g');
      assert((await state(page)).reading);
      // Sur un petit écran avec le texte agrandi, les listes doivent rester
      // dans leurs lignes, sans défilement horizontal du panneau.
      await page.setViewportSize({width:320,height:568});
      await page.evaluate(()=>document.documentElement.style.fontSize='24px');
      await page.tap('#qualite summary');
      await page.selectOption('#quality','performance');
      await page.tap('#access summary');
      assert.equal(await page.locator('#reglages').evaluate(e=>e.scrollWidth-e.clientWidth),0);
      for(const field of ['#quality','#motion']){
        assert(await page.locator(field).evaluate(e=>e.getBoundingClientRect().right<=e.parentElement.getBoundingClientRect().right+1),field);
      }
      // Au repos, le choix explicite prime sur le système, pour les boutons
      // comme pour la scène. « Selon l’appareil » suit aussi un changement à chaud.
      const idleControls=async reduced=>{
        assert.equal((await state(page)).reduced,reduced);
        const opacity=await page.locator('#fixture,#regard').evaluateAll(nodes=>nodes.map(node=>{
          node.classList.add('idle');
          for(const animation of node.getAnimations())animation.finish();
          const value=getComputedStyle(node).opacity;
          node.classList.remove('idle');
          return value;
        }));
        assert.deepEqual(opacity,reduced?['1','1']:['0','0']);
      };
      await page.selectOption('#motion','non');
      await idleControls(false);
      await page.selectOption('#motion','auto');
      await idleControls(true);
      await page.emulateMedia({reducedMotion:'no-preference'});
      // Dans les deux sens, attendre la notification du système en mode
      // automatique avant de vérifier l'état de la scène et des boutons.
      await page.waitForFunction(()=>!document.body.classList.contains('reduced'));
      await idleControls(false);
      await page.selectOption('#motion','oui');
      await idleControls(true);
      await page.selectOption('#motion','auto');
      await idleControls(false);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>document.body.classList.contains('reduced'));
      await idleControls(true);
      await page.keyboard.press('Escape');
      // À 200 %, « Revenir au balcon » doit tenir entre les deux commandes.
      await page.evaluate(()=>document.documentElement.style.fontSize='32px');
      await page.keyboard.press('r');
      const label=page.locator('#regard span');
      assert.equal(await label.textContent(),'Revenir au balcon');
      const box=await label.boundingBox(),right=await page.locator('#fixture').boundingBox();
      assert(box.x+box.width<right.x&&box.y+box.height<=page.viewportSize().height);
    }else assert(!await page.evaluate(()=>navigator.onLine));
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),first.renderer,disk?'hors ligne':'/odilon/','· commandes et navigation OK');
  }finally{await context.close()}
}

async function observe(browser){
  const {page,context,errors}=await session(browser);
  try{
    // Seule la date civile change. Les deux premières minutes s’écoulent en temps réel.
    await page.clock.install({time:noon});
    const first=await open(page,base);
    assert(first.head&&!first.absent&&!first.sleeping&&!first.reduced);
    await page.waitForFunction(()=>window.__odilon.state.t>=120,null,{polling:500,timeout:240000});
    const last=await state(page);
    const kinds=new Set(last.finished.filter(row=>row.at<=120).map(row=>row.kind));
    console.log('Deux minutes sans intervention ·',Array.from(kinds).join(', '));
    assert(kinds.size>=3);
    assert.equal(last.bond.visits,1);
    const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),worldKey);
    function next(at,mode,increment=60000){
      for(let n=0;n<240;n++){
        const time=at+increment*n;
        if(whereabouts(saved,time)===mode)return time;
      }
      assert.fail('Plage horaire introuvable pour '+mode);
    }
    async function returnAt(at,mode,visits){
      await page.goto('about:blank');
      await page.clock.setSystemTime(at);
      const s=await open(page,base);
      assert.equal(s.mode,mode);
      assert.equal(s.bond.visits,visits);
      assert(s.bond.trust>=last.bond.trust);
      assert.equal(s.sleeping,mode==='repos');
      assert.equal(!!s.head,mode!=='absent');
      return s;
    }
    const away=next(noon+3*3600000,'absent');
    await returnAt(away,'absent',2);
    await returnAt(next(away+5*60000,'balcon'),'balcon',3);
    const night=next(Date.UTC(2026,4,22,21,48),'repos',86400000);
    const roost=await returnAt(night,'repos',4);
    const later=await returnAt(night+24*60000,'repos',5);
    assert.deepEqual(later.bird,roost.bird);
    await returnAt(next(night+366*86400000+12*3600000,'balcon'),'balcon',6);
    assert.deepEqual(errors,[]);
    console.log('Absence, retour, dortoir et visite un an plus tard OK');
  }finally{await context.close()}
}

for(const engine of process.argv.includes('--chromium')?[chromium]:[chromium,firefox,webkit]){
  const browser=await engine.launch();
  try{
    await controls(browser,false);
    await controls(browser,true);
    if(engine===chromium&&process.argv.includes('--observe'))await observe(browser);
  }finally{await browser.close()}
}
