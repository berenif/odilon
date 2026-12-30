// Les pages autonomes n'ont pas besoin du réseau. Les pages légères
// peuvent en plus lire les seuls MP4 de leur propre étude.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {once} from 'node:events';

const root=new URL('../dist/controle/',import.meta.url);
const browser=await chromium.launch();
const films=process.argv.includes('--films');
const pages=process.argv.includes('--solstices')?['Solstices','Compare']:
  process.argv.includes('--pointe')?['Rain','Flight']:['Review'];
const fits=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

// Une réponse 200 à toute demande de plage peut laisser un lecteur H.264
// à l'image zéro, même après seeked. Servir les octets demandés et vérifier
// les positions décodées des deux films après chaque changement du curseur.
function allows(name,f){
  return f===name+'.html'||
    name==='Compare'&&/^solstices\/(Juin|Decembre)-(1600x900|390x844)\.mp4$/.test(f)||
    name==='Flight'&&/^Pluie-(1600x900|390x844)\.mp4$/.test(f);
}
const server=createServer((req,res)=>{
  const name=req.url.slice(1);
  if(!pages.some(p=>allows(p,name))){res.writeHead(404);res.end();return}
  const file=new URL(name,root),size=statSync(file,{throwIfNoEntry:false})?.size;
  if(!size){res.writeHead(404);res.end();return}
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start=Number(range?.[1]??0),end=Math.min(size-1,Number(range?.[2]||size-1));
  if(start>end){res.writeHead(416);res.end();return}
  const headers={'Content-Type':name.endsWith('.html')?'text/html;charset=utf-8':'video/mp4',
    'Content-Length':end-start+1,'Accept-Ranges':'bytes'};
  if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
  res.writeHead(range?206:200,headers);
  if(req.method==='HEAD'){res.end();return}
  const input=createReadStream(file,{start,end});
  res.on('close',()=>input.destroy());
  input.pipe(res);
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/';

async function album(p){
  assert.equal(await p.locator('#results tr').count(),4);
  await p.click('#compare summary');
  for(const id of ['#weather','#month','#poses']){
    for(const b of await p.locator(id+' button').all()){
      await b.click();
      assert.equal(await b.getAttribute('aria-pressed'),'true');
      if(id==='#weather'){
        for(const level of await p.locator('#pressure button').all()){
          await level.click();
          assert.equal(await level.getAttribute('aria-pressed'),'true');
          await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('.pixels img'),img=>img.decode())));
          assert.deepEqual(await p.locator('.pixels img').evaluateAll(imgs=>imgs.map(img=>img.naturalWidth)),[390,390,390]);
          assert.match(await p.locator('#difference').textContent(),/pixels changed/);
          await fits(p);
        }
      }
      if(id==='#month')await p.evaluate(async()=>{
        const slider=document.querySelector('#slider');
        for(let i=0;i<24;i++){
          slider.value=i;
          slider.dispatchEvent(new Event('input'));
          await Promise.all([...document.querySelectorAll('#hourly img')].map(img=>img.decode()));
        }
      });
      await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      await fits(p);
    }
  }
  await p.locator('#clouds summary').click();
  assert.equal(await p.locator('#edges img:visible').count(),8);
  assert(await p.locator('#edges img').evaluateAll(nodes=>nodes.every(img=>img.naturalWidth===320&&img.naturalHeight===140)));
  assert.equal(await p.locator('#edges figcaption').filter({hasText:'Edge width'}).count(),3);
  await fits(p);
  await p.locator('#speed details summary').first().click();
  assert(await p.locator('#chart').isVisible());
  assert(await p.evaluate(()=>{
    const img=document.getElementById('chart');
    return img.naturalWidth===1440&&document.getElementById('chartFile').href===img.src;
  }));
  await fits(p);
  if(!films)return;
  const clips=await p.evaluate(async()=>{
    const sizes=[];
    for(const video of document.querySelectorAll('#playback video')){
      const event=name=>new Promise((resolve,reject)=>{
        video.addEventListener(name,resolve,{once:true});
        video.addEventListener('error',reject,{once:true});
      });
      if(video.readyState<1)await event('loadedmetadata');
      const jumped=event('seeked');
      video.currentTime=video.duration*.33;
      await jumped;
      sizes.push([video.videoWidth,video.videoHeight,video.duration]);
    }
    return sizes;
  });
  assert.deepEqual(clips,[[1600,900,15],[256,352,120]]);
}

