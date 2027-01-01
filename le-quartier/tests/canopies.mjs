// Use the runtime walk and wrist posture, sampled on both sides of the
// point where a walker starts to lower the umbrella at the door.
import {asset} from '../scripts/assets.mjs'
import fs from 'node:fs'
import {point,affine,mult} from '../../docs/le-quartier/app/pose.js'
import {activity} from '../../docs/le-quartier/app/acting.js'
import {strideOf} from '../../docs/le-quartier/app/gait.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
const packed=JSON.parse(fs.readFileSync(process.env.CAST_INDEX||asset('actors.json')))
const {rigs}=new Ensemble(scene,packed.meshes)
if(process.env.CANOPY){
  rigs.canopy=JSON.parse(fs.readFileSync(process.env.CANOPY+'/actors.json')).meshes.find(m=>m.key==='canopy').rig
}
const study={aim:[0,0,1.043],eye:[0,-1,.331],width:5.667,parts:[],checks:[]}
const rows=[]
for(const [key,r] of Object.entries(rigs)){
  if(!r.grasp)continue
  const cycle=strideOf(r)
  for(let i=0;i<12;i++){
    const t=i/11,dist=2*cycle+(1.316*1.89)*t
    const dt=dist/1.316
    const trip={seed:62142,asset:key,rainGear:true,intervals:[{door:'bakery',begin:dt+1.91-t*1.89,end:dt+3}]}
    const q={x:2,y:-3,z:0,yaw:.315,distance:dist,local:dt,speed:1.316,elapsed:dt,trip,
      phase:{dt:10,travel:true,action:'walk'},seated:0}
    const packet=activity(rigs,scene,q,{commerce:{shops:{}}},{weather:{rain:1}})
    const item=packet.extra.find(p=>p.key==='canopy')
    if(!item)throw Error('Missing cover '+key)
    const {matrix,pose:cover,open:opening}=item
    const canopy=rigs.canopy
    if(cover.length!==50)throw Error('Missing ribs')
    // Check both ends of all eight struts against the linked joints.
    for(let s=0;s<8;s++){
      const leg=canopy.joints.indexOf('Strut'+s)
      for(const [name,target] of [['Runner',canopy.pivots['Strut'+s]],['Spring'+s+'.1',canopy.tips['Strut'+s]]]){
        const left=point(cover[leg],target),right=point(cover[canopy.joints.indexOf(name)],target)
        if(Math.hypot(...left.map((v,k)=>v-right[k]))>1e-5)throw Error('Strut drift')
      }
    }
    rows.push({key,frame:i,pose:packet.rec.pose,matrix,opening,cover})
    const j=[0,5,6,9].indexOf(i)
    if(key==='mariam'&&j>=0){
      const o=mult(affine([(j-1.5)*1.349,0,0],-.636),affine([-q.x,-q.y,0]))
      study.checks.push({seconds:1.89*t,opening})
      for(const p of [packet.rec,item]){
        p.p=point(o,p.p)
        p.pose=p.pose.map(v=>mult(o,v))
        if(p.matrix)p.matrix=mult(o,p.matrix)
        study.parts.push(p)
      }
    }
  }
}
if(!process.argv.includes('--check')){
  fs.writeFileSync('work/canopies.json',JSON.stringify(rows))
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(study))
}
console.log(rows.length,'poses')
