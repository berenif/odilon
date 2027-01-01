import {Trip,Speed,vehicleSpec} from './kinematics.js'
import {random,clamp,keyOf} from './math.js'
import {blocked,intervals,firstOverlap} from './contacts.js'
import {BLOCK,referenceSecond,memo,overlapping} from './walking.js'
import {arrival,lunchRide,gripAt,crayon} from './arrivals.js'
import {localDay,MATCH} from './time.js'
import {dayAt,demand} from './calendar.js'
import {braking,cornerSpeed,crossingDelay,crossingSetback,cruiseSpeed,driverProfile,followingSpeed} from '../../shared/driving.js'


// Geometry and priorities come from the same crossing rectangles used in
// the plan. All reservation times below are UTC seconds. Front and back
// overhangs are applied to the rear-axle path, including the clearing time.
export function crossings(scene){
  return Object.fromEntries(scene.street.conflicts.map(c=>[c.id,c.rectangle]))
}
const pad={avenue:.591,rue:.693,junction:1.021}
const frontPad=.143
function segment(path,id,front,back,lo,hi){
  const [a,b]=[path.nearest(lo),path.nearest(hi)].sort((x,y)=>x-y)
  return {id,s:clamp(a-front-frontPad,0,path.length),e:clamp(b+back+.173,0,path.length)}
}
function openGap(windows,busy,arrival){
  let t=arrival,first=null
  for(let i=0;i<172;i++){
    let next=t
    for(const z of windows){
      const clearance=z.clearance??pad[z.id]
      const q=firstOverlap(busy[z.id],t+z.a-clearance,t+z.b+pad[z.id])
      if(!q)continue
      if(!first)first={cause:q.owner,zone:z.id}
      next=Math.max(next,q.end+clearance-z.a+.024)
    }
    if(next<=t+.000001)return {t,first}
    t=next
  }
  throw Error('Could not clear junction within forecast')
}
function addWindow(trip,path,z,fields={}){
  const a=trip.reach(path,z.s),b=trip.reach(path,z.e)
  trip.occupy(z.id,a,b,{vehicle:true,...fields})
  return [a,b]
}
// Hitting the clear gap while rolling is one candidate, never permission
// to go through a pedestrian. Reserve the entire sweep including both
// overhangs. A second arrival or a doubtful projection forces a stop.
function rollThrough(t,path,cross,busy,start,stop,speed,a,b,entry,rect){
  if(!entry||t.grip<.81||speed<2.2)return false
  const {reaction,notice}=t.driver
  const clear=entry.end+crossingDelay(reaction,t.grip)+.044
  const free=start+stop/speed,delay=clear-free
  if(delay>2.66||delay<-.85)return false
  const duration=Math.min(stop/speed-.4,(25-speed*reaction)/speed,3.05+.59*notice)
  const from=stop-duration*speed
  const decel=Math.min(1.09*t.grip,b*.76)
  if(duration<2.94||entry.start>start+from/speed-.21)return false
  // Integral of a cubic fall, then constant rolling until the push.
  const rollTime=v=>{
    const fall=1.5*(speed-v)/decel
    return fall+(stop-from-fall*(speed+v)/2)/v
  }
  let lo=Math.max(1.56,speed*.435),hi=speed
  const wanted=duration+Math.max(.26,delay)
  if(rollTime(lo)<wanted)return false
  for(let i=0;i<24;i++){
    const v=(lo+hi)*.5
    if(rollTime(v)>wanted)lo=v
    else hi=v
  }
  const v=lo,fall=1.5*(speed-v)/decel,settle=from+fall*(speed+v)/2
  if(settle>stop-.16)return false
  const resume=from/speed+rollTime(v)
  const out=new Speed(path.length-stop,speed,v,speed,a,b)
  const last=start+resume+out.timeAt(cross.e-stop)+pad.avenue
  if(busy.avenue.some(p=>p!==entry&&p.end>entry.end-.63&&p.start<last))return false
  if(firstOverlap(busy.avenue,start+resume-crossingDelay(reaction,t.grip),last))return false
  t.go(path,{to:settle,speed,v0:speed,v1:v,b:decel,action:'drive'})
  t.go(path,{from:settle,to:stop,speed:v,v0:v,v1:v,action:'drive'})
  // The last unloaded turn runs out after the initial easing. Allow a
  // sustained freewheel before picking the chain up at the far kerb.
  const coast=from/speed+Math.min(fall+.268,(resume-from/speed)*.615)
  // Take up the slack when the last shoe is clear. Acceleration waits
  // until the end of the reserved buffer at the paint.
  // A long exit ramp can leave the road clear before the end of the
  // pedestrian reservation. Only take up the chain if the rear shoe
  // has room to leave the last stripe. The right of way is unchanged.
  const owner=busy.walkers?.find(q=>q.id===entry.owner)
  const rear=owner?.sample(entry.end-.72)
  const apron=rear&&Math.max(rect[1]-rear.y,rear.y-rect[3])>.806
  const release=Math.min(resume,Math.max(coast+.6,entry.end-start+(apron?-.629:.095)))
  t.note('coast',{zone:'avenue',cause:entry.owner,coast,release},from/speed)
  t.go(path,{from:stop,speed,v0:v,v1:speed,a,action:'drive'})
  return true
}

