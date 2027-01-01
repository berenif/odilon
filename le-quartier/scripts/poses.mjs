// Emit a pose packet in the same format as a production frame, for review
// at illustration scale in Blender. Angles sample two separate foot cycles.
import {asset} from './assets.mjs'
import fs from 'node:fs'
import {riding,autoPose} from '../../docs/le-quartier/app/rides.js'
import {pedestrian,strideOf} from '../../docs/le-quartier/app/gait.js'
import {TAU,minus,len3,plus} from '../../docs/le-quartier/app/math.js'
import {point} from '../../docs/le-quartier/app/pose.js'
const name=process.argv[2]||'ride'
const file=process.argv[3]||'work/'+name+'-poses.json'
const page=JSON.parse(fs.readFileSync(process.env.CAST_INDEX||(fs.existsSync(asset('actors.json'))?asset('actors.json'):'work/portable/actors.json')))
const rig=Object.fromEntries(page.meshes.filter(m=>m.rig).map(m=>[m.key,m.rig]))
const study={aim:[0,0,.951],eye:[0,-1,.49],width:4.2,parts:[],checks:[]}
function sample(x,y,yaw,distance=0,speed=1.255){
  return {x,y,z:0,yaw,distance,speed,roll:distance,curvature:0,local:distance/speed,accel:0,
    phase:{action:'travel'},trip:{seed:4231,events:[]}}
}
function ride(k,angle,p,yaw,speed=3.719){
  const v=rig[k==='marcel'?'scooter':'cycle']
  const q=sample(p[0]-.513*Math.cos(yaw),p[1]-.513*Math.sin(yaw),yaw,angle*.68,speed)
  const {machine,person,reach,knees}=riding(v,rig[k],q,{phase:0})
  study.parts.push(machine,person)
  study.checks.push({k,angle,reach,knees})
}
function walk(k,phase,p,yaw,speed=1.112){
  const q=sample(...p,yaw,phase*strideOf(rig[k]),speed)
  const {rec,hands,knees,contacts,hip}=pedestrian(rig[k],q,{cycle:phase})
  study.parts.push(rec)
  study.checks.push({k,phase,hands,knees,contacts,hip})
}
if(name==='ride'||name==='rideSide'||name==='marie'){
  study.aim=[0,0,.879]
  study.eye=[0,-1,.53]
  study.width=4.492
  for(let i=0;i<4;i++){
    const p=[(i%2-.5)*2.119,(Math.floor(i/2)-.5)*4.079]
    const yaw=name==='rideSide'?0:[-.807,-2.337,.668,2.357][i]
    ride(name==='marie'?'marie':'thomas',TAU*i/4,p,yaw)
  }
}else if(name==='yvette'||name==='stride'){
  study.width=4.967
  study.aim=[0,0,.844]
  study.eye=[0,-1,.648]
  const cast=['paul','emile','judith','lea','mariam','lise','nino','iris']
  for(let i=0;i<8;i++){
    const p=[(i%4-1.5)*1.103,(Math.floor(i/4)-.5)*3.311]
    walk(name==='stride'?cast[i]:'yvette',i/8,p,[.724,-1.03,-2.321,.964,-.686,2.287,1.022,-2.04][i])
  }
}else if(name==='pair'){
  study.aim=[0,0,.851]
  study.width=3.445
  study.eye=[0,-1,.7071]
  ride('thomas',TAU*.759,[.707,.453],-2.356)
  walk('yvette',.439,[-.818,-.583],.785)
}else if(name==='marcel'){
  study.aim=[0,0,.874]
  study.width=4.26
  study.eye=[0,-1,.438]
  ride('marcel',.7,[-1.,0],-2.376)
  ride('marcel',1.8,[1.,0],.695,.006)
}else if(name==='alight'){
  study.aim=[0,0,.987]
  study.eye=[0,-1,.622]
  study.width=11.693
  for(const [i,key] of ['van','estate','compact','saloon'].entries()){
    const yaw=[-2.267,2.77,-2.682,2.316][i]
    const q=sample((i%2-.5)*5.317-1.429*Math.cos(yaw),(Math.floor(i/2)-.5)*7.318-1.429*Math.sin(yaw),yaw)
    q.local=7.49
    q.trip.driverAway=[7,32]
    study.parts.push(autoPose(rig[key],q))
  }
}else throw Error('Unknown study '+name)
for(const part of study.parts){
  if(part.pose.length!==rig[part.key].joints.length||part.pose.flat().some(v=>!Number.isFinite(v)))throw Error(part.key)
}
fs.writeFileSync(file,JSON.stringify(study))
console.log(file,study.parts.length,'max arm extension (mm)',Math.max(0,...study.checks.flatMap(c=>(c.reach||Object.values(c.hands)).map(a=>a.excess*1000))).toFixed(2))

