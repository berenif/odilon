import test from 'node:test'
import assert from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import catalog from '../../docs/le-quartier/assets/actors.json' with {type:'json'}
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {riderAttention,riding,cycleMotion} from '../../docs/le-quartier/app/rides.js'
import {pedestrian,strideOf} from '../../docs/le-quartier/app/gait.js'
import {activity} from '../../docs/le-quartier/app/acting.js'
import {footfalls} from '../../docs/le-quartier/app/prints.js'
import {point} from '../../docs/le-quartier/app/pose.js'
import {len3,minus} from '../../docs/le-quartier/app/math.js'
import {bookmark} from '../../docs/le-quartier/app/takes.js'
import {footTiming,gaitProfile} from '../../docs/shared/npc/gait.js'
import {sendPlan,receivePlan} from '../../docs/le-quartier/app/exchange.js'
import {BLOCK} from '../../docs/le-quartier/app/walking.js'

const sim=new Simulation(scene,calendar)
const rigs=new Ensemble(scene,catalog.meshes).rigs
const zero=bookmark('crossing').ms
const by=(rows,prefix)=>rows.find(p=>p.trip.id.startsWith(prefix))
const lead='midday/cycle/',second='midday/follower/'
const measure=(t,kind)=>t.events.find(e=>e.kind===kind)

test('Bicycle line of sight changes sides at rest and the hands keep both grips',()=>{
  let found,shoulder,reverse,seen,wait=0
  for(let i=0;i<420;i++){
    const rows=sim.frame(zero+i*50)
    const q=by(rows,lead),other=by(rows,second)
    const {focus,shoulder:turn,reach}=riding(rigs.cycle,rigs.thomas,q,{rows})
    for(const hand of reach){
      assert.ok(hand.excess<.0002)
      assert.ok(len3(minus(hand.centre,hand.contact))<.0002)
    }
    if(focus.id===by(rows,'yvette/').trip.id&&focus.turn>.14)found??=i
    if(turn>.036)shoulder??=i
    if(other&&riderAttention(other,rows).id===q.trip.id)seen??=i
    if(q.speed===0){
      const target=rows.find(p=>p.trip.id===focus.id)
      if(target?.trip.asset==='adrien'&&focus.turn<-.12)reverse??=i
      wait++
    }
  }
  assert.ok(found<shoulder&&shoulder<seen&&seen<reverse&&wait>120)
  const rows=sim.frame(zero+7000)
  const first=by(rows,lead).trip,next=by(rows,second).trip
  const stop=measure(first,'yield'),reply=measure(next,'yield')
  assert.equal(reply.cause,first.id)
  assert.ok(next.start+reply.at>first.start+stop.at+.18)
  const a=by(rows,'yvette/').trip,b=rows.find(p=>p.trip.asset==='adrien'&&measure(p.trip,'cross')?.zone==='avenue').trip
  assert.ok(b.start+measure(b,'cross').until>a.start+measure(a,'cross').until)
  assert.ok(first.start+stop.release>b.start+measure(b,'cross').until)
})

test('Clear gap on 17 June at 10:49 Paris, pedals pause while axles continue',()=>{
  const ms=Date.parse('2026-06-17T08:49:43Z')
  const rows=sim.frame(ms),q=by(rows,'avenue/7423692/19'),t=q.trip
  const e=measure(t,'coast'),p=rows.find(p=>p.trip.id===e.cause)
  assert.equal(t.rider,'marie')
  assert.equal(p.trip.asset,'gabriel')
  assert.ok(t.start+t.intervals.find(i=>i.kind==='avenue').begin>
    p.trip.start+p.trip.events.find(e=>e.kind==='cross'&&e.zone==='avenue').until)
  const x=t.local(e.coast),y=t.local(e.release-.14)
  const motion=p=>cycleMotion(p,rigs.cycle.radius)
  assert.ok(y.roll-x.roll>2.66&&x.speed>1&&y.speed>1)
  assert.ok(Math.abs(motion(x).crank-motion(y).crank)<1e-8)
  for(let s=0;s<t.duration;s+=.053){
    const row=t.local(s)
    assert.ok(row.speed>1.4)
    assert.equal(motion(row).brace,0)
  }
  assert.ok(motion(t.local(e.release+1)).crank>motion(y).crank+.7)
})

