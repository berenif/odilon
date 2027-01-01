import {test} from 'node:test'
import assert from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import {Simulation,STEP,QUANTUM} from '../../docs/le-quartier/app/simulation.js'
import {Booking} from '../../docs/le-quartier/app/booking.js'
import {Weather,PRESETS} from '../../docs/le-quartier/app/weather.js'
import {atmosphere} from '../../docs/le-quartier/app/radiance.js'
import {paris,localDay,fromParis,MATCH} from '../../docs/le-quartier/app/time.js'
import {sendPlan,receivePlan} from '../../docs/le-quartier/app/exchange.js'
import {displayAt} from '../../docs/le-quartier/app/trades.js'
import {View} from '../../docs/le-quartier/app/view.js'
const meteo=new Weather({mode:'clear'})
const booking=new Booking(scene,calendar,meteo,calendar.seed,false)
const sim=booking.sim
const digest=rows=>rows.map(p=>[p.trip.id,p.phase.action,p.edge.id,p.x,p.y,p.z,p.distance,p.speed,p.yaw,p.seated,p.roll])
function event(state){
  return [digest(state.all),state.architecture,state.lights,state.households]
}
function now(m){return atmosphere(m,meteo.at(m),scene)}
test('Clock, clothing, seat, display and door state survive seeks, suspension and low FPS',async()=>{
  await booking.prepare(MATCH)
  const m=MATCH+3241.286
  const sceneAt=event(booking.frame(now(m)))
  for(const fps of [13,60,144]){
    for(let i=0;i<fps*3;i++)booking.frame(now(m-3000.34+1000*i/fps))
    assert.deepEqual(event(booking.frame(now(m))),sceneAt)
  }
  booking.frame(now(MATCH-240000))
  assert.deepEqual(event(booking.frame(now(m))),sceneAt)
  const rows=booking.frame(now(MATCH)).all
  assert.ok(rows.some(x=>x.trip.id.startsWith('yvette/')))
  assert.ok(rows.some(x=>x.trip.id.startsWith('midday/cycle')))
  const all=booking.frame(now(MATCH))
  assert.equal(all.households.length,16)
  assert.ok(all.residents.length>0&&all.residents.length<16)
  assert.ok(all.lights.uShop.every(x=>x>=.92))
  for(const row of rows){
    const q=row.trip.sample(MATCH/1000)
    assert.ok(Math.hypot(q.x-row.x,q.y-row.y,q.z-row.z)<1e-5)
  }
})
test('Worker transport reconstructs the exact graph and lighting, including a door in motion',()=>{
  const move=sim.pavement.special(localDay(MATCH)).staff.market
  const item=move.displays[0]
  assert.ok(item)
  const abroad=new Booking(scene,calendar,new Weather({mode:'clear'}),calendar.seed,false)
  for(const ms of [MATCH+1834,(move.start+item.a*.45+item.b*.55)*1000]){
    const k=Math.floor(ms/(STEP*QUANTUM))
    const plan=sim.plan(k)
    const received=receivePlan(abroad.sim,structuredClone(sendPlan(plan)))
    assert.equal(received.trips.length,plan.trips.length)
    assert.deepEqual(event(booking.frame(now(ms))),event(abroad.frame(now(ms))))
    if(ms<MATCH)assert.ok(displayAt(received.staff.market,ms/1000,item.slot).p)
  }
})
test('Every private room connects to the hall and to a working entrance',()=>{
  for(const h of scene.residence.homes){
    assert.ok(h.stops.kitchen);assert.ok(h.stops.bed)
    for(const [name,q] of Object.entries(h.stops)){
      assert.ok(q.clearance>=q.radius&&q.radius>=.21)
      const route=sim.graph.walk(q.node,'homeCounter',0,['home','lobby','stairs'])
      assert.equal(route.edges.filter(e=>e.r.kind==='stairs').length,h.floor)
      assert.ok(route.length>5)
    }
  }
  const master=sim.pavement.special(localDay(MATCH))
  for(const x of sim.houses.day(localDay(MATCH))){
    if(x.r.away){assert.equal(x.trips.length,0);continue}
    const link=master.commuting[x.r.key]
    if(!link)continue
    for(const [a,b] of [[x.trips[0],link.outward],[link.homeward,x.trips[1]]]){
      const p=a.local(a.duration),q=b.local(0)
      assert.equal(a.asset,b.asset)
      assert.equal(a.seed,b.seed)
      assert.ok(Math.abs(a.end-b.start)<.00001)
      assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.00001)
    }
  }
})
test('Neighborhood has occupied, absent and unlit homes with separate circuits',()=>{
  const day=localDay(MATCH)
  const present=hour=>booking.frame(now(fromParis(day,hour)))
  const late=present('21:51:09')
  const light=late.lights.uRooms
  assert.ok(light.some(x=>x>0))
  assert.ok(Array.from({length:16},(_,i)=>i*4).some(i=>light[i]!==light[i+1]))
  assert.ok(Array.from({length:16},(_,i)=>i*4).some(i=>!light[i]&&!light[i+1]))
  const sleepy=present('03:30')
  assert.equal(sleepy.residents.length,0)
  assert.ok(sleepy.lights.uRooms.every(x=>x===0))
  assert.ok(sleepy.lights.uShop.every(x=>x===0))
})
test('Pan clamps to all four limits and preserves the bakery on portrait reset',()=>{
  for(const [w,h] of [[1280,720],[1920,1080],[390,844],[844,390],[767,1024],[320,760]]){
    const v=new View(scene.camera,w,h)
    for(const z of [1,1.533,2,3]){
      v.scale(z,123,238)
      for(const u of [-2,1])for(const a of [-1,2]){
        v.pan(u*9000,a*9000)
        const box=v.limits
        assert.ok(v.left>=box[0]-.0001&&v.left+v.w<=box[2]+.0001)
        assert.ok(v.top>=box[1]-.0001&&v.top+v.h<=box[3]+.0001)
      }
    }
    v.reset()
    const [x,y]=v.screen([0,0,0])
    assert.ok(Math.abs(x/w-.45)<.001&&Math.abs(y/h-439/720)<.001)
  }
})

