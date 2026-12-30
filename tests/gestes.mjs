// Plan fixe avec cinq positions d'Odilon. Le film est un tirage image par
// image à 25 i/s. Les mesures de temps réel se font dans tests/charge.mjs.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {film} from './tirage.mjs';
import {signals} from '../docs/odilon-voie.js';
import {signalAt} from '../docs/odilon-trafic.js';
import {rushStart} from '../docs/controle/pointe.js';

const root=new URL('../',import.meta.url),site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL('dist/controle/gestes/',root);
const base='https://mouvement.invalid/odilon/';
const rush=process.argv.includes('--pointe');
const movie=rush||process.argv.includes('--film');
const software=process.argv.includes('--canvas');
const browser=await chromium.launch();
const log=[];
await mkdir(out,{recursive:true});
try{
  for(const [width,height] of [[1600,900],[390,844]]){
    if(rush&&(width===1600&&process.argv.includes('--mobile')||width===390&&process.argv.includes('--bureau')))continue;
    const viewport=width+'x'+height;
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e).slice(0,200)));
    await page.route(/^https?:/,r=>{
      const url=r.request().url();
      if(!url.startsWith(base)){errors.push(url);return r.abort()}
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
    await page.evaluate(async rush=>{
      const {Balcony,balconyImages}=await import('./odilon-scene.js');
      const {parisView}=await import('./odilon-lumiere.js');
      const {illumination}=await import('./odilon-paris.js');
      const {Odilon}=await import('./odilon-life.js');
      const {createWorld}=await import('./odilon-world.js');
      const {randomSource}=await import('./odilon-feathers.js');
      const {frameOf}=await import('./odilon-stage.js');
      const {exercise}=await import('./controle/charge.js');
      const {rushHour}=await import('./controle/pointe.js');
      const [art,city]=await Promise.all([balconyImages(),parisView()]);
      const f=frameOf(innerWidth,innerHeight),canvas=document.querySelector('#presence');
      // Garder le calcul synchrone de l'atelier. Pour la pointe uniquement,
      // employer le quartier et l'heure du carnet de l'essai de charge.
      const advance=exercise(f);
      const view=Object.create(city);
      if(rush){
        const life=advance(0);
        view.street=(c,f,l,t,reduced,managed,detail)=>
          city.street(c,f,l,life.now()/1000,reduced,managed,detail,life.w.seed,
            life.station.report,life.w.bond.first/1000);
      }
      const scene=new Balcony(canvas,art,()=>{},view);
      scene.resize(f,'ultra');
      const t=51,{at,light}=rushHour(t);
      await city.request(f,illumination(light,t),{instant:true,t});
      const image=()=>canvas.toDataURL('image/png').split(',')[1];
      window.take=kind=>{
        const w=createWorld(at);
        w.seed=71129;
        w.mode=kind==='absent'?'absent':'balcon';
        w.bird={x:-.36,z:0,site:'fer',face:1};
        const life=new Odilon(w,f,{now:()=>at,random:randomSource(w.seed),observe:false});
        life.weather=light;
        life.delay=life.check=life.streetAt=Infinity;
        if(kind==='vol'){
          life.t=t-.615;
          life.startTrip('depart');
        }else if(kind==='marche'||kind==='saut'){
          const hop=kind==='saut';
          life.task={kind:hop?'descente':'marche'};
          life.sequence=[hop?{jump:{x:.08,z:.24,site:'pierre'},pose:{}}:
            {go:{x:.27,z:0},pose:{},slow:true,face:1}];
          life.advance();
          let found=false;
          for(let i=0;i<800;i++){
            life.update(.01);
            if(hop?life.current?.jump&&life.elapsed/life.current.time>.524:
              life.path?.spin===1&&life.sample(scene.crow.bird).a.feet?.some(k=>k.lift>8)){
              found=true;
              break;
            }
          }
          if(!found)throw Error('Pose introuvable · '+kind);
        }
        life.weather=light;
        life.t=t;
        scene.draw(life,{managed:true});
        const pose=scene.pose;
        return {kind,frame:city.status.crop,street:scene.street,feet:pose?.feet,tip:pose?.tip,
          head:pose?.head,toes:pose?.toes,lift:pose?.a.feet?.map(a=>a.lift),
          air:pose?.air,renderer:scene.crow.renderer,image:image()};
      };
      window.film=async({index,start})=>{
        const time=start+index/25;
        const life=advance(time);
        if(index%25===0)await city.request(f,illumination(life.weather,time),{instant:index===0,t:time});
        if(city.status.error||city.status.coarse)throw Error(city.status.error??'Grille de secours');
        scene.draw(life,{managed:true});
        const {time:at,signals,cars,walking,riding}=scene.street;
        const pose=life.trip?.kind??(life.absent?'absent':'appui');
        return {image:image(),time,at,pose,signals,cars,walking,riding,
          beat:scene.pose?.a.beat,renderer:scene.crow.renderer};
      };
    },rush);
    const suffix=viewport+(software?'-2d':'');
    let first;
    for(const kind of rush?[]:['perche','marche','saut','vol','absent']){
      const {image,...data}=await page.evaluate(kind=>window.take(kind),kind);
      first??=data;
      assert.deepEqual(data.frame,first.frame);
      assert.deepEqual(data.street,first.street);
      assert.equal(data.renderer,software?'Canvas 2D':'WebGL2');
      if(kind==='absent')assert.equal(data.head,undefined);
      else{
        assert.equal(!!data.air,kind==='saut'||kind==='vol');
        for(const p of [data.feet,data.head,data.tip,...data.toes])
          assert(p.x>0&&p.x<width&&p.y>0&&p.y<height,kind+' · '+suffix+' · '+JSON.stringify(p));
      }
      if(kind==='marche')assert(data.lift.some(v=>v>8));
      log.push({viewport,...data});
      await writeFile(new URL(kind+'-'+suffix+'.png',out),Buffer.from(image,'base64'));
    }
    if(!rush)console.log(suffix,'· perche, marche, saut, vol et absence OK');
    if(movie&&(rush||width===1600)){
      const start=rush?0:2,count=rush?3000:375;
      const name=rush?'Pluie-'+suffix:'Envol'+(software?'-2d':'');
      const encoder=film(new URL('../'+name+'.mp4',out),count);
      const frames=[];
      try{
        for(let index=0;index<count;index++){
          const {image,...sample}=await page.evaluate(args=>window.film(args),{index,start});
          assert.equal(sample.time,start+index/25);
          const origin=rush?rushStart/1000:0;
          assert.equal(sample.at,origin+sample.time);
          assert.deepEqual(sample.signals,signals.map(s=>signalAt(sample.at,s)));
          assert.equal(sample.renderer,software?'Canvas 2D':'WebGL2');
          await encoder.frame(image);
          frames.push(sample);
          if(index%100===0)console.log(new Date().toISOString(),name,index,'/',count,sample.pose);
        }
      }finally{await encoder.end()}
      assert.deepEqual(new Set(frames.map(f=>f.pose)),new Set(['appui','depart','absent','retour']));
      for(const pose of ['depart','retour']){
        const trips=frames.filter((f,i)=>f.pose===pose&&frames[i-1]?.pose!==pose);
        assert.equal(trips.length,rush?5:1);
      }
      if(rush){
        const record={browser:browser.version(),width,height,fps:25,frames};
        await writeFile(new URL('../'+name+'.json',out),JSON.stringify(record)+'\n');
      }
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  if(!rush)await writeFile(new URL('mesures'+(software?'-2d':'')+'.json',out),JSON.stringify(log,null,2)+'\n');
}finally{await browser.close()}
