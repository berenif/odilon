// Follow one indexed parcel at 48 Hz. Check both rigged characters and
// their grips through the handover, including the slide over the pastry case.
import {asset} from '../scripts/assets.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
const catalog=JSON.parse(fs.readFileSync(process.env.CAST_INDEX||asset('actors.json')))
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {localDay,MATCH,paris} from '../../docs/le-quartier/app/time.js'
import {crossings,pullIn} from '../../docs/le-quartier/app/traffic.js'
import {atmosphere} from '../../docs/le-quartier/app/radiance.js'
import {PRESETS} from '../../docs/le-quartier/app/weather.js'
import {grip,localPoint} from '../../docs/le-quartier/app/skeleton.js'
import {MeshPass} from '../../docs/le-quartier/app/dynamic.js'
import {matrixFrom} from '../../docs/le-quartier/app/pose.js'
import {affine,mult,point} from '../../docs/le-quartier/app/pose.js'
import {minus,len3} from '../../docs/le-quartier/app/math.js'
import {tailgate,RETRIEVE} from '../../docs/le-quartier/app/cargo.js'
const arg=k=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=')[1]
const fps=+(arg('fps')||48)
const sim=new Simulation(scene,calendar)
const ens=new Ensemble(scene,catalog.meshes),day=sim.pavement.special(localDay(MATCH))
const state=atmosphere(MATCH,{...PRESETS.clear,wet:0},scene)
const doors=arg('packets')?JSON.parse(fs.readFileSync(asset('elements.json'))).meshes
    .filter(m=>m.dynamic==='door'&&!m.lowOf).map(m=>({...m,base:matrixFrom(m)})):[]
