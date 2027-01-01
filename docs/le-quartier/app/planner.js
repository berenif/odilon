import {Simulation} from './simulation.js'
import {Weather} from './weather.js'
import {sendPlan} from './exchange.js'

// The worker has no rendering loop or wall clock. It solves the exact same
// reservations which the week test exercises on the main Node.js thread.
let sim,weather
self.onmessage=({data})=>{
  const {scene,calendar,seed,k,mode,events,revision,id}=data
  try{
    if(scene){
      weather=new Weather({seed,mode,history:events})
      sim=new Simulation(scene,calendar,{seed,weather:t=>weather.departures(t)})
    }
    if(!sim)throw Error('Missing world')
    if(sim.revision!==revision){
      weather.mode=mode;weather.events=events
      sim.invalidate();sim.revision=revision
    }
    self.postMessage({id,revision,packet:sendPlan(sim.plan(k))})
  }catch(e){self.postMessage({id,revision,error:String(e.stack||e.message)})}
}

