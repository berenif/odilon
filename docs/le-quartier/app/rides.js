// The road spline is the locus of the rear axle, not the centre of a car.
// The same skinning matrices drive Blender pose bones and the web renderer.
import {wheelTravel} from './rolling.js'
import {driverGlance,indicatorPulse,steeringAngle} from '../../shared/vehicle.js'
import {cargoPose} from './cargo.js'
import {TAU,clamp,lerp3,ease,mix,minus,plus,scale} from './math.js'
import {affine,mult,point,pivot,vector,identity} from './pose.js'
import {at,on,actor,sides,suffix,humanBody,leg,arm,gripBar,axisTurn,scaledFrame} from './skeleton.js'

function lamps(q,lamp){
  const t=q.trip,brake=(q.accel<-.33||q.speed<.18)&&!['unload','park'].includes(q.phase.action)
  let left=false,right=false
  for(const e of t.events){
    if(e.kind==='signal'&&e.until>q.local&&indicatorPulse(q.local-e.at)){
      left=e.side==='left';right=!left
    }
  }
  return [lamp,brake?1:0,left?1:0,right?1:0]
}
export function autoPose(r,q,options={}){
  const driver=q.trip.driverAway,t=q.local
  const p=[q.x,q.y,q.z]
  const frame=affine(p,q.yaw)
  const parts={Root:identity}
  const angle=q.curvature||0,L=r.wheelbase
  const distances=wheelTravel(q,r)
  for(const s of sides){
    const tag=suffix(s),steer=steeringAngle(angle,L,r.track,s)
    for(const name of ['Front'+tag,'Rear'+tag]){
      const spin=distances[(name[0]==='F'?0:2)+(s<0?1:0)]/r.radius
      parts[name]=at(r.pivots[name],name[0]==='F'?steer:0,spin)
    }
  }
  if(r.cargo)cargoPose(r,q,parts)
  const away=driver?ease(driver[0]-.68,driver[0]+.16,t)*ease(driver[1]+.6,driver[1]-.14,t):0
  // Open the left door for the actual driver's scheduled errand. The
  // hinge leads the first step, remaining open for the step over the kerb.
  if(r.pivots.DriverDoor){
    const open=driver?Math.max(ease(driver[0]-1.26,driver[0]-.135,t)*ease(driver[0]+3.368,driver[0]+2.212,t),
      ease(driver[1]-3.379,driver[1]-2.145,t)*ease(driver[1]+1.198,driver[1]+.047,t)):0
    parts.DriverDoor=at(r.pivots.DriverDoor,-1.45*open)
  }
  // A reserved car uses the real driver rig from the start. Store its
  // unused through-traffic insert under the seat for the entire journey.
  const m=q.trip.operator?.00023:1-away*.9997
  const pivotSeat=r.pivots.DriverBody
  const seated=q.trip.operator?plus(pivotSeat,[0,0,-.153]):plus(pivotSeat,[.02*away,.135*away,-.062*away])
  parts.DriverBody=pivot(seated,pivotSeat,affine(undefined,away*.243,away*.24,0,[m,m,m]))
  const scan=driverGlance(t,angle,L)
  parts.Driver=mult(parts.DriverBody,at(r.pivots.Driver,scan,.024+.012*Math.sin(1.63*t)))
  const vehicle=lamps(q,options.lamp||0)
  if(away>.899)vehicle.fill(0)
  return actor(r,frame,parts,{casts:true,reflect:true,vehicle,palette:options.palette})
}
export function riding(vehicle,body,q,options={}){
  const motor=vehicle.key==='scooter',speed=Math.abs(q.speed)
  const angle=q.curvature||0,t=q.local
  const ride=ease(.03,1.219,speed),braced=1-ride
  const lean=clamp(-Math.atan(angle*speed*speed/9.81),-.29,.29)-braced*.038
  const frame=affine([q.x,q.y,q.z],q.yaw,0,lean)
  const r=vehicle.pivots
  const crank=q.roll/(vehicle.radius*2)+(options.phase??.426)
  const steering=Math.atan(angle*vehicle.wheelbase)+.012*ride*Math.sin(2*crank)
  const steeringAxis=minus(vehicle.tips.Steer,r.Steer)
  const wheel=q.roll/vehicle.radius,front=wheelTravel(q,vehicle)[0]/vehicle.radius
  const steer=axisTurn(r.Steer,steeringAxis,steering)
  const parts={Root:identity,Steer:steer,Rear:at(r.Rear,0,wheel),
    Front:mult(steer,at(r.Front,0,front))}
  if(!motor)parts.Crank=at(r.Crank,0,crank)
  const k=body.scale||1
  const riderFrame=mult(frame,scaledFrame([0,0,0],0,k))
  // Lower a foot on a stop. The rider slides forward from the high saddle.
  const rock=motor?0:.012*ride*Math.cos(crank)
  const hip=scale(motor?[.416,.007*braced,.903]:[.233+.116*braced,rock+.028*braced,
    1.074+.0046*Math.sin(crank*2)-.154*braced],1/k)
  const check=braced*(.153*Math.sin(.675*t+.438)**9-.127*Math.cos(.613*t+1.23)**7)
  const torso=humanBody(body,{hip,bend:motor?.092:.424-.037*braced,
    spine:motor?.234:.702-.028*braced+.012*Math.cos(crank*2),
    shoulders:-rock*.816,twist:.014*Math.cos(crank),tilt:rock*1.03,
    chestYaw:.021*Math.sin(crank)+check*.117,glance:.047*Math.sin(t*.76)+.417*steering+check,
    gaze:(motor?.032:.129)+.023*Math.sin(1.09*t),nod:.026*Math.cos(t*1.39)})
  const b=body.pivots,reach=[],knees=[]
  for(const s of sides){
    const tag=suffix(s)
    let toe,pitch
    if(!motor){
      const name='Pedal'+tag,rest=r[name]
      const contact=point(parts.Crank,rest)
      pitch=(.036+.071*s*Math.sin(crank)-.095*s*Math.cos(crank))*ride
      parts[name]=on(vehicle,name,contact,0,pitch)
      toe=point(parts[name],plus(rest,[0,s*(.014+(s<0?.003*braced:0)),.01068]))
    }else{
      toe=[.783,s*.164,.294]
      pitch=.008
    }
    const foot=b['Foot'+tag]
    const restToe=[foot[0]+.108,foot[1],0]
    if(s===1){
      // A standstill may last several seconds at a raised crossing.
      // Clear the tread before stepping down. Takeoff reverses this arc.
      // Keep the sole nearly parallel to the pedal while the foot is over it.
      const sweep=ease(.018,.422,braced),drop=ease(.353,.994,braced)
      const lift=ease(.001,.174,braced)*(1-ease(.403,.882,braced))
      toe=[mix(toe[0],motor?.699:.506,drop),mix(toe[1],motor?.348:.277,sweep),
        mix(toe[2],motor?.023:.021,drop)+lift*(motor?.034:.024)]
      // During the final roll and first push, counter the axle's actual
      // displacement until the boot has risen clear of the street.
      const ph=q.phase
      if(ph.travel&&braced>.66&&(ph.travel.v0===0||ph.travel.v1===0)){
        const delta=ph.dist+(q.accel<0?ph.travel.length:0)-q.distance
        const d=Math.abs(delta)
        const grounded=(1-ease(.022,.114,d))*ease(.66,.93,braced)
        toe[0]+=grounded*delta
        toe[2]+=.012*grounded*ease(.011,.059,d)
      }
      pitch=mix(pitch,.216,drop)
    }
    const footMatrix=pivot(scale(toe,1/k),restToe,affine(undefined,s*(motor?.074:.017),pitch))
    const knee=leg(body,torso,s,footMatrix,[1,s*(motor?.159:.051),.227])
    const [x,y,z]=vehicle.grip
    const contact=scale(point(steer,[x,y*s,z]),1/k)
    const axis=vehicle.handleDirection
    const handle=axis&&vector(steer,[axis[0],s*axis[1],axis[2]])
    const grasp=gripBar(body,s,contact,motor?-1.257:-.915,steering,handle)
    const hand=arm(body,torso,s,grasp,[-1,s*.228,-.78])
    knees.push(knee)
    reach.push({...hand,contact})
  }
  const machine=actor(vehicle,frame,parts,{casts:true,reflect:true,vehicle:lamps(q,options.lamp||0),palette:options.paint})
  const person=actor(body,riderFrame,torso,{casts:true,reflect:true,palette:options.palette})
  return {machine,person,reach,knees}
}
export function strollerPose(r,p,yaw,roll,curvature){
  const frame=affine(p,yaw),parts={Root:identity}
  for(const s of sides)for(const base of ['Rear','Front']){
    const tag=base+suffix(s),pos=r.pivots[tag]
    parts[tag]=at(pos,base==='Front'?clamp(curvature*.63,-.62,.62):0,roll/pos[2])
  }
  return actor(r,frame,parts,{casts:true,reflect:true})
}

