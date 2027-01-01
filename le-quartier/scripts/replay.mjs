// Recompute sample tracks and all scheduled events for the published
// bookmarks, including the actual turn, hold and release times.
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import {Simulation,STEP} from '../../docs/le-quartier/app/simulation.js'
import {takes,bookmark} from '../../docs/le-quartier/app/takes.js'
import {PRESETS} from '../../docs/le-quartier/app/weather.js'
import {View} from '../../docs/le-quartier/app/view.js'
import {paris} from '../../docs/le-quartier/app/time.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as check} from 'node:assert'

const notes={
 relief:'Louise arrives for the afternoon shift at the bakery. Antoine steps outside',
 exchange:'Malik walks to the stock bench. Samira leaves the florist after they meet',
 reference:'The corner at 12.42, with the cyclist and shopper in the street',
 crossing:'Three people cross while the cyclist, saloon and following car stop',
 queue:'A customer takes a bag through the bakery doors. The next visitor enters',
 turns:'A compact car and a saloon make opposite turns from the side street',
 rain:'A car gives way at the side street. Two drivers stop at the main crossing',
 shower:'Beneath the umbrellas, drivers wait for people crossing in both directions',
 parking:'A compact car reverses into the upper bay and the driver gets out',
 merge:'The customer returns, pulls out, gives way and turns west',
 loading:'A van reverses into the delivery bay. The driver opens the shutter and lifts a box',
 parcel:'The same delivery reaches the florist and changes hands',
 dawn:'The baker receives an early delivery across the glass pastry case',
 family:'An adult and child walk the two crossings in succession',
 pram:'A pushchair rolls across the avenue',
 spaniel:'A walker and a small dog cross the avenue',
 scooter:'A scooter travels west on the avenue',
 opening:'A resident opens the curtain above the bakery',
 shutters:'The second floor wakes up on Saturday',
 watering:'The roof planting is watered before dinner',
 table:'The rooftop table is set on Saturday',
 dinner:'An evening meal on Sunday above the avenue',
 reading:'An early reader sits near the first-floor windows',
 closing:'The evening curtain closes in the first-floor corner home',
 cafe:'The waiter comes to the table at lunch',
 coffee:'A table is prepared for the first guests of the weekend',
 clear:'The waiter clears the terrace after the café closes',
 flowers:'The florist guides a trolley of flowers over the threshold',
 mist:'Watering the pavement display',
 fruit:'The greengrocer brings out a cart of produce',
 market:'The first cart goes back inside at closing',
 florist:'The florist brings the flowers inside',
 baking:'The first light in the bakery and early kitchen work',
 bakery:'The last bakery shift finishes and the staff member leaves',
 evening:'The apartments at blue hour on Saturday',
 quiet:'A quiet street before dawn on Sunday'
}
const log={}
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const settings={seed:calendar.seed,physicsMilliseconds:STEP,sceneSHA:hash(scene),calendarSHA:hash(calendar),
  sampleMilliseconds:500,location:scene.location,timezone:calendar.zone}