export function mainRoad(g,zones,busy,{id,seed,asset,west,speed,start,colour=0,rider=null,follow=null,grip=1}){
  const driver=driverProfile(seed,asset)
  const t=vehicleSpec(g.scene,id,asset,seed,{colour,rider,west,main:true,driver,grip})
  const cycle=t.type==='cycle'
  const path=g.path(cycle?west?'bikeWest':'bikeEast':west?'west':'east')
  const f=t.fleet
  const y=path.start[1]
  function range(key){
    const rect=zones[key]
    return segment(path,key,f.front,f.back,[rect[0],y],[rect[2],y])
  }
  const cross=range('avenue'),j=range('junction')
  const veh={west,priority:2}
  const a=driver.accel*grip
  let b=braking(asset,driver.decel,grip)
  let stop=cross.s+frontPad-crossingSetback,earliest=start
  // Keep the hold point behind an admitted lead vehicle, including its
  // rear overhang. Recheck the crossing when the lead vehicle pulls away.
  let cause
  if(follow&&follow.west===west&&follow.start<=start&&follow.end>start){
    const waiting=follow.phases.find(p=>p.action==='yield')
    if(waiting){
      const pullAway=follow.start+waiting.t+waiting.dt
      const safety=driver.gap+(cycle&&follow.type==='cycle'?2.75:3.35)
      const lead=waiting.path.at(waiting.from)
      const hold=path.nearest([lead.x,lead.y])-follow.fleet.back-f.front-safety
      if(hold>14&&hold<stop&&start+hold/speed<pullAway+driver.reaction){
        stop=hold
        // Ease off early enough to keep the closing-speed buffer even
        // midway through the cubic brake ramp behind a stationary car.
        b=Math.min(b,1.71*grip)
        // The stationary gap is already reserved. Behind a bicycle the
        // new motion only has to register before the next start. Keep
        // the full delay behind anything with a less open sight line.
        const tandem=cycle&&follow.type==='cycle'
        earliest=pullAway+driver.reaction+driver.headway*(tandem?.167:1)
        cause=follow.id
      }
    }
    // At the entry gate a faster driver can already see a slower leader.
    // Reserve enough space when its rear axle reaches the far gate, too.
    const exitSpeed=follow.phases.at(-1).travel.v1
    const free=path.length-follow.fleet.back-f.front-driver.gap
    speed=Math.min(speed,cause?exitSpeed:followingSpeed(driver.headway+follow.end-start,b,free,exitSpeed))
  }
  const entry=!cause&&firstOverlap(busy.avenue,start+cross.s/speed,start+cross.e/speed,pad.avenue)
  cause??=entry?.owner
  if(cause==null)t.go(path,{speed,v0:speed,v1:speed,action:'drive'})
  else if(!cycle||!rollThrough(t,path,cross,busy,start,stop,speed,a,b,entry,zones.avenue)){
    // A short remaining approach may require braking before entering the
    // graph. Speed uses a cubic ramp whose stopping length is .75*v²/b.
    speed=Math.min(speed,Math.sqrt(stop*b/.75))
    t.go(path,{to:stop,speed,v0:speed,b,action:'drive'})
    const brake=t.phases[0]
    const after=new Speed(path.length-stop,speed,0,speed,a,b)
    // Keep checking from standstill through the far ramp. A second
    // pedestrian arriving during the reaction delay retains priority.
    // A waiting cyclist can prepare while the walker is on the far
    // ramp. The front wheel must still travel to the line from rest.
    const buffer=crossingDelay(driver.reaction,grip)
    const recover=cycle?Math.min(.412,after.timeAt(cross.s-stop),buffer*.41):0
    const window={id:'avenue',a:0,b:after.timeAt(cross.e-stop),clearance:buffer-recover}
    const depart=openGap([window],busy,Math.max(earliest,start+t.duration+driver.reaction)).t
    t.note('yield',{zone:'avenue',cause,stopped:t.duration,release:depart-start},brake.travel.downAt)
    t.hold(depart-start-t.duration,'yield',null,{zone:'avenue',cause})
    t.go(path,{from:stop,speed,v1:speed,a,action:'drive'})
  }
  addWindow(t,path,cross,veh)
  addWindow(t,path,j,veh)
  return t.anchor(start)
}
function zonesForSide(g,zones,p,t,west){
  const f=t.fleet,ox=p.start[0],ay=p.finish[1]
  const cross=segment(p,'rue',f.front,f.back,[ox,zones.rue[3]],[ox,zones.rue[1]])
  const turning=p.mark(west?'turnWest':'turnEast')
  const exit=p.nearest([zones.junction[west?0:2],ay])
  const junction={id:'junction',s:Math.max(cross.s,turning.s-f.front-.126),e:exit+f.back+1.336}
  const out=[cross,junction]
  if(!west)out.push(segment(p,'avenue',f.front,f.back,[zones.avenue[0],ay],[zones.avenue[2],ay]))
  return out
}
// The last segment of each exported turn is the straight exit lane.
const bendRadii=new WeakMap()
function bendRadius(path,turn){
  if(!bendRadii.has(path)){
    let peak=0
    for(let s=turn.s;s<path.s.at(-2);s+=.2)peak=Math.max(peak,Math.abs(path.at(s).curvature))
    bendRadii.set(path,1/peak)
  }
  return bendRadii.get(path)
}
function afterTurn(t,path,from,v,free,initial=0){
  const {a,b,cruise}=t
  const exit=Math.min(path.length-12.31,free+2.6)
  const speed=Math.min(cruise,Math.sqrt(v*v+(path.length-exit)*a/.75))
  t.go(path,{from,to:exit,speed:v,v0:initial,v1:v,a,b,action:'turn'})
  t.go(path,{from:exit,speed,v0:v,v1:speed,a,b,action:'drive'})
}
function approach(t,p,to,v,park,stop){
  if(to<.01)return
  const cut=park?0:Math.min(to-10.4,27.05)
  const {a,b}=t
  const speed=park?2.262*t.grip:Math.min(t.cruise,Math.sqrt(v*v+cut*b/.75))
  let cursor=0
  if(cut>4){
    t.go(p,{to:cut,speed,v0:speed,v1:v,b,action:'drive'})
    cursor=cut
  }
  t.go(p,{from:cursor,to,speed:park?Math.min(v,speed):v,v0:park?0:v,v1:stop?0:v,a,b,action:'drive'})
}
function turn(g,zones,busy,t,west,bay=null,grip=1){
  const p=g.path((bay?bay+'Rejoin':'inbound')+' '+(west?'turnWest':'turnEast'))
  const turnMark=p.mark(west?'turnWest':'turnEast')
  const driver=driverProfile(t.seed,t.asset)
  const cruise=cruiseSpeed(t.asset,random(t.seed,0,27))*grip
  const motion={driver,grip,cruise,a:driver.accel*grip,b:braking(t.asset,driver.decel,grip)}
  Object.assign(t,motion)
  const spans=zonesForSide(g,zones,p,t,west),rue=spans[0]
  // Hold before the side crossing if the avenue is not free. The narrow
  // space after the stripes cannot store a long van clear of both crossings.
  const stop=bay==='delivery'?0:Math.max(0,rue.s+frontPad-crossingSetback)
  const v=Math.min(bay?2.998*grip:cruise,cornerSpeed(t.asset,bendRadius(p,turnMark),grip))
  const free=spans.at(-1).e
  const previews=west?busy.westPriority:busy.allPriority
  const full={...busy,junction:previews}
  const test=new Trip('lookahead',t.asset,t.seed,{type:t.type,fleet:t.fleet,...motion})
  // Predict the earliest legal traverse, then re-evaluate after a smooth
  // braking manoeuvre if we need to wait.
  if(!bay)approach(test,p,stop,v,bay,false)
  else test.stand(p)
  const before=test.duration
  const begin=bay?0:stop
  afterTurn(test,p,begin,v,free,bay?0:v)
  const windows=spans.map(z=>({id:z.id,a:test.reach(p,z.s)-before,b:test.reach(p,z.e)-before}))
  const possible=openGap(windows,full,t.end+before)
  if(possible.first){
    approach(t,p,stop,v,bay,true)
    const first=t.duration
    const release=new Speed(free+2.6-stop,v,0,v,t.a,t.b)
    const delay=crossingDelay(driver.reaction,grip)
    const moves=spans.map(z=>({id:z.id,a:z===rue?0:release.timeAt(z.s-stop),b:release.timeAt(z.e-stop),
      clearance:z===rue?delay:pad[z.id]}))
    const gap=openGap(moves,full,t.end+delay)
    const decision=t.phases.at(-1)
    const who=possible.first
    t.note('yield',{...who,stopped:first,release:gap.t-t.start},
      decision.travel?decision.t+decision.travel.downAt:decision.t)
    t.hold(Math.max(.037,gap.t-t.end),'yield',null,who)
    afterTurn(t,p,stop,v,free)
  }else if(!bay){
    approach(t,p,stop,v,bay,false)
    afterTurn(t,p,stop,v,free,v)
  }else afterTurn(t,p,0,v,free)
  const at=t.reach(p,turnMark.s)
  t.note('turn',{direction:west?'west':'east'},at)
  const side=west?'right':'left',until=t.reach(p,p.s.at(-2))+.242
  const beginSignal=Math.max(0,at-4-driver.notice)
  // Keep the blink phase when pulling out and turning in one manoeuvre.
  const active=t.events.find(e=>e.kind==='signal'&&e.side===side&&e.until>=beginSignal)
  if(active)active.until=Math.max(active.until,until)
  else t.note('signal',{side,until},beginSignal)
  for(const z of spans)addWindow(t,p,z,{west,priority:3})
  t.west=west
  t.main=false
  return t
}
export function sideRoad(g,zones,busy,{id,asset,west,seed,start,colour=0,grip=1}){
  const t=vehicleSpec(g.scene,id,asset,seed,{colour}).anchor(start)
  return turn(g,zones,busy,t,west,null,grip)
}
export function pullIn(g,zones,busy,event,delay=0,grip=1){
  const {kind:bay,time,finish,asset,seed,id}=event
  const t=vehicleSpec(g.scene,'vehicle/'+id,asset,seed,{colour:bay==='delivery'?0:2,appointment:event.id,bay})
  const p=g.path(bay+'Approach'),q=g.path(bay+'Reverse'),r=g.path(bay+'Exit')
  const s=p.length-12.892
  t.go(p,{to:s,speed:5.168,v0:5.168,v1:2.564,b:2.409,action:'drive'})
  t.go(p,{from:s,speed:2.564,v0:2.564,b:1.657,action:'pullOver'})
  t.note('signal',{side:'left',until:t.duration+21},t.duration-6)
  t.hold(1.405,'shift')
  t.note('reverse',{bay})
  t.go(q,{speed:1.087,a:.871,b:.93,action:'reverse'})
  t.anchor(time-t.duration-1.419)
  t.note('park',{bay})
  t.driverAway=[time-t.start,finish-t.start]
  if(event.actor){
    const {id,asset,colour,role,seed}=event.actor
    t.operator={id,asset,colour,role,seed}
    const load=event.actor.phases.find(p=>p.action==='load')
    if(load)t.loadAt=t.driverAway[0]+load.t
  }
  t.occupy(bay,t.duration,finish+1.421+delay-t.start)
  if(delay)t.note('awaitMerge',{seconds:delay})
  t.hold(finish+1.421+delay-t.end,bay==='delivery'?'unload':'park')
  t.note('depart',{bay})
  t.note('signal',{side:'right',until:t.duration+11},t.duration-1.7)
  t.go(r,{speed:1.217,a:.89,b:1.063,action:'pullOut'})
  t.hold(.519,'merge')
  return turn(g,zones,busy,t,true,bay,grip)
}
function stream(people,trunk){
  const p=intervals(people,['rue','avenue'])
  const priority=intervals(trunk,['junction']).junction||[]
  const west=new Set(trunk.filter(t=>t.west).map(t=>t.id))
  return {...p,walkers:people,westPriority:priority.filter(e=>west.has(e.owner)),allPriority:priority}
}
function leader(trips,west,start){
  let lead=null
  for(const trip of trips)if(trip.west===west&&trip.start<=start&&trip.end>start&&
      (!lead||trip.start>lead.start))lead=trip
  return lead
}
function study(g,zones,busy,day,grip){
  const pace=referenceSecond(day)
  const result=[mainRoad(g,zones,busy,lunchRide(day,grip))]
  const n=day-localDay(MATCH)
  // Two regulars leave the upstream light in succession. Reserve the rear
  // rider with exactly the same following rules as a random arrival.
  const leaderBike=result[0],seed=keyOf('peloton',leaderBike.seed)
  const wheel=mainRoad(g,zones,busy,{id:'midday/follower/'+day,asset:'cycle',west:true,
    start:leaderBike.start+2.32+.24*random(seed,445),seed,grip,rider:'marie',
    speed:leaderBike.phases[0].travel.v0,follow:leaderBike,colour:4})
  if(!blocked(wheel,result))result.push(wheel)
  for(const [asset,west,x,cruise] of [
      ['saloon',false,-10.492+7.61*Math.sin(.513*n),4.157],['compact',true,24.161+6.037*Math.sin(1.379*n),3.676]]){
    const id='midday/'+asset+'/'+day
    const s=(west?53-x:53+x)
    const speed=cruise*grip,start=Math.max(pace-s/speed,
      west&&result.includes(wheel)?wheel.start+3.06:-Infinity)
    const follow=leader(result,west,start)
    const t=mainRoad(g,zones,busy,{id,seed:keyOf(id),asset,west,start,speed,grip,rider:asset==='cycle'?'thomas':null,follow})
    if(!blocked(t,result))result.push(t)
  }
  return result
}


