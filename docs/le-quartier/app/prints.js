// Walks which actually come to rest need a last pair of footprints and
// a first pair on departure. A gait oscillator scaled by speed would pull
// both feet under the hips while they were still on the ground.
import {ease,mix,lerpAngle,mod} from './math.js'

const prints=new WeakMap()
function plan(ph,step,style,trip){
  const {travel,from,to}=ph
  const pause=trip.placements
  const into=pause&&!travel.v1&&trip.phases[trip.phases.indexOf(ph)+1]
  const turn=into?lerpAngle(into.inYaw,into.yaw,1)-into.inYaw:0
  const doorway=ph.path.end==='bakeryCounter'&&!travel.v0&&to-from>2
  const n=Math.max(2,Math.round((to-from)/step+(travel.v0?0:.24)))+(doorway?1:0)
  const shortened=travel.v0?0:pause?.339:.24
  const size=(to-from)/(n-shortened)
  const list=[]
  // Start with the back foot. The other one stays on the same tile
  // until the first heel has touched down.
  for(let i=0;i<n;i++){
    // Compress the last two marks as a pair. This puts the rear shoe
    // under the hip while the other one takes the new direction.
    const short=into&&n>6&&i<n-1?.297*size*ease(n-6,n-2,i):0
    // A long approach to a display has already begun to slow by the
    // penultimate landing. Share its lost length over the preceding
    // strides, leaving both final marks and the reserved path intact.
    const peek=into?.data?.role==='notice'&&n>=10&&i<=n-3
    const lead=peek?.192*size*ease(n-10,n-3,i):0
    const d=(1+i-shortened)*size+short+lead
    const heel=i===0&&!travel.v0?.356:into&&i===n-1?.281:.437
    const landed=travel.timeAt(d-size*heel)
    list.push({s:i%2?-style.dominant:style.dominant,d:from+d,landed})
  }
  if(!travel.v1)list.push({s:-list[n-1].s,d:to,landed:ph.dt-(pause?.213:.055),close:true})
  const stagger=.61*style.repos
  for(let i=0;i<list.length;i++){
    const p=list[i],old=list[i-2]
    p.start=old?.d??from
    p.a=old?.b??(-p.s*style.dominant*stagger)
    p.b=!travel.v1&&i>=n-1?-p.s*style.dominant*stagger:0
    p.up=i?list[i-1].landed+.044:travel.v0?-.18:.064
    if(!i&&!travel.v0&&n<=2)p.up+=.069
    p.up=Math.min(p.up,p.landed-.153)
    p.height=n<=2?(i?.036:.048):p.close?.061:.84*style.degagement
    p.inside=doorway&&i<2
    p.leaving=!!old?.inside
    if(p.leaving)p.height*=.73
    p.small=n<=2
    p.wide=doorway&&i<3?.042:0
    p.prevWide=old?.wide||0
    if(pause){
      // A long change of speed ends with a short step, not a long
      // suspension. Spend the spare time in double support.
      const last=into&&i>=n-1,first=!travel.v0&&i<2
      // Set the far shoe diagonally in the lead-up. Carry that
      // angle through toe-off until this shoe is free to turn back.
      if(into&&i===n-2){
        p.turn=.163*turn
        p.height*=.84
      }
      if(old?.turn)p.previousTurn=old.turn
      if(last||first){
        p.up=Math.max(p.up,p.landed-(p.close?.441:i?.476:.416))
        if(p.close)p.roll=Math.min(.325,Math.max(0,p.up-list[i-1].landed-.028))
        p.height=p.close?.028:!i?.039:.044
        p.small=true
      }
      if(last){
        p.wide=.03
        if(turn*p.s>0)p.turn=.306*turn
      }
      if(first)p.prevWide=.03
    }
  }
  return list
}

