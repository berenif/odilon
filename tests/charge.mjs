// Exécuter chaque prise seule, sans rendu lourd en parallèle. La taille
// téléphone est une émulation. L'atelier Contrôle s'exécute aussi sur appareil.
import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {extname} from 'node:path';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {cpus,platform,release} from 'node:os';
import assert from 'node:assert/strict';
import {rushStart} from '../docs/controle/pointe.js';

const root=new URL('../',import.meta.url);
const site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL(process.env.ODILON_RESULTATS??'dist/controle/charge/',root);
const quick=process.argv.includes('--quick'),switches=process.argv.includes('--bascule');
const repeat=process.argv.includes('--reprises');
const secondPass=process.argv.includes('--detour');
assert(!(repeat&&switches),'Choisir la pose fixe ou les reprises en mouvement.');
const seconds=quick?17:120;
const selected=['standard','ultra','performance'].find(mode=>process.argv.includes('--'+mode));
const modes=selected?[selected]:['standard','ultra'];
const sizes=[[1600,900,1],[390,844,2]];
await mkdir(out,{recursive:true});

// Serveur local, sans transfert des images encodées par le pilote de test.
const mime={'.html':'text/html;charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.webp':'image/webp','.mp3':'audio/mpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1/').pathname.slice(1);
  const name=path.slice(5)||'index.html';
  const file=new URL(name,site);
  if(!path.startsWith('docs/')||!file.href.startsWith(site.href)||
    !mime[extname(name)]||!statSync(file,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404);res.end();return;
  }
  res.writeHead(200,{'Content-Type':mime[extname(name)]});
  if(path==='docs/presence.js')res.end();
  else createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
server.unref();
const base='http://127.0.0.1:'+server.address().port+'/';

async function memory(client){
  if(platform()!=='linux')return null;
  const {processInfo}=await client.send('SystemInfo.getProcessInfo');
  const ps=await Promise.all(processInfo.map(async({id})=>{
    const d=await readFile('/proc/'+id+'/smaps_rollup','utf8').catch(()=>null);
    return Number(d?.match(/^Pss:\s+(\d+)/m)?.[1]??0);
  }));
  return ps.reduce((a,b)=>a+b,0)*1024||null;
}
async function replay(p,name){
  await p.evaluate(()=>{window.session.draw(4.615)});
  const sample=async tag=>{
    const result=await p.evaluate(()=>window.session.instant());
    await p.screenshot({path:fileURLToPath(new URL(name+'-'+tag+'.png',out)),scale:'css'});
    return result;
  };
  const still=(a,b)=>{
    const {quality,...one}=a,{quality:other,...two}=b;
    assert.deepEqual(one,two);
  };
  const standard=await sample('standard');
  assert.equal(standard.kind,'depart');
  assert.equal(standard.street,rushStart/1000+standard.t);
  await p.evaluate(()=>window.session.change('ultra'));
  const ultra=await sample('ultra');
  still(standard,ultra);
  assert(!ultra.quality.compact&&ultra.quality.mode==='ultra');
  await p.evaluate(()=>window.session.fault.loseContext());
  await p.waitForFunction(()=>window.session.status.fallback);
  const lost=await sample('secours');
  still(ultra,lost);
  assert(lost.quality.compact&&lost.quality.mode==='ultra');
  await p.evaluate(()=>window.session.fault.restoreContext());
  await p.waitForFunction(()=>!window.session.status.fallback);
  const back=await sample('retour');
  assert.deepEqual(ultra,back);
  await p.evaluate(()=>window.session.change('standard'));
  still(standard,await sample('suite'));
  await p.evaluate(()=>window.session.draw(4.835));
  const later=await sample('battement');
  assert.notEqual(back.beat,later.beat);
  assert.equal(later.street,rushStart/1000+later.t);
  return {standard,ultra,lost,back,later};
}

// Garder les incidents provoqués dans une prise distincte des mesures
// de chaque mode. Le rappel WebGL peut arriver entre deux dessins.
async function recoveries(seconds){
  const {session,run,events}=window;
  if(!session.fault)throw Error('Extension WEBGL_lose_context absente.');
  let step=0;
  const actions=[];
  function action(t){
    const phase=t-24*Math.floor(step/4),event=step%4;
    if(phase<[4.45,4.9,5.6,12.45][event])return;
    const before=session.instant();
    if(event===0||event===3){
      if(before.kind!==(event===0?'depart':'retour')||before.quality.fallback)return;
      session.change(event===0?'ultra':'standard');
    }else if(event===1){
      session.fault.loseContext();
    }else{
      if(!before.quality.fallback)return;
      session.fault.restoreContext();
    }
    actions.push({t,event,before,after:session.instant()});
    step++;
  }
  const result=await run(session,{seconds,action});
  return {...result,actions,events};
}

