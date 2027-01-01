// Space-time reservations. Each straight cruise is exact. A speed change is
// bounded by chords with acceleration error no larger than a * dt² / 8.
// Street actors can only be delayed while still outside the camera coverage.
import {clamp} from './math.js'
const branch=(yaw,reference)=>reference+Math.atan2(Math.sin(yaw-reference),Math.cos(yaw-reference))
function step(piece,trip,start,end,x,y,X,Y,theta,pad){
  const dt=end-start
  if(dt<=1e-8)return
  const road=trip.type!=='foot'
  const f=trip.fleet
  const dx=Math.cos(theta),dy=Math.sin(theta)
  const width=road?.5*f.width:trip.radius
  const length=road?.5*(f.front+f.back):width
  const shift=road?.5*(f.front-f.back):0
  x+=dx*shift;y+=dy*shift;X+=dx*shift;Y+=dy*shift
  const vx=(X-x)/dt,vy=(Y-y)/dt
  const rx=pad+(road?Math.abs(dx)*length+Math.abs(dy)*width:width)
  const ry=pad+(road?Math.abs(dy)*length+Math.abs(dx)*width:width)
  piece.push({start,end,x,y,vx,vy,dx,dy,pad,l:length,w:width,
    left:Math.min(x,X)-rx,bottom:Math.min(y,Y)-ry,right:Math.max(x,X)+rx,top:Math.max(y,Y)+ry})
}
export function traceTrip(trip){
  if(trip.trace)return trip.trace
  const trace=[],a={},b={}
  const road=trip.type!=='foot'
  function cut(start,end,variable=false,rotation=false,contact=false){
    const speedBound=variable?3.7:contact?2.8:0
    const n=Math.max(1,Math.ceil((end-start)*(variable||contact?3.6:rotation?2.6:0)))
    const dt=(end-start)/n
    trip.local(start,a,false)
    for(let i=1;i<=n;i++){
      const t=start+dt*i
      trip.local(Math.min(t,end-1e-7),b,false)
      let turn=0,theta=0
      if(road){
        turn=branch(b.yaw,a.yaw)-a.yaw
        theta=a.yaw+turn*.5
      }
      const pad=speedBound*dt*dt*.125+(road?Math.abs(turn)*trip.fleet.front*.541+.01:0.)
      step(trace,trip,t-dt,t,a.x,a.y,b.x,b.y,theta,pad)
      a.x=b.x;a.y=b.y;a.yaw=b.yaw
    }
  }
  for(const ph of trip.phases){
    const {path,from,to,travel:t}=ph
    if(!t){
      if(ph.data?.seat){
        cut(ph.t,ph.t+1.52,false,false,true)
        cut(ph.t+1.52,ph.t+ph.dt-1.52)
        cut(ph.t+ph.dt-1.52,ph.t+ph.dt,false,false,true)
      }else cut(ph.t,ph.t+ph.dt)
      continue
    }
    const marks=[0,t.rise,t.downAt,t.duration]
    for(const s of path.s)if(s>from&&s<to)marks.push(t.timeAt(s-from))
    marks.sort((a,b)=>a-b)
    let prev=0
    for(const next of marks){
      if(next<=prev+1e-7)continue
      cut(ph.t+prev,ph.t+next,prev<t.rise-1e-7||next>t.downAt+1e-7,road&&path.yaw.length>1)
      prev=next
    }
  }
  trip.trace=trace
  return trace
}
function startIndex(trace,time){
  let a=0,b=trace.length
  while(a<b){
    const i=(a+b)>>1
    if(trace[i].end<time)a=i+1
    else b=i
  }
  return a
}
function personConflict(a,b,from,until,delta,padding){
  const r=a.w+b.w+a.pad+b.pad+padding
  const dx=a.x+a.vx*(from-a.start)-b.x-b.vx*(from-delta-b.start)
  const dy=a.y+a.vy*(from-a.start)-b.y-b.vy*(from-delta-b.start)
  const u=a.vx-b.vx,v=a.vy-b.vy
  const k=clamp(-(dx*u+dy*v)/(u*u+v*v+1e-15),0,until-from)
  const sep=(dx+k*u)**2+(dy+k*v)**2
  return sep<r*r?from+k:null
}
function boxConflict(a,b,from,until,delta,following){
  const x=b.x+b.vx*(from-delta-b.start)-a.x-a.vx*(from-a.start)
  const y=b.y+b.vy*(from-delta-b.start)-a.y-a.vy*(from-a.start)
  const u=b.vx-a.vx,v=b.vy-a.vy
  const co=a.dx*b.dx+a.dy*b.dy,cs=Math.abs(co),sn=Math.abs(a.dx*b.dy-a.dy*b.dx)
  let lo=0,hi=until-from
  const margin=.256+a.pad+b.pad
  function restrict(i,j,r){
    if(Math.abs(j)<.000001)return Math.abs(i)<=r
    const m=(-r-i)/j,n=(r-i)/j
    lo=Math.max(lo,Math.min(m,n))
    hi=Math.min(hi,Math.max(m,n))
    return hi>=lo
  }
  if(following&&co>.947){
    const lateral=a.dx*y-a.dy*x, drift=a.dx*v-a.dy*u
    const sameLane=Math.min(Math.abs(lateral),Math.abs(lateral+drift*hi))<1.799
    if(sameLane){
      const vx=a.dx*x+a.dy*y, dv=a.dx*u+a.dy*v
      const speed=vx>0?a.dx*a.vx+a.dy*a.vy:b.dx*b.vx+b.dy*b.vy
      const buffer=1.72+1.131*Math.max(speed,0)+.16*Math.max(0,-Math.sign(vx)*dv)**2
      const safe=a.l+b.l+buffer
      if(Math.min(Math.abs(vx),Math.abs(vx+dv*hi))<safe||vx*(vx+dv*hi)<=0)return from
    }
  }
  if(!restrict(a.dx*x+a.dy*y,a.dx*u+a.dy*v,a.l+b.l*cs+b.w*sn+margin))return null
  if(!restrict(a.dx*y-a.dy*x,a.dx*v-a.dy*u,a.w+b.w*cs+b.l*sn+margin))return null
  if(!restrict(b.dx*x+b.dy*y,b.dx*u+b.dy*v,b.l+a.l*cs+a.w*sn+margin))return null
  if(!restrict(b.dx*y-b.dy*x,b.dx*v-b.dy*u,b.w+a.w*cs+a.l*sn+margin))return null
  return from+lo
}
function sweptLoad(a,b){
  if(!a.exclusions)return null
  for(const window of a.exclusions){
    const from=a.start+window.a-b.start,to=a.start+window.b-b.start
    if(from>=b.duration||to<=0)continue
    const points=traceTrip(b)
    for(let i=startIndex(points,from);i<points.length&&points[i].start<=to;i++){
      const p=points[i],lo=Math.max(from,p.start),hi=Math.min(to,p.end)
      const reach=p.w+p.pad+.079
      const x=p.x+(lo-p.start)*p.vx,X=x+(hi-lo)*p.vx
      const y=p.y+(lo-p.start)*p.vy,Y=y+(hi-lo)*p.vy
      if(Math.min(x,X)<=window.x1+reach&&Math.max(x,X)>=window.x0-reach&&
          Math.min(y,Y)<=window.y1+reach&&Math.max(y,Y)>=window.y0-reach)return lo+b.start
    }
  }
  return null
}
// Returns the UTC second at which two trips would first compete for space.
export function conflict(a,b,{padding=.059,following=true,doors=true}={}){
  if(a.end<=b.start||b.end<=a.start)return null
  const foot=a.type==='foot'
  if(foot!==(b.type==='foot'))throw Error('Use crossing reservations for mixed traffic')
  const delta=b.start-a.start
  if(foot&&(a.exclusions||b.exclusions)){
    const overlap=sweptLoad(a,b)??sweptLoad(b,a)
    if(overlap!==null)return overlap
  }
  if(foot&&doors){
    for(const p of a.intervals){
      if(!p.door)continue
      for(const q of b.intervals){
        if(p.door===q.door&&p.begin<q.end+delta&&q.begin+delta<p.end)return Math.max(a.start+p.begin,b.start+q.begin)
      }
    }
  }
  if(foot&&a.rainGear&&b.rainGear)padding+=.631
  const A=traceTrip(a),B=traceTrip(b)
  let i=delta<=0?0:startIndex(A,delta),j=delta>=0?0:startIndex(B,-delta)
  const pad=foot?padding:following?16:.337
  while(i<A.length&&j<B.length){
    const p=A[i],q=B[j]
    const from=Math.max(p.start,q.start+delta),until=Math.min(p.end,q.end+delta)
    if(until>from&&q.right+pad>=p.left&&q.top+pad>=p.bottom&&p.right+pad>=q.left&&p.top+pad>=q.bottom){
      const hit=foot?personConflict(p,q,from,until,delta,padding):boxConflict(p,q,from,until,delta,following)
      if(hit!==null)return a.start+hit
    }
    if(p.end<=q.end+delta)i++
    if(p.end>=q.end+delta)j++
  }
  return null
}
export function blocked(trip,others,options){
  for(const q of others){
    if(trip===q||trip.end<=q.start||q.end<=trip.start)continue
    const at=conflict(trip,q,options)
    if(at!==null)return {other:q,at}
  }
  return null
}
export function intervals(trips,select=null){
  const groups={}
  for(const t of trips)for(const e of t.intervals){
    if(select&&!select.includes(e.kind))continue
    const rows=groups[e.kind]||=[]
    rows.push({start:t.start+e.begin,end:t.start+e.end,owner:t.id})
  }
  for(const list of Object.values(groups))list.sort((a,b)=>a.start-b.start)
  return groups
}
export function firstOverlap(times,start,end,pad=0){
  if(times)for(let i=0;i<times.length;i++){
    const q=times[i]
    if(q.start>=end+pad)return null
    if(q.end>start-pad)return q
  }
  return null
}

