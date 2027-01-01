import {streetEncounter} from './sidewalk.js'
import {Network} from './network.js'
import {Trip,onFoot} from './kinematics.js'
import {staffing,counterFacing,job} from './trades.js'
import {purchases} from './counter.js'
import {assignShifts} from './relief.js'
import {available,demand,dayAt} from './calendar.js'
import {queueResponse} from '../../shared/npc/social.js'
import {curbChoice} from '../../shared/npc/attention.js'
import {waveSeconds,lunchSecond,visibleRide} from './arrivals.js'
import {fromParis,weekday,localSeconds} from './time.js'
import {random,keyOf,ease,clamp,TAU} from './math.js'
import {blocked,conflict} from './contacts.js'
import {umbrellaNeed} from '../../shared/npc/umbrella.js'
import {rainIntensity} from '../../shared/weather.js'
import {feelsLike} from '../../shared/npc/wardrobe.js'

// Adjacent admission windows overlap in physical time. Even windows negotiate
// first. An odd window reserves against both of its neighbours. A journey
// shorter than a window then has finite dependencies, including after a seek.
export const BLOCK=waveSeconds
export const referenceSecond=lunchSecond
export function memo(cache,k,value,max=13){
  if(cache.size>=max)cache.delete(cache.keys().next().value)
  cache.set(k,value)
  return value
}
export function overlapping(trips,a,b){return trips.filter(t=>t.start<b&&t.end>a)}
const title=s=>s[0].toUpperCase()+s.slice(1)
const summer=['paul','ines','emile','lou','karim','judith','lea','mariam','alban','gabriel','rachel','jun','lucie','david','blanche','adrien','rose','nora','leon','claire']
const cool=['paul','emile','lou','karim','judith','lea','lise','oscar','solange','jules','leon','blanche','gabriel','rachel']
const walkers=[...summer,'lise','oscar','solange','jules']
const sitting=['paul','ines','emile','lou','judith','lea','alban','karim','jun','lucie','david','blanche','adrien','rachel','leon','claire']
const dressingRoom=new WeakMap()
const older=k=>['emile','lise','yvette','blanche','leon'].includes(k)
function vary(group,present){
  // Select amongst equally paced silhouettes after admission. Neither the
  // reserved travel times nor a candidate rejected upstream can change.
  for(let i=0;i<group.length;i++){
    const t=group[i]
    const choices=dressingRoom.get(t)
    if(!choices)continue
    const weight=k=>{
      // Avoid identical faces within a conversation even on a crowded day.
      if(i===1&&group.length===2&&group[0].asset===k)return Infinity
      let n=0
      for(const q of present)if(q.asset===k&&q.start<t.end&&q.end>t.start)
        n+=(q.colour===t.colour?2:1)*(q.shop&&q.shop===t.shop?2:1)
      for(let j=0;j<i;j++)if(group[j].asset===k)n+=4
      return n
    }
    let risk=weight(t.asset)
    if(!risk)continue
    const begin=Math.floor(random(t.seed,305,1)*choices.length)
    for(let j=0;j<choices.length;j++){
      const k=choices[(begin+j)%choices.length]
      if(older(k)!==older(t.asset))continue
      const w=weight(k)
      if(w<risk){t.asset=k;risk=w}
      if(!w)break
    }
  }
}
const entry={
  bakery:['northF','westF','eastS','westS','eastF','northC'],
  florist:['northF','westF','westS','eastS','eastF'],
  market:['eastF','northF','eastS','westS'],
  home:['eastF','northF','eastS','westF'],
  cafe:['westF','northC','northF','westS']
}
const streets=[['westS','eastS'],['westS','eastS'],['westS','northF'],['eastS','eastF'],
  ['northF','eastF'],['northF','eastF'],['northF','eastF'],['westF','northC'],
  ['westF','northF'],['westF','eastF'],['northC','eastF'],['eastS','westF'],
  ['northC','eastS'],['westS','eastF'],['northF','eastS']]
