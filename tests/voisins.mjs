import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {allures,quotidien,seed,since,portraits} from '../atelier/voisins/prises.js';
import {quartier} from '../docs/odilon-quartier.js';
import {timeOutside} from '../docs/odilon-paris.js';
import {project} from '../docs/odilon-voie.js';

// Une modification des trajets peut décaler un geste ou masquer le sujet.
// Retrouver les personnes de chaque prise à l'heure indiquée par le carnet.
const extraits=[
  ['pas',4,a=>a.resident==='abel'&&!a.load&&a.speed>1],
  ['colis',4,a=>a.resident==='abel'&&a.cargo==='parcels'&&a.load>.5],
  ['seuil',1.5,a=>a.resident==='luc'&&a.cargo==='bread'&&a.offset>1.4],
  ['chapeau',4,a=>a.resident==='andre'&&a.speed>0],
  ['course',4,a=>a.resident==='nora'&&a.speed>2],
  ['etages',3,a=>a.resident==='madeleine'&&a.gesture==='upstairs'],
  ['sacoche',3,a=>a.gesture==='bag'],
  ['joue',2.25,a=>a.gesture==='cheek'],
  ['poche',2.25,a=>a.gesture==='pocket'],
  ['attente',11.5,a=>a.resident==='andre'&&a.gesture==='wall'],
  ['recul',3.375,a=>a.gesture==='backstep'&&a.backward],
  ['croisement',5,a=>a.resident==='rose'&&a.duoMode==='split'],
  ['reprise',6.75,a=>a.resident==='felix'&&a.duoMode==='side'&&a.gesture==='talk'],
  ['places',10,a=>a.resident==='rose'&&a.duoMode==='exchange']
];
const rue=quartier(seed,undefined,since);
assert.equal(extraits.length,allures.length);
for(const [i,[,pos,trouver]] of extraits.entries()){
  const {at,titre,cadre:[x,y,k]}=allures[i];
  const {actors}=rue(at+pos,timeOutside(at*1000));
  const encadre=a=>[0,a.height].every(h=>{
    const p=project(a.u,a.v,a.z+h);
    return p.x>x&&p.x<x+400/k&&p.y>y&&p.y<y+360/k;
  });
  const a=actors.find(a=>a.type==='walk'&&encadre(a)&&trouver(a));
  assert(a,titre);
  if(a.duoPartner!=null)assert(actors.some(b=>b.id===a.duoPartner&&encadre(b)),titre);
}

// Pour chaque date du triptyque, l'objet conserve son identité et sa
// position. Dans les chambres, la personne observée doit être chez elle.
const vues={marque:'paint',barriere:'barrier',raccord:'patch',velo:'locked',
  etiquette:'flat',roue:'stripped'};
const pieces={air:['madeleine','air'],arrosoir:['lila','water'],visite:['madeleine','greet'],
  bruit:['pauline','lean']};
const traces=new Map();
assert.equal(new Set(quotidien.map(p=>p.slug)).size,quotidien.length);
for(const {slug,titre,at,duree,pos,cadre:[x,y,k]} of quotidien){
  assert(Number.isFinite(at+x+y+k)&&k>0&&pos>0&&pos<duree,titre);
  if(!(slug in vues||slug in pieces))continue;
  const {facades,actors}=rue(at+pos,timeOutside(at*1000));
  if(slug in vues){
    const e=facades[0].traces.find(e=>e.stage===vues[slug]);
    assert(e,titre);
    if(!traces.has(e.kind))traces.set(e.kind,[e.id,e.v]);
    assert.deepEqual(traces.get(e.kind),[e.id,e.v]);
  }else{
    const [person,action]=pieces[slug];
    const r=facades.flatMap(f=>f.rooms).find(r=>r.person===person&&r.action===action);
    assert(r,titre);
    assert(!actors.some(a=>a.resident===person),titre);
    if(slug==='arrosoir')assert(r.gouttes,titre);
    if(slug==='visite')assert(r.invite&&!actors.some(a=>a.person===r.invite),titre);
  }
}