// The pose, including which foot bears the weight, depends only on
// elapsed trip time. Skipping a frame cannot skip the end of a step.
export function footfalls(q,step,style){
  const ph=q.phase,u=q.elapsed
  if(!ph?.travel)return
  let list=prints.get(ph)
  if(!list){list=plan(ph,step,style,q.trip);prints.set(ph,list)}
  let lo=0,hi=list.length-1
  while(lo<hi){
    const i=(lo+hi)>>1
    if(list[i].landed<u)lo=i+1
    else hi=i
  }
  const f=list[lo],last=list[lo-1]?.landed??0
  const beat=lo-1+(u-last)/Math.max(.15,f.landed-last)
  return {cycle:mod(.5*beat+(style.dominant<0?.5:0),1),f,other:list[lo-1]??list[1]}
}

export function printAt(q,s,style,falls){
  const {phase:ph,elapsed}=q
  const step=falls&&(s===falls.f.s?falls.f:falls.other)
  if(!step){
    const pos=ph.path.at(ph.from,{},false)
    let lift=0
    if(ph.action==='window'||ph.action==='phone'){
      // Open the near shoe in one short placement. The other sole can
      // carry the weight until the same foot points back into the flow.
      const turn=lerpAngle(ph.inYaw,ph.yaw,1)-ph.inYaw
      if(s*turn>0){
        const span=Math.min(.483,.481*ph.dt)
        const open=ease(.103,span,elapsed),lower=ease(.104,span,ph.dt-elapsed)
        pos.yaw=ph.inYaw+turn*mix(.306,.893,open)*lower
        const move=open*lower
        lift=.027*4*move*(1-move)
      }
    }
    if(ph.action==='order'){
      // Turn away from the counter in two small placements rather than
      // twisting both soles on the mat as the parcel changes hands.
      const k=elapsed-ph.dt
      const dir=lerpAngle(ph.inYaw,ph.outYaw,1)-ph.inYaw
      const lead=s*dir>0
      const p=lead?ease(-.862,-.443,k):ease(-.45,-.04,k)
      pos.yaw=ph.inYaw+dir*p
      lift=.046*4*p*(1-p)
    }
    return {pos,lead:-s*style.dominant*.61*style.repos,air:lift,pitch:0,contact:0,spread:q.trip.placements?.03:0}
  }
  const {up,landed,close}=step
  const p=ease(up,landed,elapsed)
  const pos=ph.path.at(mix(step.start,step.d,p),{},false)
  const lead=mix(step.a,step.b,p)
  const ahead=step.inside?.283:0
  const target=ph.path.at(step.d+ahead,{},false)
  if(step.inside||step.leaving){
    const before=ph.path.at(step.start+(step.leaving?.283:0),{},false)
    pos.yaw=lerpAngle(before.yaw,target.yaw,ease(.053,.791,p))
    if(step.leaving){
      // A sharp bend in the reserved route is where the hips pass.
      // Carry the free shoe around it in one arc with the two prints
      // as endpoints, instead of tracing the corner with the knee.
      const a=ph.path.at(step.start,{},false)
      const mid=ph.path.at((step.start+step.d)*.5,{},false)
      const end=ph.path.at(step.d,{},false)
      const arc=4*p*(1-p)*.71
      pos.x=mix(a.x,end.x,p)+arc*(mid.x-(a.x+end.x)*.5)
      pos.y=mix(a.y,end.y,p)+arc*(mid.y-(a.y+end.y)*.5)
    }
  }else pos.yaw=lerpAngle(pos.yaw,target.yaw,.7*ease(.08,.623,p))
  if(step.turn||step.previousTurn)pos.yaw+=mix(step.previousTurn||0,step.turn||0,ease(.086,.912,p))
  const air=step.height*4*p*(1-p)*(close?.76+.68*p:1)
  const toe=ease(up-(step.roll||.042),up+.082,elapsed)*ease(.76,.27,p)
  const heel=ease(.53,.93,p)*ease(landed+.084,landed-.012,elapsed)
  const pitch=(step.small?.341:step.leaving?.315:close?.392:.462)*toe-(close?.089:.149)*heel
  return {pos,lead,air,pitch,spread:mix(step.prevWide,step.wide,p),contact:mix(.144,-.053,ease(.28,.64,p))}
}
