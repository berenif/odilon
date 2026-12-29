// Mesures sur le canevas rendu. Comparer les mouvements devant le cadre,
// dans les appartements et derrière la butte, sans changer l'heure civile.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch();
const docs=new URL('../docs/',import.meta.url),base='https://scene.test/';
try{
 const page=await browser.newPage({viewport:{width:1672,height:941}});
 await page.route('**/*',r=>{
   const name=r.request().url().slice(base.length)||'index.html';
   return r.fulfill(name==='presence.js'?{contentType:'text/javascript',body:'// test'}:
     {path:fileURLToPath(new URL(name,docs))});
 });
 await page.goto(base);
 const stats=await page.evaluate(async()=>{
   const {Balcony,balconyImages}=await import('./odilon-scene.js');
   const {Odilon}=await import('./odilon-life.js');
   const {frameOf}=await import('./odilon-stage.js');
   const {createWorld}=await import('./odilon-world.js');
   const {randomSource}=await import('./odilon-feathers.js');
   const f=frameOf(1672,941),art=await balconyImages();
   const c=document.querySelector('#presence');
   const scene=new Balcony(c,art,()=>{});scene.resize(f);
   const now=()=>+new Date(2026,4,22,23,0);
   const world=createWorld(now());
   world.mode='repos';world.bird={x:-.23,z:-.23,face:1,site:'pierre'};
   const life=new Odilon(world,f,{now,random:randomSource(123),observe:false});
   const areas={rue:[860,807,275,86],sky:[500,30,760,130],stone:[823,349,69,101],leaves:[201,0,234,390],
     curtain:[11,125,133,595],flat:[951,675,17,14],lamp:[1009,713,8,15],wing:[630,725,151,134]};
   function capture(reduced=false){
     scene.draw(life,{reduced});
     return Object.fromEntries(Object.entries(areas).map(([k,a])=>[k,scene.ctx.getImageData(...a).data]));
   }
   function compare(a,b){
     const result={};
     for(const k of Object.keys(areas)){
       let s=0,n=0,peak=0;
       for(let i=0;i<a[k].length;i+=4){
         const d=Math.abs(a[k][i+1]-b[k][i+1]);
         if(d>3)n++;s+=d;peak=Math.max(d,peak);
       }
       result[k]={average:+(4*s/a[k].length).toFixed(3),changed:n,peak};
     }
     return result;
   }
   const first=capture(),paused=compare(first,capture()),still=capture(true);
   const history=[];
   for(let j=1;j<=6;j++){
     for(let i=0;i<36;i++)life.update(1/24);
     history.push(compare(first,capture()));
   }
   return {paused,reduced:compare(still,capture(true)),history};
 });
 console.log('reduced mode',stats.reduced);
 for(const k of Object.keys(stats.paused))assert.equal(stats.paused[k].peak,0,'pause '+k);
 for(const k of ['sky','curtain','leaves','flat','lamp','rue'])assert.equal(stats.reduced[k].peak,0,'reduced '+k);
 for(const k of ['sky','leaves','curtain','wing','flat','lamp','rue']){
   const peak=Math.max(...stats.history.map(t=>t[k].peak));
   assert(peak>4,k+' shows motion');
   console.log(k,'peak change',peak,'pixels beyond 3/255',Math.max(...stats.history.map(t=>t[k].changed)));
 }
 console.log('night lights on stone',stats.history.map(t=>t.stone));
 // La pénombre mobile agit aussi sur la pierre. La variation due à
 // l'arrondi sRGB reste limitée à un niveau dans cette zone de contraste.
 assert(stats.history.every(t=>t.stone.peak<=1&&t.stone.average<.2),'fixed basilica');
 console.log('Fixed camera and stone, pause and reduced motion OK');
}finally{await browser.close()}
