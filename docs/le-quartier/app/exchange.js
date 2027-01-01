// Worker transport for a single four-minute interval. Appearance, scene
// surfaces, paths and geometry stay cached. Only changes to the timetable
// cross the thread boundary. No binary renderer or alternate simulation.
import {Trip,Speed} from './kinematics.js'
export function sendPlan(plan){
  const paths=[],table=new Map()
  function index(p){
    if(!table.has(p)){
      table.set(p,paths.length)
      paths.push([p.parts,p.offset,p.bends])
    }
    return table.get(p)
  }
  const trips=plan.trips.map(t=>{
    const {last,trace,phases,displays,...s}=t
    if(displays)s.displays=displays.map(x=>({...x,movement:phases.indexOf(x.movement)}))
    s.phases=phases.map(x=>({...x,path:index(x.path)}))
    return s
  })
  const domestic={}
  for(const [date,homes] of Object.entries(plan.domestic)){
    domestic[date]=homes.map(({r,trips,link})=>({
      r,trips:trips.map(t=>t.id),
      link:link?{outward:{start:link.outward.start},homeward:{end:link.homeward.end}}:null
    }))
  }
  return {k:plan.k,a:plan.a,b:plan.b,trips,paths,domestic}
}
export function receivePlan(sim,packet){
  const {k,a,b,domestic,trips}=packet
  const paths=packet.paths.map(([parts,offset,bends])=>sim.graph.path(parts,offset,bends))
  const folder=new Map(),staff={}
  for(const trip of trips){
    Object.setPrototypeOf(trip,Trip.prototype)
    folder.set(trip.id,trip)
    if(trip.role==='staff')staff[trip.shop]=trip
    for(const phase of trip.phases){
      phase.path=paths[phase.path]
      if(phase.travel)Object.setPrototypeOf(phase.travel,Speed.prototype)
    }
    if(trip.displays)for(const d of trip.displays)d.movement=trip.phases[d.movement]
  }
  for(const homes of Object.values(domestic))
    for(const home of homes)home.trips=home.trips.map(k=>folder.get(k)).filter(Boolean)
  const plan={k,a,b,domestic,trips,staff}
  if(sim.plans.size>3)sim.plans.delete(sim.plans.keys().next().value)
  sim.plans.set(k,plan)
  return plan
}