const choose=(arr,f)=>arr[Math.min(arr.length-1,Math.floor(f*arr.length))]
const pace=(actor,f,rain=false)=>older(actor)?.974+.224*f:1.168+.323*f+(rain?.077:0)
function dress(id,salt,w,options={}){
  const u=c=>random(salt,70,c)
  const rain=rainIntensity(w.rain)
  const feel=feelsLike(w.temperature,rain,w.wind)
  const list=feel>16?summer:feel<9?cool:walkers
  const body=options.asset||choose(list,u(0))
  const rainGear=!options.extra&&!options.noRain&&u(1)<.795&&umbrellaNeed(rain,u(1),w.wind)>.35
  const colours=Math.floor(11*u(2))
  const t=new Trip(id,body,salt,{role:'walker',radius:.242,colour:colours,rainGear,...options})
  t.speed=options.speed||pace(body,u(3),w.rain>.65)
  if(!options.asset)dressingRoom.set(t,list)
  else if(options.role==='guest')dressingRoom.set(t,sitting)
  if(t.extra==='child')t.child=u(4)<.466?'iris':'nino'
  return t
}
const at=(day,slot)=>fromParis(day,slot)/1000
function eligible(t,calendar,admitted){
  for(const e of t.events)if(e.kind==='enter'&&e.door!=='home'&&!calendar.eligible(e.door,t.start+e.at))return false
  // Someone must be at the till from the first request until the
  // objects have changed hands. Stock rounds and breaks reserve real time.
  for(const p of t.phases)if(p.action==='order'){
    const a=t.start+p.t-.65,b=t.start+p.t+p.dt+.76
    let present=false
    for(const shop of admitted){
      if(shop.role!=='staff'||shop.shop!==t.shop||shop.start>a||shop.end<b)continue
      const {phase:f}=shop.sample(a,{},false)
      if(!f.travel&&f.path.end===t.shop+'Till'&&f.action!=='receive'&&shop.start+f.t+f.dt>b){
        present=true
        break
      }
    }
    if(!present)return false
  }
  return true
}
// Free pedestrians arrive in loose groups from the neighbouring blocks.
// Avoid a solid minute-long procession across the zebra. This only varies
// departure from the unseen gates. An admitted walker always has priority.
function prolonged(t,present){
  if(t.role!=='walker')return false
  for(const z of t.intervals){
    if(!z.crossing)continue
    let a=t.start+z.begin,b=t.start+z.end
    const limit=25.3+7.13*random(t.seed,474,3)
    const gap=z.kind==='avenue'?7.26:6.42
    let moved=true
    while(moved){
      moved=false
      for(const q of present){
        if(q.end<a-gap||q.start>b+gap)continue
        for(const e of q.intervals){
          if(e.kind!==z.kind)continue
          const c=q.start+e.begin,d=q.start+e.end
          if(d<a-gap||c>b+gap||(c>=a&&d<=b))continue
          a=Math.min(a,c);b=Math.max(b,d)
          if(b-a>limit)return true
          moved=true
        }
      }
    }
  }
  return false
}
function reserve(group,admitted,calendar,range=null,tries=[0,1.3,-1.7,3.8,-3.3,6.41]){
  if(!group.length)return false
  for(let i=0;i<group.length;i++){
    const t=group[i]
    if(range&&t.duration>BLOCK-1e-4)return false
    for(let j=0;j<i;j++)if(conflict(t,group[j])!==null)return false
  }
  const bases=group.map(t=>t.start)
  for(const move of tries){
    for(let i=0;i<group.length;i++)group[i].anchor(bases[i]+move)
    let ok=true
    for(const t of group){
      if(range&&(t.start<range[0]||t.start>=range[1])||
          t.role==='customer'&&!eligible(t,calendar,admitted)||blocked(t,admitted)||range&&prolonged(t,admitted)){
        ok=false;break
      }
    }
    if(ok){
      vary(group,admitted)
      admitted.push(...group)
      return true
    }
  }
  for(let i=0;i<group.length;i++)group[i].anchor(bases[i])
  return false
}

