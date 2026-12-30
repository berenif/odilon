// Contrôle du fichier livré en file://, sans serveur ni accès au carnet.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright';
import {frameOf} from '../docs/odilon-stage.js';
import {cadrage,chaussee,objectif} from '../atelier/cadrage/optique.js';

const dir=new URL('../dist/architecture/',import.meta.url);
const file=new URL('Architecture.html',dir).href;
const out=new URL('vues/',dir);
await mkdir(out,{recursive:true});
const quick=process.argv.includes('--quick');
const survey=JSON.parse(await readFile(new URL('../blender/cadrage/prise.json',import.meta.url)));
const project=objectif(survey);
const views={desktop:{width:1600,height:900},phone:{width:390,height:844}};
const results=[];

// Deux contacts tactiles simulés sur le balcon hors ligne.
async function touchControls(page,ready){
  const session=await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  const send=(type,...points)=>session.send('Input.dispatchTouchEvent',{type,
    touchPoints:points.map(([x,y],id)=>({x,y,id:id+1}))});
  try{
    await page.locator('#compare').tap();
    await ready();
    const reset=page.locator('#reset');
    const box=await page.locator('#left').boundingBox();
    const x=box.x+box.width*.5,y=box.y+box.height*.52;
    await send('touchStart',[x-34,y],[x+34,y]);
    for(const d of [38,46,57,68])await send('touchMove',[x-d,y],[x+d,y]);
    await send('touchEnd');
    await ready();
    assert.equal(await reset.textContent(),'2×');
    await reset.tap();
    assert.equal(await reset.textContent(),'1×');
    await page.locator('#overlay').tap();
    await ready();
    const rect=await page.locator('#pair').boundingBox();
    const a=rect.x+.5*rect.width,b=rect.y+.5*rect.height;
    await send('touchStart',[a,b]);
    for(let i=1;i<=5;i++)await send('touchMove',[a+rect.width*.05*i,b]);
    await send('touchEnd');
    const fraction=Number(await page.locator('#divider').getAttribute('aria-valuenow'));
    assert(Math.abs(fraction-75)<=1,fraction);
    await page.locator('#leave').tap();
    await page.locator('#detail').waitFor({state:'hidden',timeout:2000});
    await ready();
  }finally{
    await session.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await session.detach();
  }
}

