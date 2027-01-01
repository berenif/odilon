// The road spline follows the rear axle. For a heading change dθ, the
// left contact patch moves ds−track·dθ, the right one ds+track·dθ. The
// front also moves laterally by wheelbase·dθ. Tabulate the differences to
// the common centreline once per path. Seeking never integrates from time 0.
import {clamp,lerpAngle} from './math.js'
import {frontArc} from '../../shared/vehicle.js'
const paths=new WeakMap(),trips=new WeakMap()
const zero=[0,0,0,0]
const flat=()=>zero
function table(path,rig){
  if(path.yaw.length===1)return flat
  let variants=paths.get(path)
  if(!variants)paths.set(path,variants=new Map())
  if(variants.has(rig))return variants.get(rig)
  const n=Math.ceil(path.length/.029)
  const step=path.length/n,sign=path.reverse?-1:1,ds=step*sign
  const difference=new Float64Array(4*n+4)
  const track=rig.track||0
  let angle=path.angle(0)
  for(let i=0;i<n;i++){
    const a=path.angle((i+1)*step)
    const dtheta=lerpAngle(angle,a,1)-angle
    const l=track*dtheta,dy=rig.wheelbase*dtheta
    const j=i*4
    difference[j+4]=difference[j]  +frontArc(ds-l,dy,sign)-l
    difference[j+5]=difference[j+1]+frontArc(ds+l,dy,sign)+l
    difference[j+6]=difference[j+2]-l
    difference[j+7]=difference[j+3]+l
    angle=a
  }
  function lookup(s){
    const t=clamp(s/step,0,n),i=Math.min(n-1,Math.floor(t)),f=t-i,k=i*4
    return zero.map((_,j)=>difference[k+j]*(1-f)+difference[k+j+4]*f)
  }
  variants.set(rig,lookup)
  return lookup
}
function arc(trip,rig){
  const film=new Map()
  let correction=zero
  for(const ph of trip.phases){
    const lookup=ph.travel?table(ph.path,rig):flat
    if(lookup===flat){
      const offset=correction
      film.set(ph,()=>offset)
      continue
    }
    const a=lookup(ph.from)
    const offset=correction.map((v,j)=>v-a[j])
    const shift=s=>lookup(s).map((v,j)=>v+offset[j])
    film.set(ph,shift)
    correction=shift(ph.to)
  }
  return film
}
// Front left, front right, rear left, rear right. A narrow bike has zero
// track. Synthetic studio tests can supply a centreline distance directly.
export function wheelTravel(q,rig){
  if(!q.trip?.phases||q.along===undefined)return [q.roll,q.roll,q.roll,q.roll]
  let film=trips.get(q.trip)
  if(!film)trips.set(q.trip,film=arc(q.trip,rig))
  const v=film.get(q.phase)(q.along)
  return [q.roll+v[0],q.roll+v[1],q.roll+v[2],q.roll+v[3]]
}