function passenger(g,id,salt,time,w){
  const u=c=>random(salt,31,c)
  const f=u(1)
  const hr=localSeconds(time*1000)/3600
  let extra=f<.067?'dog':f<.128&&hr>7&&hr<21?'child':f<.169&&hr>7&&hr<20?'stroller':null
  if(extra&&w.rain>.28&&u(4)<.67)extra=null
  const options=extra?{asset:extra==='dog'?'lea':extra==='child'?'karim':'ines',extra,
    radius:extra==='dog'?.809:extra==='child'?.691:1.139,speed:1.05+u(5)*.216}:{}
  const [a,b]=choose(streets,u(2)),reverse=u(3)>.5
  const t=dress(id,salt,w,options)
  const drift=extra?0:choose([.298,.335,.366],u(7))
  const p=g.walk(reverse?b:a,reverse?a:b,drift)
  const v=t.speed
  const prop=!extra&&!t.rainGear&&u(8)<.164?choose(['phone','paper','journal','marketBag'],u(9)):null
  onFoot(t,p,v,{v0:v,v1:v,data:{prop}})
  if(extra)for(const e of t.intervals)if(e.crossing){e.begin-=1.5;e.end+=1.5}
  return t.anchor(time)
}

// Keep two real journeys. Each reserves its own footprint, ramps and kerbs.
// The gates taper to a single point, so one leaves first and the other
// catches up in the middle before leading the way out.
function companion(g,t,w){
  const {path}=t.phases[0]
  const other=g.path(path.parts,-.344)
  const lag=.68/t.speed
  const speed=other.length/(t.duration-2*lag)
  const peer=dress(t.id+'/friend',keyOf('friend',t.seed),w,{speed,noRain:true})
  return onFoot(peer,other,speed,{v0:speed,v1:speed}).anchor(t.start+lag)
}

function together(a,b){
  a.partner=b.id;b.partner=a.id
  a.voice=0;b.voice=1
}
function visit(g,id,salt,time,w,key,hours,options={}){
  const u=c=>random(salt,39,c)
  const a=options.from||choose(entry[key],u(0)),b=options.to||choose(entry[key],u(1))
  const t=dress(id,salt,w,{role:key==='home'?'visitor':'customer',shop:key,...options})
  const p=g.walk(a,key+'Counter',.317)
  const q=g.walk(key+'Counter',b,.351)
  const speeds=hours?.shop.serviceSeconds||[5,13]
  const stay=speeds[0]+u(2)*(speeds[1]-speeds[0])
  onFoot(t,p,t.speed,{v0:t.speed})
  const stop=t.duration
  t.note('order',{shop:key})
  const facing=key==='home'?1.593:counterFacing(g,key)
  t.hold(stay,'order',facing,{shop:key})
  t.note('collect',{shop:key})
  onFoot(t,q,t.speed*.941,{v1:t.speed*.941,data:{prop:purchases[key]||null}})
  t.occupy(key+'Counter',stop-1.11,stop+stay+1.151)
  return t.anchor(time)
}

// One advancing queue, one service position. Each person arriving via the
// east shopfront waits at a surveyed point until the preceding shopper leaves.
export function bakeryQueue(g,id,salt,time,w,hours,n){
  const group=[],departures=[],advances=[]
  const p=g.path('-eastWalk -marketWalk -flowerWalk joinQueue queue insideBakery',.346)
  const q=g.path('-insideBakery -enterBakery -corner -sideByShops',.341)
  const slots=g.scene.furnishings.queue.map(s=>p.nearest(s))
  const [low,high]=hours.shop.serviceSeconds
  const interval=4.47+random(salt,67,0)*1.554
  const speed=1.227
  for(let i=0;i<n;i++){
    const f=random(salt,i,1)
    // Keep distinct heads and outlines readable when the queue overlaps in
    // projection. Everyone in this party already shares the same pace.
    let index=(Math.floor(random(salt,21,3)*sitting.length)+i*3)%sitting.length
    const neighbour=group[i-1]?.asset
    for(let j=0;j<sitting.length;j++){
      if(!group.some(v=>v.asset===sitting[index])&&(!older(neighbour)||!older(sitting[index])))break
      index=(index+1)%sitting.length
    }
    const t=dress(id+'/'+i,keyOf('customer'+i,salt),w,{role:'customer',shop:'bakery',
        asset:sitting[index],noRain:true,speed})
    const t0=time+i*interval
    t.anchor(t0)
    let from=0
    advances.push([])
    // At most one person can approach the exact threshold at a time.
    for(let j=i-1;j>=0;j--){
      const to=slots[j]
      const pace=from?.932+.137*random(t.seed,305,j):speed
      onFoot(t,p,pace,{v0:from?0:pace,from,to,data:from?{shuffle:true}:null})
      const cue=j?advances[i-1][j-1]:departures[i-1]
      const {delay,late}=queueResponse(t.seed,keyOf('slot'+j,salt),!j)
      const until=Math.max(t.end,cue+delay)
      t.note('queue',{slot:j,cue:cue-t.start,late,advance:until-t.start})
      if(until-t.end>.04)t.hold(until-t.end,'queue',j?Math.PI*.923:Math.PI*.5,{slot:j,late,delay})
      advances[i][j]=t.end
      from=to
    }
    onFoot(t,p,speed,{from,v0:from?0:speed})
    t.note('order',{shop:'bakery'})
    const duration=low+(high-low)*f
    t.occupy('bakeryCounter',t.duration-1.234,t.duration+duration+1.12)
    t.hold(duration,'order',Math.PI*.25,{shop:'bakery'})
    t.note('collect',{shop:'bakery'})
    onFoot(t,q,1.226,{v1:1.226,data:{prop:'paper'}})
    departures.push(t.start+t.events.find(e=>e.kind==='exit').at)
    group.push(t)
  }
  return group
}

