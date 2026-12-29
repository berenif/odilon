// Prise reproductible à 30 i/s et détail des trois passes à 120 i/s.
// node tests/toilette.mjs dist/toilette/apres [dossier des sources web]
import {chromium} from 'playwright';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';

const dir=resolve(process.argv[2]??'dist/toilette/apres');
const root=resolve(process.argv[3]??'docs');
const base='https://balcon.test/';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080},timezoneId:'Europe/Paris'});
  await page.route('**/*',route=>{
    const url=route.request().url();
    if(!url.startsWith(base))return route.abort();
    const file=url.slice(base.length)||'index.html';
    if(file==='presence.js')return route.fulfill({contentType:'text/javascript',body:'// Test'});
    return route.fulfill({path:join(root,file)});
  });
  await page.goto(base);
  console.log(await page.evaluate(async()=>{
    const {Balcony,balconyImages}=await import('./odilon-scene.js');
    const {Odilon}=await import('./odilon-life.js');
    const {createWorld}=await import('./odilon-world.js');
    const {randomSource}=await import('./odilon-feathers.js');
    const {frameOf}=await import('./odilon-stage.js');
    const canvas=document.querySelector('#presence');
    const scene=new Balcony(canvas,await balconyImages(),()=>{});
    const frame=frameOf(innerWidth,innerHeight);
    scene.resize(frame);
    const stamp=Date.parse('2026-05-22T07:05Z');
    const world=createWorld(stamp);
    world.mode='balcon';
    world.bird={site:'pierre',x:0,z:0,face:1};
    const life=new Odilon(world,frame,{now:()=>stamp,random:randomSource(71129),observe:false});
    life.check=life.streetAt=Infinity;
    life.begin({kind:'toilette',alt:0,at:stamp});
    const detail=document.createElement('canvas');
    detail.width=512;
    detail.height=336;
    const ctx=detail.getContext('2d');
    let tick=0;
    window.frameAt=i=>{
      while(tick<i){life.update(1/120);tick++}
      // Garder le niveau de détail initial même si le calcul se fait hors temps réel.
      scene.cost=0;
      scene.draw(life);
      const {head,tip,feet,s,eye,a}=scene.pose;
      const claws=scene.crow.bird.claws().map(v=>({x:feet.x+v.x*s,y:feet.y-v.y*s}));
      const image=i%4===0?canvas.toDataURL('image/jpeg',.98):null;
      let crop=null;
      if(i>=216&&i<780){
        ctx.drawImage(canvas,Math.round(life.feet.x)-269,744,512,336,0,0,512,336);
        crop=detail.toDataURL('image/png');
      }
      return {image,crop,pose:{i,head,tip,claws,eye,comb:a.comb,draw:a.draw,patch:a.patch}};
    };
    return {seed:world.seed,renderer:scene.crow.renderer,feet:life.feet};
  }));
  const shots=[];
  const save=(id,i,data)=>writeFile(join(dir,id+String(i).padStart(4,'0')+(id==='vue'?'.jpg':'.png')),
    Buffer.from(data.split(',')[1],'base64'));
  for(let i=0;i<1200;i++){
    if(i%4&&(i<216||i>=780))continue;
    const {image,crop,pose}=await page.evaluate(i=>window.frameAt(i),i);
    shots.push(pose);
    if(image)await save('vue',i/4,image);
    if(crop)await save('detail',i-216,crop);
    if(i%120===0)console.log(i/120,'s');
  }
  await writeFile(join(dir,'poses.json'),JSON.stringify(shots));
  const contacts=shots.filter((p,i)=>p.comb===1&&shots[i-1].comb<1);
  assert.equal(contacts.length,3);
  console.table(contacts.map(p=>{
    const approach=shots.filter(q=>q.i<=p.i&&p.i-q.i<=.18*120);
    const rise=key=>Math.max(...approach.map(q=>q[key].y))-p[key].y;
    return {secondes:p.i/120,remonteeBecPx:rise('tip'),remonteeTetePx:rise('head')};
  }));
  let drift=0;
  for(const p of shots)for(const [i,claw] of p.claws.entries()){
    const start=shots[0].claws[i];
    drift=Math.max(drift,Math.hypot(claw.x-start.x,claw.y-start.y));
  }
  console.log('Déplacement maximal des griffes (px)',drift);
  assert(drift<.01);
}finally{await browser.close()}
