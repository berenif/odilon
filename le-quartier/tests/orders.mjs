// Follow the object across staff and customer skeletons at 48 Hz.
// Sample the real admission and the exit path, including the final turn.
import {asset} from '../scripts/assets.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {PRESETS} from '../../docs/le-quartier/app/weather.js'
import {grip,suffix} from '../../docs/le-quartier/app/skeleton.js'
import {affine,mult,point} from '../../docs/le-quartier/app/pose.js'
import {len3,minus} from '../../docs/le-quartier/app/math.js'
import {purchases} from '../../docs/le-quartier/app/counter.js'
import {MATCH} from '../../docs/le-quartier/app/time.js'
const arg=k=>process.argv.find(p=>p.startsWith('--'+k+'='))?.split('=')[1]
const fps=+(arg('fps')||48)
const catalog=JSON.parse(fs.readFileSync(process.env.CAST_INDEX||asset('actors.json')))
const ens=new Ensemble(scene,catalog.meshes),keys=[...Object.keys(purchases),'cafe']
const output=[],packets=[],contacts=[]
const stamp=+arg('start')||MATCH
const study={aim:[0,0,.996],eye:[0,-1,.542],width:6.62,parts:[],checks:[]}
function add(r,tx){
  const item={...r,p:point(tx,r.p)}
  if(r.matrix)item.matrix=mult(tx,r.matrix)
  if(r.pose)item.pose=r.pose.map(x=>mult(tx,x))
  study.parts.push(item)
}
const scan=(name)=>name==='rain'?['rain']:name==='both'?['clear','rain']:['clear']
for(const type of scan(arg('mode'))){
 const weather=PRESETS[type],state={lamp:0,weather}
 const sim=new Simulation(scene,calendar,{weather:()=>weather})
 const a=stamp/1000,b=a+(Number(arg('span'))||1050)
 const trips=sim.pavement.during(a,b)
 for(const shop of keys){
  if(arg('filter')&&!arg('filter').split(',').includes(shop))continue
  const candidates=trips.filter(t=>t.role==='customer'&&t.shop===shop&&t.start>a)
    .sort((a,b)=>a.start-b.start)
  if(type==='rain')candidates.sort((a,b)=>(b.rainGear?1:0)-(a.rainGear?1:0))
  assert(candidates.length,'No customer at '+shop)
  const count=Number(arg('count')||1)
  for(const buyer of candidates.slice(0,count)){
   const collect=buyer.start+buyer.events.find(e=>e.kind==='collect').at
   const clerk=trips.find(t=>t.role==='staff'&&t.shop===shop&&t.start<collect&&t.end>collect&&
          t.sample(collect).phase.path.end===shop+'Till')
   assert(clerk,'No service '+shop+' '+buyer.id)
   const drink=shop==='cafe',paper=shop==='bakery',label=purchases[shop]||'cup'
   const peak={},where={},moments={}
   const max=(k,v,t)=>{
     if(!Number.isFinite(v))throw Error(k+' '+t)
     if(!(k in peak)||v>peak[k]){
       peak[k]=v;where[k]=+t.toFixed(5)
     }
   }
   function at(t){
     const all=[buyer,clerk].map(p=>p.sample(collect+t))
     const world={all,commerce:{shops:{[shop]:{light:.67}}}}
     const {records}=ens.frame(state,world)
     const items=records.filter(r=>r.key===label&&r.owner===buyer.id)
     assert.equal(items.length,1,shop+' '+buyer.id+' '+label+' count at '+t)
     const dir=buyer.rainGear?1:-1
     const hands=all.map(({trip},i)=>{
       const body=records.find(p=>p.owner===trip.id&&p.key===trip.asset),r=ens.rigs[body.key]
       const s=i?-dir:dir
       return point(body.pose[r.joints.indexOf('Hand'+suffix(s))],grip(r,s))
     })
     return {item:items[0],hands,all,records}
   }
   let last=null
   const order=buyer.phases.find(p=>p.action==='order').dt
   const start=drink?Math.max(-10,-order+.38):-6.92
   const finish=drink?-.0002:1.75
   const swap=drink?[start*(1-.122),start*(1-.809)]:[paper?-3.471:-3.729,0]
   for(const x of swap){
     const left=at(x-1e-5).item,right=at(x+1e-5).item
     const jump=Math.max(...left.matrix.map((p,i)=>Math.abs(p-right.matrix[i])))
     max('handoffJump',jump,x)
   }
   for(let i=Math.ceil(start*fps);i<=Math.floor(finish*fps);i++){
     const t=i/fps
     const {item,hands,records,all}=at(t),p=item.p
     if(last){
       max('speed',fps*len3(minus(p,last.p)),t)
       for(let j=0;j<2;j++)max('handSpeed',fps*len3(minus(hands[j],last.hands[j])),t)
     }
     let near=Math.min(...hands.map(x=>len3(minus(x,p))))
     for(const m of [-6.5,-5.24,-4.58,-4.,-3.72,-3.37,-3,-2.61,-2.35,-1.81,-1.22,-.5,.1])
       if(Math.abs(m-t)<.53/fps)
         moments[+m]=[...p,...hands.map(x=>len3(minus(x,p)))].map(a=>+a.toFixed(4))
     if(!paper||t<-5.05||t>-2.25)max('handOffset',near,t)
     if(t>-.67&&!drink){
       const held=shop==='florist'?point(item.matrix,[.0,0,-.021]):p
       const span=shop==='florist'?(buyer.rainGear?.0507:.0526)*ens.rigs[buyer.asset].scale:0
       max('exitGrip',Math.abs(len3(minus(held,hands[0]))-span),t)
     }
     if(arg('packets')&&i%2===0)packets.push({shop,buyer:buyer.id,mode:type,t,asset:label,matrix:item.matrix,hands})
     if(arg('contact')&&i%2===0){
       const arms=all.map(({trip},j)=>{
          const body=records.find(p=>p.owner===trip.id&&p.key===trip.asset)
          return {key:body.key,s:(buyer.rainGear?1:-1)*(j?-1:1),pose:body.pose}
       })
       contacts.push({shop,buyer:buyer.id,mode:type,t,asset:label,matrix:item.matrix,arms,start})
     }
     last={p,hands}
   }
   if(arg('study')&&buyer===candidates[0]){
     const times=arg('positions')?.split(',').map(Number)||[-4.37,-3.769,-3.92,-3.63]
     const j=keys.indexOf(shop)
     const {records,all:[p,q]}=at(times[j])
     const yaw=.047-Math.atan2(q.y-p.y,q.x-p.x)
     const tx=mult(affine([(j%2-.5)*3.16,(.5-Math.floor(j/2))*4.1,0],yaw),
       affine([-(p.x+q.x)/2,-(p.y+q.y)/2,-.048]))
     if(shop==='bakery')study.counter=tx
     for(const r of records)add(r,tx)
   }
   const item={shop,actor:buyer.asset,staff:clerk.asset,customer:buyer.id,mode:type,hand:buyer.rainGear?'L':'R',
       collect:new Date(collect*1000).toISOString(),peak,where}
   if(arg('moments'))item.moments=moments
   console.log(shop,buyer.id,buyer.asset,clerk.asset,...Object.entries(peak).map(([v,n])=>v+' '+n.toFixed(5)+' @ '+where[v]))
   output.push(item)
  }
 }
}
if(arg('contact'))fs.writeFileSync(arg('contact'),JSON.stringify(contacts))
if(arg('study'))fs.writeFileSync(arg('study'),JSON.stringify(study))
if(arg('packets'))fs.writeFileSync(arg('packets'),JSON.stringify(packets))
if(arg('out'))fs.writeFileSync(arg('out'),JSON.stringify({seed:calendar.seed,stamp,fps,orders:output},null,2)+'\n')
for(const {shop,peak} of output){
 assert(peak.handoffJump<.00014,shop+' object discontinuity between owners')
 assert(peak.speed<2.6,shop+' object speed')
 assert(peak.handSpeed<2.9,shop+' hand discontinuity')
 assert(peak.handOffset<.094,shop+' missing reach')
 if(shop!=='cafe')assert(peak.exitGrip<.00003,shop+' carry')
}