function seats(g,id,salt,time,w,table){
  const bench=table===-1
  const pair=[]
  const duration=(bench?54:69)+random(salt,57,0)*57
  const source=bench?(random(salt,55,0)<.5?'westS':'eastS'):'westF'
  const gate=bench?(source==='eastS'?'westS':'eastS'):source
  const who=Math.floor(random(salt,57,1)*sitting.length)
  const number=bench||random(salt,57,2)<.096?1:2
  for(let i=0;i<number;i++){
    const asset=bench?'emile':sitting[(who+i*3)%sitting.length]
    const t=dress(id+'/'+i,keyOf('guest'+i,salt),w,{asset,role:bench?'reader':'guest',
      table,shop:bench?null:'cafe',companion:number>1,noRain:true})
    const target=bench?'benchSeat':'chair'+table+i
    const p=g.walk(source,target,.319),q=g.walk(target,gate,.319)
    const stop=p.edges.at(-1).r
    const speed=bench?1.103:1.183
    onFoot(t,p,speed,{v0:speed})
    const enter=t.duration
    t.note('sit',{seat:target})
    const span=duration+(bench?0:i*.429)
    t.hold(span,bench?'read':i?'listen':'coffee',stop.yaw,{seat:stop.seat,prop:bench?'journal':null,peer:number>1})
    t.note('rise',{seat:target})
    t.occupy(target,enter,t.duration)
    onFoot(t,q,speed,{v1:speed})
    pair.push(t.anchor(time+i*3.94))
  }
  return pair
}

