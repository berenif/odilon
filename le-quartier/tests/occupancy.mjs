// Sample visible street life against the actual opaque receiver map.
// These are snapshots for composition. The separate week test checks every tick.
import {asset} from '../scripts/assets.mjs'
import {readFileSync as file,writeFileSync as write} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import catalog from '../../docs/le-quartier/assets/actors.json' with {type:'json'}
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {Weather} from '../../docs/le-quartier/app/weather.js'
import {MATCH,localDay,fromParis,paris} from '../../docs/le-quartier/app/time.js'
import {View} from '../../docs/le-quartier/app/view.js'
import {indoors} from '../../docs/le-quartier/app/acting.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {formation,localOffset} from '../../docs/le-quartier/app/formation.js'
const view=new View(scene.camera)
const plate=gunzipSync(file(asset('bakes/surface.gz')))
const [W,H]=scene.lighting.surface.size
assert.equal(plate.length,4*W*H)
const actor=new Ensemble(scene,catalog.meshes)
function appears(x,y,z,car){
  // Head, sternum, hip, boots, and both shoulders. Cars sample both axles.
  const bits=car?[[0,0,.4],[0,0,1.1],[2,0,.75],[-2,0,.75]]:
     [[0,0,1.61],[0,0,1.282],[0,0,.841],[-.11,.11,1.311],[.11,-.11,1.311],[0,0,.132]]
  let n=0
  for(const [a,b,h] of bits){
    const [u,v,t]=view.project([x+a,y+b,z+h])
    if(u<0||u>=1||v<0||v>=1)continue
    const px=Math.floor((u+.125)*.8*W),py=Math.floor((v+.125)*.8*H)
    const i=4*(py*W+px)
    if(t<64+plate[i]/512+plate[i+1]/2+.032&&++n>=2)return true
  }
  return false
}
function take(sim,t,mode){
  const rows=sim.frame(t)
  let people=0,passers=0,seated=0,cars=0,cycling=0,crossing=0,yielding=0,gear=0,turns=0
  for(const q of rows){
    const trip=q.trip
    if(trip.type!=='foot'){
      if(!appears(q.x,q.y,q.z,true))continue
      cars++
      if(trip.asset==='cycle'||trip.asset==='scooter')cycling++
      if(q.phase.action==='yield')yielding++
      if(q.phase.action==='turn')turns++
      continue
    }
    if(trip.inside||indoors(scene,trip,q)>.51)continue
    const group=formation[trip.extra]
    const positions=!group?[[q.x,q.y,q.z]]:group.map(v=>localOffset(q,...v.slice(0,2)))
    if(trip.extra!=='child')positions.length=1
    let visible=false
    for(const [x,y,z] of positions){
      if(!appears(x,y,z||q.z,false))continue
      visible=true
      people++
      if(q.seated>.49)seated++
      if(q.speed>.18)passers++
      if(q.edge?.r?.kind==='crossing')crossing++
    }
    if(visible&&trip.rainGear){
      if(!trip.intervals.some(e=>e.door&&q.local>e.begin-.9&&q.local<e.end+.9))gear++
    }
  }
  return {ms:t,people,passers,seated,cars,cycling,crossing,yielding,gear,turns}
}
const stats=(rows,k)=>{
  const sorted=rows.map(d=>d[k]).sort((a,b)=>a-b)
  return {min:sorted[0],p10:sorted[Math.floor(sorted.length*.1)],median:sorted[Math.floor(sorted.length*.5)],
    p90:sorted[Math.floor(sorted.length*.9)],max:sorted.at(-1),mean:+(sorted.reduce((a,b)=>a+b)/sorted.length).toFixed(3)}
}
function audit(mode,date,step=30){
  const w=new Weather({mode,hosted:false})
  const sim=new Simulation(scene,calendar,{weather:t=>w.departures(t)})
  const rows=[]
  let top=[]
  const start=fromParis(date,'00:00')
  for(let i=0;i<86400;i+=step){
    const row=take(sim,start+1000*i,mode)
    row.hour=Math.floor(i/3600)
    rows.push(row)
    if(mode==='rain'&&row.gear>=4&&row.crossing&&row.cars>=2){
      row.value=row.gear*1.7+row.people+row.cars*1.18+row.crossing*1.17+Math.min(2,row.yielding)*1.99+row.turns*.74
      top.push({...row})
    }
  }
  function aggregate(set){
    return {n:set.length,group:stats(set,'people'),inTarget:+(set.filter(r=>r.people>=8&&r.people<=30).length/set.length).toFixed(3),
            moving:stats(set,'passers'),vehicles:stats(set,'cars'),prepared:stats(set,'gear')}
  }
  const main=aggregate(rows.filter(q=>q.hour>=8&&q.hour<19))
  const night=aggregate(rows.filter(q=>q.hour>=1&&q.hour<5))
  const reference=take(sim,fromParis(date,'12:42'),mode)
  top.sort((a,b)=>b.value-a.value)
  const busiest=[]
  for(const q of top){
    if(busiest.some(p=>Math.abs(p.ms-q.ms)<250000))continue
    const all=sim.frame(q.ms)
    const packet=actor.frame({lamp:0,weather:w.at(q.ms)},{all,commerce:sim.commerce(q.ms,all)})
    const umbrellas=packet.records.filter(r=>r.key==='canopy'&&appears(...r.p,false))
    q.raised=umbrellas.map(r=>r.owner)
    q.utc=new Date(q.ms).toISOString()
    busiest.push(q)
    if(busiest.length>=12)break
  }
  console.log(mode,main.group,'08–19 in target',main.inTarget,'01–05 avg',night.group.mean,'12.42',reference.people)
  for(const q of busiest.slice(0,5))console.log('Rain',q.utc,q.people,'on foot',q.raised.length,'canopies',q.crossing,'cross',q.cars,'vehicles',q.yielding,'yield')
  return {mode,date:paris(start).date,step,main,night,reference,busiest,
    hourly:Array.from({length:24},(_,j)=>aggregate(rows.filter(q=>q.hour===j)))}
}
const args=process.argv.slice(2)
const count=+process.env.CADENCE||30
const clear=audit('clear',localDay(MATCH),count)
const rain=audit('rain',localDay(MATCH)-1,count)
const result={method:'Street figures within the locked crop with two of six sample rays open through the fixed receiver map. Excludes interiors. Contains visible seated terrace guests. Excludes mutual occlusion and changing shutters from the estimate.',seed:calendar.seed,clear,rain}
write(args[0]||'review/07-release/physics/occupancy.json',JSON.stringify(result,null,2)+'\n')
assert(clear.reference.people>=8&&clear.reference.people<=30)
assert(clear.main.group.median>=8&&clear.main.group.median<=30)
assert(clear.night.group.mean<clear.main.group.mean*.45&&rain.main.group.mean<clear.main.group.mean)

