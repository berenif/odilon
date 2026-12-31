import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {bulletinAt,shower,fog} from './bulletins.mjs';

const root=process.env.ODILON_URL??'http://127.0.0.1:8093';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  const read=()=>page.evaluate(()=>window.__odilon.state);
  let sample=shower,now;
  await page.route('https://api.open-meteo.com/**',async route=>{
    const params=new URL(route.request().url()).searchParams;
    const data=bulletinAt(now,sample);
    await route.fulfill({json:{...data,latitude:+params.get('latitude'),longitude:+params.get('longitude')}});
  });
  const ready=()=>page.waitForFunction(()=>window.__odilon?.state.ready);
  for(const [name,date,weather] of [
    ['soir','2026-06-30T00:51:17Z',shower],['midi','2026-06-29T16:30:10Z',{}],
    ['neige','2026-01-11T13:02:21Z',{...shower,temperature_2m:-5,snowfall:1,weather_code:75}],
    ['brume','2026-09-10T10:43:32Z',fog],['nuit','2026-09-11T04:12:34Z',{}]]){
    sample=weather;
    now=Date.parse(date)-30000;
    await page.clock.setFixedTime(new Date(now));
    if(name==='neige')await page.setViewportSize({width:390,height:844});
    await page.goto(root+'/docs/new-york/');
    await ready();
    await page.waitForFunction(()=>localStorage.getItem('odilon-meteo-v1-new-york')?.includes(String(Date.now()/1000)));
    await page.clock.setFixedTime(new Date(date));
    await page.waitForTimeout(1250);
    const {light,street,weather:w}=await read();
    assert.equal(light.mode,'manhattan');
    assert.ok(street.pedestrians&&street.vehicles);
    if(name==='soir')assert.ok(w.rain>.9);
    if(name==='neige')assert.ok(w.snow>.5);
    if(name==='brume')assert.equal(w.visibility,fog.visibility);
    if(name==='nuit')assert.ok(w.night>.9);
    console.log(name,w.h,w.rain,w.snow,w.visibility,street.signal);
    if(process.env.CAPTURES)await page.screenshot({path:process.env.CAPTURES+'/'+name+'.png'});
  }
  await page.keyboard.press('g');
  await page.click('#ville');
  await page.waitForURL(root+'/docs/');
  await ready();
  assert.equal((await read()).weather.offset,2);
  await page.keyboard.press('g');
  await page.click('#ville');
  await page.waitForURL(root+'/docs/new-york/');
  await ready();
  assert.equal((await read()).light.mode,'manhattan');
  await page.goto(root+'/dist/Odilon-New-York.html');
  await ready();
  assert.equal((await read()).weather.offset,-4);
  await page.clock.setFixedTime(new Date('2026-09-11T04:12:37Z'));
  await page.waitForTimeout(500);
  assert.equal((await read()).street.signal.phase,Date.parse('2026-09-11T04:12:37Z')/1000%72);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForTimeout(500);
  const frozen=await read();
  assert.ok(frozen.reduced);
  await page.clock.setFixedTime(new Date('2026-09-11T04:12:46Z'));
  await page.waitForTimeout(500);
  assert.equal((await read()).street.time,frozen.street.time);
  assert.deepEqual(failures,[]);
}finally{await browser.close()}
