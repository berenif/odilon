// Pose in the mesh's own rest frame. Transforms run from the unposed
// Blender mesh to the active joint. All angles are radians.
import {affine,mult,pivot,vector,point,identity,joint,ik,basis} from './pose.js'
import {plus,minus,scale,len3,unit,cross,dot,lerp3,clamp,ease} from './math.js'

export const sides=[1,-1]
export const suffix=s=>s>0?'.L':'.R'
export const at=(p,yaw=0,pitch=0,roll=0)=>pivot(p,p,affine(undefined,yaw,pitch,roll))
export const on=(r,name,p,yaw=0,pitch=0,roll=0)=>pivot(p,r.pivots[name],affine(undefined,yaw,pitch,roll))
export function actor(r,frame,parts,extra={}){
  const pose=r.joints.map(k=>mult(frame,parts[k]||(r.grasp?.[k]&&parts[r.parents[k]])||parts.Root||identity))
  return {key:r.key,p:point(frame,[0,0,0]),pose,...extra}
}
export function localPoint(frame,p){
  // Inverse of a uniform-scale body frame.
  const v=minus(p,[frame[3],frame[7],frame[11]])
  const k=1/(frame[0]**2+frame[4]**2+frame[8]**2)
  return [0,1,2].map(i=>k*(frame[i]*v[0]+frame[i+4]*v[1]+frame[i+8]*v[2]))
}
export function axisTurn(p,v,t){
  const a=unit(v),c=Math.cos(t),s=Math.sin(t)
  const turn=x=>plus(plus(scale(x,c),scale(cross(a,x),s)),scale(a,dot(a,x)*(1-c)))
  return pivot(p,p,basis([0,0,0],turn([1,0,0]),turn([0,1,0]),turn([0,0,1])))
}
export function legLength(r){
  const b=r.pivots
  return b['Thigh.L'][2]-b['Foot.L'][2]
}
export function humanBody(r,b){
  const rest=r.pivots
  const hips=on(r,'Hips',b.hip,b.twist||0,b.bend||0,b.tilt||0)
  const chest=on(r,'Chest',point(hips,rest.Chest),b.chestYaw||0,b.spine||0,b.shoulders||0)
  const head=on(r,'Head',point(chest,rest.Head),b.glance||0,b.gaze||0,b.nod||0)
  return {Root:identity,Hips:hips,Chest:chest,Head:head}
}
export function leg(r,pose,s,endpoint,pole=[1,0,0],hem=null){
  const t=suffix(s),U='Thigh'+t,L='Shin'+t,F='Foot'+t
  const b=r.pivots
  const h=point(pose.Hips,b[U])
  const p=point(endpoint,b[F])
  const mid=ik(h,p,len3(minus(b[U],b[L])),len3(minus(b[L],b[F])),pole)
  pose[U]=joint(h,mid,b[U])
  pose[L]=joint(mid,p,b[L])
  pose[F]=endpoint
  if(b['Tail'+t])pose['Tail'+t]=hem?.(h,mid)||pose[U]
  return {knee:mid,hip:h,ankle:p}
}
export function grasp(r,parts,s,amount=0,open=0){
  if(!r.grasp||!(amount>0||open>0))return
  const side=suffix(s),hand=parts['Hand'+side]
  for(const name in r.grasp){
    if(!name.endsWith(side))continue
    const base=r.pivots[name],[at,angle]=r.grasp[name]
    const q=affine(undefined,angle[0]*amount,angle[1]*amount,angle[2]*amount)
    const p=lerp3(base,at,amount)
    // The thumb passes above the cord on opening and closing.
    if(name.startsWith('Thumb'))p[2]+=(.053*open+.073*amount)*(1-amount)
    parts[name]=mult(hand,pivot(p,base,q))
  }
}
export function grip(r,s){
  // Centre of the curled fingers relative to the wrist. The thumb side
  // is +X on the base mesh. Both hands face inwards in the bind pose.
  const g=r.female?.931:1
  const h=r.pivots['Hand'+suffix(s)]
  return plus(h,scale([.006,-s*.0322,-.0868],g))
}
export function palm(r,s,p,rot){
  return pivot(p,grip(r,s),rot)
}
export function gripBar(r,s,p,angle=-.986,yaw=0,axis=null){
  let turn=mult(affine(undefined,yaw,angle),affine(undefined,-s*Math.PI*.5))
  if(axis){
    const from=vector(turn,[1,0,0]),to=unit(axis)
    const correction=axisTurn([0,0,0],cross(from,to),Math.acos(clamp(dot(from,to),-1,1)))
    turn=mult(correction,turn)
  }
  return palm(r,s,p,turn)
}
// Check the line of the forearm in the moving ribcage frame. In a
// deep bend a fixed pole can carry the elbow behind the shoulder and
// pull the cuff through the shirt. Rotate about the shoulder-to-wrist
// axis to keep the grip and both limb lengths unchanged.
function outside(r,chest,s,start,wrist,a,b,pole,elbow,amount){
  const first=localPoint(chest,elbow),last=localPoint(chest,wrist)
  let gap=2
  for(let i=0;i<6;i++){
    const [x,y,z]=lerp3(first,last,i*.184)
    const w=1-.075*ease(1.341,1.53,z)
    const side=(r.female?.249:.264)*w
    const front=(r.female?.206:.217)*w
    const distance=Math.hypot((x-.012)/front,y/side,(z-clamp(z,.896,1.472))/.143)
    gap=Math.min(gap,distance)
  }
  if(gap>1.306)return elbow
  const spread=vector(chest,[.34,s*1.41,-.741])
  const aim=lerp3(pole,spread,ease(1.306,.968,gap)*amount)
  return ik(start,wrist,a,b,aim)
}
export function arm(r,pose,s,hand,pole=[-1,s*.31,-.27],free=false,clear=false,protract=0){
  const t=suffix(s),A='Upper'+t,B='Lower'+t,C='Hand'+t,b=r.pivots
  let shoulder=point(pose.Chest,b[A])
  let wrist=point(hand,b[C])
  const a=len3(minus(b[B],b[A])),l=len3(minus(b[C],b[B]))
  let reach=minus(wrist,shoulder),distance=len3(reach)
  if(protract&&distance>a+l-.026){
    // Slide the shoulder blade over the ribs during a high or far reach.
    // Ease in before the elbow reaches extension. Keep bone lengths fixed.
    const extra=Math.min(.048,Math.max(0,distance-(a+l-.010)))
    const shift=protract*extra*ease(a+l-.012,a+l-.001,distance)
    shoulder=plus(shoulder,scale(reach,shift/distance))
    reach=minus(wrist,shoulder);distance-=shift
  }
  if(distance>a+l-.0002&&free){
    wrist=plus(shoulder,scale(reach,(a+l-.0002)/distance))
    hand=pivot(wrist,b[C],hand)
  }
  let elbow=ik(shoulder,wrist,a,l,pole)
  if(clear)elbow=outside(r,pose.Chest,s,shoulder,wrist,a,l,pole,elbow,clear)
  // Twist the forearm gradually when the thumb rotates along a grip.
  const normal=vector(hand,[0,1,0])
  const lateral=unit(lerp3([0,1,0],normal,.38))
  pose[A]=joint(shoulder,elbow,b[A])
  pose[B]=joint(elbow,wrist,b[B],lateral)
  pose[C]=hand
  if(b['Carpal'+t]){
    // Carry palm rotation up to the elbow. Swing the longitudinal axis
    // towards the elbow in two steps to preserve volume at the wrist.
    const z=vector(hand,[0,0,1]),axis=unit(minus(elbow,wrist))
    const turn=cross(z,axis)
    const angle=Math.acos(clamp(dot(z,axis),-1,1))
    const swing=u=>angle<1e-6?hand:mult(axisTurn(wrist,turn,u*angle),hand)
    pose['Radius'+t]=swing(1)
    pose['Carpal'+t]=swing(.5)
  }
  return {shoulder,elbow,wrist,centre:point(hand,grip(r,s)),excess:Math.max(0,distance-a-l)}
}
export function scaledFrame(p,yaw=0,k=1){
  return affine(p,yaw,0,0,[k,k,k])
}
export function solveSeam(hip,b,feet,r){
  // Find the highest pelvis that leaves a non-negative knee bend.
  const length=legLength(r)-.002
  let z=hip[2]
  for(const s of sides){
    const tag=suffix(s),foot=point(feet[s],b['Foot'+tag])
    const x=foot[0]-hip[0],y=foot[1]-hip[1]-b['Thigh'+tag][1]
    z=Math.min(z,foot[2]+Math.sqrt(Math.max(0,length*length-x*x-y*y)))
  }
  return z
}

