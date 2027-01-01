// Sample the continuous reserved driver's rig either side of both transfers.
// This includes the approach while the actor has no independent walking trip.
import {asset} from '../scripts/assets.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
const actors=JSON.parse(fs.readFileSync(process.env.CAST_INDEX||asset('actors.json')))
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {localDay,MATCH} from '../../docs/le-quartier/app/time.js'
import {crossings,pullIn} from '../../docs/le-quartier/app/traffic.js'
import {PRESETS} from '../../docs/le-quartier/app/weather.js'
import {atmosphere} from '../../docs/le-quartier/app/radiance.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {affine,mult,point} from '../../docs/le-quartier/app/pose.js'
import {minus,len3,plus} from '../../docs/le-quartier/app/math.js'
import {legLength} from '../../docs/le-quartier/app/skeleton.js'
import {activity} from '../../docs/le-quartier/app/acting.js'
import {autoPose} from '../../docs/le-quartier/app/rides.js'
import {seatedDriver,CAB_TIME} from '../../docs/le-quartier/app/boarding.js'
const sim=new Simulation(scene,calendar)
const ens=new Ensemble(scene,actors.meshes)
const state=atmosphere(MATCH,{...PRESETS.clear,wet:0},scene)
const day=sim.pavement.special(localDay(MATCH)),rig=ens.rigs
const results=[],fps=96
const arg=k=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=')[1]
const study={aim:[0,0,.853],eye:[0,-1,.517],width:10.91,parts:[],checks:[],curbs:[]}
const frames=[]
const dense=arg('approach')==='true'
for(const key of dense?['van']:['van','estate','compact']){
 const stage=day.loading.find(a=>a.kind===(key==='van'?'delivery':'parking'))
 assert(stage, 'No fixture for '+key+' in '+day.loading.map(a=>a.kind).join(','))
 const event={...stage,asset:key}
 const t=pullIn(sim.graph,crossings(scene),{rue:[],avenue:[],westPriority:[],allPriority:[]},event)
 const driver=t.operator,car=rig[key],r=rig[driver.asset],b=r.pivots
 for(const returning of [false,true]){
   const sample=dt=>{
     const q=t.local(returning?t.driverAway[1]-dt:t.driverAway[0]+dt)
     const out=dt<0?null:event.actor.local(returning?event.actor.duration-dt:dt)
     const world={commerce:{shops:{}},all:out?[out,q]:[q]}
     const {records}=ens.frame(state,world)
     const bodies=records.filter(a=>a.owner===driver.id&&a.key===driver.asset)
     assert.equal(bodies.length,1,driver.id+' '+dt)
     const body=bodies[0]
     const walk=out?activity(rig,scene,out,world,state):null
     const auto=records.find(p=>p.key===key)
     const life=seatedDriver(car,r,auto,q,walk)
     const joints=Object.fromEntries(r.joints.map((v,i)=>[v,point(body.pose[i],b[v])]))
     return {q,auto,body,joints,walk,life,records}
   }
   const peak={},where={}
   let samples=0
   function measure(k,v,whereAt){
     assert(Number.isFinite(v),key+' '+k+' '+whereAt)
     if(!Object.hasOwn(peak,k)||v>peak[k]){
       peak[k]=v;where[k]=whereAt
     }
   }
   let last=null
   for(let f=-Math.round(1.405*fps);f<=Math.round((dense?5.14:2.404)*fps);f++){
     const dt=f/fps
     const {joints,body,life,auto}=sample(dt)
     for(const [k,p] of Object.entries(joints)){
       if(last)measure('joint_step',len3(minus(p,last[k])),[k,dt])
       if(k.startsWith('Foot'))measure('lowest_ankle',-p[2],[k,dt])
       assert(p.every(Number.isFinite),k+' '+dt)
     }
     if(life){
       for(const [i,z] of life.knees.entries())measure('leg_excess',Math.max(0,len3(minus(z.hip,z.ankle))-legLength(r)),[i,dt])
       for(const [i,a] of life.hands.entries())measure('wrist_limit',a.excess,[i,dt])
       measure('hip_drop',life.drop,dt)
     }
     if(arg('packets')&&(dense||f%4===0))frames.push({key,returning,dt,body,auto})
     last=joints;samples++
   }
   for(const at of [0,CAB_TIME]){
     const a=sample(at-1e-6),b=sample(at+1e-6)
     for(const k of Object.keys(a.joints)){
       measure('joint_splice',len3(minus(a.joints[k],b.joints[k])),[k,at])
     }
   }
   results.push({key,driver:driver.asset,returning,samples,peak,where})
   console.log(key,driver.asset,returning?'board':'exit',Object.keys(peak).map(k=>k+' '+(peak[k]*1000).toFixed(2)+'@'+[].concat(where[k]).map(x=>typeof x==='number'?+x.toFixed(3):x)).join('  '))
   if(key===(arg('car')||'compact')&&returning===!!arg('return')){
     const times=(arg('ts')||'.02,.329,.618,1.046').split(',').map(Number)
     for(let i=0;i<4;i++){
       const {records,q}=sample(times[i])
       const yaw=(i%2===0?-2.714:-2.719)+(Number(arg('angle'))||0)
       const pos=[(i%2-.5)*5.292,(.5-Math.floor(i/2))*8.015,0]
       const model=mult(affine(pos,yaw),affine([-car.wheelbase*.5,0,0]))
       const x=mult(model,mult(affine(undefined,-q.yaw),affine([-q.x,-q.y,-q.z])))
       // Carry the 125 mm step into the isolated studio plate.
       const start=point(x,[scene.street.side[1],q.y-car.wheelbase*.5,.001])
       study.curbs.push({p:start,yaw:Math.atan2(x[4],x[0]),length:5.053,width:1.482})
       for(const a of records){
         a.p=point(x,a.p)
         if(a.pose)a.pose=a.pose.map(v=>mult(x,v))
         if(a.matrix)a.matrix=mult(x,a.matrix)
         study.parts.push(a)
       }
     }
   }
 }
}
if(arg('study'))fs.writeFileSync(arg('study'),JSON.stringify(study))
if(arg('packets'))fs.writeFileSync(arg('packets'),JSON.stringify(frames))
if(arg('out'))fs.writeFileSync(arg('out'),JSON.stringify({seed:calendar.seed,day:MATCH,fps,results},null,2)+'\n')
for(const a of results){
 assert(a.peak.joint_splice<.00015,a.key+' splice')
 assert(a.peak.leg_excess<.002,a.key+' overextension')
 assert(a.peak.joint_step<.054,a.key+' abrupt change')
}

