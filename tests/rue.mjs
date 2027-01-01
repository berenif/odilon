// Épreuve du calque mobile à la résolution de la prise, sans fond ni requête
// distante. Les couleurs des feux sont lues au centre des lentilles projetées.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {rushHour} from '../atelier/lumiere/sequences.js';

const root=new URL(process.env.ODILON_SITE??'docs/',new URL('../',import.meta.url)),base='https://rue.invalid/';
const browser=await chromium.launch();
try{
  const c=await browser.newContext({serviceWorkers:'block'});
  const page=await c.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await c.route(/^https?:/,r=>{
    const url=r.request().url();
    if(!url.startsWith(base)){errors.push(url);return r.abort()}
    const path=url.slice(base.length);
    if(!path)return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'});
    return r.fulfill({path:fileURLToPath(new URL(path,root))});
  });
  await page.goto(base);
  const result=await page.evaluate(async ({light,measure})=>{
    const {parisView}=await import('./odilon-lumiere.js');
    const {illumination}=await import('./odilon-paris.js');
    const {cadrage}=await import('./odilon-optique.js');
    const {signals,lens,lensPosition,section,sensor,streetBox,project}=await import('./odilon-voie.js');
    const {asphalt}=await import('./odilon-asphalte.js');
    const {traffic}=await import('./odilon-trafic.js');
    const {bodywork}=await import('./odilon-vehicules.js');
    const view=await parisView();
    const f={left:0,right:640,seam:sensor.height};
    const offset=Math.round(cadrage(f).x-sensor.width/2);
    const {x,y,w,h}=streetBox;
    const canvas=document.createElement('canvas');
    canvas.width=f.right;canvas.height=f.seam+20;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const wet=illumination(light,0);
    await view.request(f,wet,{instant:true});
    // Isoler les deux feux. Sur un film uniforme, le maximum suit la
    // lentille active sous la chaussée. Le trottoir doit le couper à la bordure.
    const paving=asphalt(),map=new Uint8ClampedArray(w*h*4);
    const reflections=[];
    for(let i=0;i<map.length;i+=4){map[i+1]=31;map[i+3]=255}
    paving.develop(map,wet);
    function reflect(state){
      paving.begin(wet,wet,1,true);
      paving.finish(signals.map(()=>state));
      return paving.water.getContext('2d').getImageData(0,0,w,h).data;
    }
    for(const [level,state] of ['vert','orange','rouge'].entries()){
      const pixels=reflect(state);
      for(const s of signals){
        const [u,v,z]=lensPosition(s,level);
        const target=project(u,v,2*section(v).z-z);
        let peak=0,error=Infinity;
        for(let i=0;i<w*h;i++){
          const dx=x+i%w+.5-target.x,dy=y+(i/w|0)+.5-target.y;
          if(Math.abs(dy)>40||pixels[4*i+3]<=peak)continue;
          peak=pixels[4*i+3];
          error=Math.hypot(dx,dy);
        }
        reflections.push(error);
      }
    }
    for(let i=1;i<map.length;i+=4)map[i]=101;
    paving.develop(map,wet);
    const pavement=reflect('rouge').some(Boolean);
    const draw=(time,l=wet,reduced=false,managed=true,detail=1,scene=view,cull=false)=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const state=scene.street(ctx,f,l,time,reduced,managed,detail,undefined,undefined,undefined,undefined,cull);
      const colours=signals.map((s,i)=>{
        const pos=lens(s,{rouge:2,orange:1,vert:0}[state.signals[i]]);
        return Array.from(ctx.getImageData(Math.floor(pos.x+offset),Math.floor(pos.y),1,1).data);
      });
      return {colours,state,data:ctx.getImageData(x+offset,y,w,h).data};
    };
    const delta=(a,b)=>a.data.reduce((n,x,i)=>n+(x!==b.data[i]),0);
    const red=a=>{
      let n=0;
      for(let j=0;j<a.data.length;j+=4)
        if(a.data[j]>a.data[j+1]+24&&a.data[j+3]>16)n++;
      return n;
    };
    const green=draw(8),amber=draw(37),stop=draw(56);
    const outside=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let overflow=0;
    for(let i=3;i<outside.length;i+=4)if(outside[i]){
      const u=(i>>2)%canvas.width-offset,v=(i>>2)/canvas.width|0;
      if(u<x-1||u>=x+w+1||v<y-1||v>=f.seam)overflow++;
    }
    const seek=delta(amber,draw(37));
    const pause=delta(stop,draw(56));
    const soft=draw(56,wet,false,true,0);
    const back=draw(56);
    const fine={change:delta(stop,soft),back:delta(stop,back),soft:soft.state,full:stop.state};
    const performanceFrames=[8,37,56].map(t=>{
      const normal=draw(t),perf=draw(t,wet,false,true,1,view,true);
      return {changed:delta(normal,perf),culled:perf.state.culled};
    });
    const freeze=draw(57,wet,true,false);
    const hold=delta(freeze,draw(75,wet,true,false));
    const resume=delta(freeze,draw(75,wet,false,false));
    // Vérifier plusieurs transferts successifs. Le changement de propriétaire
    // du bitmap ne doit effacer ni la transformation ni les feux de la rue.
    const live=await parisView({animate:true});
    await live.request(f,wet,{instant:true});
    const passes=[],dry={...wet,road:0};
    let before=-Infinity,now;
    for(let i=0;i<240&&passes.length<4;i++){
      now=51+i*.001;
      const a=draw(now,wet,false,false,1,live,true);
      if(a.state.mode==='worker'&&a.state.cull&&a.state.time>before){
        const b=draw(a.state.time);
        passes.push({t:a.state.time,changed:delta(a,b),red:red(a),reference:red(b)});
        before=a.state.time;
      }
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    // Une réponse du fil lancée avant le changement de lumière peut
    // encore arriver. Le premier tirage après celui-ci doit déjà être sec.
    await live.request(f,dry,{instant:true});
    const fresh=draw(now+.001,dry,false,false,1,live,true);
    live.stop();
    // Suivre le même phare et son voisin de profil. Le capot passe devant
    // les centres sans cacher les deux optiques entières. Mesurer les pixels
    // qui accompagnent la voiture, pas un point fixe de la chaussée.
    const crossing=traffic(),headlights=[];
    for(let i=828;i<=842;i++){
      const t=78003+i/25;
      const car=crossing(t,wet).actors.find(a=>a.type==='compact'&&a.angle===-Math.PI/2&&
        Math.abs(a.v-signals[0].side)<.25);
      if(!car)throw Error('Traversée manquante');
      const pos=project(car.u-bodywork(car.type).half,car.v,car.z+.625);
      const {data}=draw(t);
      const u=pos.x+cadrage(f).x-sensor.width/2-x-offset,v=pos.y-y;
      let sum=0;
      for(let j=Math.floor(v)-8;j<=v+8;j++)for(let k=Math.floor(u)-8;k<=u+8;k++){
        if((j+.5-v)**2+(k+.5-u)**2>64)continue;
        const n=(j*w+k)*4;
        const l=(.2126*data[n]+.7152*data[n+1]+.0722*data[n+2])*data[n+3]/255;
        sum+=Math.max(0,l-95);
      }
      headlights.push(Math.round(sum));
    }
    let timings;
    if(measure){
      // Alternance AB/BA sur les mêmes 36 instants, sans lecture des
      // pixels dans la boucle chronométrée. Écarter les deux premiers tours.
      const samples=[[],[]];
      for(let round=0;round<10;round++)for(const mode of round%2?[1,0]:[0,1]){
        const start=performance.now();
        for(let i=0;i<36;i++){
          view.street(ctx,f,wet,6+i*1.6,false,true,1,undefined,undefined,undefined,undefined,!!mode);
        }
        if(round>=2)samples[mode].push((performance.now()-start)/36);
      }
      const [auto,performanceMode]=samples.map(row=>row.reduce((a,b)=>a+b)/row.length);
      timings={auto,performanceMode,gain:100*(1-performanceMode/auto)};
    }
    // En mouvement réduit, la rue reste à la même seconde mais le sol
    // sèche avec le reste de Paris, sans attendre un changement de vue.
    const fixed=draw(56,wet,false,false);
    await view.request(f,dry);
    view.update(f,dry,0,true);
    const relit=draw(75,dry,true,false);
    const perf=draw(75,dry,true,false,1,view,true);
    const after=draw(56,dry);
    const still={time:relit.state.time,changed:delta(fixed,relit),dry:delta(after,relit),fade:view.blending};
    const dryDelta=delta(after,draw(56,dry,false,true,1,view,true));
    const workerDelta=delta(fresh,draw(fresh.state.time,dry));
    const report={green:green.colours,amber:amber.colours,stop:stop.colours,still,reflections,pavement,
      workerDelta,pausedCulling:perf.state.cull&&delta(relit,perf)===0,
      dryDelta,timings,performanceFrames,fine,passes,headlights,overflow,seek,pause,hold,resume,motion:delta(stop,green),
      water:delta(after,stop),wetRed:red(stop),dryRed:red(after)};
    view.stop();
    return report;
  },{light:rushHour(0).light,measure:process.argv.includes('--mesure')});
  const {green,amber,stop,overflow,seek,pause,hold,resume,motion,water,wetRed,dryRed}=result;
  console.log(result);
  const {fine}=result;
  const {headlights}=result;
  const average=headlights.reduce((a,b)=>a+b)/headlights.length;
  assert(Math.min(...headlights)>.45*Math.max(...headlights),'Extinction parasite des phares');
  assert(headlights.slice(1).every((v,i)=>Math.abs(v-headlights[i])<.4*average),'Clignotement de profil');
  assert.equal(result.dryDelta,0);
  assert.equal(result.workerDelta,0);
  assert(result.reflections.every(error=>error<2),'Reflet décalé de la lentille');
  assert.equal(result.pavement,false,'Reflet sur le trottoir');
  assert(result.pausedCulling);
  assert.deepEqual(result.still,{time:56,changed:water,dry:0,fade:false});
  assert(result.performanceFrames.every(x=>x.changed===0));
  assert(result.performanceFrames.some(x=>x.culled>0));
  assert.equal(result.passes.length,4);
  assert(result.passes.every(x=>x.changed===0&&x.red===x.reference));
  assert(fine.change>10&&fine.change<12000&&fine.back===0);
  assert.deepEqual({...fine.soft,detail:1},fine.full);
  assert.equal(overflow+seek+pause+hold,0);
  assert(resume>0,'Reprise à la seconde présente');
  assert(motion>5000&&water>300&&wetRed>dryRed);
  assert(green[0][1]>green[0][0]&&green[1][0]>green[1][1]);
  assert(amber[0][0]>=amber[0][1]&&amber[0][1]>amber[0][2]);
  assert(stop[0][0]>stop[0][1]&&stop[1][1]>stop[1][0]);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
