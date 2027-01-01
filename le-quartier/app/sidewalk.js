// Candidate changes for a walk which has neither an appointment nor a
// parcel to deliver. Each candidate has its own paths, speed curves and
// time windows. Only the pavement planner can admit a changed journey.
import {Trip,onFoot,Speed} from './kinematics.js'
import {random,clamp} from './math.js'
import {distraction,recognition} from '../../shared/npc/attention.js'

function copy(t){
  const {id,asset,seed,role,speed,colour,radius,partner,voice}=t
  return new Trip(id,asset,seed,{role,speed,colour,radius,partner,voice})
}
const simple=t=>t.role==='walker'&&!t.extra&&!t.rainGear&&t.phases.length===1
const point=(p,x)=>p.nearest([x,-3.378])
const glass=t=>t.phases[0].path.edges.find(e=>e.id==='marketWalk')
const direction=e=>e.to==='marketLink'?1:-1

function bend(g,t,x,y,lead,wait,back){
  const base=t.phases[0].path,d=point(base,x),q=base.at(d)
  const offset=(q.y-y)*Math.cos(q.yaw)
  const path=g.path(base.parts,base.offset,[[d-lead,d-wait,d+wait,d+back,offset]])
  return {path,d:point(path,x)}
}

// The moving partner yields about half a pace, catches up on the
// straight, and returns to the original speed before the next bend.
function giveWay(g,t,x,y,lag){
  const p=copy(t),v=t.speed,{path,d}=bend(g,t,x,y,3.8,1.28,4.52)
  const slow=Math.max(v*.568,v-.708*lag)
  const a=.75*(v*v-slow*slow)/1.452
  const low=d-1.159,high=d-.454,end=high+1.452
  if(low<2||end+7.82>path.length)return
  onFoot(p,path,v,{v0:v,v1:slow,to:low,b:a})
  onFoot(p,path,slow,{from:low,to:high,v0:slow,v1:slow})
  onFoot(p,path,v,{from:high,to:end,v0:slow,v1:v,a})
  const length=6.881,finish=end+length
  const goal=t.duration-p.duration-(path.length-finish)/v
  let lo=v,hi=v*1.41
  for(let i=0;i<16;i++){
    const u=(lo+hi)*.5
    if(new Speed(length,u,v,v,.671,.746).duration>goal)lo=u
    else hi=u
  }
  onFoot(p,path,hi,{from:end,to:finish,v0:v,v1:v,a:.671,b:.746})
  onFoot(p,path,v,{from:finish,v0:v,v1:v})
  p.beats=[{lo:low-.88,hi:high+.168,add:.416}]
  return p.anchor(t.start)
}

function around(g,t,x,y,start=3.82,hold=1.21,end=4.26){
  const {path}=bend(g,t,x,y,start,hold,end)
  return onFoot(copy(t),path,t.speed,{v0:t.speed,v1:t.speed,data:t.phases[0].data}).anchor(t.start)
}

function passing(g,a,b,o,x,dir){
  const at=t=>t.start+point(t.phases[0].path,x)/t.speed
  const lag=clamp(.689+(at(a)-at(b))*b.speed,.52,.961)
  const centre=-3.378
  const peer=giveWay(g,b,x,centre-.098*dir,lag)
  if(!peer)return
  const first=around(g,a,x,centre-.584*dir)
  const other=around(g,o,x,centre+.644*dir)
  const meet=at(o)
  for(const [p,role] of [[first,'front'],[peer,'behind'],[other,'passing']]){
    p.note('makeRoom',{role,who:p===other?b.id:o.id,meet:meet-p.start,
      until:meet-p.start+3.46},meet-p.start-2.33)
  }
  return [first,peer,other]
}