async function solstices(p){
  const check=async(n,minute)=>{
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).every(v=>v.readyState>=2&&!v.seeking));
    assert(await p.locator('#warning').isHidden());
    const samples=await p.evaluate(()=>Array.from(document.querySelectorAll('video'),v=>[v.currentTime,v.duration,v.videoWidth,v.videoHeight]));
    assert(samples.every(([t,d])=>Math.abs(t-(minute+.35)/25)<.001&&d===57.6));
    const sizes=[[1600,900],[390,844]];
    assert.deepEqual(samples.map(x=>x.slice(2)),n<2?[sizes[n],sizes[n]]:sizes);
    assert.equal(await p.locator('#hour').inputValue(),String(minute));
    assert.equal(await p.locator('button[aria-pressed=true]').getAttribute('data-pair'),String(n));
    await fits(p);
  };
  for(let n=0;n<4;n++){
    await p.click('[data-pair="'+n+'"]');
    await p.locator('#hour').evaluate(e=>{e.value=1036;e.dispatchEvent(new Event('input'))});
    await check(n,1036);
    await p.click('#next');
    await check(n,1037);
    await p.keyboard.press('ArrowLeft');
    await check(n,1036);
    await p.locator('#speed').selectOption({value:'.5'});
    await p.click('#play');
    await p.waitForFunction(()=>Number(document.querySelector('#hour').value)>=1041);
    await p.click('#play');
    const after=Number(await p.locator('#hour').inputValue());
    assert(after>1036);
    await check(n,after);
    await p.locator((n===2?'#june':'#winter')+' button').last().click();
    await check(n,n===2?1340:1036);
  }
}

async function rush(p){
  const bar=p.locator('#frame');
  const check=async i=>{
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).every(v=>v.readyState>=2&&!v.seeking));
    const readings=await p.evaluate(()=>Array.from(document.querySelectorAll('video'),v=>[v.currentTime,v.duration,v.videoWidth,v.videoHeight]));
    assert(readings.every(([t,d])=>Math.abs(t-(i+.35)/25)<.001&&d===120),JSON.stringify({i,readings}));
    assert.deepEqual(readings.map(row=>row.slice(2)),[[1600,900],[390,844]]);
    assert(await p.locator('#warning').isHidden());
    assert.equal(Number(await bar.inputValue()),i);
    await fits(p);
  };
  await check(0);
  assert.equal(await p.locator('.chart').count(),4);
  assert.equal(await p.locator('#clock').textContent(),'19:18:00');
  for(let n=0;n<5;n++)for(const [id,t] of [['leave',4],['return',12]]){
    await p.locator('#'+id+' button').nth(n).click();
    const start=(24*n+t)*25;
    await check(start);
    await p.click('#next');
    await check(start+1);
    assert.equal(await p.locator('#pose').textContent(),id==='leave'?'Taking off':'Returning');
  }
  for(const m of [1,2]){
    await p.locator('#metric button').nth(m-1).click();
    for(const [j,button] of (await p.locator('.peak').all()).entries()){
      await button.click();
      const {expected,miss}=await p.evaluate(([j,m])=>{
        const {missedAt,rows}=traces[j];
        const row=rows.reduce((r,s)=>s[m]>r[m]?s:r);
        const expected=Math.min(2999,Math.round(row[0]/40));
        return {expected,miss:missedAt.map(t=>Math.round(t/40)).find(i=>i>expected)??Math.round(missedAt[0]/40)};
      },[j,m]);
      await check(expected);
      const next=p.locator('.miss').nth(j);
      if(await next.isEnabled()){
        await next.click();
        await check(miss);
      }
    }
  }
  await bar.evaluate(e=>{e.value=0;e.dispatchEvent(new Event('input'))});
  await p.locator('#speed').selectOption({value:'.5'});
  await p.click('#play');
  await p.waitForFunction(()=>Number(document.querySelector('#frame').value)>=6);
  await p.click('#play');
  await check(Number(await bar.inputValue()));
}

try{
  for(const name of pages)for(const [width,height] of [[1440,940],[390,844]]){
    const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',isMobile:width===390,hasTouch:width===390});
    const errors=[];
    p.setDefaultTimeout(75000);
    p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,160))});
    await p.route(/^https?:/,r=>{
      const url=r.request().url();
      const f=url.slice(base.length);
      if(url.startsWith(base)&&allows(name,f))return r.continue();
      errors.push(url.slice(0,150));
      return r.abort();
    });
    try{
      await p.goto(base+name+'.html');
      await p.evaluate(()=>document.fonts.ready);
      await fits(p);
      if(name==='Review')await album(p);
      else if(name==='Rain'||name==='Flight')await rush(p);
      else await solstices(p);
      assert.deepEqual(errors,[]);
      console.log(name,width,'· rendu, lecture et commandes OK');
    }finally{await p.close()}
  }
}finally{server.close();await browser.close()}