export class Streets{
  constructor(pavement){
    this.walk=pavement;this.g=pavement.g;this.seed=pavement.seed;this.zones=crossings(this.g.scene)
    this.main=new Map();this.minor=new Map();this.events=new Map();this.noon=new Map()
    this.stats={through:0,turns:0,declined:0}
  }
  midday(a,b){
    const out=[]
    for(let n=dayAt(a);n<=dayAt(b);n++){
      const t=referenceSecond(n)
      if(t-41>b||t+133<a)continue
      if(!this.noon.has(n)){
        const streams=stream(this.walk.during(t-104,t+273),[])
        memo(this.noon,n,study(this.g,this.zones,streams,n,gripAt(this.walk.weather(t))),4)
      }
      out.push(...overlapping(this.noon.get(n),a,b))
    }
    return out
  }
  artery(k){
    if(this.main.has(k))return this.main.get(k)
    const start=BLOCK*k,end=start+BLOCK
    const people=this.walk.during(start,end+BLOCK)
    const busy=stream(people,[])
    const reserved=this.midday(start,end+BLOCK)
    if(k&1)reserved.push(...overlapping(this.artery(k-1),start,end),...this.artery(k+1))
    const offset=reserved.length
    const weather=this.walk.weather
    // Book the first cyclists of the middle wave before admitting the
    // remainder. Their departure was visible while negotiating the curb.
    const entries=[]
    for(let slot=0;slot<56;slot++){
      const state=arrival(this.seed,weather,k,slot)
      if(state)entries.push(state)
    }
    entries.sort((a,b)=>Number(b.booked)-Number(a.booked))
    for(const state of entries){
      const {start:time,west}=state
      let accepted=false
      for(const dt of [0,1.694,-1.147,3.575]){
        const a=time+dt
        if(a<start||a>=end)continue
        const t=mainRoad(this.g,this.zones,busy,{...state,start:a,follow:leader(reserved,west,a)})
        if(t.duration>=BLOCK||t.duration>111.146)continue
        if(!blocked(t,reserved)){
          reserved.push(t);accepted=true;break
        }
      }
      if(accepted)this.stats.through++
      else this.stats.declined++
    }
    return memo(this.main,k,reserved.slice(offset))
  }
  primary(a,b){
    const trips=this.midday(a,b)
    for(let k=Math.floor(a/BLOCK)-1;k<=Math.floor(b/BLOCK);k++)
      trips.push(...overlapping(this.artery(k),a,b))
    return trips
  }
  parking(a,b){
    const result=[]
    const days=this.walk.schedules(a-361,b+81)
    for(const day of days)for(const visit of day.loading){
      if(visit.time-62>b||visit.finish+BLOCK<a)continue
      if(!this.events.has(visit.id)){
        const from=visit.time-76,to=visit.finish+BLOCK+72
        const primary=this.primary(from,to)
        const busy=stream(this.walk.during(from,to),primary)
        // A gap at the junction may still leave insufficient headway
        // downstream. If so, finish the job and stay parked until a suitable
        // gap opens. Evaluate the full merge, including its acceleration.
        let delay=0,t,bad
        do{
          t=pullIn(this.g,this.zones,busy,visit,delay,gripAt(this.walk.weather(visit.finish)))
          bad=blocked(t,primary)
          if(!bad)break
          const at=t.events.find(e=>e.kind==='turn').at+t.start
          const clear=bad.other.intervals.find(e=>e.kind==='junction').end+bad.other.start
          delay+=Math.max(1.63,Math.min(11.727,clear-at+.902))
        }while(delay<176)
        if(bad)throw Error('Unsafe bay release '+[t.id,bad.other.id,bad.at])
        if(t.end>to-66)throw Error('Insufficient forecast for delivery '+t.id)
        memo(this.events,visit.id,t,40)
      }
      const t=this.events.get(visit.id)
      if(t.start<b&&t.end>a)result.push(t)
    }
    return result
  }
  street(k){
    if(this.minor.has(k))return this.minor.get(k)
    const start=BLOCK*k,end=start+BLOCK
    const primary=this.primary(start,end+BLOCK)
    const busy=stream(this.walk.during(start,end+BLOCK),primary)
    const prior=this.parking(start,end+BLOCK)
    if(k&1)prior.push(...overlapping(this.street(k-1),start,end),...this.street(k+1))
    const first=prior.length
    const u=(j,c)=>random(this.seed^j,k,c+732)
    for(let j=0;j<7;j++){
      const stamp=start+(j+.1+.783*u(j,1))*BLOCK/7
      const w=this.walk.weather(stamp)
      if(u(j,2)>.857*demand(stamp,'motor',w))continue
      const id='rue/'+k+'/'+j,seed=keyOf(id,this.seed)
      const asset=u(j,3)<.194?'van':crayon[Math.floor(u(j,4)*crayon.length)]
      const west=u(j,5)<.599
      const colour=1+Math.floor(u(j,6)*8)
      let ok=false
      for(const dt of [0,4.212,-3.651,8.524,12.919]){
        const a=stamp+dt
        if(a<start||a>=end)continue
        const t=sideRoad(this.g,this.zones,busy,{id,seed,asset,west,colour,start:a,grip:gripAt(w)})
        if(t.duration>95.32||blocked(t,primary)||blocked(t,prior))continue
        if(prior.some(q=>q.bay&&t.start<q.end&&t.end>q.start))continue
        // Do not advance to the junction unless there is room on the far
        // side to complete the merge at a safe following distance.
        prior.push(t);ok=true;break
      }
      if(ok)this.stats.turns++
      else this.stats.declined++
    }
    return memo(this.minor,k,prior.slice(first))
  }
  during(a,b){
    const result=[...this.primary(a,b),...this.parking(a,b)]
    for(let k=Math.floor(a/BLOCK)-1;k<=Math.floor(b/BLOCK);k++)
      result.push(...overlapping(this.street(k),a,b))
    return result
  }
  invalidate(){
    for(const c of [this.main,this.minor,this.events,this.noon])c.clear()
  }
}

