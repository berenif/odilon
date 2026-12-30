import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';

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
  await page.setViewportSize({width:390,height:844});
  await page.click('#habitants');await ready();
  assert.equal(await page.locator('#choisir option').count(),20);
  await page.selectOption('#choisir','14');await ready();
  await seek(6);await photo('solene');
  await page.click('#apres');await ready();
  assert.equal(await page.locator('h1').textContent(),'Louise');
  await page.click('#avant');await ready();
  assert.equal(await page.locator('h1').textContent(),'Solène');
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  console.log('Onze scènes, vingt voisins et dix-neuf chroniques · hors ligne, son, pause, relecture et vue mobile vérifiés');
}finally{await browser.close()}
