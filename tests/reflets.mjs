// Isoler le film d'eau avant le passage des véhicules et des halos.
// Les durées envoyées à Standard sont des valeurs d'essai, pas du profilage.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url),site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL('dist/controle/',root),base='https://reflets.invalid/';
const quick=process.argv.includes('--quick'),count=quick?450:3000;
const browser=await chromium.launch();
const log=[];
try{
  const p=await browser.newPage({serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
  await p.route(/^https?:/,r=>{
    const url=r.request().url();
    if(!url.startsWith(base)){errors.push(url);return r.abort()}
    if(url===base)return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'});
    return r.fulfill({path:fileURLToPath(new URL(url.slice(base.length),site))});
  });
  await p.goto(base);
  const study=await p.evaluate(async()=>{
    const {parisView}=await import('./odilon-lumiere.js');
    const {illumination}=await import('./odilon-paris.js');
    const {signals,sensor,streetBox}=await import('./odilon-voie.js');
    const {signalAt}=await import('./odilon-trafic.js');
    const {rushHour,rushStart,rushSeed,rushStation}=await import('./controle/pointe.js');
    const {VisualQuality}=await import('./odilon-qualite.js');
    const city=await parisView(),q=new VisualQuality('standard');
    const f={left:0,right:640,seam:sensor.height};
    const {w,h}=streetBox;
    const canvas=()=>{
      const c=document.createElement('canvas');
      c.width=w;c.height=h;
      return c.getContext('2d',{alpha:false,willReadFrequently:true});
    };
    const screen=canvas(),probe=canvas();
    const epoch=rushStart/1000,{report}=rushStation();
    let water,last;
    const draw=screen.drawImage.bind(screen);
    screen.drawImage=(layer,...args)=>{
      if(screen.globalCompositeOperation==='lighter'&&layer.width===w&&layer.height===h){
        if(water)throw Error('Plusieurs couches de reflet');
        water=layer;
      }
      draw(layer,...args);
    };
    function capture(light,t,detail){
      water=null;
      const {time,signals:lamps,cars,walking,riding}=
        city.street(screen,f,light,epoch+t,false,true,detail,rushSeed,report,epoch);
      if(time!==epoch+t||lamps.some((s,i)=>s!==signalAt(time,signals[i])))throw Error('Horloge de la rue');
      if(!water)throw Error('Calque de pluie absent');
      probe.fillStyle='black';
      probe.fillRect(0,0,w,h);
      probe.drawImage(water,0,0);
      return {pixels:probe.getImageData(0,0,w,h).data,actors:[cars,walking,riding],lamps};
    }
    const round=n=>Math.round(n*1e5)/1e5;
    function trace(pixels,before){
      let sum=0,delta=0,hot=0,area=0;
      for(let j=0;j<pixels.length;j+=4){
        const r=pixels[j],g=pixels[j+1],b=pixels[j+2];
        sum+=.2126*r+.7152*g+.0722*b;
        if(r||g||b)area++;
        if(!before)continue;
        const change=Math.abs(r-before[j])+Math.abs(g-before[j+1])+Math.abs(b-before[j+2]);
        delta+=change;
        if(change>96)hot++;
      }
      return {mean:round(sum/(w*h)),mae:round(delta/(w*h*3)),hot,area};
    }
    window.testFrames=async(first,n)=>{
      const result=[];
      for(let i=first;i<first+n;i++){
        const t=i/25,phase=(i%600)/25;
        const light=illumination(rushHour(t).light,t);
        if(i%25===0){
          await city.request(f,light,{instant:i===0,t});
          if(city.status.error||city.status.coarse)throw Error(city.status.error||'Grille de secours');
        }
        // 2,8 s de surcharge à chaque départ et à chaque retour.
        if(phase>=4&&phase<6.8||phase>=12&&phase<14.8)q.observe(36,40,false,13);
        else for(let j=0;j<2;j++)q.observe(11,20,false,7);
        const a=capture(light,t,1);
        const b=q.detail===1?a:capture(light,t,q.detail);
        if(String(a.actors)!==String(b.actors))throw Error('Effectifs différents');
        const ultra=trace(a.pixels,last?.a),standard=trace(b.pixels,last?.b);
        const between=a===b?0:trace(a.pixels,b.pixels).mae;
        result.push({t,detail:round(q.detail),lights:a.lamps,actors:a.actors,ultra,standard,between});
        last={a:a.pixels,b:b.pixels};
      }
      return result;
    };
    return {width:w,height:h,fps:25};
  });
  for(let first=0;first<count;first+=25){
    log.push(...await p.evaluate(first=>window.testFrames(first,25),first));
    if(log.length%250===0)console.log(log.length,'/',count);
  }
  assert.deepEqual(errors,[]);
  assert.equal(log.length,count);
  const peak=fn=>{
    let value=-Infinity,t;
    for(let i=1;i<log.length;i++){
      const v=fn(log[i],log[i-1]);
      if(v>value){t=log[i].t;value=v}
    }
    return {value:Number(value.toFixed(5)),t};
  };
  const measure=mode=>{
    const values=log.map(r=>r[mode]);
    assert(values.every(q=>q.area>0));
    return {step:peak((r,p)=>Math.abs(r[mode].mean-p[mode].mean)),
      mae:peak(r=>r[mode].mae),hot:peak(r=>r[mode].hot),
      area:[Math.min(...values.map(q=>q.area)),Math.max(...values.map(q=>q.area))]};
  };
  const summary={standard:measure('standard'),ultra:measure('ultra'),difference:peak(r=>r.between),
    transition:peak((r,p)=>Math.abs(r.detail-p.detail)),
    returns:log.filter((r,i)=>i>0&&r.detail===1&&log[i-1].detail<1).length};
  console.log(summary);
  assert(summary.difference.value>0&&summary.transition.value<=.10001);
  assert.equal(summary.returns,quick?1:10);
  const method='Uncompressed wet-road contribution on black before cars, halos, rain streaks and bird. Mean luma uses Rec. 709 coefficients on 8-bit RGB. Step is the change in mean luma. MAE averages absolute per-channel change over the sensor crop. Hot counts pixels changing by over 96 summed RGB levels. Area counts nonblack pixels. Between compares Standard and Ultra at the same instant. Standard receives 36 ms of work per 40 ms interval for 2.8 seconds at each departure and return, then 11 ms per 20 ms. Frame timings are prescribed. This is separate from the real-time load tests.';
  await mkdir(out,{recursive:true});
  await writeFile(new URL('Reflets'+(quick?'-court':'')+'.json',out),JSON.stringify({method,...study,summary,log})+'\n');
}finally{await browser.close()}
