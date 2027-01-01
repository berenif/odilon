// Sample the browser simulation for the editable Blender timeline. One
// packet per key pose keeps long takes streamable. No screen data is used.
import {asset} from './assets.mjs'
import {readFileSync,openSync,writeSync,closeSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as check} from 'node:assert'
import {Weather} from '../../docs/le-quartier/app/weather.js'
import {motionUniforms} from '../../docs/le-quartier/app/light-field.js'
import {MATCH,paris} from '../../docs/le-quartier/app/time.js'
import {Booking} from '../../docs/le-quartier/app/booking.js'
import {atmosphere} from '../../docs/le-quartier/app/radiance.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {MeshPass} from '../../docs/le-quartier/app/dynamic.js'
import {matrixFrom} from '../../docs/le-quartier/app/pose.js'

const {env}=process
const read=path=>JSON.parse(readFileSync(path))
const scene=read(asset('scene.json')),calendar=read(asset('calendar.json'))
const cast=read(env.CAST_INDEX||asset('actors.json'))
const shop=read(env.ELEMENT_INDEX||asset('elements.json'))
const start=env.INSTANT?Date.parse(env.INSTANT):MATCH
const seed=Number(env.SEED||calendar.seed)
const weather=new Weather({mode:env.WEATHER||'clear',seed,hosted:false})
const book=new Booking(scene,calendar,weather,seed,false)
const actors=new Ensemble(scene,cast.meshes)
const path=env.PACKETS||'work/take.jsonl'
const fps=Number(env.FPS||24),stride=Number(env.STRIDE||2)
const duration=Number(env.TAKE||16)
const count=Math.round(fps/stride*duration)+1
check(Number.isFinite(start)&&Number.isSafeInteger(fps)&&fps>0&&Number.isSafeInteger(stride)&&stride>0&&count>0)
const dest=openSync(path,'w')
function write(obj){writeSync(dest,JSON.stringify(obj)+'\n')}
const digest=p=>createHash('sha256').update(readFileSync(asset(p+'.json'))).digest('hex')
const arch=shop.meshes.filter(m=>!m.lowOf).map(m=>({...m,base:matrixFrom(m)}))
write({schema:'fr.le-quartier.take',version:scene.version,start,utc:new Date(start).toISOString(),
  paris:paris(start),seed,weather:weather.mode,fps,stride,duration,count,scene:digest('scene'),
  calendar:digest('calendar'),cast:cast.sha256,extras:shop.sha256,names:arch.map(m=>m.name)})
let peak=0
const ids=new Set()
for(let i=0;i<count;i++){
  const ms=start+i*1000*stride/fps
  await book.prepare(ms)
  const state=atmosphere(ms,weather.at(ms),scene)
  const world=book.frame(state)
  const packet=actors.frame(state,world)
  const motion=[]
  MeshPass.prototype.architecture.call({arch,lights:world.lights,visible:()=>true,ellipse(){},
    add(rec,v){
      check(v.matrix.every(Number.isFinite))
      motion.push([rec.name,v.matrix])
    }},world.architecture)
  const seen=new Set()
  const records=packet.records.map(p=>{
    const {owner,role,key,pose,matrix,palette}=p
    let track=[owner,role,key].join(' · ')
    while(seen.has(track))track+='+'
    const data=pose||[matrix]
    for(const m of data)check(m.length===12&&m.every(Number.isFinite),track)
    ids.add(track);seen.add(track)
    return {track,key,owner,role,palette,pose:data}
  })
  const {uRooms,uShop}=world.lights
  const {uBreeze,uTime}=motionUniforms({uv:null},state,ms*.001)
  const air={t:uTime,gust:uBreeze,sky:state.sky,key:state.key,wind:state.weather.wind,
             wet:state.weather.wet,rain:state.weather.rain,fog:state.weather.fog,leaf:state.u.uLeaves[0],
             hour:state.u.uHour,day:state.day,no:state.u.uNo,
             gold:state.u.uLeaves[1],spring:state.u.uLeaves[2]}
  write({air,frame:i*stride+1,ms,records,motion,rooms:[...uRooms],shops:[...uShop],
    lamp:state.lamp,sun:state.sun.direction,doors:world.architecture.doors})
  peak=Math.max(peak,records.length)
  if(i===0||i===count-1||i%48===0)console.log(i+1,count,records.length,packet.stats)
}
closeSync(dest)
console.log(ids.size,'tracks in',count,'key poses, peak',peak,'parts.',statSync(path).size,'bytes',path)
