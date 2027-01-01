import {Trip,onFoot,Speed} from './kinematics.js'
import {keyOf,random,clamp,mix,ease} from './math.js'
import {dayAt} from './calendar.js'
import {fromParis,localSeconds} from './time.js'
import {memo} from './walking.js'

const homePlace=['home']
const propFor={read:'book',leaf:'journal',water:'watering',call:'phone',setTable:'tray',coffee:'cup'}
const roles={painter:'paint',designer:'paint',teacher:'read',engineer:'type',family:'leaf',
  reader:'read',nurse:'call',journalist:'type',editor:'type',music:'play',architect:'type',garden:'paint',chef:'cook'}
const use={
  wake:'bed',sleep:'bed',dress:'bed',cook:'kitchen',bake:'kitchen',coffee:'dining chair sofa Window',
  watch:'sofa chair a',breakfast:'dining kitchen',dine:'dining sofa kitchen',roofDinner:'roofDinner',
  setTable:'roofDinner',roofWater:'roofWater',water:'plant',type:'desk books b',read:'chair sofa desk books a',
  paint:'easel desk a',play:'piano chair b',browse:'books b',call:'Window',leaf:'sofa chair desk b',
  look:'Window',open:'Window',close:'Window',leave:'Entry',return:'Entry',wash:'kitchen',tea:'kitchen'
}
const where=(home,task)=>use[task].split(' ').find(k=>home.stops[k]||['a','b','Entry','Window'].includes(k))
const isExterior=key=>key==='roofWater'||key==='roofDinner'
function location(home,name){
  let node=home.id+name
  const p=home.stops[name]
  if(p)node=p.node
  let yaw=p?.yaw??0
  let part=p?.parent||name
  if(name==='Window'){
    yaw=home.windowStop.yaw
    part=home.windowStop.parent
  }
  if(name==='a'||name==='b')yaw=home.windowStop.yaw-.22
  if(p?.parent==='Alcove'||p?.parent==='Terrace')part='b'
  return {node,name,zone:part==='b'?1:0,yaw,seat:p?.seat,exterior:isExterior(name)}
}
// Every activity span terminates at the door binding the corresponding
// outbound or inbound street trip. Private movement has the same distance
// integral and trajectory validation as travel on the pavement.
function routineSpan(sim,home,r,index,begin,finish,from,to,weather){
  if(finish-begin<62)throw RangeError('Impossible home schedule '+home.id)
  const salt=keyOf('resident/'+home.id,r.salt)
  const trip=new Trip('home/'+r.day+'/'+home.id+'/'+index,r.home.resident,salt,{
    role:'resident',inside:true,home:home.id,colour:r.home.look,radius:.21,work:[],
    entrances:[],tv:home.fitout.some(q=>q[0]==='tv')
  }).anchor(begin)
  const u=(n,c)=>random(r.salt+n*119,r.day,index*257+c)
  const speed=.732+random(salt,318)*.255
  const target=task=>location(home,where(home,task)||'a')
  let pos=target(from)
  const entry=sim.graph.walk(pos.node,home.id+(pos.name==='b'?'a':'b'),0,homePlace)
  trip.stand(entry,0,pos.yaw)
  const moveTo=dest=>{
    if(dest.node!==pos.node){
      const path=sim.graph.walk(pos.node,dest.node,0,homePlace)
      const n=trip.duration
      const data={from:pos.name,to:dest.name,zone:pos.zone,nextZone:dest.zone}
      onFoot(trip,path,speed,{action:'room',data})
      const visit=trip.phases.at(-1)
      if(pos.exterior!==dest.exterior){
        const s=path.nearest(sim.scene.doors.terrace.p)
        const at=n+visit.travel.timeAt(s)
        trip.occupy('terrace',at-2.85,at+2.53,{door:'terrace'})
        trip.note(dest.exterior?'stepOut':'stepIn',{},at)
      }
      const gate=home.id+'Inner'
      const leaf=sim.scene.doors[gate]
      if(leaf&&(path.edges.some(e=>e.id==='access'+home.id+'1'))){
        const s=path.nearest(leaf.p)
        const at=n+visit.travel.timeAt(s)
        trip.occupy(gate,at-2.65,at+2.243,{door:gate})
      }
      if(dest.name==='Entry')trip.occupy(home.id+'Entry',trip.duration-1.6,trip.duration+1.6,{door:home.id+'Entry'})
      if(pos.name==='Entry')trip.occupy(home.id+'Entry',n-1.6,n+1.6,{door:home.id+'Entry'})
      pos=dest
    }
  }
  function doWork(task,duration){
    if(duration<=.001)return
    const details={place:pos.name,zone:pos.zone,exterior:pos.exterior,prop:propFor[task]||null}
    if(pos.seat&&duration>6&&task!=='setTable')details.seat=pos.seat
    if(task==='roofWater')details.prop='watering'
    if(task==='breakfast'&&pos.seat)details.prop='cup'
    const at=trip.duration
    trip.hold(duration,task,pos.yaw,details)
    trip.work.push({at,end:trip.duration,task,zone:pos.zone,place:pos.name})
    trip.note('activity',{task,place:pos.name,until:trip.duration},at)
  }
  const plan=[]
  function add(at,task,seconds){
    if(at>begin+10&&at<finish-95&&(!['water','roofWater','roofDinner'].includes(task)||where(home,task)))
      plan.push({at,task,seconds})
  }
  if(from==='wake'){
    add(begin+58,'open',9+u(8,2)*19)
    add(begin+161,'breakfast',373+431*u(4,4))
    add(begin+1244,'dress',316)
  }else{
    add(begin+26,'dress',86)
    add(begin+187,'look',18+53*u(6,89))
  }
  const profile=r.home.profile
  const noon=fromParis(r.day,12.17*3600)/1000+u(22,4)*2346
  add(noon-733,'cook',579)
  add(noon,'dine',713)
  add(noon+768,'wash',135)
  const balcony=(at)=>{
    const w=weather(at)
    return home.id==='L4D'&&w.rain<.12&&w.temperature>10&&w.wind<9.3
  }
  if(u(31,11)<.58||profile==='garden')add(r.water,balcony(r.water)?'roofWater':'water',41+74*u(17,9))
  const dinner=Math.max(r.dinner,begin+1298)
  const party=balcony(dinner)&&u(25,3)<(r.weekend?.96:.78)
  add(dinner-1266,'cook',998)
  if(party)add(dinner-141,'setTable',63)
  add(dinner,party?'roofDinner':'dine',1108+u(17,13)*581)
  add(dinner+1923,'wash',219)
  if(trip.tv&&u(46,8)<.827)add(dinner+2294,'watch',1481+u(11,7)*3324)
  if(to==='sleep')add(finish-394,'close',18.4)
  plan.sort((a,b)=>a.at-b.at)
  const habits=['read','leaf','call','type','look','tea','browse','coffee','wash']
  let cycle=0,last=''
  function fill(time){
    while(time-trip.end>132){
      const n=++cycle
      let action=habits[Math.floor(u(n,26)*habits.length)]
      const hour=localSeconds(trip.end*1000)/3600
      if(hour>8&&hour<18.4&&u(n,23)<(r.weekend?.24:.553))action=roles[profile]
      if(hour>20&&trip.tv&&u(n,27)<.37)action='watch'
      if(action===last)action=u(n,195)<.54?'look':'tea'
      // Keep habitual desk and studio work tied to something the resident
      // can actually reach. Plant watering has its own appointment above.
      if(action==='type'&&!home.stops.desk)action='leaf'
      if(action==='paint'&&!home.stops.easel)action='read'
      if(action==='play'&&!home.stops.piano)action='read'
      const place=target(action)
      moveTo(place)
      const interval=['look','call','tea','water','wash'].includes(action)?31+172*u(n,31):382+1511*u(n,30)
      const span=Math.min(interval,time-trip.end)
      doWork(action,span)
      last=action
    }
    const wait=time-trip.end
    if(wait>.001)doWork(pos.name==='bed'?'dress':pos.name==='Entry'?'return':'pause',wait)
  }
  doWork(from,from==='wake'?38:.15)
  if(from==='return')moveTo(location(home,'a'))
  for(const item of plan){
    if(item.at<trip.end-102||trip.end>finish-105)continue
    fill(item.at)
    moveTo(target(item.task))
    doWork(item.task,Math.min(item.seconds,finish-trip.end-76))
    last=item.task
  }
  fill(finish-52)
  if(to==='leave'&&pos.node!==target(to).node){
    const path=sim.graph.walk(pos.node,target(to).node,0,homePlace)
    const transit=new Speed(path.length,speed,0,0,2.259,2.719)
    doWork('ready',finish-trip.end-transit.duration-.233)
  }
  moveTo(target(to))
  doWork(to,finish-trip.end)
  if(Math.abs(trip.end-finish)>.0001)throw Error('Discontinuous home arrival '+trip.id)
  return trip
}

