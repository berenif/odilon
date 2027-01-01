// The road spline is the locus of the rear axle, not the centre of a car.
// The same skinning matrices drive Blender pose bones and the web renderer.
import {wheelTravel} from './rolling.js'
import {driverGlance,indicatorPulse,steeringAngle} from '../../shared/vehicle.js'
import {fixation} from '../../shared/npc/attention.js'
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
// Re-sample both ends of a sight line for the delayed shoulder turn. This
// also works on the first frame after a seek, with no view-local memory.
export function riderAttention(q,rows=[],lag=0){
  const t=q.trip,now=q.local-lag
  const cause=t.events.find(e=>(e.kind==='yield'||e.kind==='coast')&&e.zone==='avenue')
  if(!cause||now<cause.at-1.42||now>cause.release+.5)return {turn:0}
  const bike=lag?t.local(now):q,sec=t.start+now
  const c=Math.cos(bike.yaw),s=Math.sin(bike.yaw)
  const notice=cause.at-.43-t.driver.reaction
  let first,next
  for(const row of rows){
    const who=row.trip,primary=who.id===cause.cause
    if(!primary&&who.type!=='foot')continue
    const cross=who.events.find(e=>e.kind==='cross'&&e.zone===cause.zone)
    if(!primary&&!cross)continue
    const signal=who.events.find(e=>e.kind==='yield'||e.kind==='coast')
    const entry=cross?who.start+cross.at-t.start:signal?who.start+signal.at-t.start+.48:notice
    const left=(cross?who.start+cross.until-t.start:cause.release)-now
    if(!primary&&(entry<cause.at||entry>cause.release||now<entry||left<=0))continue
    const start=primary?Math.max(notice,entry-.34):Math.max(entry+.19,(cause.stopped??entry)+.32)
    if(start>now||left<-.18)continue
    const p=lag?who.sample(sec):row,dx=p.x-bike.x,dy=p.y-bike.y
    const preview=cause.kind==='coast'&&cross?.zone==='avenue'?1.04:0
    const forward=c*dx+s*dy-.47,side=c*dy-s*dx+preview*p.speed*Math.sin(p.yaw-bike.yaw)
    if(forward<0||forward>26||Math.abs(side)>12)continue
    const age=now-start
    // Once the last foot is on the apron a rolling rider needs the road
    // back in view before crossing the paint. A stopped one can linger.
    const release=cause.kind==='coast'?ease(.81,1.58,left):ease(0,.52,left)
    const weight=release*ease(0,.52,cause.release-now)
    const stop=cause.kind==='yield'
    const turn=fixation(t.seed,who.seed,age,forward,side,!stop||!cross,!primary,stop&&primary)*weight*(stop?1.124:1.16)
    // A rider waiting behind someone can feel the line start moving
    // well before it is safe to lift a foot.
    const stir=primary&&!cross&&signal?now-(who.start+signal.release-t.start):0
    const ready=ease(.03,.394,stir)*ease(-.034,-.432,now-cause.release)
    const target={id:who.id,turn,age,weight,entry,leader:!cross,ready}
    if(primary)first=target
    else if(!next||entry>next.entry)next=target
  }
  if(!next||first?.leader)return first??{turn:0}
  const f=ease(.03,.61,next.age)*next.weight
  return {id:f>.5?next.id:first?.id,turn:mix(first?.turn??0,next.turn,f)}
}

