import {limit,smoothstep} from '../math.js'

// Positive excess means a planted ankle would require a longer leg.
// Begin lowering the pelvis during the last 2% of knee extension. Both
// the height and its slope stay continuous when stepping down a curb.
export function pelvisDrop(excess,length){
  const margin=.02*length
  if(excess<=-margin)return 0
  return excess>=margin?excess:(excess+margin)**2/(4*margin)
}

// Two rigid segments in metres. The pole is a direction in the same frame
// as the endpoints. Pick a perpendicular when the pole lies on the bone.
export function solveJoint(origin,end,first,last,pole){
  const dx=end[0]-origin[0],dy=end[1]-origin[1],dz=end[2]-origin[2]
  const distance=Math.hypot(dx,dy,dz)
  const x=distance?dx/distance:0,y=distance?dy/distance:0,z=distance?dz/distance:-1
  const dot=x*pole[0]+y*pole[1]+z*pole[2]
  let u=pole[0]-dot*x,v=pole[1]-dot*y,w=pole[2]-dot*z
  let length=Math.hypot(u,v,w)
  if(length<1e-9){
    if(Math.abs(x)<.9){u=0;v=z;w=-y}
    else {u=-y;v=x;w=0}
    length=Math.hypot(u,v,w)
  }
  const span=limit(distance,Math.abs(first-last)+.00003,first+last-.00003)
  const along=(first*first-last*last+span*span)/(2*span)
  const bend=Math.sqrt(Math.max(0,first*first-along*along))/length
  return [origin[0]+x*along+u*bend,origin[1]+y*along+v*bend,origin[2]+z*along+w*bend]
}

// Slide the shoulder blade forward as the arm reaches extension. Only a
// free hand may move off its target. A fixed grip stays on the handlebar.
export function armReach(shoulder,wrist,span,protract,free,minimum=0){
  const dx=wrist[0]-shoulder[0],dy=wrist[1]-shoulder[1],dz=wrist[2]-shoulder[2]
  const distance=Math.hypot(dx,dy,dz)
  const shift=protract*limit(distance-span+.010,0,.048)*smoothstep(span-.012,span-.001,distance)
  const at=d=>distance?[shoulder[0]+dx*d/distance,shoulder[1]+dy*d/distance,shoulder[2]+dz*d/distance]:
    [shoulder[0],shoulder[1],shoulder[2]-d]
  const reach=distance-shift
  const length=free?limit(reach,minimum,span-.0002):reach
  return {shoulder:shift?at(shift):shoulder,wrist:length===reach?wrist:at(shift+length),
    excess:Math.max(0,length-span)}
}
