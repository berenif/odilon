// A double cord runs along the long axis of each bag. While the hand
// passes over it, first aim an open palm beyond the cord, then close the
// fingers into the hook modeled in Blender. Release in reverse order.
import {ease,mix,lerp3} from './math.js'
import {affine,mult,vector} from './pose.js'
import {localPoint} from './skeleton.js'
import {blendHand} from './gait.js'

const origin=[0,0,0]
export function carrying(s,distance){
  const rot=affine(undefined,.092,.08*Math.cos(distance*4.18),s*.111)
  return {rot,hand:mult(rot,affine(undefined,0,0,s*.081))}
}
export function luggage(q,frame,args){
  const {s,seller,side,entry,distance,client,visitor,weight,live,ratio,unit,k,
     item,since:t,worldAt,caseTop:paper,smallPalm}=args
  const raised=1.451+.367*unit
  const forwardEdge=mix(.521,.580,ease(.882,.981,unit))
  const aside=paper?.191*(1-ease(-6.142,-5.42,t)):0
  const out=paper?.055*ease(-2.481,-2.014,t):0
  const stage=(x,h)=>worldAt(x,h,side*(.174+aside+out))
  const offer=ease(-6.145,-3.853,t)
  const slide=ease(-4.599,-2.973,t)
  const take=ease(-2.828,-1.522,t)
  // The paper bag has to cross the 1.45 m glass case first. Collect it
  // as soon as it reaches the near edge, then lower wrist and handle
  // together. Keep the two owners on exactly the same clock at release.
  const receive=paper?t+.457*ease(-3.47,-2.289,t)*(1-ease(-1.86,-.427,t)):t
  const lower=ease(-1.945,-.98,receive)
  const down=ease(-1.388,-.736,receive)
  const release=paper?-3.471:-3.729
  const aloft=paper?ease(-6.87,-5.536,t):ease(-6.97,-4.923,t)
  let x,h,reach,grasp,offset=0,drift=0,push=0
  if(paper){
    x=mix(distance-.214,1.128,ease(-5.814,-4.687,t))
    x=mix(x,forwardEdge,slide)
    x=mix(x,.271,ease(-2.449,-1.916,receive))
    h=mix(1.217,raised+.03,aloft)
    h-=.03*ease(-5.367,-5.09,t)
    h+=.028*ease(-2.66,-2.42,receive)
    h=mix(h,1.086,lower)
    reach=seller?1-ease(release,release+.893,t):ease(-4.624,-3.454,t)
    grasp=seller?1-ease(-5.372,-5.109,t):ease(-2.811,-2.515,receive)
    drift=seller?ease(-5.24,-4.926,t):1-ease(-3.288,-2.816,receive)
    push=seller?ease(-4.995,-4.402,t):0
  }else{
    x=mix(distance-.332,.654,offer)
    x=mix(x,.278,take)
    h=mix(1.044,1.234,aloft)
    h=mix(h,1.074,lower)
    reach=seller?1-ease(-3.289,-2.628,t):ease(-5.374,-4.685,t)
    grasp=seller?1-ease(-3.778,-3.521,t):ease(-4.159,-3.891,t)
    drift=seller?ease(-3.605,-3.183,t):1-ease(-4.625,-4.145,t)
    offset=(seller?-.060:.060)*(1-ease(-2.922,-1.841,t))
  }
  const position=stage(x,h)
  // Carry the basket broadside at first, then turn the wrist and let the
  // handle slide to its balance point. The two owners agree at release.
  const forward=mix(-side*Math.PI*.5,.092,ease(-1.986,-1.041,receive))
  const yaw=mix(entry-visitor.yaw+forward,.092,down)
  const a=seller?entry-q.yaw+forward:yaw
  const sway=.08*Math.cos(visitor.distance*4.18)*down
  const axes=affine(undefined,a,sway,s*.111*down)
  const rot=affine(undefined,a,sway,s*.111*down,[ratio,ratio,ratio])
  const twist=mix(paper?1.427+(seller?.856:1.049)*aloft:1.415,.081,lower)
  let hand=mult(axes,affine(undefined,0,0,s*twist))
  let target=stage(x,h)
  if(paper&&seller){
    const pad=(s>0?.0689:.0655)-.00133-(smallPalm?.0049:0)
    const withdrawal=(.073*unit+pad*k)*drift
    target=stage(Math.max(distance-.701,x+withdrawal),h+.064*drift*(1-push)-.176*push)
    const shove=affine(undefined,0,-1.632-.389*aloft,-s*.36)
    hand=blendHand(hand,shove,origin,ease(-5.175,-4.829,t))
  }else if(paper){
    target=stage(Math.min(forwardEdge,x)-.154*drift,h+.037*drift)
  }else{
    target=worldAt(x+(seller?1:-1)*.178*drift**3,h+.156*drift)
  }
  let p=localPoint(frame,target)
  const grip=vector(axes,[offset*ratio,0,0])
  for(let i=0;i<3;i++)p[i]+=grip[i]
  if(!seller)p=lerp3(p,[.245,s*.272,1.089],down)
  const open=paper?(seller?1-ease(-5.058,-4.923,t):ease(-3.265,-2.962,receive)):
    (seller?1-ease(-3.529,-3.338,t):ease(-4.614,-4.381,t))
  return {s,item,p,owner:client.id,position,weight,hand,offset:grip,open:open*live*reach,
    amount:live*reach*(seller?1:1-down),grasp:live*grasp,
    carryGrip:!seller&&down>0,contact:seller?0:ease(-2.344,-1.732,receive),
    visible:(seller?t<release:t>=release)&&t>=-6.92001,
    lean:reach*(paper?(seller?.184:.296):seller?.261+.102*offer:.261)*(1-lower),
    pole:[-.58,s*.718,-.794],gaze:.143+(paper?-.277:.048)*reach+.176*lower,rot}
}

