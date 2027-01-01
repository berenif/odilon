// Rear access and transfer of the same parcel, in metres in the van frame.
// The shutter consists of individual aluminum sections following a curved rail.
import {ease,plus,mix,lerp3} from './math.js'
import {affine,point,mult} from './pose.js'
import {localPoint,on} from './skeleton.js'

export const RETRIEVE=2.132
export function tailgate(q){
  if(q.trip.loadAt===undefined)return {open:0,extension:0,tl:-Infinity}
  const tl=q.local-q.trip.loadAt
  // The left palm enters the 49 mm detection range on Roll.03.
  // The opening delay and spring return follow this measured reach.
  const open=ease(.266,1.787,tl)*(1-ease(5.96,7.752,tl))
  const extension=ease(1.658,2.127,tl)*(1-ease(3.399,4.163,tl))
  return {open,extension,tl}
}
export function cargoPose(r,q,parts){
  const c=r.cargo,{open,extension}=tailgate(q)
  const h=c.base+c.count*c.pitch
  const length=Math.PI*.5*c.radius
  for(let j=0;j<c.count;j++){
    const name='Roll.'+String(j).padStart(2,'0'),v=r.pivots[name]
    const travel=v[2]+open*c.count*c.pitch-h
    if(travel<=0){
      parts[name]=affine([0,0,travel+h-v[2]])
    }else{
      const angle=Math.min(Math.PI*.5,travel/c.radius)
      const x=v[0]+c.radius*(1-Math.cos(angle))+Math.max(0,travel-length)
      const z=h+c.radius*Math.sin(angle)
      parts[name]=on(r,name,[x,0,z],0,angle)
    }
  }
  parts['Cargo.Sled']=affine([-extension*c.length,0,0])
}
function parcelLocal(c,t){
  const extension=ease(1.658,2.127,t)*(1-ease(3.399,4.163,t))
  return plus(c.parcel,[-c.length*extension,0,0])
}
export function loadedParcel(van,car,q){
  const {tl}=tailgate(q)
  if(q.trip.loadAt===undefined||tl>=RETRIEVE)return null
  const pos=parcelLocal(van.cargo,tl)
  const matrix=mult(car.pose[0],affine(pos))
  return {key:'box',matrix,p:point(matrix,[0,0,0]),casts:false,reflect:false,shade:.851,room:.656}
}
// Use a gripped object with its true metric size, independent of the worker.
export function takeFromShelf(van,frame,yaw,q,world,k){
  const vehicle=world.all.find(c=>c.trip.appointment===q.trip.id)
  if(!vehicle)return null
  const car=affine([vehicle.x,vehicle.y,vehicle.z],vehicle.yaw)
  const t=q.elapsed
  const target=localPoint(frame,point(car,parcelLocal(van.cargo,t)))
  const pull=ease(2.518,3.546,t)
  const delta=(vehicle.yaw-yaw)*(1-ease(2.946,3.995,t))
  const rise=.037*(ease(RETRIEVE,2.501,t)-ease(3.157,3.852,t))
  const centre=plus(lerp3(target,[.396,0,1.176],pull),[0,0,rise])
  const relative=affine(centre,delta,0,0,[1/k,1/k,1/k])
  const touch=ease(.891,RETRIEVE,t)
  return {relative,touch,visible:t>=RETRIEVE,
    lean:mix(.412,.042,pull)*touch+.143*ease(.029,.247,t)*(1-ease(.38,1.17,t))}
}


// Rotate the fitted fingers onto a flat carton wall. Values are measured
// from the extrema of each sculpted hand about its canonical grip point,
// before application of the individual body scale. Left and right hands
// have different curls. The tangent reference is the outside surface.
export function wallGrip(r,s,matrix,along=0,receiver=false,spread=0,lift=0){
  const female=r.female,left=s===1
  const pad=left?(female?.00861:.00932):(female?.01163:.01248)
  const reach=left?(female?.27:.32):(female?.445:.495)
  const rotation=left?(female?-.06:-.11):(female?-.16:-.21)
  const invert=receiver?-1:1
  const tangent=.2541+pad*r.scale+spread
  const p=point(matrix,[along,invert*s*tangent,-.136+lift])
  const yaw=Math.atan2(matrix[4]*invert,matrix[0]*invert)
  return [s,p,-1.376,rotation*s,yaw+reach*s]
}

// The counter on the chamfer has a real 1.448 m glass case. Bridge it in
// three stages. In the other shops both workers can hold opposite corners.
export function receipt(scene,q,frame,k,yaw){
  const shift=q.trip,agent=shift.role==='staff',s=shift.shop
  if(!shift.delivery)return null
  const t=q.local-(shift.delivery.at-shift.start),action=q.phase.action
  if(agent){
    if(!['receive','putAway','unpack'].includes(action)||t<1.713)return null
  }else if(!['carry','deliver'].includes(action))return null
  const caseTop=s==='bakery',release=5.84
  const a=scene.nodes[s+'Counter'].p,b=scene.nodes[s+'Till'].p
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
  const contact=caseTop?mix(.735,length-.703,ease(3.157,7.96,t)):length*.5
  const z=caseTop?1.69:1.291
  const handover=[a[0]+dx*contact/length,a[1]+dy*contact/length,z]
  const angle=Math.atan2(dy,dx)
  const settle=ease(1.071,3.126,t)
  // The salesperson leaves the carton supported by the glass until
  // ready to step away. Lift clear before turning, lower it behind the case.
  const away=action==='receive'?q.elapsed-q.phase.dt:action==='putAway'?q.elapsed:9
  const raise=caseTop?ease(-1.662,.046,t)*(agent?1-ease(-.261,.812,away):1-ease(8.412,9.94,t)):0
  const slide=agent?(caseTop?1-ease(-1.882,-1.113,away):1-ease(7.741,8.513,t)):settle
  const unload=action==='unpack'?ease(.725,3.14,q.elapsed):0
  const p=[.396-.018*unload,0,mix(1.176-.082*unload,(z+.062-frame[11])/k,raise)]
  const centre=lerp3(p,localPoint(frame,handover),slide)
  const localAngle=agent?Math.PI:0
  const difference=Math.atan2(Math.sin(angle-yaw-localAngle),Math.cos(angle-yaw-localAngle))
  // The receiving worker faces the opposite direction. A half-turn in the
  // local packet preserves the same world pose at the ownership change.
  const matrix=affine(centre,localAngle+difference*slide,0,0,[1/k,1/k,1/k])
  const amount=agent?ease(caseTop?4.663:1.714,release,t)*(1-ease(3.141,4.528,action==='unpack'?q.elapsed:0)):
    1-ease(release,caseTop?6.981:7.491,t)
  const along=(agent?1:-1)*mix(.0,caseTop?.179:.128,slide)
  return {visible:(agent?t>=release:t<release)&&!(action==='unpack'&&q.elapsed>=5.62),
    owner:shift.delivery.owner,along,agent,amount,matrix,
    lean:.042+slide*(caseTop?.111:.169)*amount+.176*unload}
}

