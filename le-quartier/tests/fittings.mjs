import {asset} from '../scripts/assets.mjs'
import fs from 'node:fs'
import {pedestrian,strideOf} from '../../docs/le-quartier/app/gait.js'
import {ease} from '../../docs/le-quartier/app/math.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
const cast=JSON.parse(fs.readFileSync(process.env.CAST_INDEX||asset('actors.json')))
const ens=new Ensemble(scene,cast.meshes)
const frames={}
for(const [key,r] of Object.entries(ens.rigs)){
  if(!['veste','blazer'].includes(r.cut))continue
  const list=frames[key]=[]
  const length=strideOf(r)
  for(const speed of [.55,1.12,1.51])for(let i=0;i<48;i++){
    const cycle=i/48,x=cycle*length
    const q={x,y:0,z:0,yaw:0,distance:x,local:x/speed,speed,trip:{seed:39148},phase:{action:'walk'}}
    const {rec}=pedestrian(r,q,{cycle})
    list.push({label:'walk/'+speed+'/'+i,pose:rec.pose})
  }
  for(const h of [.421,.483])for(let i=0;i<=36;i++){
    const seat=ease(0,36,i)
    const q={x:0,y:0,z:0,yaw:0,distance:0,local:i/24,speed:0,trip:{seed:39148},seated:seat,phase:{action:'sit',data:{seat:[0,0,h]}}}
    const {rec}=pedestrian(r,q,{cycle:0,lean:.064*seat})
    list.push({label:'sit/'+h+'/'+i,pose:rec.pose})
  }
}
fs.writeFileSync(process.argv[2]||'work/tailoring.json',JSON.stringify(frames))

