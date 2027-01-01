import fs from 'node:fs'
import assert from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../../docs/le-quartier/assets/calendar.json' with {type:'json'}
import catalog from '../../docs/le-quartier/assets/actors.json' with {type:'json'}
import {Simulation} from '../../docs/le-quartier/app/simulation.js'
import {localDay,MATCH} from '../../docs/le-quartier/app/time.js'
import {crossings,sideRoad,pullIn} from '../../docs/le-quartier/app/traffic.js'
import {wheelTravel} from '../../docs/le-quartier/app/rolling.js'
import {autoPose} from '../../docs/le-quartier/app/rides.js'
import {affine,point,vector} from '../../docs/le-quartier/app/pose.js'
import {lerpAngle,minus,len3,dot} from '../../docs/le-quartier/app/math.js'
const sim=new Simulation(scene,calendar)
const zones=crossings(scene),free={rue:[],avenue:[],allPriority:[],westPriority:[]}
const rig=Object.fromEntries(catalog.meshes.map(m=>[m.key,m.rig]))
const events=sim.pavement.special(localDay(MATCH)).loading
const args=process.argv.slice(2)
const tests=[]
for(const key of ['saloon','estate','compact','van']){
 for(const west of [true,false]){
   const t=sideRoad(sim.graph,zones,free,{id:'turn-'+key+(west?'-R':'-L'),asset:key,west,seed:calendar.seed,start:MATCH/1000})
   tests.push(t)
 }
 if(key!=='saloon'){
   const event=events.find(e=>e.kind===(key==='van'?'delivery':'parking'))
   tests.push(pullIn(sim.graph,zones,free,{...event,asset:key}))
 }
}
const rows=[]
for(const t of tests){
 const r=rig[t.asset],sum=[0,0,0,0]
 let n=0,error=0,slip=0,pivot=0,steer=0,turn=0
 const names=['Front.L','Front.R','Rear.L','Rear.R']
 for(const ph of t.phases){
   const count=ph.travel?Math.ceil((ph.to-ph.from)/.005):1
   let previous=ph.path.angle(ph.from)
   for(let j=1;j<=count;j++){
     const along=ph.from+(ph.to-ph.from)*j/count,q=ph.path.at(along)
     const a=lerpAngle(previous,q.yaw,1)-previous
     const ds=(ph.to-ph.from)/count*ph.dir
     const left=ds-a*r.track,right=ds+a*r.track
     sum[0]+=ph.dir*Math.hypot(left,r.wheelbase*a)
     sum[1]+=ph.dir*Math.hypot(right,r.wheelbase*a)
     sum[2]+=left;sum[3]+=right;turn+=a
     previous=q.yaw;n++
     if(j!==count&&j%17)continue
     Object.assign(q,{trip:t,phase:ph,local:ph.t+ph.dt*j/count,roll:ph.roll+ph.dir*(along-ph.from),speed:1,accel:0})
     const lengths=wheelTravel(q,r)
     const posed=autoPose(r,q)
     const M=affine([q.x,q.y,q.z],q.yaw)
     names.forEach((name,i)=>{
       const v=r.pivots[name],m=posed.pose[r.joints.indexOf(name)]
       pivot=Math.max(pivot,len3(minus(point(m,v),point(M,v))))
       error=Math.max(error,Math.abs(sum[i]-lengths[i]))
       const lateral=vector(m,[0,1,0])
       const curbSpeed=[1-(i%2===0?1:-1)*q.curvature*r.track,i<2?q.curvature*r.wheelbase:0,0]
       slip=Math.max(slip,Math.abs(dot(lateral,vector(M,curbSpeed))))
       const expected=lengths[i]/r.radius
       steer=Math.max(steer,Math.abs(m[10]-Math.cos(expected)))
     })
   }
 }
 rows.push({id:t.id,key:t.asset,samples:n,metres:sum,turnRadians:turn,integrationError:error,sideSlip:slip,pivot,spinError:steer})
 console.log(t.id,t.asset,n,'samples. max arc error',+(error*1000).toFixed(4),'mm. slip',+slip.toFixed(7))
}
const file=args.find(a=>a.startsWith('--out='))?.slice(6)
if(file)fs.writeFileSync(file,JSON.stringify({seed:calendar.seed,rows},null,2)+'\n')
for(const r of rows){
 assert(r.sideSlip<1e-6&&r.spinError<1e-6&&r.pivot<1e-6,r.id+' invalid axle')
 assert(r.integrationError<.0019,r.id+' arc integral')
}

