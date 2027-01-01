import {PRESETS} from './weather.js'
import {Households} from './homes.js'
import {Network} from './network.js'
import {Schedule,dayAt} from './calendar.js'
import {Pavement,BLOCK} from './walking.js'
import {Streets} from './traffic.js'
import {storefront} from './trades.js'
import {mix,ease,lerpAngle,clamp} from './math.js'

export const STEP=100,QUANTUM=BLOCK*1000/STEP
const sec=tick=>tick*(STEP/1000)
const order=(a,b)=>a.start-b.start||(a.id<b.id?-1:a.id>b.id?1:0)
const kinematic=['x','y','z','speed','accel','distance','roll','curvature','seated']

// Times are integer UTC ticks, including on both sides of a DST boundary.
// Trips are immutable solutions of the traffic reservations, so a seek needs
// only a finite look-ahead and never depends on which frames were drawn.
export class Simulation {
  constructor(scene,calendar,{seed=calendar.seed,weather=()=>PRESETS.clear}={}){
    this.scene=scene
    this.graph=new Network(scene);this.schedule=new Schedule(calendar,seed)
    this.seed=seed;this.weather=weather
    this.pavement=new Pavement(this.graph,this.schedule,weather)
    this.street=new Streets(this.pavement)
    this.houses=new Households(this)
    this.plans=new Map()
    this.invalidate()
  }
  invalidate(){
    this.pavement.invalidate();this.street.invalidate();this.plans.clear();this.houses.days.clear()
    this.period=null;this.active=[];this.index=0;this.tick=-Infinity
    this.mirrors=[new Map(),new Map()];this.output=[]
  }
  plan(k){
    if(this.plans.has(k))return this.plans.get(k)
    const a=BLOCK*k,b=a+BLOCK
    const trips=[...this.pavement.during(a,b),...this.street.during(a,b)]
    for(let d=dayAt(a-10800);d<=dayAt(b-10800);d++)
      for(const row of this.houses.day(d))for(const t of row.trips)if(t.end>a&&t.start<b)trips.push(t)
    trips.sort(order)
    if(this.plans.size>3)this.plans.delete(this.plans.keys().next().value)
    const result={k,a,b,trips,domestic:{},staff:{}}
    for(let d=dayAt(a-10800);d<=dayAt(b-10800);d++)result.domestic[d]=this.houses.day(d)
    for(const t of trips)if(t.role==='staff')result.staff[t.shop]=t
    this.plans.set(k,result)
    return result
  }
  warm(ms){
    const t=ms/(1000*BLOCK)
    if(t-Math.floor(t)>.6)this.plan(Math.floor(t)+1)
  }
  // Returns an ephemeral view. The verification harness exercises this
  // same method for every one of the 6,048,000 steps over seven normal days.
  step(tick,detail=true){
    if(!Number.isSafeInteger(tick))throw RangeError('Tick must be an integer')
    const t=sec(tick)
    const k=Math.floor(tick/QUANTUM)
    const period=this.period?.k===k?this.period:this.plan(k)
    if(period!==this.period||tick!==this.tick+1){
      this.period=period;this.index=0
      this.active.length=0
    }
    const a=this.active
    let j=0
    for(let i=0;i<a.length;i++){
      const state=a[i]
      if(state.trip.end>t)a[j++]=state
    }
    a.length=j
    while(this.index<period.trips.length){
      const trip=period.trips[this.index]
      if(trip.start>t)break
      if(trip.end>t)a.push({trip})
      this.index++
    }
    this.tick=tick
    for(let i=0;i<a.length;i++)a[i].trip.sample(t,a[i],detail)
    return a
  }
  cache(tick){
    const mirror=this.mirrors[tick&1]
    mirror.clear()
    for(const state of this.step(tick)){
      mirror.set(state.trip.id,{...state})
    }
  }
  frame(ms){
    const t=ms/STEP,left=Math.floor(t),right=left+1,part=t-left
    if(this.tick<left-18||this.tick>right||this.tick===-Infinity)this.cache(left)
    for(let s=this.tick+1;s<=right;s++)this.cache(s)
    const a=this.mirrors[left&1],b=this.mirrors[right&1]
    const rows=this.output
    let i=0
    const now=ms*.001
    for(const [id,p] of a){
      const q=b.get(id)
      if(!q&&p.trip.end<=now)continue
      const out=rows[i]||{}
      rows[i++]=out
      if(!q||q.phase!==p.phase||p.edge!==q.edge){
        // Evaluate within the sub-step when the two samples straddle
        // a graph joint, a stop or the discontinuity of an action label.
        p.trip.sample(now,out)
      }else{
        Object.assign(out,p)
        for(const key of kinematic)out[key]=mix(p[key],q[key],part)
        out.along=mix(p.along,q.along,part)
        out.yaw=lerpAngle(p.yaw,q.yaw,part)
        out.local=now-p.trip.start;out.elapsed=out.local-p.phase.t
        out.fraction=clamp(out.elapsed/out.phase.dt)
      }
    }
    for(const [id,p] of b){
      if(a.has(id)||p.trip.start>now)continue
      const out=rows[i]||{}
      rows[i++]=p.trip.sample(now,out)
    }
    rows.length=i
    return rows
  }
  doorPositions(states){
    const doors={}
    for(const x of states){
      if(x.trip.type!=='foot')continue
      for(const q of x.trip.intervals){
        if(!q.door||x.local<q.begin-.262)continue
        // The bakery's powered double doors hold briefly after a person
        // has passed. A waiting customer's arrival keeps them open.
        const hold=q.door==='bakery'&&x.trip.role==='customer'?1.61:0
        if(x.local>q.end+.24+hold)continue
        const share=ease(q.begin-.262,q.begin+.734,x.local)*ease(q.end+.24+hold,q.end-.549+hold,x.local)
        doors[q.door]=Math.max(doors[q.door]||0,share)
      }
    }
    return doors
  }
  commerce(ms,states){
    const t=ms*.001
    const staff=this.plan(Math.floor(t/BLOCK)).staff
    const shops={},doors=this.doorPositions(states)
    for(const k of Object.keys(this.schedule.data.shops))shops[k]=storefront(staff[k],t)
    return {shops,doors,display:{florist:shops.florist.front,market:shops.market.front},cafe:shops.cafe.covers}
  }
}

