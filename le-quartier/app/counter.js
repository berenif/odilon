// The last seconds of an order share one object between two rigs. Positions
// are in the shop's horizontal frame, from the public station towards the till.
// A clerk slides the paper bag on the glass. Flowers and baskets change hands.
import {ease,mix,lerp3,minus} from './math.js'
import {affine,point,vector,mult} from './pose.js'
import {luggage} from './handles.js'
import {localPoint} from './skeleton.js'
import {carryingHands} from '../../shared/npc/umbrella.js'

export const purchases={bakery:'paper',florist:'flowers',market:'marketBag'}
// The paper cone is wider than a closed fist. Separate the hand's pivot
// from the centre of the bouquet and turn the fingers onto the wrapper.
// The giver supports the stems and the customer takes the higher ribbon.
export function bouquet(s,seller=false,yaw=.34,tilt=-.383,ratio=1){
  const align=mult(affine(undefined,yaw,tilt),affine(undefined,(seller?Math.PI:0)-.34))
  const d=seller?(s<0?.042:.0371):(s<0?.0526:.0507)
  return {
    offset:vector(align,[-d*ratio,0,(seller?-.068:-.021)*ratio]),
    hand:mult(align,affine(undefined,1.45*s,-1.375,-.34*s))
  }
}

// A cup is anchored to its handle. During a sip the wrist rotates
// outwards around that point, directing the elbow down and away from the ribs.
export function cupTarget(r,s){
  return [(r.female?.174:.189)+(r.older?.034:0),.022*s,1.543]
}
export function sipPose(r,s,t){
  const correction=r.female?(s>0?.002:0):(s<0?.0032:0)
  return {
    drink:t,pitch:mix(-1.63,-3.07,t),roll:s*mix(.711,.08,t),twist:-s*1.32*t,
    offset:[0,s*((.028+correction)*t+.0124*ease(.62,.85,t)*(1-ease(.93,1.,t))),0],pole:lerp3([-.42,s*.6,-.77],[-.20,s*1.32,-1],t)
  }
}
export function transaction(registry,scene,q,frame,k,world){
  const t=q.trip,seller=t.role==='staff',shop=t.shop
  if(!shop||(!seller&&t.role!=='customer')||!purchases[shop]&&shop!=='cafe')return null
  const visitor=seller?world.all?.find(v=>v.trip.role==='customer'&&v.trip.shop===shop&&v.phase.action==='order'):q
  if(!visitor||visitor.phase.action!=='order'||(seller&&(q.phase.travel||q.phase.path?.end!==shop+'Till')))return null
  const client=visitor.trip,body=registry[client.asset]
  const since=visitor.elapsed-visitor.phase.dt
  const counter=scene.nodes[shop+'Counter'].p,station=scene.nodes[shop+'Till'].p
  const v=minus(station,counter),distance=Math.hypot(v[0],v[1])
  const entry=Math.atan2(v[1],v[0]),caseTop=shop==='bakery',stems=shop==='florist'
  const kitchen=shop==='cafe'
  const opening=kitchen?Math.max(-10.,-visitor.phase.dt+.38):-6.92
  if(since<opening-1.018)return null
  const item=kitchen?'cup':purchases[shop]
  const side=-carryingHands(item,client.rainGear,true).parcel
  const s=seller?-side:side
  const unit=body.scale||1
  const weight=ease(Math.max(opening-1.018,-visitor.phase.dt),opening-.011,since)*
    (seller?1-ease(-.781,-.012,since):1)
  if(weight<=.00001)return null
  const live=ease(opening-.714,opening+.015,since)
  const ratio=unit/k
  const y=side*(kitchen?.146:.174)
  const z=kitchen?1.14:1.203
  const base=affine([counter[0],counter[1],0],entry)
  const worldAt=(x,h=z,a=y)=>point(base,[x,a,h])
  // A small espresso is taken at the bar and returned before leaving.
  if(kitchen){
    const u=(since-opening)/-opening
    const to=ease(.025,.219,u)*(1-ease(.711,.907,u))
    const drink=ease(.31,.44,u)*(1-ease(.53,.68,u))
    const a=to*(1-drink)
    const transfer=ease(.083,.112,u)*(1-ease(.137,.177,u))+ease(.753,.798,u)*(1-ease(.821,.853,u))
    const reveal=mix(distance-.397,.397,to)
    const target=worldAt(reveal,z+.076*to)
    let aim=localPoint(frame,target)
    if(drink>0&&!seller)aim=lerp3(aim,cupTarget(body,s),drink)
    const G=seller?1-ease(.119,.263,u)*(1-ease(.648,.803,u)):ease(-.015,.113,u)*(1-ease(.815,.963,u))
    const exchange=4*to*(1-to)
    if(seller){
      // Cradle the foot of the cup. Leave the handle on the customer's side.
      const pull=s<0?.021*ease(.957,1.004,unit):0
      aim[0]=Math.min(.733,aim[0]-(.02+pull)*exchange)
      aim[2]-=(s>0?.094:.096)*exchange
      aim[1]+=s*.145*ease(.923,.978,u)
    }else{
      // The cup crosses a fixed counter. Shorter customers need the same
      // minimum reach in metres before the arm solver limits their wrist.
      aim[0]=Math.min(Math.max(.761,.73/unit),aim[0])
    }
    const wrist=sipPose(registry[t.asset],s,seller?0:drink)
    if(seller&&s>0)wrist.offset[1]=.0192
    if(seller&&s<0)wrist.offset[1]=-.014*exchange
    if(!seller&&s>0)wrist.offset[2]=.032*exchange
    aim[1]+=wrist.offset[1]
    aim[2]+=wrist.offset[2]
    return {s,item,p:aim,owner:client.id,weight,position:target,amount:G*live,contact:1-transfer,
      visible:since>=opening-.00001&&(seller?u<.122||u>=.809:u>=.122&&u<.809),
      ...wrist,pole:seller?[-.47,s*.78,-.67]:wrist.pole,
      lean:.092*a+.046+(.283+(seller?0:Math.max(0,.965-unit)))*exchange,gaze:.131-.17*drink,
      rot:affine(undefined,(entry-q.yaw)*(seller?1:1-drink)+(side>0?Math.PI:0),side*.726*drink,0,[ratio,ratio,ratio])}
  }
  if(!stems)return luggage(q,frame,{s,seller,side,entry,distance,client,visitor,weight,live,ratio,unit,k,
     item,since,worldAt,caseTop,smallPalm:registry[t.asset].female})

  // Florist. The paper cone comes up from the counter, changes hands
  // upright, then tilts as the customer takes it under one arm.
  const offer=ease(-6.145,-3.853,since)
  const take=ease(-2.828,-1.522,since)
  const lower=ease(-1.945,-.98,since)
  const release=-3.729
  const lift=ease(-6.97,-4.923,since)
  const grip=seller?1-ease(release,release+.893,since):ease(release-1.153,release+.017,since)
  const x=mix(mix(distance-.332,.603,offer),.278,take)
  const h=mix(mix(1.044,z,lift),1.074,lower)
  const position=worldAt(x,h)
  const p=localPoint(frame,position)
  const down=ease(-1.388,-.736,since)
  const yaw=seller?entry-q.yaw+.34:mix(entry-visitor.yaw+.34,.34,down)
  const tilt=-.383*ease(-2.66,-1.213,since)
  const handle=bouquet(s,seller,yaw,tilt,ratio)
  for(let i=0;i<3;i++)p[i]+=handle.offset[i]
  if(!seller){
    const forward=ease(-2.427,-1.741,since)
    p[0]+=.067*forward;p[1]+=s*.069*forward
    const local=[.312,s*.264,1.038]
    for(let i=0;i<3;i++)p[i]=mix(p[i],local[i],down)
  }
  const contact=seller?0:ease(-3.282,-2.613,since)
  return {s,item,p,owner:client.id,weight,amount:live*grip,position,contact,
    visible:(seller?since<release:since>=release)&&since>=opening-.00001,
    lean:grip*(seller?.302:.223)*(1-lower),...handle,pole:[-.47,s*.93,-.713],
    gaze:.143+.048*grip+.176*lower,rot:affine(undefined,yaw,tilt,0,[ratio,ratio,ratio])}
}

