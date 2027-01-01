// The last seconds of an order share one object between two rigs. Positions
// are in the shop's horizontal frame, from the public station towards the till.
// A clerk slides the paper bag on the glass. Flowers and baskets change hands.
import {ease,mix,lerp3,minus} from './math.js'
import {affine,point,vector,mult} from './pose.js'
import {localPoint} from './skeleton.js'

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
    offset:[0,s*(.028+correction)*t,0],pole:lerp3([-.42,s*.6,-.77],[-.20,s*1.32,-1],t)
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
  const side=client.rainGear?1:-1
  const s=seller?-side:side
  const item=kitchen?'cup':purchases[shop]
  const unit=body.scale||1
  const weight=ease(Math.max(opening-1.018,-visitor.phase.dt),opening-.011,since)*
    (seller?1-ease(-.781,-.012,since):1)
  if(weight<=.00001)return null
  const live=ease(opening-.714,opening+.015,since)
  const ratio=unit/k
  const turn=stems?.34:.092
  const y=side*(kitchen?.146:.174)
  const z=caseTop?1.451+.367*unit:stems?1.203:kitchen?1.14:1.234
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
      aim[0]=Math.min(.733,aim[0]-.02*exchange)
      aim[2]-=.082*exchange
    }else aim[0]=Math.min(.761,aim[0])
    const wrist=sipPose(registry[t.asset],s,seller?0:drink)
    if(seller&&s>0)wrist.offset[1]=.0076
    aim[1]+=wrist.offset[1]
    return {s,item,p:aim,owner:client.id,weight,position:target,amount:G*live,contact:1-transfer,
      visible:since>=opening-.00001&&(seller?u<.122||u>=.809:u>=.122&&u<.809),
      ...wrist,pole:seller?[-.47,s*.78,-.67]:wrist.pole,
      lean:.092*a+.046+.283*exchange,gaze:.131-.17*drink,
      rot:affine(undefined,(entry-q.yaw)*(seller?1:1-drink)+(side>0?Math.PI:0),side*.726*drink,0,[ratio,ratio,ratio])}
  }
  const offer=ease(-6.145,-3.853,since)
  const slide=ease(-4.563,-2.588,since)
  const take=ease(-2.828,-1.522,since)
  const lower=ease(-1.945,-.98,since)
  const release=caseTop?-3.471:-3.729
  const offerHeight=caseTop?ease(-6.87,-5.536,since):ease(-6.97,-4.923,since)
  const raised=z+(caseTop?.03:0)
  const grip=seller?1-ease(release,release+.893,since):ease(release-1.153,release+.017,since)
  let x,h,c
  if(caseTop){
    x=mix(distance-.214,1.128,ease(-5.814,-4.687,since))
    x=mix(x,.615,slide)
    x=mix(x,.271,ease(-2.449,-1.916,since))
    h=mix(1.217,raised,offerHeight)
    h-=.03*ease(-5.07,-4.633,since)
    h+=.028*ease(-2.66,-2.42,since)
    h=mix(h,1.086,lower)
    c=worldAt(x,h)
  }else{
    const bridge=stems?.603:.641
    x=mix(distance-.332,bridge,offer)
    x=mix(x,.278,take)
    h=mix(1.044,z,offerHeight)
    h=mix(h,1.074,lower)
    c=worldAt(x,h)
  }
  const bagAngle=mix(caseTop?Math.PI*.5:turn,turn,ease(-1.89,-1.105,since))
  const tilt=stems?-.383*ease(-2.66,-1.213,since):0
  // On the glass the giver pushes by the rear gusset. The receiver reaches
  // forward and picks up both paper handles before turning away.
  let d=c
  if(caseTop&&seller){
    const away=ease(-5.221,-4.881,since)
    const push=ease(-4.986,-4.40,since)
    d=worldAt(Math.max(distance-.701,x+(.073*unit+(s>0?.0689:.0655)*k)*away),h-.176*push)
  }else if(!seller&&caseTop)d=worldAt(Math.min(.636,x),h)
  else if(!stems){
    const lift=seller?(s<0?.036:.022+.053*(unit-.93)):(s<0?.003:-.015)
    d=worldAt(x+(seller?.055:-.055)*grip,h+lift*(1-ease(-2.682,-1.766,since)))
  }
  const p=localPoint(frame,d)
  const down=ease(-1.388,-.736,since)
  const yaw=mix(entry-visitor.yaw+bagAngle,turn,down)
  const handle=stems?bouquet(s,seller,seller?entry-q.yaw+bagAngle:yaw,tilt,ratio):null
  if(handle)for(let i=0;i<3;i++)p[i]+=handle.offset[i]
  if(!caseTop&&!stems){
    // Reach over the fruit before closing around the handle.
    p[2]+=.585*(1-grip)
    p[0]-=.317*(1-grip)
  }
  if(!seller){
    const local=stems?[.27,s*.214,1.038]:[.245,s*.272,1.089]
    for(let i=0;i<3;i++)p[i]=mix(p[i],local[i],down)
  }
  const contact=seller?0:ease(-2.344,-1.732,since)
  const hold=seller||stems?1.:1.-down
  const pitch=mix(-1.632,stems?-1.27:-1.185,lower)-(caseTop?.389*offerHeight*(1-lower):0)
  const sway=stems?0:.08*Math.cos(visitor.distance*4.18)*down
  return {s,item,p,owner:client.id,weight,amount:live*grip*hold,position:c,contact,
    visible:(seller?since<release:since>=release)&&since>=opening-.00001,
    pitch,roll:mix(-s*.36,stems?-s*.345:s*.212,lower),lean:grip*(caseTop?.164:stems&&seller?.302:.223)*(1-lower),
    ...handle,pole:stems?[-.47,s*.93,-.713]:null,twist:!caseTop&&!stems?s*1.126*(1-lower):0,
    gaze:.143+(caseTop?-.277:.048)*grip+.176*lower,
    rot:affine(undefined,seller?entry-q.yaw+bagAngle:yaw,tilt+sway,stems?0:s*.111*down,[ratio,ratio,ratio])}
}

