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

const root=new URL('../',import.meta.url);
const site=new URL(process.env.ODILON_SITE??'docs/',root);
const out=new URL(process.env.ODILON_RESULTATS??'dist/controle/charge/',root);
const quick=process.argv.includes('--quick'),switches=process.argv.includes('--bascule');
const seconds=quick?17:120;
const modes=process.argv.includes('--auto')?['auto']:process.argv.includes('--ultra')?['ultra']:['auto','ultra'];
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
  const auto=await sample('auto');
  assert.equal(auto.kind,'depart');
  await p.evaluate(()=>window.session.change('ultra'));
  const ultra=await sample('ultra');
  still(auto,ultra);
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
  await p.evaluate(()=>window.session.change('auto'));
  still(auto,await sample('suite'));
  await p.evaluate(()=>window.session.draw(4.835));
  const later=await sample('battement');
  assert.notEqual(back.beat,later.beat);
  assert(later.street>back.street);
  return {auto,ultra,lost,back,later};
}
for(const [width,height,deviceScaleFactor] of sizes){
  if(width===390&&process.argv.includes('--bureau')||width===1600&&process.argv.includes('--mobile'))continue;
  for(const mode of switches?['auto']:modes){
    const tag=(switches?'bascule':mode)+'-'+width+(quick?'-court':'');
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
      const initial=await p.evaluate(async mode=>{
        const {setup,measure}=await import('./controle/charge.js');
        window.session=await setup(document.querySelector('#presence'),mode,{path:'lumiere/'});
        window.run=measure;
        return window.session.initial;
      },mode);
      assert.deepEqual(initial.screen,[width,height,deviceScaleFactor]);
      console.log(tag,initial.renderer,initial.load,'ms');
      const result=switches?await replay(p,tag):await p.evaluate(async seconds=>
        window.run(window.session,{seconds}),seconds);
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
        assert(summary.street?.n>0&&summary.street.n<=summary.frame.n);
        assert(result.samples.every(k=>k.lag>=0&&k.street>=0));
        if(mode==='ultra'&&!initial.quality.fallback){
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