test('On the corner a shorter footfall lands at a new angle without lateral slip',()=>{
  const y=by(sim.frame(zero),'yvette/').trip
  const step=measure(y,'judge'),cross=measure(y,'cross')
  assert.ok(step.at<cross.at&&cross.at<step.until)
  const r=rigs[y.asset],style=gaitProfile(y.seed),prev={},steps=[]
  for(let i=-150;i<600;i++){
    const q=by(sim.frame(zero+10*i),'yvette/')
    const {rec,cycle}=pedestrian(r,q)
    for(const side of [-1,1]){
      const key=side>0?'Foot.L':'Foot.R',idx=r.joints.indexOf(key)
      const foot=point(rec.pose[idx],[.043,r.pivots[key][1],.003])
      const timing=footTiming(style,-side,cycle+.5)
      if(timing.phase<.108||timing.phase>.386){prev[side]=null;continue}
      if(prev[side])assert.ok(Math.hypot(...minus(foot,prev[side]).slice(0,2))<.00002)
      else {prev[side]=foot;steps.push(foot)}
    }
  }
  const lengths=steps.slice(1).map((p,i)=>len3(minus(p,steps[i])))
  assert.ok(Math.min(...lengths)<.43*strideOf(r)&&lengths.at(-1)>.46*strideOf(r))
  assert.ok(Math.max(...steps.map(p=>p[0]))>steps.at(-1)[0]+.1)
  const z=y.intervals.find(e=>e.kind==='avenue')
  assert.equal(y.intervals.filter(e=>e.kind==='avenue').length,1)
  assert.equal(cross.until,z.end)
  assert.equal(cross.at,z.begin)
})

test('Seeking, reloading and a worker round trip keep the same contact and focus',()=>{
  const k=Math.floor(zero/(BLOCK*1000))
  const fresh=new Simulation(scene,calendar)
  receivePlan(fresh,structuredClone(sendPlan(sim.plan(k))))
  function take(world,ms){
    const rows=world.frame(ms),q=by(rows,lead),y=by(rows,'yvette/')
    const {id,turn}=riderAttention(q,rows)
    const {crank,brace}=cycleMotion(q,rigs.cycle.radius)
    return [id,turn,crank,brace,q.roll,q.speed,y.x,y.y,pedestrian(rigs.yvette,y).contacts]
  }
  const times=[0,1350,2210,7000,7325,12000,14420,15835,18400]
  const results=times.map(s=>take(sim,zero+s))
  for(const fps of [13,24,60]){
    for(let i=times.length-1;i>=0;i--){
      for(let j=7;j>0;j--)fresh.frame(zero+times[i]-Math.round(1000*j/fps))
      assert.deepEqual(take(fresh,zero+times[i]),results[i])
    }
  }
})

const vitrine=Date.parse('2026-06-18T19:02:56Z')
const pairAt=Date.parse('2026-06-17T13:53:47Z')
function sidewalk(ms){
  const rows=sim.frame(ms)
  const focus=rows.find(p=>p.trip.events.some(e=>
    e.kind==='window'&&e.role==='notice'||e.kind==='makeRoom'&&e.role==='behind'))
  const t=focus.trip
  const e=measure(t,'window')||measure(t,'makeRoom')
  return [t,rows.find(r=>r.trip.id===t.partner).trip,rows.find(r=>r.trip.id===(e.other||e.who)).trip]
}

