// Distance drives heel strike and toe-off. During support the bearing point
// moves backwards by the body's exact displacement. Swing height is measured
// above the sampled route, including the apron, lowered kerb and stairs.
import {footfalls,printAt} from './prints.js'
import {shoeCorrection,bayContact} from './support.js'
import {TAU,mod,ease,mix,clamp,len3,plus,minus,lerp3,unit,cross,lerpAngle,random} from './math.js'
import {point,pivot,mult,affine,basis,vector,identity} from './pose.js'
import {sides,suffix,humanBody,actor,arm,leg,legLength,grip,grasp,palm,on,scaledFrame,localPoint} from './skeleton.js'
import {gaitProfile,footTiming,footSpread,toeAngle,shoeMotion,bodyMotion,armMotion,carriedLoad,soleSupport} from '../../shared/npc/gait.js'
import {pelvisDrop} from '../../shared/npc/limbs.js'

// A planned trip is reused across frames. Let its profile expire together
// with the plan, without storing rendering state on simulation records.
const profiles=new WeakMap()
function styleOf(trip,person){
  let family=profiles.get(trip)
  if(!family)profiles.set(trip,family=new Map())
  if(!family.has(person)){
    const style=gaitProfile(person)
    const phase=trip.phases?.[0]
    const edge=phase?.path.edges?.find(e=>e.r.kind==='crossing')
    if(trip.role==='walker'&&edge&&!trip.extra&&(trip.phases.length===1||trip.events.some(e=>e.kind==='pass'))){
      const p=phase.path
      const turn=Math.sin(p.at(edge.s+.91).yaw-p.at(edge.s-.91).yaw)
      if(Math.abs(turn)>.7)style.corner={along:edge.s,left:turn>0}
    }
    family.set(person,style)
  }
  return family.get(person)
}

