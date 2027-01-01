// A delivery or parked driver owns one deformable body from gate to gate.
// The choreography is evaluated from the parking trip's actual stop. Steering
// wheel, hinge, sill and seat coordinates are local to the authored vehicle.
import {ease,clamp,mix,lerp3,lerpAngle,minus,plus,len3,scale} from './math.js'
import {affine,mult,point,pivot,vector} from './pose.js'
import {actor,arm,grasp,humanBody,leg,legLength,localPoint,on,palm,scaledFrame,sides,suffix} from './skeleton.js'
import {blendHand} from './gait.js'
import {outfit} from './livery.js'

export const CAB_TIME=1.683
export function interval(q){
  const [a,b]=q.trip.driverAway
  const exit=q.local-a,board=b-q.local
  return {time:Math.min(exit,board),returning:board<exit}
}
export function seatedDriver(car,r,vehicle,q,walk=null){
  const {time:t,returning}=interval(q)
  if(t>=CAB_TIME)return null
  const k=r.scale||1,b=r.pivots,van=car.key==='van'
  const [x,y,z]=car.pivots.DriverBody
  const base=affine([q.x,q.y,q.z],q.yaw)
  const toWorld=p=>point(base,p)
  const A=walk?ease(.135,1.377,t):0
  const u=walk?ease(.827,CAB_TIME,t):0
  const pivotTime=ease(-.591,.523,t)
  const lift=ease(.322,1.184,t)
  const shift=ease(-.137,.771,t)
  const crouch=ease(-.526,.231,t)*(1-ease(.432,1.218,t))
  const duck=van?0:ease(-.738,-.226,t)*(1-ease(.191,.633,t))
  const lean=(returning?1.179:1.381)*pivotTime
  const away=returning?ease(.511,1.528,t):ease(.769,1.641,t)
  const targetYaw=walk?Math.atan2(walk.frame[4],walk.frame[0]):q.yaw+lean
  const yaw=lerpAngle(q.yaw+lean,targetYaw,away)
  const chair=[x+(van?-.041:.011)-.119*shift,y+(.646+(van?.031:0))*shift,
     z-(van?.026:.048)+.027*shift+.119*lift-.014*duck]
  // Move sideways under the door frame before straightening up on the kerb.
  let centre=toWorld(chair)
  if(walk){
    const target=point(walk.frame,walk.hip)
    centre=lerp3(centre,target,A)
    centre[2]=mix(q.z+chair[2],mix(k*.939,target[2],ease(1.141,1.576,t)),lift)
  }
  centre=plus(centre,vector(base,[-(van?.218:.126)*ease(-.362,.397,t)*(1-ease(1.055,1.595,t)),0,0]))
  const origin=minus(centre,[0,0,k*b.Hips[2]])
  if(walk)for(let i=0;i<3;i++)origin[i]=mix(origin[i],walk.frame[3+4*i],u)
  const frame=scaledFrame(origin,yaw,k)
  const rel=position=>localPoint(frame,toWorld(position))
  const glance=.068*Math.sin(q.local*.681)+clamp((q.curvature||0)*car.wheelbase,-.586,.586)
  const hip=localPoint(frame,centre)
  const chest=.061+.546*crouch-.046*(1-pivotTime)+.316*duck
  const torso=()=>humanBody(r,{hip,bend:.072+.314*crouch,
    twist:.141*pivotTime,spine:chest,tilt:.024*crouch,shoulders:-.126*crouch,
    chestYaw:.213*ease(-1.064,.04,t),glance:glance+.467*ease(-1.31,-.34,t)-.349*pivotTime,
    gaze:.015+.123*crouch+.172*duck+.012*Math.sin(1.48*q.local),nod:.031*Math.sin(q.local)})
  function upperBody(){
    const trunk=torso()
    if(walk&&u>0)for(const key of ['Hips','Chest','Head']){
      const parent=key==='Head'?'Chest':key==='Chest'?'Hips':null
      const centre=parent?point(trunk[parent],b[key]):hip
      const rot=blendHand(trunk[key],walk.pose[key],b[key],u)
      trunk[key]=pivot(centre,b[key],rot)
    }
    return trunk
  }
  let trunk=upperBody()
  const feet={},knees=[],hands=[]
  let drop=0
  for(const s of sides){
    const outside=s===1
    const name='Foot'+suffix(s)
    const offset=outside?0:.421
    const h=t-offset
    const step=ease(-.468,.429,h),down=ease(.185,.607,h)
    const stand=walk?ease(outside?.447:.773,1.473,t):0
    const rise=Math.sin(Math.PI*step)
    const deck=van?.441:.351
    // Each ankle clears the sill separately. The leading foot reaches the
    // paving while the trailing knee is still inside the cabin.
    const foot=[x+mix(van?.636:.731,outside?-.137:.117,step)-(van?.414:.257)*rise,
      mix(y+.165*s,outside?1.371:1.11,step),mix(deck+.089*rise,outside?.205:.131,down)]
    const footAngle=mix(.069*s,(outside?1.484:1.239)*(returning?.375:1),step)
    const rot=affine(undefined,footAngle+q.yaw-yaw,-.183*(1-step)+.129*rise)
    let target=pivot(rel(foot),b[name],rot)
    if(stand>0){
      const shoe=walk.pose[name]
      const mat=mult(affine(undefined,targetYaw-yaw),shoe)
      const goal=localPoint(frame,point(walk.frame,point(shoe,b[name])))
      target=blendHand(target,pivot(goal,b[name],mat),b[name],stand)
    }
    // The sill, then the 125 mm raised footway outside this loading bay.
    // Constrain the outsole in world coordinates during the weight transfer.
    const m=mult(frame,target)
    const lateral=vector(base,[0,1,0])
    let clearance=-Infinity
    for(const [x0,z0] of r.sole){
      const p=point(m,[x0,b[name][1],z0])
      const y0=lateral[0]*(p[0]-q.x)+lateral[1]*(p[1]-q.y)
      const height=mix(q.z,0,ease(.981,1.073,y0))
      clearance=Math.max(clearance,height+.002-p[2])
    }
    // When climbing down from the high van, keep weight on the outer
    // sole until the inner foot arrives. The pavement walk cycle can
    // otherwise raise its heel during the double-support transfer.
    const support=van&&outside?ease(.488,.632,t)*(1-ease(1.034,1.361,t)):0
    const correction=clearance>0?clearance:clearance*support
    target[11]+=correction/k*(1-ease(1.481,CAB_TIME,t))
    feet[s]=target
    const d=minus(point(trunk.Hips,b['Thigh'+suffix(s)]),point(target,b[name]))
    const limit=legLength(r)-mix(.022,.0018,ease(1.256,CAB_TIME,t))
    drop=Math.max(drop,d[2]-Math.sqrt(Math.max(.003,limit*limit-d[0]**2-d[1]**2)))
  }
  if(drop>.00001){hip[2]-=drop;trunk=upperBody()}
  for(const s of sides){
    const tag=suffix(s)
    const knee=leg(r,trunk,s,feet[s],[.86+.14*u,s*(.136-.098*u)-(s<0&&van?-.518*ease(.026,.284,t)*(1-ease(.502,.806,t)):0),.896*(1-u)],(hip,j)=>{
      const turn=Math.atan2(hip[0]-j[0],hip[2]-j[2])
      const name='Tail'+tag
      const M=on(r,name,point(trunk.Hips,b[name]),0,turn*.654,s*.032)
      return u?blendHand(M,walk.pose[name],b[name],u):M
    })
    knees.push(knee)
    const h='Hand'+tag
    const steering=[x+.42,y+s*.151,z+.271]
    const open=vehicle.pose[car.joints.indexOf('DriverDoor')]
    const handle=point(open,car.innerGrip||[x-.025,car.width*.5-.155,.597])
    // The hand starts the door swing and releases as it runs out under
    // its own momentum. A reach through the full door arc is impossible.
    // Once unlatched, keep the wrist ahead of the turning shoulder.
    // Leaving it on the fixed dashboard would pull the arm behind the back.
    const shoulder=point(trunk.Chest,b['Upper'+tag])
    const brace=plus(shoulder,[s===1?.147:.179,.029*s,s===1?-.427:-.462])
    const pad=vector(open,[.036,-.077,.029])
    const target=s===1?lerp3(localPoint(frame,plus(handle,pad)),brace,ease(-.979,-.441,t)):brace
    const wrist=lerp3(rel(steering),target,ease(-1.396,-1.053,t))
    const turn=(s===1?-.056:.109)-.829*pivotTime
    let grip=palm(r,s,wrist,affine(undefined,turn,-1.286,s*.202))
    if(walk){
      const blend=ease(s===1?.021:.051,1.073,t)
      grip=blendHand(grip,walk.pose[h],b[h],blend)
    }
    const held=s===1?[-.917,-.226,-.584]:[-.816,-.394,-.539]
    const pole=lerp3(held,[-1,s*.173,-.27],ease(-.735,.352,t))
    const v=minus(point(grip,b[h]),shoulder),distance=len3(v)
    // Keep a little flexion in the elbow as the unlatched door swings away.
    const limit=b['Upper'+tag][2]-b[h][2]-.028*(1-u)-.0002
    const length=limit-.5*(Math.sqrt((limit-distance)**2+(.044*(1-u))**2)+limit-distance)
    if(length<distance)grip=pivot(plus(shoulder,scale(v,length/distance)),b[h],grip)
    hands.push(arm(r,trunk,s,grip,pole,true))
    // Preserve the fingertip joints while the customer still carries the bag.
    // The hand opens only inside the car, before returning to the wheel.
    if(returning&&walk?.pose['Fold1'+tag])grasp(r,trunk,s,ease(-.001,.206,t))
  }
  const person=actor(r,frame,trunk,{ground:q.z,casts:lift>.451,reflect:lift>.731,
    room:.316*(1-lift),shade:.86*(1-lift),contact:lift,palette:outfit(q.trip.operator.colour,r.variant)})
  person.p=point(frame,hip)
  return {person,frame,trunk,knees,hands,lift,drop}
}

