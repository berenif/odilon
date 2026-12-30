// Ouvrir le véritable fichier autonome, sans serveur, ni dépendance réseau.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright';
import {frameOf} from '../docs/odilon-stage.js';
import {cadrage,chaussee,objectif} from '../atelier/cadrage/optique.js';

const dir=new URL('../dist/camera/',import.meta.url);
const file=new URL('Cadrage.html',dir).href;
const survey=JSON.parse(await readFile(new URL('../blender/cadrage/prise.json',import.meta.url)));
const project=objectif(survey);
const views={desktop:{width:1600,height:900},phone:{width:390,height:844}};
const results=[];
const quick=process.argv.includes('--quick');

async function run(browser,name,kind,viewport){
  const {width:w,height:h}=viewport;
  const frame=frameOf(w,h);
  const {point,x,height}=cadrage(frame);
  const road=Array.from({length:243},(_,i)=>point(project(chaussee(survey,i+310,.9)).photo));
  // Sur Windows, le mode hors connexion de WebKit bloque aussi file://.
  // Intercepter HTTP(S) dans les trois moteurs et signaler toute tentative.
  const page=await browser.newPage({viewport,deviceScaleFactor:1,locale:'fr-FR',serviceWorkers:'block',
    timezoneId:'Europe/Paris',reducedMotion:name==='webkit'?'reduce':'no-preference'});
  const issues=[];
  await page.route(/^https?:/,route=>route.abort());
  page.on('pageerror',err=>issues.push(err.message.slice(0,200)));
  page.on('request',req=>{if(/^https?:/.test(req.url()))issues.push(req.url().slice(0,140))});
  const press=async(key,value)=>page.locator('[data-'+key+'="'+value+'"]').click();
  const shot=async label=>{
    if(name!=='chromium')return;
    const raw=await page.locator('#presence').evaluate(el=>el.toDataURL().split(',')[1]);
    await writeFile(new URL(kind+'-'+label+'.png',dir),Buffer.from(raw,'base64'));
  };
  try{
    await page.goto(file);
    await page.locator('#status').waitFor({state:'hidden',timeout:15000});
    assert.equal(await page.locator('[data-size][aria-pressed=true]').getAttribute('data-size'),kind);
    const props=await page.locator('#presence').evaluate(el=>[el.width,el.height]);
    assert.deepEqual(props,[w,h]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await press('bird','away');
    await shot('away');
    await page.evaluate(({x,height,road,capture})=>{
      const canvas=document.querySelector('#presence');
      const ctx=canvas.getContext('2d');
      const image=()=>ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const background=image();
      const different=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>30;
      const left=Math.round(x-.105*height),top=Math.round(height*.094);
      const width=Math.round(.18*height),rows=Math.round(.59*height);
      const area=()=>ctx.getImageData(left,top,width,rows).data;
      const sample=area();
      const changed=()=>{
        const a=area();
        for(let i=0;i<a.length;i+=4)if(different(a,sample,i))return true;
        return false;
      };
      const bird=()=>{
        const a=image();
        let pixels=0,totalX=0;
        for(let y=Math.floor(.69*height);y<height-2;y+=2)for(let u=0;u<canvas.width;u+=2){
          const i=4*(u+canvas.width*y);
          if(different(a,background,i)){
            pixels++; totalX+=u;
          }
        }
        let hidden=0;
        for(const [x,y] of road){
          if(different(a,background,4*(Math.floor(x)+canvas.width*Math.floor(y))))hidden++;
        }
        return {pixels,center:totalX/pixels,hidden};
      };
      const frames=[];
      const watch=()=>{
        const {center,hidden}=bird();
        frames.push({moved:changed(),center,hidden});
        if(capture&&hidden>80&&!window.audit.cross)window.audit.cross=canvas.toDataURL().split(',')[1];
        if(document.querySelector('#action').textContent==='Pause')requestAnimationFrame(watch);
      };
      window.audit={changed,bird,frames,watch};
    },{x,height,road,capture:name==='chromium'});
    for(const stance of ['perched','rest']){
      await press('bird',stance);
      await shot(stance);
      const state=await page.evaluate(()=>window.audit.bird());
      assert(state.pixels>1000,'silhouette absente');
      assert.equal(state.hidden,0,`${name} ${kind} ${stance} · chaussée masquée`);
      assert(!await page.evaluate(()=>window.audit.changed()));
    }
    await press('bird','away');
    await page.locator('#center').click();
    assert(await page.evaluate(()=>window.audit.changed()));
    await shot('centered');
    await page.locator('#center').click();
    assert(!await page.evaluate(()=>window.audit.changed()));
    for(const view of ['before','trace','photo']){
      await press('layer',view);
      assert(await page.evaluate(()=>window.audit.changed()));
      await shot(view);
    }
    await page.locator('#mix').fill('40');
    assert.equal(await page.locator('#amount').textContent(),'40 %');
    await press('layer','model');
    assert(!await page.evaluate(()=>window.audit.changed()));
    await page.locator('#info').click();
    await page.locator('#notes').waitFor({state:'visible'});
    const controls=page.locator('#site optgroup').last().locator('option');
    assert.equal(await controls.count(),survey.holdouts.length);
    for(const [label,u,v,z,px,py] of survey.holdouts){
      await page.locator('#site').selectOption({label});
      const [a,b]=project([u,v,z]).photo;
      const delta=(Math.hypot(a-px,b-py)*height/survey.image[1]).toFixed(1).replace('.',',');
      assert((await page.locator('#error').textContent()).includes(delta+' px'));
    }
    const detail=()=>page.locator('#detail').evaluate(el=>el.toDataURL().length);
    const length=await detail();
    await press('detail','photo');
    assert.notEqual(await detail(),length);
    await press('detail','model');
    assert.notEqual(await detail(),length);
    await page.locator('#notes form button').click();
    await page.locator('#focus').click();
    const box=await page.locator('#presence').boundingBox();
    assert(Math.abs(box.width-w)<1&&Math.abs(box.height-h)<1);
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#action').textContent(),'Reprendre');
    await page.keyboard.press('Escape');
    await page.locator('header').waitFor({state:'visible'});
    const other=kind==='desktop'?'phone':'desktop';
    await press('size',other);
    assert.equal(await page.locator('#action').textContent(),'Reprendre');
    await press('size',kind);
    await press('bird','away');
    await press('bird','cross');
    await page.evaluate(()=>window.audit.watch());
    await page.waitForFunction(()=>document.querySelector('#action').textContent==='Rejouer',null,{timeout:35000});
    const frames=await page.evaluate(()=>window.audit.frames);
    assert(frames.length>4&&frames.every(f=>!f.moved),'déplacement de la vue pendant la marche');
    const displacement=frames.at(-1).center-frames[0].center;
    assert(displacement>w*.25,'la traversée doit passer devant la rue');
    assert(frames.some(f=>f.hidden>80),'la silhouette doit passer devant la chaussée');
    if(name==='chromium'){
      const raw=await page.evaluate(()=>window.audit.cross);
      await writeFile(new URL(kind+'-cross.png',dir),Buffer.from(raw,'base64'));
    }
    await shot('after');
    await press('size',other);
    assert.equal(await page.locator('#action').textContent(),'Rejouer');
    await press('bird','away');
    await press('size',kind);
    assert(!await page.evaluate(()=>window.audit.changed()),'le changement de format doit être réversible');
    assert.deepEqual(issues,[]);
    const stats={name,kind,frames:frames.length,displacement:Math.round(displacement),visible:road.length};
    results.push(stats);
    console.log(stats);
  }finally{await page.close()}
}

for(const engine of quick?[chromium]:[webkit,chromium,firefox]){
  const browser=await engine.launch();
  try{
    for(const [kind,viewport] of Object.entries(views))await run(browser,engine.name(),kind,viewport);
  }finally{await browser.close()}
}
await writeFile(new URL('controle-navigateurs.json',dir),JSON.stringify(results,null,2)+'\n');
