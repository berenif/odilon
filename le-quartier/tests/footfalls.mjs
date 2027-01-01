import fs from 'node:fs'
import assert from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import catalog from '../../docs/le-quartier/assets/actors.json' with {type:'json'}
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {MATCH} from '../../docs/le-quartier/app/time.js'
import {Weather} from '../../docs/le-quartier/app/weather.js'
import {strideOf,pedestrian} from '../../docs/le-quartier/app/gait.js'
import {legLength} from '../../docs/le-quartier/app/skeleton.js'
import {riding} from '../../docs/le-quartier/app/rides.js'
import {len3,minus,random,mod} from '../../docs/le-quartier/app/math.js'
import {point} from '../../docs/le-quartier/app/pose.js'
const arg=k=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=')[1]
const fps=+(arg('fps')||48)
const weather=new Weather({mode:'clear'})
const sim=new Simulation(scene,calendar,{weather:t=>weather.departures(t)})
if(arg('fitting')){
  const trial=JSON.parse(fs.readFileSync(arg('fitting')))
  for(const item of trial.meshes){
    const index=catalog.meshes.findIndex(k=>k.key===item.key)
    assert(index>=0)
    catalog.meshes[index]=item
  }
}
const ens=new Ensemble(scene,catalog.meshes),r=ens.rigs
const data={seed:calendar.seed,day:MATCH,fps,walks:[],pedalling:[],samples:0}
const frames=[]
data.brace={samples:0,maxShadowOffsetM:0,maxGroundDriftM:0}
let anchor
for(const rig of Object.values(r)){
 if(!rig.sole||rig.key.includes('~'))continue
 let error=0,steps=0,reach=0
 const stride=strideOf(rig)
 for(const speed of [.552,1.112,1.536]){
   for(const s of [-1,1]){
     let start=null
     for(let i=0;i<32;i++){
       const cycle=(s<0?.5:0)+.105+i*.008
       const x=cycle*stride
       const q={x,y:0,z:0,yaw:0,distance:x,local:x/speed,speed,trip:{seed:39148},phase:{action:'walk'}}
       const {rec,knees}=pedestrian(rig,q,{cycle})
       const name=s>0?'Foot.L':'Foot.R',index=rig.joints.indexOf(name)
       const contact=point(rec.pose[index],[.043,rig.pivots[name][1],.003])
       for(const joint of knees)reach=Math.max(reach,len3(minus(joint.hip,joint.ankle))-legLength(rig))
       if(!start)start=contact
       error=Math.max(error,len3(minus(start,contact)))
       steps++
     }
   }
 }
 data.walks.push({asset:rig.key,steps,stride,slipM:error,overextension:reach})
}
for(const key of ['thomas','marie','marcel']){
 const body=r[key],machine=r[key==='marcel'?'scooter':'cycle']
 let radial=0,palm=0,leg=0,arm=0,pedal=0,n=0
 for(let v=0;v<=15;v++)for(let j=0;j<90;j++){
   const speed=v*.25,distance=j/90*machine.radius*4*Math.PI
   const q={x:distance,y:0,z:0,distance,roll:distance,speed,trip:{seed:124,events:[]},phase:{action:'drive'},yaw:0,local:j*.0317}
   const d=riding(machine,body,q)
   for(const a of d.reach){
     palm=Math.max(palm,len3(minus(a.centre,a.contact)))
     arm=Math.max(arm,a.excess)
   }
   for(const k of d.knees)leg=Math.max(leg,len3(minus(k.hip,k.ankle))-legLength(body))
   for(const side of ['.L','.R'])if(key!=='marcel'){
     const bind=machine.pivots['Pedal'+side]
     const centre=point(d.machine.pose[machine.joints.indexOf('Pedal'+side)],bind)
     const crank=point(d.machine.pose[machine.joints.indexOf('Crank')],bind)
     radial=Math.max(radial,len3(minus(crank,centre)))
     if(v>=6){
       const sole=body.pivots['Foot'+side],foot=point(d.person.pose[body.joints.indexOf('Foot'+side)],[sole[0]+.108,sole[1],0])
       const pad=point(d.machine.pose[machine.joints.indexOf('Pedal'+side)],[bind[0],bind[1]+(side==='.L'?.014:-.014),bind[2]+.01068])
       pedal=Math.max(pedal,len3(minus(pad,foot)))
     }
   }
   n++
 }
 data.pedalling.push({key,n,radial,palm,leg,arm,pedal})
}
for(let i=-6*fps;i<=20*fps;i++){
  const t=i/fps,ms=MATCH+t*1000
  const rows=sim.frame(ms)
  const y=rows.find(p=>p.trip.id.startsWith('yvette/'))
  const c=rows.find(p=>p.trip.id.startsWith('midday/cycle'))
  assert(y&&c)
  const {records,contacts}=ens.frame({lamp:0,weather:{rain:0}},{all:[y,c],commerce:sim.commerce(ms,rows)})
  if(c.speed<.0001){
    const rider=records.find(p=>p.key==='thomas')
    const body=r.thomas,S=body.pivots['Foot.L']
    const foot=point(rider.pose[body.joints.indexOf('Foot.L')],[S[0]+.108,S[1],0])
    anchor??=foot
    const shadow=Math.min(...contacts.filter(([p,yaw,x,y,d])=>d>.5).map(([v])=>Math.hypot(foot[0]-v[0],foot[1]-v[1])))
    data.brace.maxGroundDriftM=Math.max(data.brace.maxGroundDriftM,len3(minus(foot,anchor)))
    data.brace.maxShadowOffsetM=Math.max(data.brace.maxShadowOffsetM,shadow)
    data.brace.samples++
  }else anchor=null
  const person=records.find(p=>p.key==='yvette')
  const cycle=mod(y.distance/strideOf(r.yvette)+random(y.trip.seed,23,4),1)
  frames.push({t,cycle,p:person.pose})
  data.samples++
}
console.log('Planted toe',data.brace)
assert(data.brace.samples>=fps&&data.brace.maxGroundDriftM<.0001&&data.brace.maxShadowOffsetM<.032)
if(arg('out'))fs.writeFileSync(arg('out'),JSON.stringify(data,null,2)+'\n')
if(arg('packets'))fs.writeFileSync(arg('packets'),JSON.stringify(frames))
console.log('Walkers',data.walks.length,'stance drift mm',Math.max(...data.walks.map(q=>q.slipM))*1000,'extension mm',Math.max(...data.walks.map(q=>q.overextension))*1000)
console.log(JSON.stringify(data.pedalling))
for(const row of data.walks)assert(row.slipM<.000002&&row.overextension<.00002,row.asset+' walk')
for(const d of data.pedalling)assert(Math.max(d.pedal,d.palm,d.radial,d.leg,d.arm)<.0002,d.key+' riding')