const tests=[],motions=[],study={aim:[0,0,.998],eye:[0,-1,.542],width:6.514,parts:[],checks:[]}
const cargo=arg('study')?.includes('cargo')
if(!ens.rigs.van.cargo)throw Error('Rebuild actors with the current panel van first')
function add(parts,tx){
  for(const entry of parts){
    const p={...entry}
    if(entry.pose)p.pose=entry.pose.map(x=>mult(tx,x))
    if(entry.matrix)p.matrix=mult(tx,entry.matrix)
    p.p=point(tx,p.p)
    study.parts.push(p)
  }
}
function position(x,y,yaw,from){
  return mult(affine([x,y,0],yaw),affine(from.map(c=>-c)))
}
for(const event of day.loading.filter(t=>t.kind==='delivery')){
 const courier=event.actor,shop=courier.shop,keeper=day.staff[shop]
 const van=pullIn(sim.graph,crossings(scene),{rue:[],avenue:[],westPriority:[],allPriority:[]},event)
 const load=van.loadAt+van.start
 const at=courier.delivery.at
 const unload=keeper.start+keeper.phases.find(p=>p.action==='unpack').t
 const peak={},where={}
 const max=(k,v,t)=>{
   if(!Number.isFinite(v))throw Error(k+' '+t)
   if(!(k in peak)||v>peak[k]){
     peak[k]=v;where[k]=+t.toFixed(5)
   }
 }
 function atTime(sec){
   const all=[van,courier,keeper].filter(t=>t.start<=sec&&sec<t.end).map(t=>t.sample(sec))
   const world={all,commerce:{shops:{[shop]:{light:.648}}}}
   const {records}=ens.frame(state,world)
   const packets=records.filter(r=>r.key==='box'&&r.owner===courier.id)
   assert.equal(packets.length,1,shop+' '+(sec-at)+' s, parcel count '+packets.length)
   return {box:packets[0],all,records}
 }
 let n=0,last=null
 const steps=Math.floor((unload+4.864-load)*fps)
 for(let i=0;i<steps;i++){
   const sec=load+i/fps,t=sec-at
   const {records,box,all}=atTime(sec)
   const p=point(box.matrix,[0,0,-.116])
   if(last)max('parcel_speed',len3(minus(p,last))*fps,t)
   last=p
   for(const axis of [[.369,0,0],[0,.508,0],[0,0,.248]]){
     const u=point(box.matrix,axis)
     max('dimension_error',Math.abs(len3(minus(u,box.p))-len3(axis)),t)
   }
   if(shop==='bakery'&&t>=3.2&&t<=7.62)max('case_error',Math.abs(p[2]-.124-1.45),t)
   const inspect=arg('packets')&&i%2===0
   const hands={},hatch={}
   if(inspect&&sec<load+6.6){
     const auto=records.find(p=>p.key==='van')
     ens.rigs.van.joints.forEach((name,ix)=>{
       if(name.startsWith('Roll.')||name==='Cargo.Sled')hatch[name]=auto.pose[ix]
     })
   }
   for(const trip of [courier,keeper]){
     const q=all.find(w=>w.trip===trip)
     const active=q&&(q.phase.action==='carry'||q.phase.action==='load'&&q.elapsed>=RETRIEVE||
        q.phase.action==='deliver'&&t<=5.84||q.phase.action==='receive'&&t>=5.84||
        q.phase.action==='putAway'||q.phase.action==='unpack'&&q.elapsed<3.12)
     if(!q||!active&&!inspect)continue
     const body=records.find(p=>p.owner===trip.id&&p.key===trip.asset),r=ens.rigs[body.key]
     if(inspect&&Math.hypot(body.p[0]-p[0],body.p[1]-p[1])<1.6){
       const matrices={}
       for(const bone of ['Hand.L','Hand.R','Lower.L','Lower.R'])matrices[bone]=body.pose[r.joints.indexOf(bone)]
       hands[body.key]={active,matrices}
     }
     if(!active)continue
     for(const s of [-1,1]){
       const h=point(body.pose[r.joints.indexOf(s>0?'Hand.L':'Hand.R')],grip(r,s))
       const local=localPoint(box.matrix,h)
       const gap=Math.hypot(Math.max(0,Math.abs(local[0])-.189),Math.abs(Math.abs(local[1])-.258),Math.abs(local[2]+.136))
       max(keeper===trip?'keeper_grip_error':'courier_grip_error',gap,t)
     }
   }
   if(inspect){
     const panes={}
     MeshPass.prototype.architecture.call({arch:doors.filter(m=>m.doorID===shop),
       lights:{uRooms:[],uShop:[]},visible:()=>true,ellipse(){},add(m,part){panes[m.key]=part.matrix}},
       {doors:sim.doorPositions(all)})
     assert(Object.keys(panes).length,shop)
     motions.push({shop,t,dt:sec-load,mat:box.matrix,panes,hands,hatch})
   }
   n++
 }
 for(const time of [load+RETRIEVE,at,at+5.84,unload]){
   const [a,b]=[-.00001,.00001].map(v=>atTime(time+v).box.matrix)
   for(const w of [[0,0,0],[.18,.25,-.24],[-.18,.25,0]])max('splice_error',len3(minus(point(a,w),point(b,w))),time-at)
 }
 const receipt=keeper.sample(at)
 assert.equal(receipt.phase.action,'receive')
 tests.push({shop,load:new Date(load*1000),meeting:new Date(at*1000),counterState:receipt.phase.action,
  trips:[courier.id,keeper.id,van.id],n,peak,where})
 console.log(shop,n,Object.entries(peak).map(([k,v])=>k+'='+v.toFixed(5)+'@'+where[k]).join(' '))
 if(arg('study')){
   if(cargo&&shop==='bakery'){
     study.width=10.724;study.aim=[0,0,1.099];study.eye=[0,-1,.701]
     for(const [j,t] of [.451,1.765,2.777,4.027].entries()){
       const {records,all}=atTime(load+t)
       const q=all.find(s=>s.trip===van),a=2.245
       const tx=mult(affine([(j%2-.5)*5.109,(.5-Math.floor(j/2))*6.101,0],a),
                     mult(affine([-1.01,0,0]),mult(affine(undefined,-q.yaw),affine([-q.x,-q.y,-q.z]))))
       add(records.filter(r=>r.owner!==keeper.id),tx)
     }
   }else if(!cargo){
     const {records,all}=atTime(at+(shop==='bakery'?3.376:5.724))
     const p=all.find(s=>s.trip===courier),q=all.find(s=>s.trip===keeper)
     const mid=[(p.x+q.x)/2,(p.y+q.y)/2,.046]
     const j=tests.length-1
     add(records.filter(r=>r.owner!==van.id),position((j%2-.5)*3.15,(.5-Math.floor(j/2))*4.06,.153-p.yaw,mid))
   }
 }
}
assert.equal(tests.length,4)
if(arg('study'))fs.writeFileSync(arg('study'),JSON.stringify(study))
if(arg('packets'))fs.writeFileSync(arg('packets'),JSON.stringify(motions))
if(arg('out'))fs.writeFileSync(arg('out'),JSON.stringify({seed:calendar.seed,day:MATCH,fps,tests},null,2)+'\n')
for(const {shop,peak} of tests){
 assert(peak.dimension_error<.000003,shop+' dimensions')
 assert(peak.splice_error<.0001,shop+' discontinuity at ownership change')
 assert(peak.parcel_speed<2.8,shop+' parcel speed')
 assert(peak.courier_grip_error<.016&&peak.keeper_grip_error<.016,shop+' contact')
}

