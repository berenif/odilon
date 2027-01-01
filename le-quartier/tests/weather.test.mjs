import test from 'node:test'
import assert from 'node:assert/strict'
import {MATCH,HOUR} from '../../docs/le-quartier/app/time.js'
import {Weather,validateReport,localWeather,urlFor} from '../../docs/le-quartier/app/weather.js'
function rain(t,mm=1.2) {
  return {current:{time:Math.floor(t/1000),temperature_2m:12.4,wind_speed_10m:5.1,precipitation:mm,interval:900,weather_code:63,cloud_cover:97}}
}
function response(data){return {ok:true,json:async()=>data}}
function memory(){let x=null;return {getItem:()=>x,setItem:(key,entry)=>{x=entry}}}
test('Paris weather request, units and response validation',()=>{
  const u=new URL(urlFor())
  assert.equal(u.host,'api.open-meteo.com')
  assert.equal(u.searchParams.get('latitude'),'48.87323')
  assert.equal(u.searchParams.get('longitude'),'2.33745')
  assert.equal(u.searchParams.get('wind_speed_unit'),'ms')
  assert.equal(validateReport(rain(MATCH),MATCH).rain,4.8)
  for(const bad of [{},rain(MATCH+HOUR),rain(MATCH-3*HOUR),rain(MATCH,NaN),rain(MATCH,-1)])assert.equal(validateReport(bad,MATCH),null)
})
test('Successful request, cached fallback, expiration, and gradual recovery',async()=>{
  let now=MATCH,good=true
  const store=memory()
  const options={hosted:true,now:()=>now,storage:store,fetcher:async()=>good?response(rain(now)):{ok:false,status:502}}
  const api=new Weather(options)
  assert.ok(await api.poll())
  assert.equal(api.status,'live')
  assert.equal(api.at(now).rain,localWeather(now).rain)
  now+=120000
  assert.equal(api.at(now).rain,4.8)
  good=false
  const second=new Weather(options)
  assert.equal(second.status,'cached')
  assert.equal(await second.poll(),false)
  assert.equal(second.status,'cached')
  now+=3*HOUR
  await second.poll()
  assert.equal(second.status,'local')
  assert.equal(second.at(now).rain,localWeather(now).rain)
  good=true
  const old=second.at(now).rain
  await second.poll()
  assert.equal(second.at(now).rain,old)
  assert.equal(second.at(now+120000).rain,4.8)
})
test('Timeout and offline startup never depend on an external report',async()=>{
  let requests=0
  const fetcher=async(url,{signal})=>new Promise((resolve,reject)=>{
    requests++
    signal.addEventListener('abort',()=>reject(new Error('timeout')))
  })
  const local=new Weather({hosted:false,fetcher,timeout:15})
  assert.equal(await local.poll(),false)
  assert.equal(requests,0)
  const hosted=new Weather({hosted:true,fetcher,timeout:15})
  assert.equal(await hosted.poll(),false)
  assert.equal(requests,1)
  assert.equal(hosted.status,'local')
  assert.deepEqual(hosted.at(MATCH),local.at(MATCH))
})
test('Surface water accumulates and drains at a different rate, deterministically',()=>{
  const w=new Weather({mode:'clear'})
  assert.equal(w.at(MATCH).wet,0)
  w.switch('rain',MATCH)
  assert.equal(w.at(MATCH).wet,0)
  const initial=w.at(MATCH+5000).wet,full=w.at(MATCH+220000).wet
  assert.ok(initial>0&&initial<.16)
  assert.ok(full>.88)
  w.switch('clear',MATCH+230000)
  assert.ok(w.at(MATCH+250000).wet>.82)
  assert.ok(w.at(MATCH+2*HOUR).wet<.05)
  const events=[{t:MATCH-420000,value:validateReport(rain(MATCH-420000),MATCH)}]
  const x=new Weather({seed:82,history:events}),y=new Weather({seed:82,history:events})
  for(let i=0;i<1000;i++)x.at(MATCH-920440+i*2114)
  assert.deepEqual(x.at(MATCH),y.at(MATCH))
})
