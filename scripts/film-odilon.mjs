// Plan rapproché à vitesse réelle. Chaque image repart de la pose du
// balcon. La météo, le perchoir et le hasard sont fixés pour la comparaison.
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {film} from '../tests/tirage.mjs';
import assert from 'node:assert/strict';

const root=new URL('../',import.meta.url),site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL(process.env.ODILON_RESULTATS??'dist/repos/',root);
const preview=process.argv.includes('--poses'),software=process.argv.includes('--canvas');
const base='https://odilon.invalid/';
const browser=await chromium.launch();
const count=350;
await mkdir(out,{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:1200,height:900},deviceScaleFactor:2.5,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route(/^https?:/,r=>{
    const url=r.request().url();
    if(!url.startsWith(base))return r.abort();
    const path=url.slice(base.length)||'index.html';
    if(path==='presence.js')return r.fulfill({contentType:'text/javascript',body:''});
    return r.fulfill({path:fileURLToPath(new URL(path,site))});
  });
  if(software)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){
      return k==='webgl2'?null:get.call(this,k,...args);
    };
  });
  await page.goto(base);
  const renderer=await page.evaluate(async()=>{
    const {Balcony,balconyImages}=await import('./odilon-scene.js');
    const {parisView}=await import('./odilon-lumiere.js');
    const {illumination}=await import('./odilon-paris.js');
    const {Odilon}=await import('./odilon-life.js');
    const {createWorld}=await import('./odilon-world.js');
    const {randomSource}=await import('./odilon-feathers.js');
    const {frameOf}=await import('./odilon-stage.js');
    const {report,dry}=await import('./controle/pointe.js');
    const [art,city]=await Promise.all([balconyImages(),parisView()]);
    const at=Date.UTC(2026,5,21,6,36),station=dry(at);
    station.report=report(at,.07,28900,.88,131,0,6.1);
    const f=frameOf(innerWidth,innerHeight),canvas=document.querySelector('#presence');
    const world=createWorld(at);
    world.mode='balcon';
    world.seed=553;
    world.bird={site:'pierre',x:.055,z:-.65,face:1};
    for(const item of Object.values(world.items))item.active=false;
    const life=new Odilon(world,f,{now:()=>at,random:randomSource(world.seed),observe:false,station});
    life.delay=life.check=life.streetAt=Infinity;
    const scene=new Balcony(canvas,art,()=>{},city);
    scene.resize(f,'ultra');
    await city.request(f,illumination(life.weather,0),{instant:true,t:0});
    // Garder le même tirage de Paris pendant l'étude de la corneille.
    // La mise au point est sur la pierre, au premier plan.
    const draw=city.draw;
    city.street=()=>{};
    city.draw=(c,...args)=>{
      c.save();
      c.filter='blur('+Math.round(scene.r*3.4)+'px)';
      draw(c,...args);
      c.restore();
    };
    const close=document.createElement('canvas'),ctx=close.getContext('2d',{alpha:false});
    close.width=1200;
    close.height=720;
    const left=Math.round((life.feet.x-250)*scene.r),top=canvas.height-300*scene.r;
    let frame=0,anchors;
    window.pose=i=>{
      while(frame<i){life.update(1/25);frame++}
      scene.draw(life,{managed:true,cityTime:0});
      const claws=JSON.stringify(scene.crow.bird.toeEnds());
      if(anchors&&claws!==anchors)throw Error('Glissement des griffes à '+life.t);
      anchors=claws;
      ctx.drawImage(canvas,left,top,500*scene.r,300*scene.r,0,0,1200,720);
      const {breath,restLoad=0,gust}=scene.pose.a;
      return {image:close.toDataURL('image/png').split(',')[1],breath,restLoad,gust};
    };
    return scene.crow.renderer;
  });
  console.log(renderer);
  const clip=preview?null:film(new URL('Odilon.mp4',out),count);
  try{
    for(let i=0;i<count;i++){
      const sample=[0,17,60,101,168,250,266,336].includes(i);
      if(!sample&&preview)continue;
      const {image,...pose}=await page.evaluate(n=>window.pose(n),i);
      if(sample){
        console.log(i,...Object.values(pose).map(v=>v.toFixed(2)));
        await writeFile(new URL(i+'.png',out),Buffer.from(image,'base64'));
      }
      if(clip)await clip.frame(image);
    }
  }finally{if(clip)await clip.end()}
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
