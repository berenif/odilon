// Mesures sur les pixels de la fenêtre finale, y compris le shader des plumes.
// Le bulletin, l'ouverture et la pose restent identiques devant le nuage.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {bulletinAt} from './bulletins.mjs';
import {sun} from '../docs/odilon-soleil.js';

const root=new URL(process.env.ODILON_SITE??'docs/',new URL('../',import.meta.url)),base='https://lumiere.invalid/';
const out=new URL('../dist/lumiere/',import.meta.url);
const proofs=new URL('../dist/controle/continuite/',import.meta.url);
await mkdir(proofs,{recursive:true});
const browser=await chromium.launch();
const result=[];
const morning=Date.UTC(2026,5,21,6,36);
const noon=sun(morning).noon;
const data={cloud_cover:72,wind_speed_10m:7};
try{
  for(const canvas of [false,true]){
    const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
    await page.route(/^https?:/,route=>{
      const url=route.request().url();
      if(!url.startsWith(base))return route.abort();
      const f=url.slice(base.length)||'index.html';
      if(f==='presence.js')return route.fulfill({contentType:'text/javascript',body:''});
      return route.fulfill({path:fileURLToPath(new URL(f,root))});
    });
    if(canvas)await page.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(key,...args){
        return key==='webgl2'?null:original.call(this,key,...args);
      };
    });
    await page.goto(base);
    const stats=await page.evaluate(async reports=>{
      const {Balcony,balconyImages}=await import('./odilon-scene.js');
      const {Odilon}=await import('./odilon-life.js');
      const {createWorld}=await import('./odilon-world.js');
      const {frameOf}=await import('./odilon-stage.js');
      const {randomSource}=await import('./odilon-feathers.js');
      const {illumination}=await import('./odilon-paris.js');
      const {parisView}=await import('./odilon-lumiere.js');
      const {readWeather,Weather,conditions}=await import('./odilon-meteo.js');
      const [art,city]=await Promise.all([balconyImages(),parisView()]);
      const f=frameOf(1600,900);
      const c=document.querySelector('#presence');
      const scene=new Balcony(c,art,()=>{},city);
      scene.resize(f);
      const at=r=>r.current.time*1000;
      const t=at(reports[0]);
      const world=createWorld(t);
      world.mode='balcon';
      world.bird={x:-.54,z:0,site:'fer',face:1};
      const life=new Odilon(world,f,{now:()=>t,random:randomSource(71129),observe:false});
      life.check=Infinity;
      life.update(.39);
      const frame=(reduced=false)=>scene.draw(life,{managed:true,reduced});
      function luminance(x,y,w,h){
        const {data}=scene.ctx.getImageData(x,y,w,h);
        let ySum=0;
        for(let i=0;i<data.length;i+=4)ySum+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
        return ySum/(w*h);
      }
      function crop(x,y){
        const view=document.createElement('canvas');
        view.width=320;view.height=140;
        view.getContext('2d').drawImage(c,x,y,320,140,0,0,320,140);
        return view.toDataURL('image/png').split(',')[1];
      }
      function wall(){
        const zone=[636,395,63,62],mean=luminance(...zone);
        const {data}=scene.ctx.getImageData(...zone);
        let variance=0,clipped=0;
        for(let i=0;i<data.length;i+=4){
          const value=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
          variance+=(value-mean)**2;
          if(value>251)clipped++;
        }
        return {zone,moyenne:mean,ecart:Math.sqrt(4*variance/data.length),clipped};
      }
      // Profils verticaux de la vue 1600 × 900. On mesure le contraste
      // relatif et la distance en pixels entre 10 et 90 % de chaque front.
      // Les six premières et six dernières lignes donnent les deux plateaux.
      function edge(x,y,w,h){
        const values=Array.from({length:h},(_,i)=>luminance(x,y+i,w,1));
        const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
        const lo=avg(values.slice(0,6)),hi=avg(values.slice(-6));
        const norm=values.map(v=>(v-lo)/(hi-lo));
        function cross(target){
          const i=norm.findIndex((v,i)=>i>=6&&v>=target);
          if(i<0||norm[i-1]>=target)throw Error('Profil sans transition');
          return i-1+(target-norm[i-1])/(norm[i]-norm[i-1]);
        }
        const start=cross(.1),end=cross(.9);
        return {zone:[x,y,w,h],contraste:Math.abs(hi-lo)/Math.max(lo,hi),largeur:end-start,profil:values};
      }
      async function sample(k,time){
        const now=at(reports[k]),station=new Weather(now);
        station.report=readWeather(reports[k],now);
        station.water={at:now,stone:0,metal:0,road:0};
        life.weather=conditions(now,station);
        life.t=time;
        await city.request(f,illumination(life.weather,time),{instant:true,t:time});
        if(city.status.error)throw Error(city.status.error);
        frame();
        const {body}=scene.pose;
        // À droite du chéneau de la croupe en cuivre, le front d'ombre
        // traverse le zinc lisse. Garder les deux plateaux sur cette feuille
        // et terminer avant la pierre de l'appui (ligne 865).
        const bords=k===0?{pierre:edge(286,873,15,21),zinc:edge(853,822,12,41)}:
          {pilier:edge(1388,686,24,23),mur:wall()};
        const tirages=scene.crow.renderer==='WebGL2'?(k===0?
          {pierre:crop(242,760),zinc:crop(600,749)}:{pilier:crop(1200,644),mur:crop(499,369)}):{};
        return {bords,tirages,toits:luminance(751,307,535,223),appui:luminance(660,870,211,23),
          plumes:luminance(Math.round(body.x)-16,Math.round(body.y)-13,32,26),
          rayon:scene.foreground.direct,reflexion:scene.foreground.bounce};
      }
      const ombre=await sample(0,39),clair=await sample(0,62);
      const midi=await sample(1,62),nuage=await sample(1,39);
      const pixels=()=>scene.background.getContext('2d').getImageData(425,8,398,107).data;
      const diff=(a,b)=>{
        let d=0;
        for(let i=0;i<a.length;i+=4)d+=Math.abs(a[i+1]-b[i+1]);
        return d*4/a.length;
      };
      const start=pixels();
      frame();
      const pause=diff(start,pixels());
      for(let i=0;i<10;i++){life.t+=1;frame()}
      const vent=diff(start,pixels());
      frame(true);
      const steady=pixels();
      life.t+=1;
      frame(true);
      const reduit=diff(steady,pixels());
      city.stop();
      return {moteur:scene.crow.renderer,matin:{ombre,clair},midi:{clair:midi,ombre:nuage},pause,vent,reduit};
    },[bulletinAt(morning,data),bulletinAt(noon,data)]);
    for(const period of [stats.matin,stats.midi]){
      for(const state of ['ombre','clair']){
        const frame=period[state];
        for(const [zone,image] of Object.entries(frame.tirages)){
          await writeFile(new URL('nuage-'+zone+'-'+state+'.png',proofs),Buffer.from(image,'base64'));
        }
        delete frame.tirages;
      }
      for(const [zone,lit] of Object.entries(period.clair.bords)){
        const dim=period.ombre.bords[zone];
        if(zone==='mur'){
          assert([lit,dim].every(s=>!s.clipped&&s.ecart>2));
          continue;
        }
        console.log(stats.moteur,zone,lit.largeur.toFixed(2),'→',dim.largeur.toFixed(2),'px');
        assert(dim.contraste<lit.contraste&&dim.largeur>lit.largeur,zone);
        // Un simple joint de couverture ne suffit pas à valider le profil.
        if(zone==='zinc')assert(lit.contraste>.2&&dim.contraste>.15,zone);
      }
    }
    assert.equal(stats.moteur,canvas?'Canvas 2D':'WebGL2');
    assert(stats.matin.clair.rayon>.99&&stats.midi.clair.rayon===0);
    assert(stats.midi.clair.reflexion>2*stats.midi.ombre.reflexion);
    for(const period of [stats.matin,stats.midi])
      for(const field of ['toits','appui','plumes'])assert(period.clair[field]>period.ombre[field]+.2,field);
    assert(stats.vent>.1&&stats.pause===0&&stats.reduit===0);
    result.push(stats);
    await page.close();
  }
}finally{await browser.close()}
await mkdir(out,{recursive:true});
await writeFile(new URL('controle-nuages.json',out),JSON.stringify(result,null,2)+'\n');