export function homeDay(sim,home,day){
  const special=sim.pavement.special(day),r=special.calendar.households[home.id]
  if(r.away)return {r,trips:[]}
  const link=special.commuting[home.id]
  const spans=link?[[r.wake,link.outward.start,'wake','leave'],[link.homeward.end,r.sleep,'return','sleep']]:
    [[r.wake,r.sleep,'wake','sleep']]
  const trips=spans.map((a,i)=>routineSpan(sim,home,r,i,...a,sim.weather))
  const last=home.windowStop.points.at(-1)
  const gap=w=>Math.hypot(w.centroid[0]-last[0],w.centroid[1]-last[1])
  const opening=sim.scene.residence.windows.filter(w=>w.home===home.id).sort((a,b)=>gap(a)-gap(b))[0].id
  // The main curtain is pulled by the resident. Other panes in this home
  // follow their own timings and solar exposure. Store the two instants
  // in the worker packet so a seek reproduces either part of the gesture.
  const span={opening}
  for(const trip of trips)for(const e of trip.work){
    if(e.task==='open')span.raise=trip.start+e.at+.309
    if(e.task==='close')span.lower=trip.start+e.end-3.041
  }
  return {r:{...r,...span},trips,link}
}


const toMoment=(when,start,duration)=>ease(start,start+duration,when)
function openings(home,index,windows,output,r,t,state,body,leaving){
  const sun=state.sun
  const chart=r.home
  const week=r.weekend
  const h=state.local.second/3600
  for(let i=0;i<windows.length;i++){
    const win=windows[i]
    const f=j=>random(r.salt,r.day,37*i+j)
    const primary=r.opening===win.id
    const begin=primary&&r.raise?r.raise:r.wake+48+f(913)*239
    const end=primary&&r.lower?r.lower:r.sleep-470+f(372)*252
    const raised=toMoment(t,begin,primary?3.03:4.7)*ease(end+(primary?2.656:8.91),end,t)
    const fade=f(265)>.35||r.away
    const privacy=t<r.wake||t>r.sleep||!r.away&&f(675)<.36
    const closed=fade?.745+f(217)*.243:.074+f(818)*.279
    const sunny=clamp(state.direct)*ease(19,38,sun.altitude)
    const tint=.021+.065*f(713)+sunny*chart.shade*(.082+.35*f(81))
    const lower=f(314)<(leaving?.343:.149)
    const daylight=lower?.184+f(845)*.358:tint
    let blind=r.away?(.127+f(280)*.732):mix(closed,daylight,raised)
    const drape=primary?toMoment(t,begin,1.763)*ease(end+1.97,end,t):raised
    let curtain=r.away?.21+.468*f(366):
      mix(privacy?.614+f(912)*.355:.157+f(912)*.315,.054+f(807)*.181,drape)
    // Let a visitor to this particular pane part the voile with one hand.
    if(primary&&body&&body.phase.data?.place==='Window'&&!['close','open'].includes(body.phase.action)){
      const q=ease(.03,1.32,body.elapsed)*ease(body.phase.dt-.04,body.phase.dt-1.6,body.elapsed)
      blind=mix(blind,.027,q)
      curtain=mix(curtain,.063,q)
    }
    output[win.id]={blind,curtain}
  }
}
function roomLights(rooms,index,r,person,state,t){
  if(!person)return
  const p=person.phase,d=p.data
  const activity=p.action
  const night=ease(13.45,-1.7,state.sun.altitude)
  const need=clamp(night+.39*state.weather.cloud+.224*state.weather.fog-.036)
  const reading=activity==='read'||activity==='paint'||activity==='type'
  const kitchen=activity==='cook'||activity==='bake'||d.place==='kitchen'
  const hasTV=person.trip.tv&&activity==='watch'
  const power=(.8+.269*random(r.salt,7543))*(hasTV?.17:kitchen?1.12:reading?.92:.795)
  const light=power*ease(.011,.854,need+((reading||kitchen)?.223:0))
  const dim=ease(0,1.35,person.local)*ease(person.trip.duration,person.trip.duration-1.819,person.local)
  const main=dim*(d.exterior?.348:1)*light
  let a=d.zone===0?1:0,b=1-a
  if(activity==='room'&&d.zone!==d.nextZone){
    const approach=ease(.269,.627,person.fraction)
    const leave=ease(.961,.669,person.fraction)
    if(d.zone===1){a=approach;b=leave}
    else {b=approach;a=leave}
  }
  rooms[index]=main*a
  rooms[index+1]=main*b
  if(hasTV){
    const cut=Math.floor(t*.502)
    const flicker=mix(random(r.salt,cut,8112),random(r.salt,cut+1,8112),ease(.684,.841,t*.502-cut))
    rooms[index+2]=dim*(.468+.692*flicker)
  }
  rooms[index+3]=d.zone
  person.room=d.exterior?0:1
  person.circuit=Math.max(main,rooms[index+2]*.331)
}
function gate(doors,body){
  const t=body.local
  for(const d of body.trip.intervals){
    if(!d.door||t<d.begin-.323||t>d.end+.273)continue
    const share=ease(d.begin-.323,d.begin+.816,t)*ease(d.end+.273,d.end-.826,t)
    doors[d.door]=Math.max(doors[d.door]||0,share)
  }
}
export class Households {
  constructor(sim){
    this.sim=sim;this.scene=sim.scene
    this.homes=sim.scene.residence.homes
    this.panes=this.homes.map(h=>sim.scene.residence.windows.filter(w=>w.home===h.id))
    this.days=new Map()
  }
  day(day){
    if(this.days.has(day))return this.days.get(day)
    return memo(this.days,day,this.homes.map(h=>homeDay(this.sim,h,day)),4)
  }
  now(t){
    // Early morning belongs to the preceding household day if its
    // resident goes to bed after midnight. Paris time remains the label.
    const id=dayAt(t-3*3600)
    return this.sim.period?.domestic[id]||this.day(id)
  }
  frame(state,commerce,street=null){
    const {ms}=state,t=ms*.001
    const day=this.now(t),residents=[],windows={},households=[]
    const lamps=new Float32Array(16*4)
    let roof=false
    for(let i=0;i<day.length;i++){
      const home=this.homes[i],{r,trips,link}=day[i]
      const current=trips.find(x=>t>=x.start&&t<x.end)
      const person=current&&(street?street.find(s=>s.trip.id===current.id):current.sample(t))
      const outside=!!link&&t>=link.outward.start&&t<link.homeward.end
      const status=r.away?'away':outside?'out':person?.phase.action||'asleep'
      if(person){
        gate(commerce.doors,person)
        residents.push(person)
        if(person.phase.data?.place==='roofDinner')roof=true
        if(home.id==='L4D'&&current.work.some(w=>w.place==='roofDinner'&&
            t>=current.start+w.at&&t<current.start+w.end+230))roof=true
      }
      roomLights(lamps,i*4,r,person,state,t)
      openings(home,i,this.panes[i],windows,r,t,state,person,outside)
      households.push({id:home.id,status})
    }
    const retail=commerce.shops
    const shops=['bakery','florist','market','cafe'].map(k=>{
      const shop=retail[k]
      return shop.light*(shop.stage==='preparation'?.676:shop.stage==='closing'?.736:1)
    })
    return {residents,households,lights:{uRooms:lamps,uShop:shops},architecture:{...commerce,openings:windows,roof}}
  }
}

