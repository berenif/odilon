// Tirages de contrôle. Ni les horloges ni le carnet du visiteur ne sont modifiés.
import {chromium} from 'playwright';
import sharp from 'sharp';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {bulletinAt,shower} from './bulletins.mjs';

const docs=new URL('../docs/',import.meta.url),base='https://rue.test/';
const out=new URL('../dist/rue/',import.meta.url);
// Étude des allures uniquement. Les trois sujets partent à 17 m
// d'intervalle, sans paquet, avec le même manteau, sur un trottoir libre.
const trio=Date.UTC(2026,4,20,6,57,20);
const entrees=[256,223,83].map((id,i)=>({
  id,at:trio/1000-1,x:306+i*17,dir:1,side:-1,kind:'walk',coat:0x36435b
}));
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
  for(const [view,width,height] of [['bureau',1672,941],['telephone',390,844]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const url=r.request().url();
      if(!url.startsWith(base))return r.abort();
      const file=url.slice(base.length)||'index.html';
      if(file==='odilon-quartier.js'&&process.argv.includes('--extraits')){
        // Ne substituer le calendrier que pour le premier extrait. Les
        // photos et les trois visites ordinaires gardent le vrai quartier.
        return r.fulfill({contentType:'text/javascript',body:`
          import {quartier as reel} from './simulation.js';
          export function quartier(seed){
            const visite=reel(seed);
            const essais=reel(seed,(_,minute)=>minute===${Math.floor((trio-1000)/60000)}
              ?${JSON.stringify(entrees)}:[]);
            return (t,...args)=>(Math.abs(t-${trio/1000})<15?essais:visite)(t,...args);
          }`});
      }
      if(file==='simulation.js')return r.fulfill({path:fileURLToPath(new URL('odilon-quartier.js',docs))});
      return r.fulfill(file==='presence.js'?{contentType:'text/javascript',body:'// contrôle'}:
        {path:fileURLToPath(new URL(file,docs))});
    });
    await page.goto(base);
    await page.evaluate(async()=>{
      const {Balcony,balconyImages}=await import('./odilon-scene.js');
      const {parisView}=await import('./odilon-lumiere.js');
      const {illumination,timeOutside}=await import('./odilon-paris.js');
      const {sensor}=await import('./odilon-voie.js');
      const {cadrage}=await import('./odilon-optique.js');
      const {Weather,readWeather}=await import('./odilon-meteo.js');
      const {Odilon}=await import('./odilon-life.js');
      const {frameOf}=await import('./odilon-stage.js');
      const {createWorld}=await import('./odilon-world.js');
      const {randomSource}=await import('./odilon-feathers.js');
      const f=frameOf(innerWidth,innerHeight);
      const [art,paris]=await Promise.all([balconyImages(),parisView()]);
      const c=document.querySelector('#presence');
      const scene=new Balcony(c,art,()=>{},paris);
      scene.resize(f);
      // Relecture de la rue au double de la résolution du capteur.
      // Conserver les occultations, le relief et l'horloge de la prise.
      window.extrait=async({at,seed,x,y,width,height,frames})=>{
        const light=illumination(timeOutside(at),0);
        const frame={left:0,right:640,seam:sensor.height};
        const offset=cadrage(frame).x-sensor.width/2;
        const surface=document.createElement('canvas');
        surface.width=width;surface.height=height;
        const g=surface.getContext('2d',{willReadFrequently:true});
        g.scale(2,2);
        g.translate(-offset-x,-y);
        await paris.request(frame,light,{instant:true});
        const data=[];
        for(let i=0;i<frames;i++){
          paris.draw(g,frame,light,0,true);
          paris.street(g,frame,light,at/1000+i/20,false,false,1,seed);
          data.push(surface.toDataURL('image/png').split(',')[1]);
        }
        return data;
      };
      window.tirage=async({at,report,seed,bench})=>{
        let time=at;
        const w=createWorld(time);
        w.seed=seed;
        w.mode='repos';
        w.bird={x:-.23,z:-.23,face:1,site:'pierre'};
        const station=new Weather(time);
        station.report=readWeather(report,time);
        const wet=station.report.rate>0?.96:0;
        station.water={at:time,stone:wet,metal:wet,road:wet};
        const life=new Odilon(w,f,{now:()=>time,station,observe:false,random:randomSource(123)});
        life.check=Infinity;
        await paris.request(f,illumination(life.weather,0),{instant:true});
        const start=performance.now();
        scene.draw(life);
        const first=performance.now()-start;
        const data=c.toDataURL('image/png');
        if(!bench)return {data};
        // Même horloge de contrôle dans les deux versions. La lecture
        // d'un pixel à chaque image force le navigateur à finir le rendu.
        const timings=[];
        for(let i=1;i<=110;i++){
          time=at+Math.round(i*1000/30);
          const begin=performance.now();
          life.update(1/30);
          scene.draw(life);
          scene.ctx.getImageData(1,1,1,1);
          if(i>10)timings.push(performance.now()-begin);
        }
        timings.sort((a,b)=>a-b);
        return {data,first,median:timings[49],p95:timings[94]};
      };
    });
    for(const [name,at] of [['jour',Date.UTC(2026,4,22,10,5)],['pluie',Date.UTC(2026,4,22,13,5)],
                           ['nuit',Date.UTC(2026,4,22,21,5)]]){
      const {data,...stats}=await page.evaluate(opts=>window.tirage(opts),
        {seed:71129,at,report:bulletinAt(at,name==='pluie'?shower:{}),bench:name==='jour'});
      await writeFile(new URL(view+'-'+name+'.png',out),Buffer.from(data.split(',')[1],'base64'));
      if(name==='jour')console.log(view,stats);
    }
    if(view==='bureau'&&process.argv.includes('--extraits')){
      for(const [name,at,x,y,frames] of [
        ['allures',trio,1680,1250,120],
        ['rencontre',Date.UTC(2026,4,22,6,39,31),1680,1250,200],
        ['circulation',Date.UTC(2026,4,22,10,7,48),1600,1140,220],
        ['potelet',Date.UTC(2026,4,23,17,21,36),1680,1250,240]
      ]){
        const width=460,height=380;
        const images=await page.evaluate(opts=>window.extrait(opts),{at,x,y,width,height,frames,seed:71129});
        const pixels=[];
        for(const data of images)pixels.push(await sharp(Buffer.from(data,'base64')).removeAlpha().raw().toBuffer());
        const raw={width,height:frames*height,pageHeight:height,channels:3};
        const target=fileURLToPath(new URL(name+'.webp',out));
        await sharp(Buffer.concat(pixels),{raw}).webp({quality:92,loop:0,delay:Array(frames).fill(50)}).toFile(target);
        const info=await sharp(target).metadata();
        assert(info.pages>1&&info.delay.reduce((a,b)=>a+b)===50*frames);
        console.log(name,new Date(at).toISOString());
      }
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close()}