test('A pause along the florist keeps all three destinations and clears the oncoming route',()=>{
  const [a,b,c]=sidewalk(vitrine+7000)
  const e=measure(a,'window'),wait=measure(b,'window')
  assert.ok(b.start+wait.stop>a.start+e.stop+.15)
  assert.ok(b.start+wait.start>a.start+e.start+.3)
  assert.ok(e.start-e.stop>1&&wait.start-wait.stop>1)
  assert.equal(measure(c,'makeRoom').role,'passing')
  for(const t of [a,b,c]){
    const ph=t.phases.at(-1),last=t.local(t.duration)
    assert.equal(ph.path.end,t===c?'westF':'eastF')
    assert.ok(Math.abs(last.x-(t===c?-51:51))<.001)
    assert.equal(t.phases.filter(p=>!p.travel).length,t===c?0:1)
    for(const cross of t.events.filter(e=>e.kind==='cross')){
      const step=t.local((cross.at+cross.until)/2)
      assert.ok(step.speed>1&&step.edge.r.kind==='crossing')
    }
  }
  for(let i=0;i<1800;i++){
    const [u,v,w]=[a,b,c].map(t=>t.sample(vitrine*.001+i*.01))
    for(const [p,q] of [[u,w],[v,w],[u,v]]){
      assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>p.trip.radius+q.trip.radius)
    }
    if(i>780&&i<920){
      assert.ok(!u.speed&&!v.speed&&w.speed>1)
      assert.ok(v.x>u.x+1)
    }
  }
})

test('The stopping pair pivots before pushing off and leaves the far crossing alone',()=>{
  const friends=sidewalk(vitrine+7000)
  for(const t of friends.slice(0,2)){
    const {stop,start}=measure(t,'window')
    const mark=u=>footfalls(t.local(u),.5*strideOf(rigs[t.asset]),gaitProfile(t.seed))
    if(t===friends[0]){
      const {f,other}=mark(stop-2.14),step=.5*strideOf(rigs[t.asset])
      assert.ok(f.d-other.d<.91*step&&f.d-other.d>.7*step)
      assert.ok(f.turn>0&&f.landed<stop-1.6)
    }
    const turn=mark(stop-.02)
    assert.ok(turn.f.previousTurn*(turn.other.turn||turn.f.turn)>0)
    const {f}=mark(start+.01)
    assert.ok(f.up>.15&&f.up<.51&&f.landed<1)
    assert.ok(t.local(start+f.up).speed<t.local(start+f.landed).speed)
  }
  // Opposite pavement, coordinates from the uninterrupted walk.
  const at=s=>by(sim.frame(vitrine+s*1000),'walk/7424205/pass61')
  assert.ok(Math.abs(at(7).x-8.244)<.002&&Math.abs(at(16).y+10.975)<.002)
  assert.equal(at(7).speed,at(16).speed)
})

test('Paired walkers regroup without jumping a hand when speech is interrupted or resumed',()=>{
  for(const ms of [pairAt,vitrine]){
    const [a,b]=sidewalk(ms+7000)
    const previous={}
    for(let i=0;i<1600;i++){
      const rows=sim.frame(ms+10*i),world={all:rows,commerce:{shops:{}}}
      for(const q of rows.filter(p=>p.trip.id===a.id||p.trip.id===b.id)){
        const act=activity(rigs,scene,q,world,{})
        for(const [side,v] of Object.entries(act.hands)){
          const key=q.trip.id+side,p=point(act.frame,v.centre)
          if(previous[key])assert.ok(len3(minus(p,previous[key]))<.064,key+' at '+i/100)
          previous[key]=p
        }
      }
    }
    assert.ok(Object.keys(previous).length===4)
    const end=ms*.001+15.99
    assert.ok(Math.abs(a.sample(end).x-b.sample(end).x)<.362)
  }
})

test('A seek or worker reload preserves the reserved paths and the first steps away from the glass',()=>{
  for(const ms of [vitrine,pairAt]){
    const fresh=new Simulation(scene,calendar)
    const k=Math.floor(ms/(BLOCK*1000))
    receivePlan(fresh,structuredClone(sendPlan(sim.plan(k))))
    const subjects=sidewalk(ms+7000)
    const at=(world,dt)=>{
      const rows=world.frame(ms+dt)
      return subjects.map(t=>{
        const q=rows.find(r=>r.trip.id===t.id)
        return [q.x,q.y,q.yaw,q.speed,activity(rigs,scene,q,{all:rows,commerce:{shops:{}}},{}).contacts]
      })
    }
    for(const fps of [13,24,60])for(const dt of [12250,6500,9130,10980,4750]){
      fresh.frame(ms+dt-Math.round(1000/fps))
      assert.deepEqual(at(fresh,dt),at(sim,dt))
    }
  }
})