export function strideOf(r){
  const step=r.child?.646:r.older?.586:r.cut==='robe'?.612:r.female?.662:.704
  return step*2*(r.scale||1)*(1+.027*Math.sin((r.variant||0)*13.01))
}
// A shortened step adds phase, not travel. Invert that same map at the
// shoe's anchor. Multiplying stride by the current speed would drag the
// weight-bearing heel along with the slowing hips.
export function stepDistance(t,d){
  if(t.beats)for(const {lo,hi,add} of t.beats)d+=ease(lo,hi,d)*add
  return d
}
function landing(t,d,delta){
  if(!t.beats)return d+delta
  const goal=stepDistance(t,d)+delta
  let a=d+Math.min(delta,0),b=d+Math.max(delta,0)
  for(let i=0;i<20;i++){
    const m=(a+b)*.5
    if(stepDistance(t,m)<goal)a=m
    else b=m
  }
  return (a+b)*.5
}
const heel=.263
// Transform a surveyed print into the turning hip frame.
function placedShoe(r,q,s,yaw,style,load,falls){
  const k=r.scale||1
  const rest=r.pivots['Foot'+suffix(s)]
  const {pos,lead,air,pitch,contact,spread=0}=printAt(q,s,style,falls)
  const dx=pos.x-q.x,dy=pos.y-q.y
  const lateral=s*(footSpread(style,-s,load)+spread)
  const delta=pos.yaw-yaw,c=Math.cos(delta),si=Math.sin(delta)
  const x=(dx*Math.cos(yaw)+dy*Math.sin(yaw))/k+c*lead-si*lateral
  const y=(-dx*Math.sin(yaw)+dy*Math.cos(yaw))/k+si*lead+c*lateral
  const angle=delta-toeAngle(style,-s)
  const support=soleSupport(r.sole,pitch,contact)+.00055
  const centre=[x+contact*Math.cos(angle),y+contact*Math.sin(angle),(pos.z-q.z)/k+air+support]
  return pivot(centre,[contact,rest[1],0],affine(undefined,angle,pitch))
}
function stepCycle(r,q,cycle,s,walking,yaw,style,load,offset){
  const t=suffix(s),rest=r.pivots['Foot'+t]
  const k=r.scale||1,stride=strideOf(r)/k
  // The Blender rig starts on its left foot, and names that side +1.
  const timing=footTiming(style,-s,cycle+.5,load)
  const {phase:p,progress}=timing
  const shoe=shoeMotion(style,-s,timing,walking,load)
  let pitch=-shoe.pitch
  if(q.phase?.action==='walk'&&q.edge?.r?.kind==='crossing'){
    const a=q.along-q.edge.s,b=q.edge.end-q.along
    const level=ease(.24,1.52,Math.min(a,b))
    shoe.lift*=1-(style.corner?.294:.146)*level
    if(style.corner&&p>timing.stance){
      // Once airborne, unroll the ankle a little earlier to avoid a high
      // tucked return followed by a sudden extension at heel strike.
      pitch*=1-.246*level*ease(.6,.713,p)*ease(.888,.739,p)
    }
  }
  const dx=(heel-p+progress)*stride*walking
  const forward=r.female?.16:.17
  const contact=mix(-.056,forward,ease(.175,.385,p)*ease(.964,.794,p))
  let heading=0,rise=0,advance=dx,side=0
  if(q.phase?.travel&&q.along!==undefined){
    const d=landing(q.trip,q.distance,dx*k)
    const sample=q.phase.path.at(q.along+d-q.distance,{},false)
    const a=sample.x-q.x,b=sample.y-q.y
    const co=Math.cos(yaw),si=Math.sin(yaw)
    const sign=q.phase.action==='pull'?-1:1
    advance=(a*co+b*si)/k
    side=(-a*si+b*co)/k
    heading=clamp(lerpAngle(yaw,sample.yaw+(sign<0?Math.PI:0),1)-yaw,-.29,.29)
    // Place the foot to the side of its own tangent. At a corner the
    // torso can now rotate above a stationary contact without pivoting it.
    if(q.phase.action==='walk'&&walking===1&&(!q.trip.extra||offset)){
      heading=lerpAngle(yaw,sample.yaw,1)-yaw
      // The child's path lies inside some turns and outside others.
      // Keep that offset in the frame of the print while the parent
      // continues turning, just like the lateral separation of the feet.
      const spread=s*footSpread(style,-s,load)+(offset?.[1]??0)/k
      const nose=(offset?.[0]??0)/k
      advance+=nose*(Math.cos(heading)-1)-spread*Math.sin(heading)
      side+=spread*(Math.cos(heading)-1)+nose*Math.sin(heading)
    }
    if(q.phase.action==='push'||q.phase.action==='pull'){
      advance=clamp(advance,-.25,.25)
      side*=.293
      heading*=.14
    }
    // A small vertical bias lifts the sole clear of intermediate stair lips.
    rise=(sample.z-q.z)/k
  }
  if(!q.phase?.travel&&q.phase?.action==='pull')advance*=-1
  const seat=q.seated||0
  const idle=1-walking
  const x=mix(advance-idle*s*style.dominant*style.repos,.395+s*.064,seat)
  const y=mix(s*footSpread(style,-s,load)+side,rest[1]*1.18,seat)
  const toeOut=heading+mix(-toeAngle(style,-s),s*.112,seat)
  const planted=plus([0,y,0],vector(affine(undefined,toeOut),[contact,0,0]))
  const support=r.sole?.length ? .00055+soleSupport(r.sole,pitch,contact) : .0038
  const target=[x+planted[0],planted[1],rise+shoe.lift+support]
  return pivot(target,[contact,rest[1],0],affine(undefined,toeOut,pitch))
}
const longGuard=r=>r.cut==='trench'||r.cut==='mac'||r.cut==='robe'
function relaxed(r,pose,s,walk,seat,carrying){
  const b=r.pivots,tag=suffix(s)
  const shoulder=point(pose.Chest,b['Upper'+tag])
  const {person,style,t,move,load,tuck,resting}=walk
  const fold=tuck?.side===s?tuck.amount:tuck?.both?tuck.amount*.89:0
  const quiet=style.corner?1:0
  const {up,low,out,inward}=armMotion(person,style,-s,t-.091*quiet,move*(1-.45*fold),load,
    (r.older?.173:.217)*(1-.19*quiet),carrying)
  const guard=r.bag==='handbag'&&s<0?.404:carrying?.308:Math.max(out*(1-.306*quiet),longGuard(r)?.248-.057*quiet:0)*(1-.321*fold)
  const upper=len3(minus(b['Upper'+tag],b['Lower'+tag]))
  const lower=len3(minus(b['Lower'+tag],b['Hand'+tag]))
  // As the trailing upper arm changes direction the wrist can still
  // follow through. Keep the elbow close until the forward swing.
  const trail=quiet&&!carrying?ease(-.176,-.431,up):0
  const shoulderSwing=up-.41*trail*(up+.137)
  const elbow=plus(shoulder,vector(affine(undefined,0,-shoulderSwing,guard*s*(1-.18*trail)),[0,0,-upper]))
  const flex=-low+(carrying?0:.092*resting)
  const wrist=plus(elbow,vector(affine(undefined,0,flex,s*(carrying?guard*.571:inward)),[0,0,-lower]))
  const rest=on(r,'Hand'+tag,wrist,-s*.077,flex+.067,s*guard*.464)
  if(seat<.001)return rest
  const lap=[.325,s*.139,point(pose.Hips,b.Hips)[2]+.129]
  const onKnee=palm(r,s,lap,affine(undefined,-s*.467,-1.426,-s*.696))
  return blendHand(rest,onKnee,b['Hand'+tag],seat)
}
export function blendHand(a,b,w,t){
  if(t<=0)return a
  if(t>=1)return b
  const x=unit(lerp3(vector(a,[1,0,0]),vector(b,[1,0,0]),t))
  const v=unit(lerp3(vector(a,[0,1,0]),vector(b,[0,1,0]),t))
  const z=unit(cross(x,v)),y=cross(z,x)
  return pivot(lerp3(point(a,w),point(b,w),t),w,basis([0,0,0],x,y,z))
}
// The cloth hangs from the waist. Fit five bands around the two moving
// shins and thighs in pelvis space. The advancing knee turns the front
// panel and raises the vent without twisting the whole skirt with the hip.
// Columns are rest radius, rise falloff, ease, centre bias and side gather.
const bands=[
  [.190,1.00,.134,-.008,1.00],
  [.182, .90,.129,-.004, .90],
  [.169, .57,.135, .006, .63],
  [.168, .23,.143, .008, .54],
  [.156,.039,.159, .011, .24]
]
function trench(r,pose,legs){
  const line=legs.map(({hip,knee,ankle})=>[hip,knee,ankle].map(p=>localPoint(pose.Hips,p)))
  function along([h,k,a],z,index=0){
    const t=clamp((h[2]-z)/(h[2]-k[2]))
    const v=Math.max(0,(k[2]-z)/(k[2]-a[2]))
    return mix(h[index],k[index],t)+v*(a[index]-k[index])
  }
  const span=Math.abs(line[0][1][0]-line[1][1][0])
  const rise=.048*clamp((span-.044)/.279,0,1.255)**2
  for(let i=0;i<bands.length;i++){
    const [radius,flow,ease,bias,gather]=bands[i]
    const b=r.pivots['Ring'+i],lift=rise*flow,z=b[2]+lift
    const l=along(line[0],z),h=along(line[1],z)
    const gap=l-h,turn=gap*.765,delta=Math.abs(gap)
    const middle=(l+h)*.5+bias+delta*(i===4?.168:i===3?.058:0)
    const want=(Math.abs(.5*gap*Math.cos(turn)+.096*Math.sin(turn))+ease)/radius
    const x=(want+.99+Math.hypot(want-.99,.052))*.5
    const u=along(line[0],z,1),v=along(line[1],z,1)
    // On a bend the bearing follows the soles. Let the raised knee draw
    // the side seam with it, while the belt remains on the pelvis.
    const side=(u+v)*.416
    const y=1-.044*gather*clamp(delta*2.87)+clamp((u-v-.182)*2.12,0,.235)
    pose['Ring'+i]=mult(pose.Hips,affine([middle,side,lift],turn,0,0,[x,y,1]))
  }
}
export function pedestrian(r,q,opts={}){
  const k=r.scale||1,b=r.pivots,seat=q.seated||0
  const move=ease(.015,.42,q.speed),seed=opts.person??q.trip.seed
  const person=r.child?seed^0x531b:seed
  const style=styleOf(q.trip,person)
  const p=opts.p||[q.x,q.y,q.z],yaw=opts.yaw??q.yaw
  const frame=scaledFrame(p,yaw,k)
  const dt=opts.t??q.local
  // Phase differs by figure even when walking in company.
  const stride=strideOf(r)
  let offset=random(person,23,4)
  if(style.corner){
    offset+=.151
    const landing=mod(style.corner.along/stride+offset,1)
    // Use the inside leg to steer around the tactile strip. The choice
    // of leading foot is made at the gate and retained on the full walk.
    if((landing>.5)===style.corner.left)offset+=.5
  }
  const place=q.trip.role==='customer'&&q.trip.shop==='bakery'||q.trip.placements
  const falls=place?footfalls(q,stride*.5,style):null
  const cycle=opts.cycle??falls?.cycle??mod(stepDistance(q.trip,q.distance)/stride+offset,1)
  const ph=cycle*TAU
  const breathe=Math.sin(dt*1.526+seed%11)
  const load=carriedLoad(opts.cargo===undefined?q.phase?.data?.prop:opts.cargo)
  const balance=(opts.balance??0)*(1-seat)
  const body=bodyMotion(style,cycle+.5,move,load,-balance)
  const resting=opts.resting||0
  const walk={person,style,t:body.t,move,load,tuck:opts.tuck,resting}
  const sway=Math.sin(body.t-.16)*move
  const h0=b.Hips[2]
  const feet={}
  for(const s of sides)feet[s]=place?placedShoe(r,q,s,yaw,style,load,falls):
    stepCycle(r,q,cycle,s,move,yaw,style,load,opts.track)
  const ground=shoeCorrection(opts.street,q,frame,feet,r)
  frame[11]+=ground
  const descent=bayContact(opts.street,q,frame,feet,r)
  const h=seat?((q.phase.data.seat[2]-p[2])/k+.121):h0
  // A small compression following each heel strike precedes the rise
  // over the supporting leg. Leave stairs and carrying poses alone.
  const strike=mod(cycle,.5)
  const absorb=q.phase?.action==='walk'&&!load?
    .011*ease(0,.098,strike)*ease(.282,.098,strike)*move:0
  const settle=place?.012*Math.abs(balance)+.006*(1-move)-.018*resting:0
  const height=mix(h0-.009-.009*move+move*(body.bounce-.032*load)+.002*breathe-absorb-settle,h,seat)
  const lean=opts.lean||0
  const transfer=4*seat*(1-seat)
  const posture={
    hip:[.041*transfer+(opts.forward||0),.008*breathe-body.shift+.84*style.ecart*balance*(1-move),height-descent],
    bend:.023+.012*move+.201*seat+.163*transfer+lean*.33,
    twist:body.pelvis,tilt:-body.roll/.096,
    spine:(r.older?.094:.026)+.04*move+.107*seat+.36*transfer+.01*breathe+lean,
    chestYaw:body.shoulders*(style.corner?.723:1)+.017*Math.sin(dt*.87)+(opts.twist||0),
    shoulders:.72*body.roll/(r.shoulder||.19)+.013*Math.sin(.82*dt)+(opts.dip||0),
    glance:opts.glance??(.106*Math.sin(dt*.823)+.041*Math.sin(dt*1.46)),
    gaze:(opts.gaze??(.044+.019*Math.cos(ph*2)*move))+.017*Math.sin(dt*1.27),
    nod:.027*Math.cos(dt*1.456)+.023*sway
  }
  // Both feet remain bound to the floor. Lower, never stretch, the hips if a
  // long stride, ramp or a sharp turn would over-extend either shin.
  let pose=humanBody(r,posture)
  const level=style.corner&&q.edge?.r?.kind==='crossing'?
    ease(.15,1.42,Math.min(q.along-q.edge.s,q.edge.end-q.along)):0
  const length=legLength(r),extent=length-.0018-.0062*level
  let excess=-Infinity
  for(const s of sides){
    const tag=suffix(s),h=point(pose.Hips,b['Thigh'+tag])
    const f=point(feet[s],b['Foot'+tag])
    const [x,y,z]=minus(h,f)
    excess=Math.max(excess,z-Math.sqrt(Math.max(.004,extent*extent-x*x-y*y)))
  }
  const drop=pelvisDrop(excess,length)
  if(drop>.00001){
    posture.hip[2]-=drop
    pose=humanBody(r,posture)
  }
  const contacts=[],hands={},knees=[]
  let cup=null
  const long=longGuard(r)
  for(const s of sides){
    const tag=suffix(s)
    const knee=leg(r,pose,s,feet[s],[1,s*.038,0],(h,j)=>{
      const bend=Math.atan2(h[0]-j[0],h[2]-j[2])
      const reach=long?1.008:.873
      const pitch=bend*reach+.029*Math.sin(ph-.54)*s*move
      return on(r,'Tail'+tag,point(pose.Hips,b['Tail'+tag]),-.027*sway,pitch,s*(long?.032:.019))
    })
    knees.push(knee)
    const goal=opts.hands?.[s]
    const carry=!!goal?.carry||(s===-1&&r.bag==='handbag')
    const normal=relaxed(r,pose,s,walk,seat,carry)
    const joint=b['Hand'+tag]
    let hand=goal?.matrix?blendHand(normal,goal.matrix,joint,goal.amount??1):normal
    // Each walker can be on a different part of a ramp. Their shared
    // target stays at the same world height after settling each sole.
    if(goal?.joined&&ground){
      hand=hand.slice()
      hand[11]-=ground/k
    }
    let pole=goal?.pole||[-1,s*.173,-.27]
    if(goal?.fade<1){
      const base=goal.prior
      const old=relaxed(r,pose,s,walk,seat,!!base?.carry)
      const before=base?.matrix?blendHand(old,base.matrix,joint,base.amount??1):old
      hand=blendHand(before,hand,joint,goal.fade)
      pole=lerp3(base?.pole||[-1,s*.173,-.27],pole,goal.fade)
    }
    if(goal?.carryGrip){
      const bind=grip(r,s)
      hand=pivot(point(hand,bind),bind,goal.carryGrip)
    }
    if(goal?.sip&&r.cupContact){
      // Follow the lips through small head turns and breathing. Preserve the
      // tangent contact between handle and fingers in the same moving frame.
      const {drink,offset}=goal.sip
      const [x,y,z]=r.cupContact
      cup=blendHand(identity,pose.Head,[0,0,0],drink).slice()
      cup[3]=cup[7]=cup[11]=0
      const bind=grip(r,s)
      const location=plus(point(pose.Head,[x,s*y,z]),vector(cup,offset))
      // Clear the nose and cheek before the last tilt of the rim.
      const fitted=lerp3(point(hand,bind),location,drink**2)
      fitted[0]+=.186*drink*drink*(1-drink)
      fitted[1]+=s*.11*drink*(1-drink)
      hand=pivot(fitted,bind,mult(cup,hand))
    }
    hands[s]=arm(r,pose,s,hand,pole,true,opts.serve,Math.max(goal?.grasp||0,goal?.open||0))
    if(goal?.grasp||goal?.open)grasp(r,pose,s,goal.grasp,goal.open)
    else if(resting&&!goal&&!carry)grasp(r,pose,s,resting*.298)
    if(s===-1&&r.bag==='handbag'){
      pose['Bag.R']=on(r,'Bag.R',hands[s].centre,-.064+.073*Math.cos(dt*1.87),
        .076*move*Math.cos(ph-.715),-.116+.021*Math.sin(ph*2))
    }
    contacts.push({p:point(frame,point(feet[s],[.032,b['Foot'+tag][1],0])),yaw:yaw+Math.atan2(feet[s][4],feet[s][0])})
  }
  if(b.Ring0)trench(r,pose,knees)
  const rec=actor(r,frame,pose,{casts:true,reflect:true,palette:opts.palette})
  return {rec,hands,knees,contacts,frame,pose,hip:posture.hip,cycle,cup}
}

