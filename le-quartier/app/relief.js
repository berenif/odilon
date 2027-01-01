// The day's public opening, deliveries and stock rounds are independent
// of who is on duty. Divide the service during a scheduled back-room visit.
// Both workers use the same door and are present for a short overlap.
import {Trip,onFoot} from './kinematics.js'
import {keyOf,clamp} from './math.js'
import {fromParis} from './time.js'

const employee=(t,asset,id,shift)=>new Trip(id,asset,shift===1?t.seed:keyOf(id,t.seed),
    {role:'staff',shop:t.shop,hours:t.hours,displays:[],exclusions:[],radius:t.radius,shift})

// Retain the time and distance of each phase relative to the new actor.
// No work is teleported and no displayed item depends on an off-shift pose.
function copy(whole,t,start,finish){
  const first=whole.phases[start],last=whole.phases[finish-1]
  const byTime=t.duration-first.t,byDistance=t.length-first.dist,byRoll=t.roll-first.roll
  const stop=last.t+last.dt
  const moves=new Map()
  for(let i=start;i<finish;i++){
    const p=whole.phases[i],q={...p,t:p.t+byTime,dist:p.dist+byDistance,roll:p.roll+byRoll}
    t.phases.push(q)
    moves.set(p,q)
  }
  for(const a of whole.events){
    if(a.at<first.t||a.at>stop)continue
    t.events.push({...a,at:a.at+byTime,...(a.until!==undefined?{until:a.until+byTime}:{})})
  }
  for(const a of whole.intervals)if(a.begin<stop&&a.end>first.t)t.intervals.push({...a,begin:a.begin+byTime,end:a.end+byTime})
  for(const a of whole.exclusions)if(a.a<stop&&a.b>first.t)t.exclusions.push({...a,a:a.a+byTime,b:a.b+byTime})
  for(const a of whole.displays){
    if(!moves.has(a.movement))continue
    t.displays.push({...a,a:a.a+byTime,b:a.b+byTime,movement:moves.get(a.movement)})
  }
  t.duration=stop+byTime
  t.length=last.dist+byDistance+last.to-last.from
  t.roll=last.roll+byRoll+last.dir*(last.to-last.from)
  t.last={...last.path.at(last.to),path:last.path,speed:last.travel?.v1||0}
  if(!last.travel)t.last.yaw=last.yaw
  t.anchor(t.start)
}

export function assignShifts(g,t,job){
  const k=t.shop,h=t.hours,shop=h.shop
  if(!shop.relief||h.last-h.first<9.25*3600)return [t]
  const name=k[0].toUpperCase()+k.slice(1)
  const target=clamp(shop.reliefTime?fromParis(h.day,shop.reliefTime)/1000:(h.last+h.first)/2,
    h.first+4*3600,h.last-4*3600)
  const options=[]
  const phases=t.phases
  for(let i=1;i<phases.length-2;i++){
    if(phases[i].action!=='fetch'||phases[i-1].action!==job.till||
       phases[i+1].action!==job.back||phases[i+1].dt<36||phases[i+2].action!=='return')continue
    const at=t.start+phases[i].t
    if(h.delivery&&at<h.delivery+600)continue
    if(at<h.opens+1300||at>h.closes-1300)continue
    options.push({i,at,delta:Math.abs(at-target)})
  }
  if(!options.length)return [t]
  const {i,at}=options.sort((a,b)=>a.delta-b.delta)[0]
  const a=employee(t,t.asset,t.id,1).anchor(t.start)
  const b=employee(t,shop.relief,t.id+'/2',2)
  copy(t,a,0,i)
  onFoot(b,g.walk(job.entry,k+'Door',.326),1.267,{v0:1.267,v1:.739})
  b.anchor(at+6.6-b.duration).note('relief',{shop:k})
  onFoot(b,g.path('shift'+name),.961,{v0:.739})
  if(k==='florist'){
    // The short preparation aisle passes too close to the usual station.
    // Wait at the clear end of the rolling aisle until the new arrival passes.
    onFoot(a,g.path('handlingFlorist'),.782)
  }
  a.hold(b.end+2.214-a.end,'changeover',k==='florist'?0:job.face,{shop:k})
  a.note('endDuty',{shop:k})
  const leave=k==='florist'?'rollFlorist':['-staff'+name,'-inside'+name]
  onFoot(a,g.path(leave),.957,{v1:.741})
  onFoot(a,g.walk(k+'Door',job.exit,.338),1.218,{v0:.741,v1:1.218})
  const exchange=t.start+phases[i+2].t
  b.hold(exchange-b.end,job.back,1.76)
  b.phases.at(-1).outYaw=phases[i+1].outYaw
  b.note('takeOver',{shop:k})
  b.inheritedFront=[false,false]
  b.inheritedCovers=[false,false,false]
  for(const d of t.displays)if(d.b<phases[i].t)b.inheritedFront[d.slot]=d.headingOut
  for(const e of a.events)if(e.kind==='set'||e.kind==='clear')b.inheritedCovers[e.slot]=e.kind==='set'
  copy(t,b,i+2,phases.length)
  if(Math.abs(b.end-t.end)>.00001||b.start>=a.end)throw Error('Incorrect shift break for '+k)
  return [a,b]
}

