// Isolate the time spent by the optional software stage in the actual frame.
// CPU use here excludes the WebGL driver, this is not a frame-rate benchmark.
import {asset} from '../scripts/assets.mjs'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {strict as check} from 'node:assert'
import {createHash} from 'node:crypto'
import {Weather} from '../../docs/le-quartier/app/weather.js'
import {MATCH} from '../../docs/le-quartier/app/time.js'
import {Booking} from '../../docs/le-quartier/app/booking.js'
import {atmosphere} from '../../docs/le-quartier/app/radiance.js'
import {Ensemble} from '../../docs/le-quartier/app/ensemble.js'
import {MeshPass} from '../../docs/le-quartier/app/dynamic.js'
import {matrixFrom} from '../../docs/le-quartier/app/pose.js'
import {cameraUniforms,motionUniforms} from '../../docs/le-quartier/app/light-field.js'
import {Coverage} from '../../docs/le-quartier/app/coverage.js'
import {View} from '../../docs/le-quartier/app/view.js'
const {env}=process,read=name=>JSON.parse(file(asset(name+'.json')))
const scene=read('scene'),calendar=read('calendar')
const width=+env.W||768,height=+env.H||432
const view=new View(scene.camera,width,height)
const weather=new Weather({mode:env.WEATHER||'clear',seed:calendar.seed,hosted:false})
const book=new Booking(scene,calendar,weather,calendar.seed,false)
const {exports:api}=new WebAssembly.Instance(new WebAssembly.Module(file(env.MODULE||asset('coverage.wasm'))))
const m=Object.assign(Object.create(MeshPass.prototype),{
  gl:{bindTexture(){},texSubImage2D(){}},poses:{},scene,quality:{taps:+env.TAPS||4,noCache:!!env.NO_CACHE},
  field:{uniforms:cameraUniforms(scene)},models:new Map(),batches:[],
  bones:new Float32Array(384*768),ellipses:new Float32Array(660*8),lamps:scene.street.lamps
})
const ticks={},counter={}
function split(api){
  const copy={...api},byRow=[]
  const cpu=()=>{const {user,system}=process.cpuUsage();return user+system}
  let mode=0
  for(const name of ['instance','begin','finish'])copy[name]=(...args)=>{
    if(name==='begin'){
      mode=args[5]
      for(const b of m.batches)for(let k=0;k<b.queue.length;k++)byRow[b.offset+k]=b.dynamic
    }
    const label=mode+' '+(name==='instance'?byRow[args[6]]:name)
    const t=cpu()
    const result=api[name](...args)
    ticks[label]=(ticks[label]||0)+(cpu()-t)
    counter[label]=(counter[label]||0)+1
    return result
  }
  return copy
}
const c=Object.assign(Object.create(Coverage.prototype),{
  mesh:m,api:env.DETAIL?split(api):api,end:Math.ceil(api.heap()/16)*16,scratch:0,glLimit:8192
})
for(const key of ['elements','actors']){
  const info=read(key)
  const data=gunzipSync(file(asset(info.path)))
  const n=info.vertexCount*info.vertexStride
  const set={info,meshes:info.meshes.map(o=>({...o,base:matrixFrom(o),queue:[],offset:0}))}
  c.store(set,data.subarray(0,n),new Uint32Array(data.buffer,data.byteOffset+n,info.indexCount))
  for(const entry of set.meshes){
    entry.set=set
    m.models.set(entry.key,entry)
  }
  if(key==='elements')m.arch=set.meshes
}
const ensemble=new Ensemble(scene,[...m.models.values()])
const steps=[-1,2,0,1],records={}
const arch=env.ARCH!=='0',population=env.WALK!=='0'
await book.prepare(MATCH)
const n=+env.N||12
const hash=createHash('sha256')
function sortedDigest(result){
  const check=createHash('sha256')
  const ids=new Uint32Array(result.list.buffer,result.list.byteOffset,result.count)
  const order=[...ids.keys()].sort((a,b)=>ids[a]-ids[b])
  for(const i of order){
    check.update(ids.subarray(i,i+1))
    check.update(result.pixels.subarray(i*1024,(i+1)*1024))
  }
  return check.digest('hex')
}
for(let i=-3;i<n;i++){
  const ms=MATCH+50*i
  const state=atmosphere(ms,weather.at(ms),scene)
  const world=book.frame(state)
  const uv=motionUniforms(view,state,ms*.001,false)
  m.start(view,state,uv,world.lights)
  if(arch)m.architecture(world.architecture)
  if(population)ensemble.draw(m,state,world,!env.FINE)
  m.pack()
  c.begin()
  for(const k of steps){
    const t=process.cpuUsage()
    const result=c.pixels(k,k<0?Math.round(width*.52):width,k<0?Math.round(height*.52):height)
    const cpu=process.cpuUsage(t)
    check(result)
    if(i<0)continue
    const {triangles,count}=result
    const head=records[k]??={cpu:[],triangles,count}
    head.cpu.push((cpu.user+cpu.system)*.001)
    if(i===0||i===n-1){
      const signature=sortedDigest(result)
      hash.update(signature)
      if(env.VERIFY&&k>=0){
        m.quality.noCache=true
        const direct=c.pixels(k,width,height)
        check.equal(signature,sortedDigest(direct),'Cached geometry diverged at '+i+' in pass '+k)
        m.quality.noCache=false
      }
    }
  }
}
if(env.DETAIL)for(const k of Object.keys(ticks))console.log(k,counter[k],(ticks[k]*.001/(n+3)).toFixed(3))
let ms=0
for(const [k,v] of Object.entries(records)){
  const elapsed=v.cpu.sort((a,b)=>a-b)[Math.floor(n/2)]
  ms+=elapsed
  console.log(k,'·',v.triangles,'triangles,',v.count,'blocks,',elapsed.toFixed(2),'ms CPU')
}
if(env.VERIFY)check(c.hits>0)
console.log('Reused',c.hits||0,'passes',c.still?.count||0,'opaque blocks')
console.log('Pose raster cost',ms.toFixed(1),'CPU ms,',width,height,hash.digest('hex'))
