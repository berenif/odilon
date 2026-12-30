// Plan de détail du seul rectangle de rue dans le capteur de la ville.
// La fenêtre et l'oiseau sont en dehors de cette passe de contrôle.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {film} from './tirage.mjs';

const root=new URL('../',import.meta.url),site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL('dist/controle/',root);
const base='https://traversee.invalid/odilon/';
const movie=process.argv.includes('--film');
const count=process.argv.includes('--quick')?100:3000;
const browser=await chromium.launch();
const log=[];
await mkdir(out,{recursive:true});
try{
  const page=await browser.newPage({serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(String(e).slice(0,200)));
  await page.route(/^https?:/,r=>{
    const url=r.request().url();
    if(!url.startsWith(base)){errors.push(url);return r.abort()}
    const path=url.slice(base.length);
    if(!path)return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'});
    return r.fulfill({path:fileURLToPath(new URL(path,site))});
  });
  await page.goto(base);
  await page.evaluate(async movie=>{
    const {parisView}=await import('./odilon-lumiere.js');
    const {illumination}=await import('./odilon-paris.js');
    const {signals,sensor,streetBox}=await import('./odilon-voie.js');
    const {signalAt}=await import('./odilon-trafic.js');
    const {rushHour}=await import('./controle/pointe.js');
    const {cadrage}=await import('./odilon-optique.js');
    const view=await parisView();
    const f={left:0,right:2*(sensor.width*.5-1200-.106*sensor.height),seam:sensor.height};
    const offset=cadrage(f).x-sensor.width/2;
    const {x,y,w,h}=streetBox;
    const canvas=()=>{
      const c=document.createElement('canvas');
      c.width=w;c.height=h;
      return c.getContext('2d',{alpha:false,willReadFrequently:true});
    };
    const ctx=canvas(),back=canvas();
    let previous;
    const round=n=>Math.round(n*1e4)/1e4;
    window.photo=async i=>{
      const t=i/25,light=illumination(rushHour(t).light,t);
      if(i%100===0){
        await view.request(f,light,{instant:i===0,t});
        if(view.status.error||view.status.coarse)throw Error(view.status.error??'Grille de secours');
      }
      if(i%3===0||i%100===0){
        back.setTransform(1,0,0,1,-x-offset,-y);
        view.draw(back,f,light,t,false);
      }
      ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(back.canvas,0,0);
      ctx.translate(-x-offset,-y);
      const state=view.street(ctx,f,light,t,false,true);
      if(signals.some((s,j)=>signalAt(t,s)!==state.signals[j])||state.time!==t)
        throw Error('Décalage de la rue à '+t+' s');
      const pixels=ctx.getImageData(0,0,w,h).data;
      let lum=0,delta=0,red=0,hot=0;
      for(let j=0;j<pixels.length;j+=4){
        const r=pixels[j],g=pixels[j+1],b=pixels[j+2];
        lum+=.2126*r+.7152*g+.0722*b;
        if(r>g+30&&r>b+25)red++;
        if(previous){
          const d=Math.abs(r-previous[j])+Math.abs(g-previous[j+1])+Math.abs(b-previous[j+2]);
          delta+=d;
          if(d>360)hot++;
        }
      }
      previous=pixels;
      return {t,lights:state.signals,cars:state.cars,pedestrians:state.walking,riders:state.riding,
        lum:round(lum/(w*h)),change:round(delta/(3*w*h)),red,hot,
        image:movie?ctx.canvas.toDataURL('image/png').split(',')[1]:null};
    };
  },movie);
  const clip=movie&&film(new URL('Laffitte'+(count===3000?'':'-court')+'.mp4',out),count);
  try{
    for(let i=0;i<count;i++){
      const {image,...sample}=await page.evaluate(i=>window.photo(i),i);
      log.push(sample);
      if(clip)await clip.frame(image);
      if(i%250===0)console.log(i,'/',count,sample.lights.join(' · '));
    }
  }finally{if(clip)await clip.end()}
  assert.deepEqual(errors,[]);
  const changes=log.slice(1).map((r,i)=>Math.abs(r.lum-log[i].lum));
  const jumps=log.slice(1,-1).map((r,i)=>Math.abs(r.lum-(log[i].lum+log[i+2].lum)/2));
  const summary={count,largestStep:Math.max(...changes),singleFrame:Math.max(...jumps),
    peak:Math.max(...log.map(r=>r.change)),peakAt:log.reduce((a,b)=>a.change>b.change?a:b).t,
    signalChanges:log.slice(1).filter((r,i)=>String(log[i].lights)!==String(r.lights)).map(r=>r.t)};
  console.log(summary);
  await writeFile(new URL('traversees'+(count===3000?'':'-court')+'.json',out),JSON.stringify({summary,log})+'\n');
  assert(summary.largestStep<2&&summary.singleFrame<1&&summary.peak<4);
  if(count===3000)assert(summary.signalChanges.length>=8);
}finally{await browser.close()}