function courier(g,h,salt){
  const key=h.key,t=new Trip('unload/'+h.day+'/'+key,'driver',salt,
      {role:'delivery',shop:key,radius:.283,van:true})
  const p=g.walk('deliveryRamp',key+'Counter',.32)
  const q=g.walk(key+'Counter','deliveryRamp',.338)
  onFoot(t,g.path('deliveryBoard'),1.048,{action:'alight'})
  t.hold(4.621,'load',-Math.PI*.528)
  t.note('unload',{shop:key})
  onFoot(t,p,1.11,{action:'carry',data:{prop:'box'}})
  t.note('handover',{shop:key})
  t.hold(12.481,'deliver',counterFacing(g,key),{prop:'box'})
  onFoot(t,q,1.273)
  t.hold(3.96,'secure',-Math.PI*.528)
  t.note('loaded',{shop:key})
  onFoot(t,g.path('-deliveryBoard'),1.141,{action:'board'})
  return t.anchor(h.delivery)
}
function parkingWalk(g,day,salt,time,key,w){
  const p=g.walk('parkingRamp',key+'Counter',.327)
  const q=g.walk(key+'Counter','parkingRamp',.304)
  const t=dress('parkWalk/'+day+'/'+salt,salt,w,{role:'customer',shop:key,park:true,asset:'paul'})
  onFoot(t,p,1.281)
  t.note('order',{shop:key})
  t.hold(25.71,'order',counterFacing(g,key),{shop:key})
  t.note('collect',{shop:key})
  onFoot(t,q,1.214,{data:{prop:purchases[key]}})
  return t.anchor(time)
}
// The outside journey of each household member is part of the same
// schedule as their private room visits. Both ends are real nodes. The
// inserted stair routes run down the two flights of every crossed storey.
export function commute(g,r,outbound,w){
  const home=r.key
  const door=home+'Entry'
  const asset=r.home.resident
  const seed=keyOf('resident/'+home,r.salt)
  const id='resident/'+r.day+'/'+home+(outbound?'/leave':'/return')
  const gate=choose(['eastF','eastS','northF','westF','westS'],random(r.salt,r.day,42))
  const t=dress(id,seed,w,{asset,role:'resident',home,colour:r.look,radius:.234})
  const going=g.walk('homeCounter',gate,.306),coming=g.walk(gate,'homeCounter',.319)
  const stair=g.walk(outbound?door:'homeCounter',outbound?'homeCounter':door,0,['stairs','lobby'])
  const speed=t.speed,inside=.817
  if(outbound){
    t.occupy(door,-1.7,1.88,{door})
    onFoot(t,stair,inside,{v1:inside,action:'descend'})
    onFoot(t,going,speed,{v0:inside,v1:speed})
    t.anchor(Math.max(r.wake+375,r.out))
  }else{
    onFoot(t,coming,speed,{v0:speed,v1:inside})
    onFoot(t,stair,inside,{v0:inside,action:'ascend'})
    t.occupy(door,t.duration-1.773,t.duration+1.654,{door})
    t.anchor(Math.min(r.sleep-378,r.back)-t.duration)
  }
  return t
}
// Only free walks can yield a stride. The booked launch is upstream,
// so this decision cannot depend on the result of the braking it causes.
function curbTrial(g,t,seed,weather){
  if(t.extra||t.partner||t.phases.length!==1)return
  const cross=t.events.find(e=>e.kind==='cross'&&e.zone==='avenue')
  if(!cross)return
  const at=t.start+cross.at,ride=visibleRide(seed,weather,at)
  if(!ride)return
  const {path,data}=t.phases[0],edge=path.edges.find(e=>e.r.crossing==='avenue')
  const s=edge.s,p=path.at(s),dx=(ride.west?53-p.x:53+p.x)-ride.speed*(at-ride.start)
  if(s<3||dx>24||dx<0)return
  const choice=curbChoice(t.seed,ride.seed,dx/ride.speed,t.speed,older(t.asset)?.92:0)
  if(!choice)return
  const q=new Trip(t.id,t.asset,t.seed,{role:t.role,speed:t.speed,colour:t.colour,
    radius:t.radius,noRain:t.noRain,rainGear:t.rainGear})
  if(dressingRoom.has(t))dressingRoom.set(q,dressingRoom.get(t))
  const bend=[[s-.26,s+1.01,s+1.32,s+3.11,choice.aside*1.12]]
  const route=g.path(path.parts,path.offset,bend),v=t.speed,slow=v*choice.fraction
  const pivot=route.mark(edge.id).s+.91
  const b=.75*(v*v-slow*slow)/1.21
  onFoot(q,route,v,{to:pivot,v0:v,v1:slow,b,data})
  const notice=q.duration-1.21*2/(v+slow)-.56
  onFoot(q,route,v,{from:pivot,v0:slow,v1:v,a:.73*b,data})
  q.beats=[{lo:pivot-.76,hi:pivot+1.084,add:choice.shorten*1.403}]
  q.note('judge',{cause:ride.id,pivot,shorten:choice.shorten,until:q.reach(route,pivot+1.59)},notice)
  return q.anchor(t.start)
}

