import {Simulation,STEP,QUANTUM} from './simulation.js'
import {receivePlan} from './exchange.js'

// One deterministic world. A supported worker can plan future arrivals
// off-thread. The local fallback executes precisely the same code.
function workerSource(){
  const local=document.getElementById('q:worker')
  if(!local)return new URL('./planner.js',import.meta.url)
  return URL.createObjectURL(new Blob([local.textContent],{type:'text/javascript'}))
}
const block=ms=>Math.floor(ms/(STEP*QUANTUM))
export class Booking {
  constructor(scene,calendar,weather,seed=calendar.seed,allowWorker=true){
    this.sim=new Simulation(scene,calendar,{seed,weather:t=>weather.departures(t)})
    this.weather=weather;this.seed=seed;this.pending=new Map()
    this.id=0;this.revision=weather.version
    this.scene={scene,calendar};this.inited=false
    if(allowWorker&&typeof Worker!=='undefined'){
      try{
        const src=workerSource()
        // Chromium can refuse module-worker fetches from file: even for a
        // locally assembled Blob. The offline source is already one closure.
        const embedded=String(src).startsWith('blob:')
        this.worker=new Worker(src,{type:embedded?'classic':'module',name:'Le Quartier · circulation'})
        if(embedded)this.url=src
        this.worker.onmessage=({data})=>this.accept(data)
        this.worker.onerror=()=>this.fallback()
      }catch{this.fallback()}
    }
  }
  fallback(){
    this.worker?.terminate()
    if(this.url)URL.revokeObjectURL(this.url)
    this.worker=null;this.url=null
    for(const {k,resolve,reject} of this.pending.values()){
      try{resolve(this.sim.plan(k))}
      catch(e){reject(e)}
    }
    this.pending.clear()
  }
  dispose(){
    for(const {resolve} of this.pending.values())resolve(null)
    this.pending.clear()
    this.fallback()
  }
  revise(preserveCurrent=false){
    this.revision=this.weather.version
    const current=preserveCurrent?this.sim.period:null
    this.sim.invalidate()
    if(current)this.sim.plans.set(current.k,current)
    for(const {resolve} of this.pending.values())resolve(null)
    this.pending.clear()
  }
  accept(data){
    const task=this.pending.get(data.id)
    if(!task)return
    this.pending.delete(data.id)
    if(data.error){task.reject(Error(data.error));return}
    if(data.revision!==this.revision){task.resolve(null);return}
    try{task.resolve(receivePlan(this.sim,data.packet))}
    catch(e){task.reject(e)}
  }
  request(k){
    if(this.sim.plans.has(k))return Promise.resolve(this.sim.plans.get(k))
    if(!this.worker)return Promise.resolve(this.sim.plan(k))
    for(const p of this.pending.values())if(p.k===k)return p.promise
    const data={id:++this.id,k,revision:this.revision,seed:this.seed,mode:this.weather.mode,
                events:this.weather.events}
    if(!this.inited){Object.assign(data,this.scene);this.inited=true}
    let accept,fail
    const promise=new Promise((resolve,reject)=>{accept=resolve;fail=reject})
    this.pending.set(data.id,{k,promise,resolve:accept,reject:fail})
    this.worker.postMessage(data)
    return promise
  }
  async prepare(ms){
    const k=block(ms)
    const work=[this.request(k)]
    if(block(ms+3500)>k)work.push(this.request(k+1))
    return (await Promise.all(work))[0]
  }
  ready(ms){
    return this.sim.plans.has(block(ms))&&this.sim.plans.has(block(ms+STEP))
  }
  planAhead(ms,rate=1){
    const k=block(ms)
    if(block(ms+Math.max(51,rate*6)*1000)<=k||this.sim.plans.has(k+1)||this.pending.size)return
    this.request(k+1).catch(e=>{this.error=e})
  }
  frame(state){
    const all=this.sim.frame(state.ms)
    const commerce=this.sim.commerce(state.ms,all)
    const world=this.sim.houses.frame(state,commerce,all)
    return {...world,all,commerce}
  }
}

