// Every phase is an integral of velocity. The simulation evaluates these
// trajectories on a 100 ms UTC lattice, irrespective of how often we paint.
import {clamp,smooth,lerpAngle,ease} from './math.js'
const sumSmooth=t=>t*t*t*(1-.5*t)  // integral of smooth(t)
const timeFor=(initial,final,limit)=>1.5*Math.abs(final-initial)/limit
export class Speed{
  constructor(length,limit,initial=0,final=0,up=1.96,down=2.61){
    if(!(length>0&&limit>0&&initial>=0&&final>=0&&up>0&&down>0&&Math.max(initial,final)<=limit+1e-6))
      throw RangeError('Illegal speed or length '+[length,limit,initial,final])
    const square=(length/.75+initial**2/up+final**2/down)/(1/up+1/down)
    const v=Math.min(limit,Math.sqrt(square))
    if(v+1e-5<Math.max(initial,final))throw RangeError('Insufficient distance to change speed '+[length,initial,final])
    this.v0=initial;this.v1=final;this.v=v;this.length=length
    this.rise=timeFor(initial,v,up)
    const fall=timeFor(v,final,down)
    this.upMetres=(initial+v)*this.rise*.5
    this.endCruise=length-(final+v)*fall*.5
    this.downAt=this.rise+Math.max(0,this.endCruise-this.upMetres)/v
    this.duration=this.downAt+fall
  }
  distance(t){
    if(t<=0)return 0
    if(t>=this.duration)return this.length
    if(t<this.rise)return this.v0*t+(this.v-this.v0)*this.rise*sumSmooth(t/this.rise)
    if(t<this.downAt)return this.upMetres+this.v*(t-this.rise)
    const h=this.duration-this.downAt,q=t-this.downAt
    return this.endCruise+this.v*q+(this.v1-this.v)*h*sumSmooth(q/h)
  }
  evaluate(t,out){
    out.speed=this.v;out.accel=0
    if(t<=0)out.speed=this.v0
    else if(t>=this.duration)out.speed=this.v1
    else if(t<this.rise){
      const f=t/this.rise
      out.speed=this.v0+(this.v-this.v0)*smooth(f)
      out.accel=(this.v-this.v0)*6*f*(1-f)/this.rise
    }else if(t>this.downAt){
      const h=this.duration-this.downAt,u=(t-this.downAt)/h
      out.speed=this.v+(this.v1-this.v)*smooth(u)
      out.accel=(this.v1-this.v)*6*u*(1-u)/h
    }
    return this.distance(t)
  }
  timeAt(s){
    if(s<=0)return 0
    if(s>=this.length)return this.duration
    if(s>=this.upMetres&&s<=this.endCruise)return this.rise+(s-this.upMetres)/this.v
    let a=0,b=this.duration
    for(let i=0;i<33;i++){
      const c=(a+b)*.5
      if(this.distance(c)<s)a=c
      else b=c
    }
    return (a+b)*.5
  }
}
function select(phases,t){
  let a=0,b=phases.length
  while(b-a>1){const i=(a+b)>>1;if(phases[i].t<=t)a=i;else b=i}
  return phases[a]
}
const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
export class Trip{
  constructor(id,asset,seed,attributes={}){
    this.id=id;this.asset=asset;this.seed=seed;this.type='foot';this.role='walker'
    this.start=0;this.length=0;this.duration=0;this.end=0;this.roll=0
    this.phases=[];this.events=[];this.intervals=[];this.last=null
    this.radius=.258;this.extra=null
    Object.assign(this,attributes)
  }
  anchor(start){this.start=start;this.end=start+this.duration;return this}
  join(p,path,s){
    if(!this.last)return
    if(gap(this.last,p)>.00025)throw Error('Teleport '+this.id+' into '+path.beg+' by '+gap(this.last,p)+' m')
    const old=this.last
    if(old.path!==path){
      const fromRest=old.along<.0001&&old.speed===0&&old.path.beg===path.beg
      if(s>.0001||!fromRest&&(Math.abs(old.along-old.path.length)>.0001||old.path.end!==path.beg))
        throw Error('Invalid transition '+this.id+' '+old.path.end+' → '+path.beg)
    }else if(Math.abs(old.along-s)>.0001)throw Error('Discontinuous distance on '+this.id)
    const phase=this.phases.at(-1)
    if(phase&&!phase.travel)phase.outYaw=p.yaw
  }
  go(path,options={}){
    const {from=0,to=path.length,speed=1.28,v0=0,v1=0,a=1.96,b=2.61,action='walk',data=null}=options
    if(to>path.length+.0001||from<-.0001)throw Error('Path limit crossed '+this.id)
    const travel=new Speed(to-from,speed,v0,v1,a,b)
    const begin=path.at(from),end=path.at(to)
    this.join(begin,path,from)
    if(this.last&&Math.abs(v0-this.last.speed)>.001)throw Error('Speed step '+this.id+' '+[v0,this.last.speed])
    const dir=path.reverse?-1:1
    const phase={t:this.duration,dt:travel.duration,from,to,travel,path,dist:this.length,roll:this.roll,dir,action,data}
    this.phases.push(phase)
    this.duration+=travel.duration;this.end=this.start+this.duration
    this.length+=to-from;this.roll+=dir*(to-from)
    end.path=path;end.speed=v1;this.last=end
    return this
  }
  hold(dt,action='idle',yaw=null,data=null){
    if(dt<0)throw Error('Negative wait '+this.id)
    if(dt<.00001)return this
    const p=this.last
    if(!p||p.speed>.001)throw Error('Wait without stop '+this.id)
    const phase={t:this.duration,dt,from:p.along,to:p.along,path:p.path,dist:this.length,roll:this.roll,
      dir:p.path.reverse?-1:1,travel:null,action,data,inYaw:p.yaw,yaw:yaw??p.yaw,outYaw:yaw??p.yaw}
    this.duration+=dt;this.end=this.start+this.duration
    this.phases.push(phase)
    this.last={...p,yaw:phase.yaw}
    return this
  }
  // Start of a stationary shift at a known node, or a resident at home.
  stand(path,s=0,yaw=null){
    if(this.last)throw Error('Duplicate start '+this.id)
    const p=path.at(s)
    p.speed=0;p.path=path
    if(yaw!==null)p.yaw=yaw
    this.last=p
    return this
  }
  note(kind,data={},at=this.duration){
    this.events.push({kind,...data,at})
    return this
  }
  occupy(kind,begin,end,detail={}){
    if(!(end>=begin&&Number.isFinite(end-begin)))throw Error('Invalid occupancy '+kind)
    this.intervals.push({kind,begin,end,...detail})
    return this
  }
  // Relative to entry into the street. A path can occur more than once.
  reach(path,s,after=-.0001){
    for(const k of this.phases)if(k.path===path&&k.travel&&k.t+k.dt>=after&&s>=k.from-.00001&&s<=k.to+.00001){
      const x=k.t+k.travel.timeAt(s-k.from)
      if(x>=after-.000001)return x
    }
    throw Error('Missing waypoint '+this.id+' '+path.parts+' '+s)
  }
  sample(sec,out={},detail=true){
    return this.local(sec-this.start,out,detail)
  }
  local(sec,out={},detail=true){
    const t=clamp(sec,0,this.duration),ph=select(this.phases,t),elapsed=t-ph.t
    out.trip=this;out.phase=ph;out.local=t;out.elapsed=elapsed;out.fraction=elapsed/ph.dt
    out.speed=0;out.accel=0
    const ds=ph.travel?ph.travel.evaluate(elapsed,out):0
    ph.path.at(ph.from+ds,out,detail)
    out.distance=ph.dist+ds;out.roll=ph.roll+ph.dir*ds;out.reverse=ph.dir<0
    out.seated=0
    if(!ph.travel){
      if(ph.data?.seat){
        const {seat}=ph.data
        const f=ease(0,1.52,elapsed)*ease(ph.dt,ph.dt-1.52,elapsed)
        out.x+=(seat[0]-out.x)*f
        out.y+=(seat[1]-out.y)*f
        // Clear the curved chair back during the last part of the transfer.
        if(ph.data.place==='chair'&&(this.home==='L2C'||this.home==='L3C')){
          const arch=.16*f*(1-f)
          out.x+=Math.cos(ph.yaw)*arch;out.y+=Math.sin(ph.yaw)*arch
        }
        out.seated=f
      }
      const limit=Math.min(ph.dt*.5,this.type==='foot'?.633:.903)
      out.yaw=lerpAngle(lerpAngle(ph.inYaw,ph.yaw,ease(0,limit,elapsed)),ph.outYaw,ease(ph.dt-limit,ph.dt,elapsed))
      if(this.type!=='foot')out.curvature=0
    }
    return out
  }
}
// Clip a linear path to the exact curb interval. Each walking request reserves
// both ramps. A pedestrian already on the crossing always retains priority.
export function onFoot(trip,path,speed,options={}){
  const {v0=0,v1=0,from=0,to=path.length}=options
  const start=trip.duration
  trip.go(path,{speed,v0,v1,a:2.259,b:2.719,...options})
  const travel=trip.phases.at(-1).travel
  for(const e of path.edges){
    if(e.end<from||e.s>to)continue
    if(e.r.kind==='crossing'){
      const id=e.r.crossing
      const lo=start+travel.timeAt(Math.max(e.s,from)-from)
      const hi=start+travel.timeAt(Math.min(e.end,to)-from)
      // A change of pace can split the travel, never the right of way.
      const prev=trip.intervals.at(-1),ev=trip.events.at(-1)
      if(prev?.edge===e.id&&prev.kind===id&&ev?.kind==='cross'&&Math.abs(prev.end-lo)<1e-6){
        prev.end=hi;ev.until=hi
      }else if(hi>lo){
        trip.occupy(id,lo,hi,{crossing:true,edge:e.id})
        trip.note('cross',{zone:id,until:hi},lo)
      }
    }
    const outside=['threshold','queue'].includes(e.r.kind)||/^(tend|push|release)/.test(e.id)
    if(outside&&e.r.door){
      const door=e.r.door,enters=e.to===door+'Door',s=enters?e.end:e.s
      if(s>to+.00001||s<from-.00001)continue
      const x=start+travel.timeAt(s-from)
      trip.note(enters?'enter':'exit',{door},x)
      // Inward single leaves project into the aisle for another metre.
      // Keep that side open until the slowest walker has cleared the panel.
      const single=['cafe','market','florist'].includes(door)
      trip.occupy(door+'Door',x-(single&&!enters?2.42:1.42),x+(single&&enters?2.31:1.31),{door})
    }
  }
  return trip
}
export function vehicleSpec(scene,id,asset,seed,attributes={}){
  const fleet=scene.fleet[asset],type=asset==='cycle'?'cycle':asset==='scooter'?'scooter':'car'
  if(!fleet)throw Error('Unknown vehicle '+asset)
  return new Trip(id,asset,seed,{type,role:'driver',fleet,radius:fleet.width*.5,...attributes})
}