// A second person approaching an occupied crossing can collect one
// foot under the hips before committing to the pass. Try this as a
// complete replacement, with its own occupancy and door clearances.
function meetAcross(g,t,people){
  const cross=t.events.find(e=>e.kind==='cross'&&e.zone==='avenue')
  if(!cross||t.extra||t.partner)return
  const {path,data}=t.phases[0],entry=t.start+cross.at
  const edge=path.edges.find(e=>e.r.crossing===cross.zone)
  const pivot=edge.s+1.91
  if(edge.s<1||pivot+1.7>edge.end)return
  const y=Math.sin(path.at(pivot).yaw)
  const other=people.find(p=>p.type==='foot'&&p.start<entry&&p.end>entry&&
    p.events.some(e=>e.kind==='cross'&&e.zone===cross.zone&&p.start+e.at<entry-.7&&
      p.start+e.until>entry+2.7)&&y*Math.sin(p.sample(entry).yaw)<-.57)
  if(!other)return
  const q=new Trip(t.id,t.asset,t.seed,{role:t.role,speed:t.speed,colour:t.colour,
    radius:t.radius,noRain:t.noRain,rainGear:t.rainGear})
  if(dressingRoom.has(t))dressingRoom.set(q,dressingRoom.get(t))
  const v=t.speed,slow=v*(.772+.11*random(t.seed,other.seed))
  const b=.75*(v*v-slow*slow)/.939
  onFoot(q,path,v,{to:pivot,v0:v,v1:slow,b,data})
  onFoot(q,path,v,{from:pivot,v0:slow,v1:v,a:.68*b,data})
  q.beats=[{lo:pivot-.71,hi:pivot+.47,add:.292}]
  q.note('pass',{cause:other.id},cross.at)
  return q.anchor(t.start)
}

function crossingStudy(g,day,salt,w){
  const time=referenceSecond(day)
  const t=dress('yvette/'+day,salt,w,{asset:'yvette',speed:1.029,role:'walker',noRain:true,colour:0})
  const p=g.walk('westS','eastF',.26)
  onFoot(t,p,t.speed,{v0:t.speed,v1:t.speed})
  const frame=p.nearest([1.98,-13.58])
  t.anchor(time-t.reach(p,frame))
  return t
}

