// Exercise the real HTML, workers and asset URLs in Chromium. The same
// rainy scene must survive the Pages layout, a standalone site and file://.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright';
import sharp from 'sharp';

async function checkImage(page,name){
  const png=await page.screenshot({path:'dist/'+name+'.png'});
  const {channels}=await sharp(png).stats();
  assert.ok(channels.slice(0,3).every(c=>c.stdev>5),name+' rendered an empty frame');
}

async function serve(root,run){
  const server=spawn(process.execPath,['le-quartier/scripts/serve.mjs',root],{
    env:{...process.env,PORT:'0',HOST:'127.0.0.1'},windowsHide:true,stdio:['ignore','pipe','inherit']
  });
  try{
    const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
    await run(String(line).split(' ')[0].replace('localhost','127.0.0.1'));
  }finally{server.kill()}
}

const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
async function check(url,mode,quality='light'){
  const page=await browser.newPage({viewport:{width:960,height:600},serviceWorkers:'block'});
  const errors=[];
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  await page.route(/^https?:/,route=>{
    const req=route.request().url();
    if(url.startsWith('http')&&req.startsWith(url))return route.continue();
    if(mode==='file'||!req.startsWith('https://api.open-meteo.com/'))errors.push(req);
    return route.abort();
  });
  try{
    const integrated=mode==='pages'||mode==='live';
    const path=integrated?'le-quartier/':'';
    await page.goto(url+path+'?review&take=rain&still&quality='+quality);
    await page.waitForFunction(()=>window.quartier||document.body.dataset.ready==='error');
    assert.ok(await page.evaluate(()=>!!window.quartier),JSON.stringify(errors));
    const [first,second]=await page.evaluate(async()=>{
      const {report,session,capture}=window.quartier;
      function sample(){
        const {stats,worker,mode,tileErrors}=report();
        const covers=session.render.packet.records.filter(p=>p.key.startsWith('canopy'));
        return {stats,worker,mode,tileErrors,open:covers.filter(p=>p.open>.5).length,
          walkers:session.render.world.all.filter(p=>p.trip.type==='foot'&&p.speed>0)
            .map(p=>[p.trip.id,p.x,p.y,p.z])};
      }
      const a=sample();
      await capture({ms:report().ms+600,mode:'rain',save:false});
      return [a,sample()];
    });
    for(const frame of [first,second]){
      assert.equal(frame.mode,'rain');
      assert.equal(frame.worker,true);
      assert.equal(frame.tileErrors,0);
      assert.ok(frame.stats.walkers>0&&frame.open>0,JSON.stringify(frame.stats));
    }
    assert.notDeepEqual(first.walkers,second.walkers);
    await page.waitForFunction(()=>document.getElementById('dawn').hidden);
    await checkImage(page,'quartier-'+mode);
    // At reset these corners are outside the frame. Zoom all the way in
    // and check the actual WebGL layers, including the last row of the grid.
    for(const [side,x,ids] of [['west',0,[24,32,33]],['east',1,[31,39]]]){
      const loaded=await page.evaluate(async({x,ids})=>{
        const {session,capture}=window.quartier;
        const {info}=await capture({focus:[x,1,3],save:false});
        const tiles=session.render.tiles;
        return {count:tiles.available,preview:tiles.preview,errors:info.tileErrors,
          visible:ids.filter(i=>tiles.wanted.includes(i)&&tiles.slots[i]>=0)};
      },{x,ids});
      assert.deepEqual(loaded,{count:40,preview:quality==='light',errors:0,visible:ids},mode+' '+side);
      if(integrated)await checkImage(page,'quartier-'+mode+'-'+side+'-'+quality);
    }
    await page.keyboard.press('g');
    await page.locator('#settings').waitFor();
    assert.equal(await page.locator('#views').count(),integrated?1:0);
    if(integrated){
      await page.clock.install({time:new Date('2026-04-29T10:15:00Z')});
      await page.locator('#views a[href="../"]').click();
      // The first synchronous frame can precede the street worker's reply.
      await page.waitForFunction(()=>{
        const street=window.__odilon?.state.street;
        return street?.mode==='worker'&&street.visible?.length>0;
      });
      await checkImage(page,'rue-laffitte');
      await page.keyboard.press('g');
      assert.equal(await page.locator('#quartier').evaluate(a=>a.href),url+path);
    }
    assert.deepEqual(errors,[]);
    console.log(mode,quality,first.stats.walkers,'walkers,',first.open,'open umbrellas, both corners loaded');
    return first;
  }finally{await page.close()}
}
try{
  if(process.argv.includes('--live')){
    for(const quality of ['light','high'])await check('https://berenif.github.io/odilon/','live',quality);
  }else{
    let baseline;
    await serve('docs',async url=>{
      await check(url,'pages','high');
      baseline=await check(url,'pages');
    });
    await serve('le-quartier/dist/site',async url=>assert.deepEqual(await check(url,'site'),baseline));
    assert.deepEqual(await check(new URL('../le-quartier/dist/Le-Quartier.html',import.meta.url).href,'file'),baseline);
  }
}finally{await browser.close()}
