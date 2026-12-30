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
  console.log('Onze scènes et vingt voisins · hors ligne, pause, relecture et vue mobile vérifiées');
}finally{await browser.close()}