function checkRecovery(result){
  const cycles=quick?1:5;
  const sequence=[['ultra',false],['ultra',true],['ultra',false],['standard',false]];
  assert.deepEqual(result.events.map(q=>[q.mode,q.fallback]),Array.from({length:cycles},()=>sequence).flat());
  assert.equal(result.actions.length,cycles*4);
  for(const [i,{t,event,before,after}] of result.actions.entries()){
    assert.equal(event,i%4);
    assert.equal(Math.floor(t/24),Math.floor(i/4));
    if(event===1||event===2)continue;
    const {quality,...a}=before,{quality:next,...b}=after;
    assert.deepEqual(a,b,'Le changement de mode a déplacé la pose ou la rue.');
    assert.notEqual(quality.mode,next.mode);
    assert.equal(before.kind,event===0?'depart':'retour');
  }
  assert.equal(result.summary.takeoffs,cycles);
  assert.equal(result.summary.returns,cycles);
}
for(const [width,height,deviceScaleFactor] of sizes){
  if(width===390&&process.argv.includes('--bureau')||width===1600&&process.argv.includes('--mobile'))continue;
  for(const mode of switches||repeat?['standard']:modes){
    const tag=(switches?'bascule':repeat?'reprises':mode)+'-'+width+(quick?'-court':'')+(secondPass?'-detour':'');
    const browser=await chromium.launch({args:['--enable-precise-memory-info']});
    const client=await browser.newBrowserCDPSession();
    const p=await browser.newPage({viewport:{width,height},deviceScaleFactor,hasTouch:width===390,
      isMobile:width===390,locale:'fr-FR',serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
    p.on('request',req=>{
      const url=req.url();
      if(/^https?:/.test(url)&&!url.startsWith(base))errors.push(url);
    });
    let timer;
    try{
      console.log(new Date().toISOString(),tag,'· début');
      const pss=[];
      const record=async()=>pss.push([Date.now(),await memory(client)]);
      await record();
      timer=setInterval(()=>record().catch(()=>{}),2500);
      await p.goto(base+'docs/');
      const initial=await p.evaluate(async({mode,repeat,secondPass})=>{
        const {setup,measure}=await import('./controle/charge.js');
        window.events=[];
        const signal=repeat?q=>window.events.push(q):undefined;
        window.session=await setup(document.querySelector('#presence'),mode,{path:'lumiere/',signal,secondPass});
        window.run=measure;
        return window.session.initial;
      },{mode,repeat,secondPass});
      assert.deepEqual(initial.screen,[width,height,deviceScaleFactor]);
      console.log(tag,initial.renderer,initial.load,'ms');
      const result=switches?await replay(p,tag):repeat?await p.evaluate(recoveries,seconds):
        await p.evaluate(seconds=>window.run(window.session,{seconds}),seconds);
      clearInterval(timer);
      await record();
      const peakPss=Math.max(...pss.map(pair=>pair[1]))||null;
      Object.assign(result,{browser:browser.version(),os:[platform(),release(),cpus()[0]?.model],
        pss,peakPss,emulatedPhone:width===390});
      await writeFile(new URL(tag+'.json',out),JSON.stringify(result,null,2)+'\n');
      assert.deepEqual(errors,[]);
      if(!switches){
        const {summary}=result;
        console.log(tag,summary,peakPss);
        assert(summary.elapsed>=seconds*1000&&summary.takeoffs&&summary.returns);
        if(secondPass)assert(result.samples.some(k=>k.detour),'Pas de seconde approche');
        assert(summary.street?.n>0&&summary.street.n<=summary.frame.n);
        assert(result.samples.every(k=>k.lag>=0&&k.street>=0));
        if(repeat)checkRecovery(result);
        if(mode!=='standard'&&!initial.quality.fallback){
          assert.equal(summary.compact,0);
          assert(result.samples.every(k=>k.detail===1));
        }
      }else console.log(tag,'· envol, changement de mode, perte, retour, poursuite OK');
      await p.evaluate(()=>window.session.stop());
    }finally{
      clearInterval(timer);
      await browser.close();
    }
  }
}
server.close();
