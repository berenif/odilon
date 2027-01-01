import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {solar, MATCH, Clock, DAY, HOUR, datesOfLight, fromParis, paris} from '../app/time.js'
const manifest=JSON.parse(readFileSync(new URL('../assets/scene.json',import.meta.url)))
const iso=ms=>new Date(ms).toISOString()
test('UTC conversion matches Europe/Paris on both sides of spring DST',()=>{
  const a=Date.parse('2026-03-29T00:59:59.900Z')
  assert.equal(paris(a).time,'01:59')
  assert.equal(paris(a+100).time,'03:00')
  assert.equal(iso(fromParis('2026-03-29','02:17')),'2026-03-29T01:17:00.000Z')
  assert.equal(fromParis('2026-03-30',0)-fromParis('2026-03-29',0),DAY-HOUR)
})
test('Autumn DST preserves two distinct instants with the same Paris display',()=>{
  const a=fromParis('2026-10-25','02:39:10')
  const b=fromParis('2026-10-25','02:39:10','later')
  assert.equal(iso(a),'2026-10-25T00:39:10.000Z')
  assert.equal(iso(b),'2026-10-25T01:39:10.000Z')
  assert.equal(paris(a).second,paris(b).second)
  assert.equal(paris(b).offset,HOUR)
  assert.equal(fromParis('2026-10-26',0)-fromParis('2026-10-25',0),DAY+HOUR)
})
test('Weekday, year boundary and comparison sun match the authoring world',()=>{
  assert.equal(paris(Date.parse('2026-12-31T23:25:00Z')).date,'2027-01-01')
  assert.equal(paris(MATCH).time,'12:42')
  assert.equal(paris(MATCH).weekday,2)
  assert.equal(paris(MATCH).weekend,false)
  const expected=manifest.lighting.reference,actual=solar(MATCH,manifest.location)
  for(const key of ['altitude','azimuth','declination','hourAngle']){
    assert.ok(Math.abs(expected[key]-actual[key])<1e-8,key)
  }
  assert.ok(expected.direction.every((v,i)=>Math.abs(v-actual.direction[i])<1e-8))
  const t=datesOfLight(paris(MATCH).day)
  assert.ok(t.rise<MATCH&&MATCH<t.gold&&t.gold<t.set&&t.set<t.blue)
  assert.ok(Math.abs(solar(t.rise).altitude+.833)<.005)
})
test('Manual time, suspension and return to wall clock use UTC instants',()=>{
  let t=1000,w=MATCH
  const clock=new Clock(()=>w,()=>t)
  clock.set(w-12000,false,2);t+=742.5
  assert.equal(clock.read(),w-12000+1485)
  clock.set(w,false,0);t+=8e6;w+=8e6
  assert.equal(clock.read(),MATCH)
  clock.set(w,true);w+=1000
  assert.equal(clock.read(),w)
})
