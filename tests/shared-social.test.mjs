import test from 'node:test'
import assert from 'node:assert/strict'
import {pieton,avancerPietons} from '../docs/odilon-trottoir.js'
import {quartier} from '../docs/odilon-quartier.js'
import {traveller} from '../docs/odilon-passants.js'
import {materials} from '../docs/odilon-vehicules.js'
import {Simulation} from '../docs/le-quartier/app/simulation.js'
import {Ensemble} from '../docs/le-quartier/app/ensemble.js'
import {activity,dialogue} from '../docs/le-quartier/app/acting.js'
import {conflict} from '../docs/le-quartier/app/contacts.js'
import {localOffset,formation} from '../docs/le-quartier/app/formation.js'
import {point} from '../docs/le-quartier/app/pose.js'
import {MATCH} from '../docs/le-quartier/app/time.js'
import {BLOCK} from '../docs/le-quartier/app/walking.js'
import scene from '../docs/le-quartier/assets/scene.json' with {type:'json'}
import catalog from '../docs/le-quartier/assets/actors.json' with {type:'json'}
import calendar from '../docs/le-quartier/assets/calendar.json' with {type:'json'}

test('Rue Laffitte shifts weight at the light, then checks the road without a false blockage',()=>{
  const p=pieton({id:1,x:359})
  const gestures=new Set(),balance=[]
  for(let t=30;t<72;t+=.125){
    avancerPietons([p],t,.125)
    if(p.expression>.4)gestures.add(p.gesture)
    balance.push(p.balance)
    assert.equal(p.x,359)
    assert.equal(p.blocked,0)
  }
  assert.ok(Math.max(...balance)>.45&&Math.min(...balance)<-.45)
  assert.ok(gestures.has('watch')&&gestures.has('look'))
  for(let t=72;t<76;t+=.125)avancerPietons([p],t,.125)
  assert.ok(p.x>360&&!p.feu&&p.immobile==null)

  const q=pieton({id:4,x:350.82,kind:'cross'})
  for(let t=0;t<4;t+=.125)avancerPietons([q],t,.125)
  assert.ok(q.state==='intent'&&Math.abs(q.balance)>.1)
  const looks=[]
  q.state='cross'
  for(let t=4;t<11;t+=.125){
    avancerPietons([q],t,.125)
    if(q.state==='cross')looks.push(q.headTurn)
  }
  assert.ok(Math.min(...looks)<-.6&&Math.max(...looks)>.4&&!q.across)
})

test('The Laffitte phone stays in hand and the eyes follow it up and down between stops',()=>{
  const p={at:0,id:13,x:306,kind:'phone',goalX:338}
  const street=quartier(15,(_,minute)=>minute===0?[p]:[])
  const heights=[]
  for(let t=.5;t<18;t+=.25){
    const [a]=street(t,{rain:0}).actors
    assert.ok(a.readPhone>=0&&a.readPhone<=1)
    assert.ok(Math.abs(a.gaze-.353*a.readPhone)<1e-6)
    const {faces,vertices}=traveller(a)
    const i=faces.findIndex((v,j)=>j%4===3&&v===materials.screen)
    assert.ok(i>=3)
    heights.push(vertices[3*faces[i-3]+2])
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)>.25)
})

test('Le Quartier reserves both companions and takes turns only while together',()=>{
  const sim=new Simulation(scene,calendar)
  const trips=sim.pavement.blocks(Math.floor(MATCH/(BLOCK*1000)))
  for(const role of ['walker','guest']){
    const a=trips.find(t=>t.role===role&&t.voice===0)
    assert.ok(a,role)
    const b=trips.find(t=>t.id===a.partner)
    assert.equal(b.partner,a.id)
    assert.notEqual(a.asset,b.asset)
    assert.equal(conflict(a,b),null)
    const voices=new Set()
    let mutual=0,quiet=0
    for(let t=Math.max(a.start,b.start);t<Math.min(a.end,b.end);t+=.125){
      const p=a.sample(t),q=b.sample(t)
      const x=dialogue(p,[p,q]),y=dialogue(q,[p,q])
      assert.equal(dialogue(p,[p]),undefined)
      assert.deepEqual(dialogue(p,[q,p]),x)
      if(p.edge.r.kind==='crossing'||q.edge.r.kind==='crossing')assert.ok(!x&&!y)
      assert.ok(!(x?.gesture==='talk'&&y?.gesture==='talk'))
      if(x?.gesture==='talk')voices.add(a.id)
      if(y?.gesture==='talk')voices.add(b.id)
      if(x?.look*y?.look<0)mutual++
      if(!x&&!y)quiet++
    }
    assert.equal(voices.size,2)
    if(role==='walker')assert.ok(mutual>3&&quiet>10)
  }
})

test('School walks on Laffitte use the same hand target and return eye contact',()=>{
  const adult={at:0,id:11,x:337,dir:-1,side:-1,group:21,figure:'family',profile:{height:1.75}}
  const child={...adult,id:12,x:338.34,index:1,profile:{height:1.21,width:.29,stride:.92}}
  const street=quartier(11,(_,m)=>m===0?[adult,child]:[])
  const grip=a=>{
    const {main,cible}=a.liaison,k=a.height/1.76
    const x=k*cible[0]+main*.021,y=k*cible[1],s=Math.sin(a.angle),c=Math.cos(a.angle)
    return [a.u+x*c+y*s,a.v-x*s+y*c,a.z+k*cible[2]]
  }
  const [a,b]=street(8,{rain:0}).actors
  assert.equal(a.liaison.k,1)
  assert.equal(b.liaison.main,-a.liaison.main)
  assert.ok(a.gaze>.35&&b.gaze<-.35)
  const target=grip(a)
  assert.ok(grip(b).every((v,i)=>Math.abs(v-target[i])<1e-6))
  for(const actor of [a,b])assert.ok(traveller(actor,undefined,true).vertices.every(Number.isFinite))
  assert.ok(street(8,{rain:1}).actors.every(p=>!p.liaison))
})

test('The child and adult keep palm contact through kerbs, turns and crossings in Le Quartier',()=>{
  const sim=new Simulation(scene,calendar)
  const rigs=new Ensemble(scene,catalog.meshes).rigs
  const at=Date.parse('2026-06-21T10:08:58Z')/1000
  const trip=sim.pavement.during(at,at+1).find(t=>t.extra==='child')
  assert.ok(trip)
  for(const rain of [0,1])for(let u=0;u<trip.duration;u+=.25){
    // Even a trip marked for commuter rain gear needs the free inner arm.
    const q={...trip.local(u),trip:{...trip,rainGear:!!rain}}
    const [a,b]=formation.child.map(([x,y],i)=>{
      const p=localOffset(q,x,y)
      const pose=activity(rigs,scene,q,{commerce:{shops:{}}},{weather:{rain}},
        i?{p,child:true,body:trip.child}:{p})
      assert.ok(!pose.extra.some(item=>item.key==='canopy'))
      const hand=pose.hands[i?1:-1]
      assert.equal(hand.excess,0)
      return point(pose.frame,hand.centre)
    })
    assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.045)
  }
})