async function run(browser,engine,kind,viewport){
  const {width:w,height:h}=viewport;
  const frame=frameOf(w,h),view=cadrage(frame);
  const road=Array.from({length:243},(_,i)=>view.point(project(chaussee(survey,i+310,.9)).photo));
  const touch=kind==='phone'&&engine==='chromium';
  const page=await browser.newPage({viewport,hasTouch:touch,deviceScaleFactor:1,locale:'fr-FR',serviceWorkers:'block',
    timezoneId:'Europe/Paris',reducedMotion:engine==='webkit'?'reduce':'no-preference'});
  page.setDefaultTimeout(18000);
  const issues=[],photos=engine==='chromium';
  await page.route(/^https?:/,route=>route.abort());
  page.on('pageerror',err=>issues.push(err.message.slice(0,200)));
  page.on('request',req=>{if(/^https?:/.test(req.url()))issues.push(req.url().slice(0,120))});
  const $=selector=>page.locator(selector);
  const option=(group,value)=>'[data-'+group+'="'+value+'"]';
  const ready=async()=>{
    await page.waitForFunction(()=>!document.querySelector('[aria-busy=true]'));
    assert.equal(await $('#status').isVisible(),false);
  };
  const click=async selector=>{await $(selector).click();await ready()};
  const pick=async(group,item)=>{
    const selector=option(group,item);
    await click(selector);
    assert.equal(await $(selector).getAttribute('aria-pressed'),'true');
  };
  const choose=async(id,value)=>{await $('#'+id).selectOption(String(value));await ready()};
  const shot=async(label,selector='#presence')=>{
    if(!photos)return;
    const path=new URL(kind+'-'+label+'.png',out);
    if(selector==='#presence'){
      const data=await $(selector).evaluate(c=>c.toDataURL().split(',')[1]);
      await writeFile(path,Buffer.from(data,'base64'));
    }else await writeFile(path,await $(selector).screenshot());
  };
  const layout=async()=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const dims=await page.evaluate(()=>{
      const body=document.documentElement,detail=document.getElementById('detail');
      const el=detail.open?detail:body;
      return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,innerWidth,innerHeight];
    });
    const [dx,dy,width,height]=dims;
    assert(dx<=1,engine+' · débordement horizontal '+dims);
    if(width>=375&&height>=380)assert(dy<=1,engine+' · débordement vertical '+dims);
  };
  const visible=async label=>assert.equal(await $('#'+label).isVisible(),true,label);
  const fingerprint=async id=>$('#'+id).evaluate(c=>{
    const g=c.getContext('2d'),buf=g.getImageData(0,0,c.width,c.height).data;
    let sum=0;
    for(let i=0;i<buf.length;i+=412)sum=(Math.imul(sum,31)+buf[i]+buf[i+1]*5+buf[i+2]*19)>>>0;
    return sum;
  });
  const pair=()=>Promise.all(['left','right'].map(fingerprint));
  // WebKit peut arrondir un canal sur quelques pixels après un redimensionnement.
  // Vérifier chaque canal au retour, conserver la comparaison binaire pendant
  // les gestes qui ne redimensionnent pas les deux toiles.
  const compareOriginal=async(save=false)=>{
    const errors=await page.evaluate(save=>['left','right'].map(id=>{
      const c=document.getElementById(id);
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height);
      if(save)c.original=data;
      const a=c.original;
      if(a.width!==c.width||a.height!==c.height)return {size:false};
      let changed=0,peak=0;
      for(let i=0;i<data.data.length;i++){
        const d=Math.abs(a.data[i]-data.data[i]);
        if(d>0){changed++;peak=Math.max(d,peak)}
      }
      return {fraction:changed/a.data.length,peak};
    }),save);
    for(const entry of errors)assert(entry.peak<=1&&entry.fraction<.001,JSON.stringify(entry));
  };
  const selected=async group=>lastAttr('[data-'+group+'][aria-pressed=true]','data-'+group);
  const lastAttr=(s,a)=>$(s).getAttribute(a);
  try{
    await page.goto(file);
    await $('#status').waitFor({state:'hidden'});
    await page.evaluate(()=>document.fonts.ready);
    await ready();
    assert.equal(await selected('size'),kind);
    assert.deepEqual(await $('#presence').evaluate(el=>[el.width,el.height]),[w,h]);
    await layout();
    await shot('jour');
    await choose('bird','away');
    await shot('ville');
    const base=await fingerprint('presence');
    // La ville doit remplir exactement la même ouverture que dans l’étude
    // de cadrage. Comparer les échantillons de la rue avec et sans l’oiseau.
    const samples=()=>$('#presence').evaluate((el,points)=>{
      const ctx=el.getContext('2d');
      return points.map(([x,y])=>Array.from(ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data));
    },road);
    const before=await samples();
    for(const bird of ['rest','perched']){
      await choose('bird',bird);
      assert.notEqual(await fingerprint('presence'),base);
      assert.deepEqual(await samples(),before);
    }
    await choose('bird','away');
    await pick('sky','est');
    await shot('est');
    const east=await fingerprint('presence');
    await pick('sky','ouest');
    await shot('ouest');
    const west=await fingerprint('presence');
    assert.equal(new Set([base,east,west]).size,3);
    await pick('sky','brume');
    await shot('brume');
    await pick('layer','clay');
    assert.equal(await selected('sky'),'jour');
    assert(await $(option('sky','brume')).isDisabled());
    await shot('platre');
    assert.notEqual(await fingerprint('presence'),base);
    await pick('sky','ouest');
    await pick('layer','material');
    assert.equal(await fingerprint('presence'),west);
    for(const layer of ['photo','outline']){
      await pick('layer',layer);
      await shot(layer);
      assert(await $(option('sky','est')).isDisabled());
      assert.notEqual(await fingerprint('presence'),base);
    }
    await page.evaluate(()=>{
      // Les décodages concurrents ne doivent pas ramener une ancienne vue.
      for(const value of ['material','clay','photo','outline','material'])
        document.querySelector('[data-layer="'+value+'"]').click();
      document.querySelector('[data-sky="jour"]').click();
    });
    await ready();
    assert.equal(await fingerprint('presence'),base);
    await click('#info');
    await visible('notes');
    assert.equal(await $('#marks tr').count(),14);
    assert((await $('#rays').textContent()).includes('colonnes 2, 3, 4'));
    await page.keyboard.press('Escape');
    // La loupe part du même point depuis un clic ou le menu de sujets.
    await click('#compare');
    await visible('detail');
    await layout();
    assert.equal(await selected('mode'),'light');
    assert.equal(await $('#resolution').textContent(),'Détail HD');
    await shot('portique','#pair');
    const original=await pair();
    await compareOriginal(true);
    assert.notEqual(...original);
    await click('#overlay');
    await visible('divider');
    await layout();
    const ratio=async()=>Number(await lastAttr('#divider','aria-valuenow'));
    const area=await $('#pair').boundingBox();
    const hit=async n=>page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,
      [area.x+area.width*n,area.y+area.height*.35]);
    assert.equal(await ratio(),50);
    assert.deepEqual(await $('#left').boundingBox(),await $('#right').boundingBox());
    assert.equal(await hit(.25),'left');
    assert.equal(await hit(.75),'right');
    const aligned=await pair();
    await page.keyboard.press('End');
    assert.equal(await ratio(),100);
    assert.equal(await hit(.75),'left');
    await page.keyboard.press('Home');
    assert.equal(await ratio(),0);
    assert.equal(await hit(.25),'right');
    await page.keyboard.press('ArrowRight');
    assert.equal(await ratio(),1);
    assert.equal(await $('#spot').inputValue(),'0');
    await page.mouse.move(area.x+.01*area.width,area.y+.5*area.height);
    await page.mouse.down();
    await page.mouse.move(area.x+.67*area.width,area.y+.5*area.height,{steps:5});
    await page.mouse.up();
    assert(Math.abs(await ratio()-67)<=1);
    assert.deepEqual(await pair(),aligned);
    await page.keyboard.press('s');
    await ready();
    assert(!await $('#divider').isVisible());
    await compareOriginal();
    await click('#plus');
    const zoomed=await pair();
    assert(zoomed.every((hash,i)=>hash!==original[i]));
    const box=await $('#right').boundingBox();
    await page.mouse.move(box.x+box.width*.5,box.y+box.height*.52);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.7,box.y+box.height*.34,{steps:4});
    await page.mouse.up();
    assert((await pair()).every((v,i)=>v!==zoomed[i]));
    await click('#reset');
    await compareOriginal();
    await page.keyboard.press('ArrowRight');
    await ready();
    assert.equal(await $('#spot').inputValue(),'1');
    await choose('spot',2);
    await shot('lucarne','#pair');
    for(const mode of ['direct','surface','model','photo','air']){
      await pick('mode',mode);
      assert.notEqual(...await pair());
      if(mode==='direct')await shot('ombre','#pair');
      if(mode==='photo'){
        await click('#overlay');
        await shot('superposition','#pair');
        await click('#overlay');
      }
    }
    await choose('spot',9);
    assert.equal(await $('#resolution').textContent(),'Détails');
    assert(await $(option('mode','photo')).isDisabled());
    await pick('mode','light');
    if(photos&&kind==='desktop'){
      const renders=new Set();
      for(let i=0;i<await $('#spot option').count();i++){
        await choose('spot',i);
        const [left,right]=await pair();
        assert.notEqual(left,right);
        renders.add(left);
      }
      assert.equal(renders.size,13);
    }
    await click('#leave');
    const [x,y]=view.point(kind==='desktop'?[2757,2447]:[1421,3047]);
    const client=await $('#presence').boundingBox();
    await page.mouse.click(client.x+x*client.width/w,client.y+y*client.height/h);
    await $('#detail').waitFor({state:'visible'});
    await ready();
    assert.equal(await $('#spot').inputValue(),kind==='desktop'?'2':'0');
    await page.keyboard.press('Escape');
    await click('#full');
    await visible('back');
    await layout();
    assert.equal(await fingerprint('presence'),base);
    await page.keyboard.press('Escape');
    await visible('compare');
    await click('#play');
    assert.equal(await lastAttr('#play','aria-label'),'Pause');
    await click('#compare');
    assert.equal(await lastAttr('#play','aria-label'),'Reprendre');
    await click('#leave');
    await pick('size',kind==='phone'?'desktop':'phone');
    assert.equal(await lastAttr('#play','aria-label'),'Reprendre');
    await pick('size',kind);
    await choose('bird','away');
    assert.equal(await fingerprint('presence'),base);
    if(photos&&kind==='phone'){
      await touchControls(page,ready);
      assert.equal(await fingerprint('presence'),base);
      for(const [width,height] of [[320,568],[360,740],[414,896],[768,1024],[844,390],[667,375],[1024,630],[1280,720]]){
        await page.setViewportSize({width,height});
        await layout();
        await click('#compare');
        await layout();
        await click('#overlay');
        await layout();
        await click('#leave');
      }
    }
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.deepEqual(issues,[]);
    const stats={engine,kind,road:road.length,layers:4,comparisons:6,subjects:13,overlay:true,touch};
    results.push(stats);
    console.log(stats);
  }finally{await page.close()}
}

for(const engine of quick?[chromium]:[chromium,webkit,firefox]){
  const browser=await engine.launch();
  try{
    for(const [kind,viewport] of Object.entries(views))await run(browser,engine.name(),kind,viewport);
  }finally{await browser.close()}
}
await writeFile(new URL('controle-navigateurs.json',dir),JSON.stringify(results,null,2)+'\n');