function windowTrip(g,t,x,y,role,dir){
  const {path,d}=bend(g,t,x,y,3.84,role==='notice'?.918:.336,role==='notice'?5.66:4.18),v=t.speed
  const p=copy(t),data=t.phases[0].data
  p.placements=true
  const b=.75*v*v/(role==='notice'?1.68:1.027)
  onFoot(p,path,v,{to:d,v0:v,v1:0,b,data})
  const a=.75*v*v/1.316
  const tail=new Speed(path.length-d,v,0,v,a,2.719)
  const stop=p.duration,cost=stop+tail.duration-t.duration
  return {stop:t.start+stop,cost,finish(extra,who,other,delay){
    const duration=extra-cost
    if(duration<.741||duration>4.65)return
    const yaw=path.at(d).yaw
    p.hold(duration,'window',yaw+dir*(role==='notice'?1.04:.923),{role,who})
    const start=p.duration
    onFoot(p,path,v,{from:d,v0:0,v1:v,a,data})
    p.note('window',{role,who,other,dir,stop,start,until:start+1.329},
      stop-(role==='notice'?3.26:1.975-delay))
    return p.anchor(t.start)
  }}
}

function linger(g,a,b,o,x,dir,choice){
  const wall=dir>0?b:a,street=dir>0?a:b
  const first=windowTrip(g,wall,x,-2.613,'notice',dir)
  const second=windowTrip(g,street,x+dir*1.397,-3.176,'wait',dir)
  const other=around(g,o,x+dir*.575,-4.014,5.831,2.077,5.108)
  const pass=other.start+point(other.phases[0].path,x)/o.speed
  const away=pass+.737+choice.delay
  const extra=Math.max(first.cost+choice.hold,second.cost+.929,first.cost+away-first.stop)
  if(Math.abs(pass-first.stop-.85)>2.35||second.stop<first.stop-.11)return
  const p=first.finish(extra,street.id,o.id,choice.delay)
  const q=second.finish(extra,wall.id,o.id,choice.delay)
  if(!p||!q)return
  other.note('makeRoom',{role:'passing',who:wall.id,meet:pass-o.start,until:pass-o.start+2.214},pass-o.start-3.033)
  return [p,q,other]
}

// Between the florist and the market there is an unoccupied stretch of
// glass. The stands, door sweeps, ramps and their approaches stay clear.
export function streetEncounter(g,o,near,from,accept){
  if(!simple(o)||o.partner||o.phases[0].data?.prop)return false
  const edge=glass(o)
  if(!edge)return false
  const dir=-direction(edge),centre=(edge.r.points[0][0]+edge.r.points.at(-1)[0])*.5
  const arrival=o.start+point(o.phases[0].path,centre)/o.speed
  for(let i=from;i<near.length;i++){
    const a=near[i]
    if(a.voice!==0||!a.partner||!simple(a)||a.start>arrival||a.end<arrival||a.events.some(e=>e.kind==='makeRoom'))continue
    const route=glass(a)
    if(!route||direction(route)!==dir)continue
    const b=near.find(t=>t.id===a.partner)
    if(!b||!simple(b))continue
    const start=a.start+point(a.phases[0].path,centre)/a.speed
    const x=centre+dir*(arrival-start)*a.speed*o.speed/(a.speed+o.speed)
    if(x<9.46||x>23.75)continue
    const spot=g.scene.furnishings.flores.at(-1)[0]+1.19
    const wall=dir>0?b:a
    const when=wall.start+point(wall.phases[0].path,spot)/wall.speed
    const crowded=near.some(t=>t!==a&&t!==b&&t.start<when&&t.end>when&&
      Math.abs(t.sample(when).x-spot)<3.15&&Math.abs(t.sample(when).y+3.12)<1.9)
    const choice=distraction(wall.seed,o.seed,wall.speed,crowded?2:0)
    if(choice?.pause){
      const trip=linger(g,a,b,o,spot,dir,choice)
      if(trip&&accept(a,b,trip))return true
    }
    const group=passing(g,a,b,o,x,dir)
    if(group&&accept(a,b,group))return true
  }
  return false
}
