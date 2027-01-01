// Index the actual worker and resident trip tapes, without rendering, for
// repeatable observation of the weekday, weekend and exceptional absences.
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {PRESETS} from '../../docs/le-quartier/app/weather.js'
import {fromParis,paris,localDay,weekday} from '../../docs/le-quartier/app/time.js'
import {View} from '../../docs/le-quartier/app/view.js'
import {stage} from '../../docs/le-quartier/app/calendar.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {strict as check} from 'node:assert'

const sim=new Simulation(scene,calendar)
const screen=new View(scene.camera)
const out=process.env.LIFE_OUT||'review/05-life'
mkdirSync(out,{recursive:true})
const round=t=>Math.round(t*1000)/1000
const iso=t=>new Date(t*1000).toISOString()
const centre=q=>screen.project([q.x,q.y,q.z+.87]).slice(0,2).map(round)
const tasks={}
function detail(t,kind,at,until,place=null,seat=false){
  const sec=t.start+at
  const p=t.local(Math.min(t.duration-.00001,Math.max(0,at+Math.min(.5,(until-at)*.5))))
  const record={kind,utc:iso(sec),at:round(sec),duration:round(until-at),place,seat,
        centre:centre(p),edge:p.edge.id,z:round(p.z)}
  if(kind!=='room')tasks[kind]=(tasks[kind]||0)+1
  return record
}
function tape(t,home=false){
  return {id:t.id,asset:t.asset,seed:t.seed,entry:iso(t.start),exit:iso(t.end),
    phases:t.phases.filter(p=>!home||p.action!=='room').map(p=>detail(t,p.action,p.t,p.t+p.dt,p.data?.place,!!p.data?.seat))}
}
const dates=['2026-06-17','2026-06-20','2026-06-21']
let departures=0
for(const date of dates){
 const day=localDay(fromParis(date,'12:00'))
 const rows=sim.houses.day(day)
 const actors=sim.pavement.special(day)
 const shops={},homes={}
 for(const row of rows){
   const {r,trips,link}=row
   const home=r.key
   check(!!home)
   check.equal(r.weekend,weekday(day)>=5)
   check.equal(r.away,trips.length===0)
   if(!r.away)check(trips.every(t=>t.work.length))
   if(link)departures++
   const entry={asset:r.home.resident,profile:r.home.profile,away:r.away,
     commute:link?{leave:iso(link.outward.start),return:iso(link.homeward.end)}:null,
     wake:iso(r.wake),sleep:iso(r.sleep),tapes:trips.map(t=>tape(t,true))}
   const sequence=entry.tapes.flatMap(t=>t.phases)
   check(sequence.filter(e=>e.kind==='water'||e.kind==='roofWater').length<=1)
   if(!r.away)entry.curtain={opening:r.opening,raised:r.raise,lowered:r.lower}
   homes[home]=entry
 }
 check.equal(Object.keys(homes).length,16)
 check.equal(new Set(Object.values(homes).map(h=>h.asset)).size,16)
 for(const name of Object.keys(calendar.shops)){
   const t=actors.staff[name]
   if(!t){shops[name]={closed:true};continue}
   const h=t.hours
   const states=[[h.first-1,'closed'],[h.first,'preparation'],[h.opens,'service'],[h.closes,'closing'],[h.last,'closed']]
   for(const [at,key] of states)check.equal(stage(h,at),key)
   const crew=t.crew||[t]
   const timeline={shop:name,shifts:crew.map(v=>tape(v)),boundaries:states.map(([at,stage])=>({at,stage,utc:iso(at)})),
     events:crew.flatMap(v=>v.events.map(e=>({who:v.id,kind:e.kind,at:round(v.start+e.at),utc:iso(v.start+e.at),slot:e.slot}))).sort((a,b)=>a.at-b.at)}
   if(crew.length===2){
     const key=timeline.events.find(e=>e.kind==='relief')
     const left=timeline.events.find(e=>e.kind==='endDuty')
     check(key&&left&&left.at>key.at)
     timeline.overlapSeconds=round(left.at-key.at)
     console.log(date,name,'shift',key.utc,crew[0].asset,'→',crew[1].asset,'overlap',timeline.overlapSeconds)
   }
   for(const k of ['prepare','open','close','secure'])check(timeline.events.some(e=>e.kind===k),[name,k].join('/'))
   if(['florist','market'].includes(name)){
     for(const k of ['displayIn','displayOut'])check.equal(timeline.events.filter(e=>e.kind===k).length,2)
   }
   const delivery=actors.loading.find(e=>e.kind==='delivery'&&e.actor.shop===name)
   if(h.delivery)check(delivery)
   if(delivery)timeline.courier=tape(delivery.actor)
   shops[name]=timeline
 }
 const evidence={date,zone:calendar.zone,day,weekend:weekday(day)>=5,seed:calendar.seed,weather:'clear',
   homeCount:Object.keys(homes).length,shops,homes}
 writeFileSync(out+'/'+date+'.json',JSON.stringify(evidence,null,1)+'\n')
 console.log(date,'out',Object.values(homes).filter(r=>!!r.commute).length,'away',Object.values(homes).filter(r=>r.away).length,'shops',Object.values(shops).filter(r=>!r.closed).length)
}
check(departures>0)
console.log(Object.entries(tasks).filter(([k,v])=>v<12))