const lifeIndex=Object.keys(takes).indexOf('opening')
const batches=['04-street','05-life']
const sims={}
function inspector(view,q){
  const [x,y]=view.screen([q.x,q.y,q.z+.87])
  return x>=-114&&x<=1394&&y>=-113&&y<=833
}
const round=t=>Math.round(t*1000)/1000
const iso=ms=>new Date(ms).toISOString()
const signature=(t,q)=>[t.id,t.asset,q.phase.action,q.edge.id,round(q.x),round(q.y),round(q.z),round(q.speed),round(q.yaw)]
const found=(track,sec,kind)=>track.events.find(e=>e.kind===kind&&e.utc===iso(Math.round(sec*1000)))
function replay(index){
  const cue=bookmark(index),{ms,mode,duration,focus}=cue
  const stop=ms+1000*duration
  const sim=sims[mode]??=new Simulation(scene,calendar,{weather:()=>PRESETS[mode]})
  const view=new View(scene.camera)
  if(focus)view.centre(...focus)
  const actors={},proof=[]
  const group={}
  for(let t=ms;t<=stop;t+=settings.sampleMilliseconds){
    const summary=[]
    for(const q of sim.frame(t)){
      const a=q.trip
      if(!inspector(view,q))continue
      const hit=actors[a.id]??={asset:a.asset,role:a.role,seed:a.seed,extra:a.extra,
         wear:a.rainGear?'umbrella':undefined,first:iso(t),last:iso(t),events:[],tasks:[]}
      hit.last=iso(t)
      for(const e of a.events){
        const sec=a.start+e.at
        if(1000*sec<ms||1000*sec>stop||found(hit,sec,e.kind))continue
        const utc=iso(Math.round(sec*1000))
        const action={kind:e.kind,utc,zone:e.zone,direction:e.direction,door:e.door,shop:e.shop,slot:e.slot,
           task:e.task,cause:e.cause,release:e.release?iso((a.start+e.release)*1000):undefined}
        hit.events.push(action)
      }
      const task=q.phase.action
      if(hit.tasks.at(-1)!==task)hit.tasks.push(task)
      summary.push(signature(a,q))
    }
    proof.push(summary)
  }
  for(const a of Object.values(actors)){
    for(const e of a.events)group[e.kind]=(group[e.kind]||0)+1
  }
  const stamps=paris(ms)
  log[index]={...cue,paris:stamps.date+' '+stamps.time,view:view.uv,
    url:'?review&take='+index,title:notes[index],fingerprint:hash(proof),group,actors}
  console.log(index,mode,cue.utc,Object.keys(actors).length,Object.entries(group).map(([k,v])=>k+v).join(' '),Object.keys(actors).filter(id=>actors[id].extra).join(','))
}
for(const k of Object.keys(takes))replay(k)
const checkTask=(k,m)=>check(Object.values(log[k].actors).some(m),k)
checkTask('crossing',a=>a.asset==='cycle'&&a.events.some(e=>e.kind==='yield'))
checkTask('parking',a=>a.events.some(e=>e.kind==='reverse'))
checkTask('merge',a=>a.events.some(e=>e.kind==='depart'))
checkTask('loading',a=>a.events.some(e=>e.kind==='unload'))
checkTask('parcel',a=>a.events.some(e=>e.kind==='handover'))
for(const d of ['east','west'])checkTask('turns',a=>a.events.some(e=>e.direction===d))
checkTask('queue',a=>a.tasks.includes('queue'))
checkTask('family',a=>a.extra==='child')
checkTask('pram',a=>a.extra==='stroller')
checkTask('spaniel',a=>a.extra==='dog')
checkTask('scooter',a=>a.asset==='scooter')
check(log.rain.group.yield>=2)
check(log.shower.group.yield>=2)
check(Object.values(log.shower.actors).filter(q=>q.wear).length>=5)
for(const name of ['relief','exchange']){
  checkTask(name,a=>a.events.some(e=>e.kind==='relief'))
  checkTask(name,a=>a.events.some(e=>e.kind==='endDuty'))
}
for(const [k,action] of Object.entries({flowers:'push',market:'pull',fruit:'push',florist:'pull',coffee:'set',
  mist:'water',cafe:'serve',clear:'clear',table:'setTable',dinner:'roofDinner',watering:'roofWater',
  opening:'open',shutters:'open',closing:'close',reading:'read'}))checkTask(k,a=>a.tasks.includes(action))
for(let i=0;i<2;i++){
  const group=Object.entries(log).filter(([k,v],j)=>i?j>=lifeIndex:j<lifeIndex)
  const root='review/'+batches[i]
  mkdirSync(root,{recursive:true})
  const target=process.env.REPLAY_DIR||root
  mkdirSync(target,{recursive:true})
  writeFileSync(target+'/replays'+(process.env.REPLAY_DIR?i:'')+'.json',JSON.stringify({...settings,takes:Object.fromEntries(group)},null,1)+'\n')
}

