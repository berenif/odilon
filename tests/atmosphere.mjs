// Mesures sur le canevas rendu. Comparer les mouvements devant le cadre,
// dans les appartements, derrière la butte et au carrefour de la rue Laffitte.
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
 // À travers la brume, l'aile qui repasse sur le corps doit s'effacer
 // dans la même proportion que sa pointe. Comparer toute la silhouette.
 const profiles=await page.evaluate(async()=>{
   const {drawProfile}=await import('./odilon-profils.js');
   const {passage}=await import('./odilon-faune.js');
   const {timeOutside}=await import('./odilon-paris.js');
   const day={...timeOutside(Date.UTC(2026,5,15,12)),rain:0,wind:.43};
   const night={...day,h:day.dusk+.47};
   const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
   c.width=c.height=256;
   const metrics={};
   for(const [t,weather] of [[4.5,day],[17.879,day],[38.05,day],[4.5,night]]){
     const pose=passage(t,weather);
     let error=0,peak=255;
     for(const scale of [1,2.5])for(const sign of [-1,1])for(const phase of [.05,.31,.67,.85]){
       const draw=(alpha,parent)=>{
         g.resetTransform();
         g.clearRect(0,0,256,256);
         g.setTransform(scale,0,0,scale,128.35,127.75);
         g.globalAlpha=parent;
         drawProfile(g,{...pose,alpha,sign,phase},0,0,23);
         return g.getImageData(0,0,256,256).data;
       };
       const full=draw(1,1),haze=draw(.3,1),layer=draw(1,.3);
       let max=0;
       for(let i=3;i<full.length;i+=4){
         max=Math.max(max,full[i]);
         error=Math.max(error,Math.abs(haze[i]-.3*full[i]),Math.abs(layer[i]-haze[i]));
       }
       peak=Math.min(peak,max);
     }
     metrics[pose.kind]={peak,error};
   }
   return metrics;
 });
 console.log('Silhouettes',profiles);
 assert.deepEqual(Object.keys(profiles),['martinet','pigeon','crecerelle','pipistrelle']);
 for(const [kind,{peak,error}] of Object.entries(profiles))assert(peak>190&&error<=2,kind);
 const stats=await page.evaluate(async()=>{
   const {Balcony,balconyImages}=await import('./odilon-scene.js');
   const {Odilon}=await import('./odilon-life.js');
   const {frameOf,streetFrame,hideout}=await import('./odilon-stage.js');
   const {createWorld}=await import('./odilon-world.js');
   const {randomSource}=await import('./odilon-feathers.js');
   const f=frameOf(1672,941),art=await balconyImages();
   const c=document.querySelector('#presence');
   const scene=new Balcony(c,art,()=>{});scene.resize(f);
   let clock=Date.UTC(2026,4,22,21,0);
   const now=()=>clock;
   const world=createWorld(now());
   world.mode='repos';world.bird={x:-.23,z:-.23,face:1,site:'pierre'};
   const life=new Odilon(world,f,{now,random:randomSource(123),observe:false});
   // Conserver l'exposition au départ pour isoler les mouvements du vent
   // des petites variations de l'éclairage lorsque la date avance.
   life.check=Infinity;
   const areas={sky:[500,30,760,130],stone:[823,349,69,101],leaves:[201,0,234,390],
     curtain:[11,125,133,595],flat:[951,675,17,14],lamp:[851,748,8,12],wing:[630,725,151,134]};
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
   const first=capture(),paused=compare(first,capture());
   const history=[];
   for(let j=1;j<=6;j++){
     for(let i=0;i<36;i++){
       clock+=1000/24;
       life.update(1/24);
     }
     history.push(compare(first,capture()));
   }
   // Immobiliser le ciel là où il se trouve après les neuf secondes de
   // mouvement, puis le comparer après neuf secondes en mode réduit.
   const still=capture(true);
   for(let i=0;i<216;i++){
     clock+=1000/24;
     life.update(1/24,true);
   }
   const reduced=compare(still,capture(true));
   const {showers,timeOutside,hash}=await import('./odilon-paris.js');
   // Le lin, l'olivier et la feuille qui recouvre la cachette restent
   // dans la même pose à l'arrêt, en attente et à la reprise.
   const {x,y}=f.floor(hideout);
   life.weather={...timeOutside(Date.UTC(2026,5,15,12)),wind:.85,turbulence:1.2,gustiness:0,wet:0};
   const windowAt=(t,reduced=false)=>{
     life.t=t;
     scene.draw(life,{reduced,panorama:()=>{}});
     return [scene.ctx.getImageData(0,0,474,400).data,scene.ctx.getImageData(x-42,y-34,84,48).data];
   };
   windowAt(0);
   const gust=windowAt(46);
   const wind=[windowAt(46,true),windowAt(68,true),windowAt(68),windowAt(68.1)]
     .map(frame=>frame.map((area,j)=>area.some((v,i)=>v!==gust[j][i])));
   // Le banc d'ombre couvre la fenêtre. Le changement de mode ne doit
   // ni le renvoyer à son point de départ ni rattraper les minutes d'arrêt.
   const cloud=(t,reduced=false)=>{
     life.t=t;
     scene.draw(life,{reduced});
     const {cloudsAbove,travel,sunlit,shade}=scene.weather;
     return {cloudsAbove,travel,sunlit,shade};
   };
   life.weather=timeOutside(Date.UTC(2026,5,5,11));
   cloud(0);
   const sky=[cloud(80),cloud(80,true),cloud(200,true),cloud(200),cloud(201)];
   life.weather=timeOutside(Date.UTC(2026,5,5,23));
   sky.push(cloud(202,true));
   // Isoler la pluie sur fond noir. Le plan de rue ne doit garder ni la
   // limite de l'appui ni les éclaboussures destinées à la pierre.
   const {ctx}=scene,{w,h,sy}=f,edge=Math.ceil(f.seam);
   const bottom=()=>ctx.getImageData(0,edge,w,h-edge).data;
   const clear=()=>ctx.clearRect(0,0,w,h);
   life.weather={...timeOutside(Date.UTC(2026,4,22,10,8)),rain:1,snow:0};
   life.t=5;
   scene.paris={detail:clear,street(){},update:()=>true};
   scene.draw(life,{managed:true,view:{x:0,y:0,w,h}});
   const close=bottom();
   clear();
   showers(ctx,{w,h,sy,seam:h},scene.weather,life.t,false);
   const street=bottom().every((v,i)=>v===close[i]);
   function onStone(frame,front=false,snow=0){
     clear();
     showers(ctx,frame,{...scene.weather,rain:1-snow,snow},life.t,front);
     return bottom().some((v,i)=>i%4!==3&&v>0);
   }
   const back={...f,ground:null};
   const rain={street,far:onStone(back),snow:onStone(back,false,1),
     impacts:onStone(f),near:onStone(f,true)};
   const watch=(t,reduced=false)=>{
     life.t=t;
     scene.draw(life,{reduced,view:{x:0,y:0,w,h}});
     return ctx.getImageData(0,0,w,100).data;
   };
   const storm=watch(5);
   watch(5,true);watch(21,true);
   const resumed=watch(21);
   const resumeRain=storm.every((v,i)=>v===resumed[i]);
   // Deux microsecondes autour du recyclage d'une particule. Le trait
   // et le flocon doivent entrer par le bord, sans apparition soudaine.
   // Un cadre étroit et une petite averse isolent la première particule.
   const borders=[],narrow=streetFrame(240,1120);
   for(const front of [true,false])for(const snow of [1,0]){
     const n=snow?(front?1753:906):(front?476:21),k=hash(n);
     const z=snow?(front?1.12+k*.44:.3+.51*k):(front?1+k*.43:.29+.54*k);
     const t=(3-hash(snow?4*n+3:n+935))/(snow?.117+.206*z:1.73+.39*z);
     const sample=dt=>{
       clear();
       showers(ctx,narrow,{rain:.028*(1-snow),snow:.028*snow,wind:.75,sky:1,night:0},t+dt,front);
       return ctx.getImageData(0,0,narrow.w,80).data.some((v,i)=>i%4!==3&&v>0);
     };
     borders.push([sample(-.000001),sample(.000001),sample(.02)]);
   }
   return {paused,reduced,history,rain,sky,wind,resumeRain,borders};
 });
 console.log('Wind, rain and border transitions',stats.wind,stats.resumeRain,stats.borders);
 assert.deepEqual(stats.wind,[[false,false],[false,false],[false,false],[true,true]]);
 assert(stats.resumeRain);
 for(const pass of stats.borders)assert.deepEqual(pass,[false,false,true]);
 const [sun,stop,hold,resume,next,night]=stats.sky;
 assert(sun.shade>.9&&Number.isFinite(sun.travel));
 for(const frame of [stop,hold,resume])assert.deepEqual(frame,sun);
 assert.notEqual(next.cloudsAbove.x,sun.cloudsAbove.x);
 assert.notEqual(next.travel,sun.travel);
 assert.equal(night.travel,next.travel);
 assert.equal(night.sunlit,0);
 assert.deepEqual(stats.rain,{street:true,far:false,snow:false,impacts:true,near:true});
 console.log('reduced mode',stats.reduced);
 for(const k of Object.keys(stats.paused))assert.equal(stats.paused[k].peak,0,'pause '+k);
 for(const k of ['sky','curtain','leaves','flat','lamp'])assert.equal(stats.reduced[k].peak,0,'reduced '+k);
 for(const k of ['sky','leaves','curtain','wing','flat','lamp']){
   const peak=Math.max(...stats.history.map(t=>t[k].peak));
   assert(peak>4,k+' shows motion');
   console.log(k,'peak change',peak,'pixels beyond 3/255',Math.max(...stats.history.map(t=>t[k].changed)));
 }
 console.log('night lights on stone',stats.history.map(t=>t.stone));
 // La pénombre mobile agit aussi sur la pierre. La variation due à
 // l'arrondi sRGB reste limitée à un niveau dans cette zone de contraste.
 assert(stats.history.every(t=>t.stone.peak<=1&&t.stone.average<.2),'fixed basilica');
 console.log('Fixed camera and stone, pause and reduced motion OK');
 // Le contrôle précédent conserve les anciennes plaques de la fenêtre.
 // Ici isoler la couche des mobiles sur le vrai relief de la rue Laffitte.
 const street=await page.evaluate(async()=>{
   const {parisView}=await import('./odilon-lumiere.js');
   const {illumination,timeOutside}=await import('./odilon-paris.js');
   const {frameOf}=await import('./odilon-stage.js');
   const {streetBox,sensor}=await import('./odilon-voie.js');
   const {cadrage}=await import('./odilon-optique.js');
   const seed=71129,at=Date.UTC(2026,4,22,10,8,6)/1000;
   const f=frameOf(1672,941),view=await parisView();
   const light=illumination(timeOutside(at*1000),0);
   await view.request(f,light,{instant:true});
   const canvas=document.createElement('canvas');
   canvas.width=f.w;canvas.height=f.h;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   const k=f.seam/sensor.height,{x,y,w,h}=streetBox;
   function take(sec,hold=false,detail=1){
     ctx.clearRect(0,0,f.w,f.h);
     const {time}=view.street(ctx,f,light,sec,hold,false,detail,seed);
     const sample=ctx.getImageData(cadrage(f).x+(x-sensor.width/2)*k,y*k,w*k,h*k);
     return {time,pixels:sample.data};
   }
   const count=(a,b)=>a.pixels.reduce((n,x,i)=>n+(x!==b.pixels[i]),0);
   const a=take(at),b=take(at+.5);
   const pause=take(at+9,true),still=take(at+18,true,0);
   const resume=take(at+18),again=take(at+.5);
   view.stop();
   return {motion:count(a,b),pause:count(b,pause),reduced:count(b,still),resume:count(b,resume),
     rewind:count(b,again),elapsed:resume.time-b.time};
 });
 assert(street.motion>100&&street.resume>100);
 assert.equal(street.pause+street.reduced+street.rewind,0);
 assert.equal(street.elapsed,17.5);
 console.log('Rue Laffitte',street);
}finally{await browser.close()}