// Cranks disengage before a stop. The last part of the stroke eases
// into the high drive pedal. Wheel odometry continues uninterrupted.
// A short brake-free approach keeps both shoes on their pedals.
export function cycleMotion(q,radius,phase=.426){
  const t=q.trip,s=q.local,e=t.events.find(e=>e.kind==='yield'||e.kind==='coast')
  const gear=2*radius
  if(!e)return {crank:q.roll/gear+phase,drive:1,brace:1-ease(.03,1.219,Math.abs(q.speed)),pressure:0,push:0}
  const stop=e.kind==='yield'
  const finish=stop?Math.max(e.at+.23,e.stopped-1.53):e.coast
  const rest=t.local(finish).distance
  const start=t.local(Math.max(0,finish-(stop?.57:1.04))).distance
  const press=t.local(e.release).distance
  const length=Math.max(.001,rest-start)
  const u=clamp((q.distance-start)/length)
  const drive=1-u*u*(3-2*u)
  // Integral of (1-smoothstep). Using age alone would rotate a pedal
  // on a stationary wheel after a seek into a long wait.
  const roll=Math.min(start,q.distance)+length*(u-u*u*u*(1-.5*u))
  const parked=stop?2.36+.19*Math.sin(t.seed):phase+(start+.5*length)/gear
  const startDrive=Math.max(0,q.distance-press)
  const delta=stop?startDrive:startDrive<.68?startDrive**2/1.36:startDrive-.34
  const crank=parked+(roll-start-.5*length+delta)/gear
  const down=s-e.stopped,up=s-e.release
  const brace=stop?ease(-.909,-.041,down)*ease(1.234,.328,up):0
  const heel=stop?ease(.004,.319,up)*ease(.863,.529,up):0
  const settle=stop?ease(-.127,.106,down)*ease(.44,.106,down):0
  const shift=stop?ease(.36,.99,down)*ease(-.58,-1.34,up):0
  const pressure=stop?ease(-.32,.37,s-e.at)*ease(.31,-.57,s-e.stopped):0
  const push=(stop?1:.58)*ease(stop?-.768:-.81,.105,up)*ease(1.48,.57,up)
  return {crank,drive:drive+ease(0,.64,up),brace,pressure,push,heel,settle,shift}
}
export function riding(vehicle,body,q,options={}){
  const motor=vehicle.key==='scooter',speed=Math.abs(q.speed)
  const angle=q.curvature||0,t=q.local
  const stroke=motor?null:cycleMotion(q,vehicle.radius,options.phase)
  const braced=stroke?.brace??(1-ease(.03,1.219,speed)),ride=1-braced
  const pressure=stroke?.pressure??0,push=stroke?.push??0
  const shift=stroke?.shift??0,settle=stroke?.settle??0
  const lean=clamp(-Math.atan(angle*speed*speed/9.81),-.29,.29)-braced*.038
  const frame=affine([q.x,q.y,q.z],q.yaw,0,lean)
  const r=vehicle.pivots
  const crank=stroke?.crank??q.roll/(vehicle.radius*2)+(options.phase??.426)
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
  const rock=motor?0:.012*ride*stroke.drive*Math.cos(crank)
  const hip=scale(motor?[.416,.007*braced,.903]:[.233+.116*braced+.018*pressure+.026*push,rock+.028*braced-.012*push+.019*shift,
    1.074+.0046*Math.sin(crank*2)-.154*braced-.016*pressure+.017*push-.021*settle],1/k)
  const focus=motor?null:riderAttention(q,options.rows)
  const stopping=q.trip.events[0]?.kind==='yield'
  const shoulder=motor?0:(stopping?.331:.257)*riderAttention(q,options.rows,stopping?.123:.168).turn
  const stir=focus?.ready||0
  if(!motor)hip[0]+=(stopping?.054:.032)*Math.abs(shoulder)+.022*stir
  const check=motor?braced*(.153*Math.sin(.675*t+.438)**9-.127*Math.cos(.613*t+1.23)**7):0
  const torso=humanBody(body,{hip,bend:motor?.092:.424-.037*braced,
    spine:motor?.234:.702-.028*braced+.012*Math.cos(crank*2)-.027*pressure+.074*push+.072*stir,
    shoulders:-rock*.816,twist:.014*Math.cos(crank),tilt:rock*1.03,
    chestYaw:.021*Math.sin(crank)+check*.117+shoulder,
    glance:motor?.047*Math.sin(t*.76)+.417*steering+check:focus.turn+.012*ride*Math.sin(crank),
    gaze:(motor?.032:.129)+.023*Math.sin(1.09*t)+(focus?.leader?.147*focus.weight*ease(.08,.47,focus.age):0),nod:.026*Math.cos(t*1.39)})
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
      const sweep=ease(.018,.382,braced),drop=ease(.291,.937,braced)
      const lift=ease(.001,.174,braced)*(1-ease(.403,.882,braced))
      toe=[mix(toe[0],motor?.699:.506,drop),mix(toe[1],motor?.348:.277,sweep),
        mix(toe[2],motor?.023:.021,drop)+lift*(motor?.034:.024)]
      // During the final roll and first push, counter the axle's actual
      // displacement until the boot has risen clear of the street.
      const ph=q.phase
      if(ph.travel&&braced>.66&&(ph.travel.v0===0||ph.travel.v1===0)){
        const delta=ph.dist+(ph.travel.v1===0?ph.travel.length:0)-q.distance
        const d=Math.abs(delta)
        const grounded=(1-ease(.022,.114,d))*ease(.66,.93,braced)
        toe[0]+=grounded*delta
        toe[2]+=.012*grounded*ease(.011,.059,d)
      }
      pitch=mix(pitch,.216,drop)
      if(stroke?.heel){
        // Roll over the ball of the foot before drawing the toe back.
        const tilt=.289*stroke.heel
        toe[0]+=.09*(Math.cos(pitch)-Math.cos(pitch+tilt))
        toe[2]+=.09*(Math.sin(pitch+tilt)-Math.sin(pitch))
        pitch+=tilt
      }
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
  return {machine,person,reach,knees,focus,shoulder,stroke}
}
export function strollerPose(r,p,yaw,roll,curvature){
  const frame=affine(p,yaw),parts={Root:identity}
  for(const s of sides)for(const base of ['Rear','Front']){
    const tag=base+suffix(s),pos=r.pivots[tag]
    parts[tag]=at(pos,base==='Front'?clamp(curvature*.63,-.62,.62):0,roll/pos[2])
  }
  return actor(r,frame,parts,{casts:true,reflect:true})
}
