import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import {Simulation,STEP,QUANTUM} from '../../docs/le-quartier/app/simulation.js'
import {PRESETS,localWeather} from '../../docs/le-quartier/app/weather.js'
import {fromParis,paris,localDay,DAY,isoDay} from '../../docs/le-quartier/app/time.js'
import {Audit} from './physics.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'

const argv=Object.fromEntries(process.argv.slice(2).map(s=>s.replace(/^--/,'').split('=')))
const date=argv.date||'2026-06-15'
const day0=localDay(fromParis(date,'12:00'))
const seed=Number(argv.seed??calendar.seed)
const days=+(argv.days??7)
const ms0=fromParis(day0,argv.time||'00:00')
const ms1=argv.hours?ms0+3600000*(+argv.hours):fromParis(day0+days,'00:00')
const fixture=(argv.weather||'clear,rain,clear,local,cloud,wind,fog').split(',')
const startTick=Math.round(ms0/STEP),endTick=Math.round(ms1/STEP)
const replaySeed={seed,fixture,date,ms0,ms1,step:STEP}
function weather(t){
  const n=localDay(t*1000)-day0
  const key=fixture[((n%fixture.length)+fixture.length)%fixture.length]
  return key==='local'?localWeather(t*1000,seed):PRESETS[key]
}
const sim=new Simulation(scene,calendar,{seed,weather})
const now=performance.now()
const incidents=[],logged=new Set(),counts={},events={},examples={}
const issues={collision:0,priority:0,transition:0,entry:0,unattended:0,stuck:0,following:0,speed:0,route:0}
const b=(key,map=counts,n=1)=>{map[key]=(map[key]||0)+n}
const stamp=t=>new Date(t*1000).toISOString()
const mark=(kind,time,a,b=null,why={})=>{
  const key=[kind,a.id,b?.id].join('|')
  if(logged.has(key))return
  logged.add(key)
  issues[kind]++
  const item={kind,time:stamp(time),seed,actor:a.id,actorSeed:a.seed,other:b?.id,otherSeed:b?.seed,...why}
  if(incidents.length<10000)incidents.push(item)
  if(incidents.length<13)console.log('FAIL',JSON.stringify(item))
}
const audit=new Audit(mark)
function remember(name,t,event){
  const time=t.start+event.at
  const state=t.local(event.at)
  const data={id:t.id,at:stamp(time),salt:t.seed,seed,weather:weather(time),event,asset:t.asset,
              xyz:[state.x,state.y,state.z],start:stamp(t.start),end:stamp(t.end)}
  if(!examples[name])examples[name]=data
  if(data.weather.rain>.7&&!examples[name+'Rain'])examples[name+'Rain']=data
}
function trip(t){
  const start=t.start
  b('trips');b('role.'+t.role)
  if(t.type!=='foot')b(t.asset)
  if(t.extra)b(t.extra)
  if(t.rainGear)b('umbrellas')
  for(const e of t.events){
    b(e.kind,events)
    if(e.kind==='activity')b('home.'+e.task,events)
    if(e.kind==='handover'){
      const at=start+e.at
      const worker=sim.pavement.special(localDay(at*1000)).staff[e.shop]
      const a=worker?.sample(at),courier=t.sample(at)
      const reach=a?Math.hypot(a.x-courier.x,a.y-courier.y):Infinity
      if(!a||reach>1.91||a.phase.action!=='receive')
        mark('unattended',at,t,worker,{distance:reach,action:a?.phase.action})
    }
    if(e.kind==='enter'&&t.role==='customer'&&!sim.schedule.eligible(e.door,start+e.at))mark('entry',start+e.at,t,null,{door:e.door})
    if(e.kind==='turn'||e.kind==='cross'||e.kind==='yield'||e.kind==='queue'||e.kind==='reverse'||
        e.kind==='unload'||e.kind==='collect'||e.kind==='displayOut'||e.kind==='water'||e.kind==='sit'){
      const key=e.kind==='turn'?e.direction:e.kind==='reverse'?t.bay:e.zone||e.shop||e.seat||''
      remember(e.kind+key,t,e)
    }
  }
  let previous=null
  for(const p of t.phases){
    const time=start+p.t
    if(!Number.isFinite(p.dt)||!p.dt||p.dt<0)mark('stuck',time,t)
    if(t.role==='customer'&&p.action==='order'){
      const desk=scene.nodes[t.shop+'Till'].p
      const crew=sim.pavement.special(localDay(time*1000)).trips.filter(q=>q.role==='staff'&&q.shop===t.shop)
      const present=crew.find(q=>{
        if(q.start>time||q.end<time+p.dt)return false
        const clerk=q.sample(time+.0001)
        return !clerk.phase.travel&&Math.hypot(clerk.x-desk[0],clerk.y-desk[1])<.025&&
            q.start+clerk.phase.t+clerk.phase.dt>=time+p.dt
      })
      if(!present)mark('unattended',time,t,crew[0],{shop:t.shop,action:'order'})
      else b('attendedOrders')
    }
    if(!p.travel&&((p.action==='yield'&&p.dt>120)||(p.action==='queue'&&p.dt>110)))
      mark('stuck',time,t,null,{wait:p.dt,action:p.action})
    if(p.travel&&p.travel.length/p.dt<.059)mark('stuck',time,t,null,{phase:p.action})
    const parts=p.path.edges
    for(let i=0;i<parts.length;i++){
      const e=parts[i],r=scene.routes[e.id]
      if(!r||(i&&e.from!==parts[i-1].to)||e.first>e.last&&!r.twoWay||
         (t.type==='foot')===p.path.motor)mark('route',time,t,null,{edge:e.id})
    }
    const a=p.path.at(p.from),endpoint=p.path.at(p.to)
    if(previous){
      if(Math.hypot(previous.x-a.x,previous.y-a.y,previous.z-a.z)>.0005)mark('transition',time,t)
      if(Math.abs(previous.speed-(p.travel?.v0||0))>.001)mark('speed',time,t)
    }
    previous={...endpoint,speed:p.travel?.v1||0}
    if(p.travel&&Math.abs(p.travel.distance(p.dt)+p.from-p.to)>.00001)mark('transition',time,t)
  }
  if(Math.abs(t.end-start-t.duration)>.00002||!Number.isFinite(t.end))mark('stuck',start,t)
}
function inspect(period,initial){
  const start=Math.max(ms0/1000,period.a),finish=Math.min(ms1/1000,period.b)
  const lane=[],ped=[],priority=[]
  for(const t of period.trips){
    if(t.end<=start||t.start>=finish)continue
    if(t.start>=start||initial)trip(t)
    for(const z of t.intervals){
      const o={t,zone:z.kind,a:t.start+z.begin,b:t.start+z.end,west:z.west}
      if(o.b<=start||o.a>=finish)continue
      if(z.crossing)ped.push(o)
      else if(z.kind==='avenue'||z.kind==='rue')lane.push(o)
      if(z.kind==='junction'){
        if(z.priority===2)priority.push(o)
        else lane.push(o)
      }
    }
  }
  // Continuous interval comparison in addition to the tick-level audit.
  for(const r of lane){
    const cross=r.zone!=='junction'
    for(const p of cross?ped:priority){
      if(p.zone!==r.zone||!cross&&r.west&&!p.west)continue
      if(p.b<=r.a||p.a>=r.b)continue
      mark('priority',Math.max(p.a,r.a),r.t,p.t,{zone:r.zone,occupancy:[r.a,r.b,p.a,p.b]})
    }
  }
}
let period=null,steps=0,maxActive=0,sum=0,utc=0,peakHeap=0,prev=-1
const reports=[]
for(let i=startTick;i<endTick;i++){
  const t=i*.1,states=sim.step(i,false)
  if(period!==sim.period){
    inspect(sim.period,!period);period=sim.period
    const hour=Math.floor(t/3600)
    if(hour!==prev){
      peakHeap=Math.max(peakHeap,process.memoryUsage().heapUsed)
      const mark=paris(i*STEP)
      if(mark.hour%4===0)console.log(stamp(t),steps,'ticks',counts.trips,'trips',incidents.length,'issues',
        Math.round((performance.now()-now)/100)/10+' s')
      reports.push({utc:stamp(t),local:mark.time,offset:mark.offset,trips:counts.trips,steps})
      prev=hour
    }
  }
  audit.step(states,t)
  maxActive=Math.max(maxActive,states.length)
  sum+=states.length;steps++
}
const report={replaySeed,command:'node tests/week.mjs '+process.argv.slice(2).join(' '),
  began:stamp(ms0*.001),ended:stamp(ms1*.001),steps,expectedSteps:(ms1-ms0)/STEP,
  maxActive,meanActive:sum/steps,counts,events,issues,incidents,measurements:audit.summary(),
  peakHourlyHeapMiB:peakHeap/1048576,durationSeconds:(performance.now()-now)/1000,
  node:process.version,examples,reports}
console.log(JSON.stringify({steps,issues,measurements:report.measurements,counts,events},null,1))
const path=argv.out||'work/week.json'
mkdirSync(path.slice(0,path.lastIndexOf('/'))||'.',{recursive:true})
writeFileSync(path,JSON.stringify(report,null,2)+'\n')
if(incidents.length>0||steps!==report.expectedSteps)process.exitCode=1

