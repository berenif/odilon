import test from 'node:test'
import assert from 'node:assert/strict'
import {activity} from '../docs/odilon-trafic.js'
import {avancerTrafic,vehicule} from '../docs/odilon-file.js'
import {rainIntensity} from '../docs/shared/weather.js'
import {roadGrip} from '../docs/shared/driving.js'
import {demand} from '../docs/le-quartier/app/calendar.js'
import {blocked} from '../docs/le-quartier/app/contacts.js'
import {Simulation} from '../docs/le-quartier/app/simulation.js'
import {fromParis} from '../docs/le-quartier/app/time.js'
import {crossings,mainRoad,sideRoad} from '../docs/le-quartier/app/traffic.js'
import calendar from '../docs/le-quartier/assets/calendar.json' with {type:'json'}
import scene from '../docs/le-quartier/assets/scene.json' with {type:'json'}

const simulation=new Simulation(scene,calendar)
const graph=simulation.graph,zones=crossings(scene)
const crossing={avenue:[{start:5,end:16,owner:'first'},{start:16.5,end:17,owner:'second'}]}
const spec={id:'lead',seed:27,asset:'saloon',west:true,speed:7,start:0}

test('Paris traffic follows the same rush hours, weekend and rain response in both views',()=>{
  for(const date of ['2026-03-29','2026-06-15','2026-10-25']){
    const sunrise=fromParis(date,'06:00')
    for(const h of [3,8,12,17,22])for(const rain of [0,.5,4.7]){
      const local=activity({h,sunrise,rain:rainIntensity(rain),snow:0})
      assert.equal(local.cars,demand(fromParis(date,h*3600)/1000,'motor',{rain}))
    }
  }
})

test('The same driver stops short of the stripes and waits out the next pedestrian',()=>{
  const dt=.125
  for(const grip of [1,roadGrip(rainIntensity(4.7))]){
    const trip=mainRoad(graph,zones,crossing,{...spec,speed:spec.speed*grip,grip})
    const car=vehicule({id:spec.seed,type:spec.asset,v:390,speed:spec.speed})
    car.speed*=grip
    for(const [key,value] of Object.entries(trip.driver))assert.equal(value,car[key])
    const walker={state:'cross',x:430}
    for(let t=0;t<17;t+=dt)avancerTrafic([car],[walker],t,dt,grip)
    const pose=trip.local(16.75)
    assert.equal(pose.speed,0)
    assert.equal(car.speed,0)
    const gap=pose.x-trip.fleet.front-zones.avenue[2]
    assert.ok(gap>=1.34&&Math.abs(gap-(walker.x-car.v-car.half))<.03)
    let start=17
    while(!car.speed&&start<20){
      avancerTrafic([car],[],start,dt,grip)
      start+=dt
    }
    const release=trip.events.find(e=>e.kind==='yield').release
    assert.ok(release>17+car.reaction&&Math.abs(start-release)<2*dt)
  }
})

test('Normal avenue traffic forms real queues and respects a slower bicycle',()=>{
  const start=fromParis('2026-06-15','08:00')/1000
  const trips=simulation.street.primary(start,start+480)
  const byId=new Map(trips.map(t=>[t.id,t]))
  let queues=0
  for(const follower of trips){
    const wait=follower.events.find(e=>e.kind==='yield')
    const lead=byId.get(wait?.cause)
    if(!lead)continue
    queues++
    assert.equal(follower.west,lead.west)
    assert.ok(follower.start+wait.release>=lead.start+lead.events.find(e=>e.kind==='yield').release+follower.driver.reaction)
    assert.equal(blocked(follower,[lead]),null)
  }
  assert.ok(queues>0)
  const bike=mainRoad(graph,zones,{},{...spec,id:'bike',asset:'cycle',speed:4})
  const car=mainRoad(graph,zones,{},{...spec,start:5.5,follow:bike})
  assert.ok(car.local(0).speed<spec.speed)
  assert.equal(blocked(car,[bike]),null)
})

test('Drivers slow for tighter turns, heavy vehicles and rain, then cancel their indicators',()=>{
  function turn(asset,west,grip=1){
    const trip=sideRoad(graph,zones,{},{...spec,asset,west,grip})
    const phase=trip.phases.find(p=>p.action==='turn')
    const signal=trip.events.find(e=>e.kind==='signal')
    const at=trip.events.find(e=>e.kind==='turn').at
    assert.ok(signal.at<at&&at<signal.until&&signal.until<trip.duration)
    assert.equal(signal.side,west?'right':'left')
    assert.ok(trip.local(0).speed>phase.travel.v&&trip.local(trip.duration).speed>phase.travel.v)
    return phase.travel.v
  }
  const dry=turn('saloon',true)
  assert.ok(turn('saloon',false)>dry)
  assert.ok(turn('van',true)<dry)
  assert.ok(turn('saloon',true,roadGrip(.9))<dry)
  const car=vehicule({id:27,type:'saloon',v:531,speed:8})
  let peak=0
  for(let t=25;t<40&&car.v<574;t+=.125){
    const previous=car.frontRight
    avancerTrafic([car],[],t,.125)
    peak=Math.max(peak,car.curvature)
    assert.ok(car.frontRight>=previous)
  }
  assert.ok(peak>.15&&car.frontRight>car.frontLeft&&car.frontLeft>0)
  assert.ok(Math.abs(car.yawTravel-Math.PI/2)<1e-6)
})
