import test from 'node:test'
import assert from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import {Network} from '../../docs/le-quartier/app/network.js'
import {Schedule} from '../../docs/le-quartier/app/calendar.js'
import {assignShifts} from '../../docs/le-quartier/app/relief.js'
import {staffing,storefront,job} from '../../docs/le-quartier/app/trades.js'
import {conflict} from '../../docs/le-quartier/app/contacts.js'
import {sendPlan,receivePlan} from '../../docs/le-quartier/app/exchange.js'
import {MATCH,localDay} from '../../docs/le-quartier/app/time.js'

test('Shift changes maintain open doors, service cover and display positions',()=>{
  const g=new Network(scene),hours=new Schedule(calendar,calendar.seed)
  let transfers=0
  for(let day=localDay(MATCH);day<localDay(MATCH)+7;day++){
    for(const [k,h] of Object.entries(hours.day(day).shops)){
      if(!h)continue
      const t=staffing(g,h,calendar.seed),crew=assignShifts(g,t,job[k])
      if(h.last-h.first<=9.25*3600)continue
      const [a,b]=crew
      assert.equal(crew.length,2,k)
      assert.notEqual(a.id,b.id)
      assert.notEqual(a.asset,b.asset)
      assert.equal(a.start,t.start)
      assert.ok(Math.abs(b.end-t.end)<.00001)
      assert.strictEqual(conflict(a,b),null)
      const entered=b.start+b.events.find(e=>e.kind==='relief').at
      const ended=a.start+a.events.find(e=>e.kind==='endDuty').at
      assert.ok(entered+7<ended&&ended<entered+19,[k,entered,ended])
      assert.ok(a.intervals.some(i=>i.door===k)&&b.intervals.some(i=>i.door===k))
      const packet=sendPlan({k:0,a:entered-4,b:ended+4,trips:crew,domestic:{}})
      const {trips}=receivePlan({graph:g,plans:new Map()},structuredClone(packet))
      for(const v of trips){
        for(const d of v.displays)assert.ok(d.movement.travel)
        for(const elapsed of [5,entered-v.start+2,ended-v.start-2,v.duration-4,
                    ...v.displays.map(d=>(d.a+d.b)*.5)]){
          const sec=v.start+elapsed
          const complete=storefront(t,sec),current=storefront(v,sec)
          assert.deepEqual(current.covers,complete.covers)
          assert.equal(current.stage,complete.stage)
          assert.equal(current.open,complete.open)
          for(const [i,p] of complete.front.entries()){
            const q=current.front[i]
            if(p?.p)assert.ok(Math.hypot(...p.p.map((x,j)=>x-q.p[j]))<.00001)
            else assert.equal(q,p)
          }
        }
      }
      transfers++
    }
  }
  assert.ok(transfers>=19,transfers)
})