const file=new URL('../dist/Voisins.html',import.meta.url),out=new URL('../dist/visites/',import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
  const c=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1360,height:875}});
  const page=await c.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message.slice(0,200)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  const ready=async()=>{
    await page.waitForSelector('#image[aria-busy=false]',{timeout:25000});
    assert.deepEqual(errors,[]);
    assert.equal(await page.locator('#attente').isVisible(),false);
  };
  const still=()=>page.locator('canvas').evaluate(canvas=>canvas.toDataURL());
  const seek=pos=>page.locator('#position').evaluate((el,n)=>{
    el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));
  },pos);
  const photo=async name=>{
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),fullPage:true});
  };
  const isolated=process.argv.includes('--https');
  const url=isolated?'https://fichier.invalid/Voisins.html':file.href;
  if(isolated)await page.route(url,r=>r.fulfill({path:fileURLToPath(file)}));
  await page.goto(url);
  await ready();
  assert.equal(await page.locator('#jouer').textContent(),'Lecture');
  for(const [idx,pos,name] of [[0,8,'inconnus'],[1,6,'salut'],[2,17,'conversation'],
                             [3,25,'ensemble'],[4,12,'pluie'],[5,8,'cadre'],
                             [6,17.5,'livraison'],[7,5,'chiens'],[8,7,'decembre'],
                             [9,20,'retard'],[10,12,'course']]){
    if(idx)await page.selectOption('#choisir',String(idx));
    await ready();await seek(pos);await photo(name);
    if(idx===2){
      const first=await still();
      await seek(pos+3);
      assert(first!==await still());
      await seek(pos);
      assert(first===await still());
      await page.click('#vue');assert(first!==await still());
      await page.click('#vue');assert(first===await still());
      await page.click('#jouer');
      await page.waitForFunction(()=>+document.getElementById('position').value>18);
      await page.click('#jouer');
    }
    console.log(name);
  }
  await page.click('#chroniques');await ready();
  const episodes=['lendemain','fournil','pomme','chemin','entraide','antivol','pain','toile','taxi',
    'retour','rideaux','porte','dimanche','famille','absence','chantier','reprise','carton','iris'];
  assert.equal(await page.locator('#choisir option').count(),episodes.length);
  for(const [idx,name] of episodes.entries()){
    if(idx)await page.selectOption('#choisir',String(idx));
    await ready();
    await seek([25,20,4.7,4.2,4.4,8,19,6,9,10,12,10,21,21,31,5,39,9,15][idx]);
    await photo(name);
  }
  await page.click('#ecouter');
  await page.waitForFunction(()=>document.getElementById('ecouter').getAttribute('aria-pressed')==='true');
  await page.click('#ecouter');
  assert.equal(await page.locator('#ecouter').getAttribute('aria-pressed'),'false');
  const mesure=await page.evaluate(async()=>{
    const {paysage}=await import('odilon/docs/odilon-echo.js');
    const ctx=new OfflineAudioContext(2,96000,48000);
    const audio={ctx,enabled:true,master:ctx.destination},sons=paysage();
    const sources=[{kind:'portiere',key:'test',d:343,pan:.55,wet:0,velocity:0}];
    sons.ecouter(audio,{time:0,sources:[]});
    for(let i=1;i<=4;i++)sons.ecouter(audio,{time:i/8,sources});
    const buffer=await ctx.startRendering();
    const piste=i=>buffer.getChannelData(i);
    const energie=p=>p.reduce((s,n)=>s+n*n,0);
    return [energie(piste(0).subarray(0,47999)),energie(piste(0)),energie(piste(1))];
  });
  assert(mesure[0]===0&&mesure[1]>.0001&&mesure[2]>mesure[1]);
  await page.click('#jouer');
  await page.click('#allures');await ready();
  assert.equal(await page.locator('#choisir option').count(),extraits.length);
  assert.equal(await page.inputValue('#vitesse'),'.5');
  await page.selectOption('#vitesse','.25');
  await seek(3);
  const repere=await still();
  await page.click('#avancer');
  assert.equal(await page.inputValue('#position'),'3.125');
  assert.equal(await page.textContent('#temps'),'3,125 s');
  assert(repere!==await still());
  await page.click('#reculer');assert(repere===await still());
  await page.click('#boucle');
  assert.equal(await page.getAttribute('#boucle','aria-pressed'),'true');
  await seek(allures[0].duree-.125);await page.click('#jouer');
  await page.waitForFunction(()=>+document.getElementById('position').value<2);
  await page.click('#jouer');await page.click('#boucle');
  for(const [idx,[name,pos]] of extraits.entries()){
    if(idx)await page.selectOption('#choisir',String(idx));
    await ready();await seek(pos);await photo('allure-'+name);
  }
  await page.click('#quartier');await ready();
  assert.equal(await page.inputValue('#vitesse'),'1');
  assert.equal(await page.locator('#choisir option').count(),quotidien.length);
  for(const [idx,scene] of quotidien.entries()){
    if(idx)await page.selectOption('#choisir',String(idx));
    await ready();await seek(scene.pos);
    assert.equal(await page.textContent('h1'),scene.titre);
    await photo('quartier-'+scene.slug);
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>location.hash='quartier/3');
  await page.waitForFunction(()=>document.getElementById('choisir').value==='2');
  await ready();await seek(3);await page.click('#avancer');
  assert.equal(await page.inputValue('#position'),'3.125');
  assert.equal(await page.textContent('h1'),quotidien[2].titre);
  await photo('quartier-mobile');
  await page.click('#allures');await ready();
  assert.equal(await page.inputValue('#vitesse'),'.25');
  await page.selectOption('#choisir',String(allures.length-1));await ready();await seek(10);
  await photo('allure-mobile');
  await page.evaluate(()=>location.hash='allures/2');
  await page.waitForFunction(()=>document.getElementById('choisir').value==='1');
  await ready();
  assert.equal(await page.textContent('h1'),allures[1].titre);
  await page.click('#habitants');await ready();
  assert(await page.locator('#ralenti').isHidden());
  assert.equal(await page.inputValue('#vitesse'),'1');
  assert.equal(await page.locator('#choisir option').count(),20);
  for(const [i,portrait] of portraits.entries()){
    if(i)await page.selectOption('#choisir',String(i));
    await ready();await seek(6);
    assert.equal(await page.textContent('h1'),portrait.titre);
    await photo('portrait-'+portrait.slug);
  }
  await page.selectOption('#choisir','14');await ready();
  await seek(6);await photo('solene');
  await page.click('#apres');await ready();
  assert.equal(await page.locator('h1').textContent(),'Louise');
  await page.click('#avant');await ready();
  assert.equal(await page.locator('h1').textContent(),'Solène');
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  console.log('Onze scènes, vingt voisins, dix-neuf chroniques, quatorze allures et',
    quotidien.length,'prises du quartier · hors ligne, son, ralenti, boucle et vue mobile vérifiés');
}finally{await browser.close()}