export class Pavement{
  constructor(g,agenda,weather,seed=agenda.seed){
    this.g=g;this.agenda=agenda;this.seed=seed;this.weather=weather
    this.days=new Map();this.windows=new Map();this.stats={admitted:0,rejected:0}
  }
  special(day){
    if(this.days.has(day))return this.days.get(day)
    const calendar=this.agenda.day(day),g=this.g,staff={},trips=[],loading=[]
    const salt=keyOf('rendezvous'+day,this.seed)
    for(const [k,h] of Object.entries(calendar.shops)){
      if(!h)continue
      const t=staffing(g,h,this.seed)
      const shifts=assignShifts(g,t,job[k])
      const admitted=reserve(shifts,trips,this.agenda,null,[0,-6,9,16,-24,36,-44,67,-91])
      if(!admitted)throw Error('Two shifts require the same aisle on '+day+'/'+k)
      t.anchor(shifts[0].start)
      if(shifts.length>1)t.crew=shifts
      staff[k]=t
    }
    for(const [k,h] of Object.entries(calendar.shops)){
      if(!h?.delivery)continue
      const t=courier(g,h,keyOf('delivery'+k,salt))
      const keeper=staff[k],slot=keeper.phases.find(p=>p.action==='receive')
      if(!slot)throw Error('No receiver for '+k+' on '+day)
      const scheduled=keeper.start+slot.t
      const delivery=t.events.find(e=>e.kind==='handover').at
      const desired=t.start+delivery
      const tries=[0,3,-4,9,-11,19,-18,27,-31,39,-42,57,76,108,149]
      for(let d=0;d<=29;d++)tries.push(scheduled+slot.dt-13.6-desired-d*2.56)
      const choices=tries.filter(d=>desired+d>=scheduled+2&&desired+d+13<=scheduled+slot.dt)
      const admitted=reserve([t],trips,this.agenda,null,choices)
      if(!admitted)throw Error('No safe receiving slot for '+k+' on '+day)
      keeper.delivery=t.delivery={at:t.start+delivery,owner:t.id}
      if(keeper.crew)keeper.crew[0].delivery=t.delivery
      loading.push({id:t.id,asset:'van',kind:'delivery',time:t.start,finish:t.end,seed:t.seed,actor:t})
    }
    const now=referenceSecond(day)
    const featured=crossingStudy(g,day,salt,this.weather(now))
    const step=curbTrial(g,featured,this.seed,this.weather)
    if(!(step&&reserve([step],trips,this.agenda,null,[0]))&&
      !reserve([featured],trips,this.agenda,null,[0,.86,-1.7,3.8,-6.8,14,-23,41]))throw Error('Unreachable crossing '+day)
    // Colleagues picking up their midday bread. Space their arrival from
    // the actual service and threshold events. If it is wet or the counter
    // is already occupied this errand can also fall through.
    const noon=calendar.shops.bakery
    if(available(noon,now)&&this.weather(now).rain<.648&&noon.shop.maxQueue>=2){
      const qty=Math.min(noon.shop.maxQueue,weekday(day)<5?3:2)
      const party=bakeryQueue(g,'dejeuner/'+day,keyOf('fournil',salt),0,this.weather(now),noon,qty)
      const service=party[0].events.find(e=>e.kind==='collect').at
      const departure=now-service+2.86
      for(const q of party)q.anchor(departure+q.start)
      reserve(party,trips,this.agenda,null,[0,-1.7,1.3,3.8,-3.3,7.41,-18,17,-32,41,71])
    }
    // The parking slot is used intermittently, separately from commercial
    // loading. Every parked car has a person and an errand.
    for(let i=0;i<15;i++){
      const time=at(day,7.37*3600+i*2880+random(salt,i,7)*1146)
      const w=this.weather(time)
      const key=choose(['bakery','florist','market','bakery'],random(salt,i,8))
      if(!available(calendar.shops[key],time)||random(salt,i,9)>.664)continue
      if(loading.some(q=>time<q.finish+145&&time>q.time-242))continue
      const t=parkingWalk(g,day,keyOf('driver'+i,salt),time,key,w)
      if(!reserve([t],trips,this.agenda,null,[0,8,-14,22,-24,46,74,96]))continue
      loading.push({id:t.id,asset:i%3===0?'estate':'compact',kind:'parking',time:t.start,finish:t.end,seed:t.seed,actor:t})
    }
    const commuting={}
    for(const r of Object.values(calendar.households)){
      if(r.away||!Number.isFinite(r.out)||r.back<r.out+695||r.back<r.wake+1300||r.out>=r.sleep-750)continue
      const outward=commute(g,r,true,this.weather(r.out)),homeward=commute(g,r,false,this.weather(r.back))
      const shifts=[0,5,-8,14,-19,23,-29,36,-42,49,-58,66,-76,85,-96,107,-120,132,-146,185,-214,246]
      if(!reserve([outward],trips,this.agenda,null,shifts)||
         !reserve([homeward],trips,this.agenda,null,shifts))throw Error('Staircase conflict '+day+' '+r.key)
      commuting[r.key]={outward,homeward}
    }
    return memo(this.days,day,{day,calendar,staff,trips,loading,commuting},5)
  }
  schedules(a,b){
    const out=[]
    const first=dayAt(a),last=dayAt(b)
    for(let day=first;day<=last;day++)out.push(this.special(day))
    return out
  }
  blocks(k){
    if(this.windows.has(k))return this.windows.get(k)
    const seed=keyOf('promenade',this.seed),base=k*BLOCK,end=base+BLOCK
    const u=(i,c)=>random(seed^i,k,c)
    const fixed=this.schedules(base,end+BLOCK).flatMap(d=>overlapping(d.trips,base,end+BLOCK))
    if(k&1)fixed.push(...overlapping(this.blocks(k-1),base,end),...this.blocks(k+1))
    const first=fixed.length
    const g=this.g
    const admit=(group,tries)=>{
      const ok=reserve(group,fixed,this.agenda,[base,end],tries)
      if(ok)this.stats.admitted+=group.length
      else this.stats.rejected+=group.length
      return ok
    }
    const stamp='walk/'+k+'/'
    const centre=base+BLOCK*.5
    const w=this.weather(centre)
    const h=this.agenda.day(dayAt(centre)).shops
    // Appointments are anchored to arrival rather than to frame count.
    // Time on the pavement and on either side of the door is explicit.
    if(h.bakery){
      const service=demand(centre,'bakery',w)
      const hr=localSeconds(centre*1000)/3600
      const rounds=hr>6.36&&hr<10.184?2:1
      for(let j=0;j<rounds;j++){
        const departure=base+12+u(j,15)*24+j*110
        const n=Math.min(h.bakery.shop.maxQueue,rounds===2?3+Math.floor(u(j,125)*2):u(j,117)<.292?3:2)
        if(!available(h.bakery,departure+49)||u(j,101)>service*(rounds===2?1.17:.96))continue
        const crowd=bakeryQueue(g,stamp+'queue'+j,keyOf('file'+k+'/'+j,seed),departure,w,h.bakery,n)
        for(let count=n;count>=1;count--){
          if(admit(crowd.slice(0,count),[0,4.2,-4.8,9.3,-8.5,15,29,44]))break
        }
      }
    }
    if(h.cafe&&w.rain<.37&&w.wind<10.482&&w.temperature>4){
      for(let i=0;i<3;i++){
        const active=base+14+u(i,1007)*139
        const weight=demand(active,'cafe',w)
        if(!available(h.cafe,active+46)||!available(h.cafe,active+176)||u(i,451)>weight*.934)continue
        const pair=seats(g,stamp+'cafe'+i,keyOf('cafe'+k+'/'+i,seed),active,w,i)
        if(admit(pair,[0,4.58,-6.4,9.85,15.2,24.3,-19.2,33.6,-40.3,54.2])){
          if(pair.length===2)together(...pair)
        }else admit(pair.slice(0,1))
      }
    }
    if(w.rain<.12&&w.temperature>=8&&u(3,10)<demand(centre,'foot',w)*.484){
      admit(seats(g,stamp+'paper',keyOf('lecture'+k,seed),base+17+u(2,721)*172,w,-1))
    }
    for(const key of ['bakery','florist','market','cafe','home']){
      const topic=keyOf(key,seed)
      const count=key==='bakery'?4:key==='home'?1:4
      for(let j=0;j<count;j++){
        const tag=topic^j
        const departure=base+(j+.1+.743*u(tag,14))*BLOCK/count
        const eta=departure+43
        if(key!=='home'&&!available(h[key],eta))continue
        const weight=key==='home'?demand(eta,'foot',w)*.157:demand(eta,key,w)*.887
        if(u(tag,44)>weight)continue
        const v=visit(g,stamp+key+j,keyOf(key+k+'/'+j,this.seed),departure,w,key,h[key])
        admit([v],[0,2.4,-3.3,5.1,-8.1,13.43,-15.71,20.72])
      }
    }
    const singles=[]
    for(let j=0;j<101;j++){
      const departure=base+(j+.06+u(j,102)*.859)*BLOCK/101
      if(u(j,184)>.794*demand(departure,'foot',w))continue
      const t=passenger(g,stamp+'pass'+j,keyOf('pass'+k+'/'+j,this.seed),departure,w)
      if(!t.extra&&!t.rainGear&&!t.phases[0].data.prop&&w.rain<.32&&u(j,391)<.16){
        const peer=companion(g,t,w)
        if(admit([t,peer])){
          together(t,peer)
          continue
        }
      }
      singles.push(t)
    }
    const include=(a,b,proposal)=>{
      const others=fixed.filter(t=>t!==a&&t!==b)
      if(!reserve(proposal,others,this.agenda,[base,end],[0]))return false
      for(const p of proposal)if(p.id===a.id||p.id===b.id)fixed[fixed.indexOf(p.id===a.id?a:b)]=p
      else fixed.push(p)
      this.stats.admitted++
      return true
    }
    for(const t of singles){
      if(streetEncounter(g,t,fixed,first,include))continue
      const step=curbTrial(g,t,this.seed,this.weather)
      if(step&&admit([step],[0]))continue
      if(!admit([t]))continue
      const pass=meetAcross(g,t,fixed)
      if(pass){
        fixed.pop()
        if(!reserve([pass],fixed,this.agenda,[base,end],[0]))fixed.push(t)
      }
    }
    return memo(this.windows,k,fixed.slice(first))
  }
  during(a,b){
    const population=this.schedules(a,b).flatMap(day=>overlapping(day.trips,a,b))
    for(let k=Math.floor(a/BLOCK)-1;k<=Math.floor(b/BLOCK);k++)
      population.push(...overlapping(this.blocks(k),a,b))
    return population
  }
  invalidate(){
    this.days.clear();this.windows.clear()
  }
}

