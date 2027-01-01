// Activities are expressed as targets above a calibrated wrist. The skeleton
// keeps its two-link arms. All the props below are individual Blender models.
import {TAU,clamp,scale,plus,minus,mix,mod,lerp3,lerpAngle,random,ease} from './math.js'
import {affine,mult,point,vector,identity} from './pose.js'
import {gripBar,palm,localPoint,scaledFrame,actor,sides} from './skeleton.js'
import {pedestrian,strideOf} from './gait.js'
import {outfit} from './livery.js'
import {receipt,takeFromShelf,wallGrip} from './cargo.js'
import {carrying} from './handles.js'
import {cover,canopyPose} from './canopy.js'
import {carryingHands} from '../../shared/npc/umbrella.js'
import {conversation,crossingLook,dogGlance,familyWalk,phoneCheck,speakingTurn,walkingSpeech,
  waitingGesture,weightShift} from '../../shared/npc/social.js'
import {localOffset} from './formation.js'
import {transaction,bouquet,sipPose,cupTarget} from './counter.js'
import {displayAt} from './trades.js'

function active(t,period,on,across=1){
  const u=mod(t,period)
  return ease(0,across,u)*ease(on,on-across,u)
}
function engage(q,s=.76){
  const rise=Math.min(q.phase.dt*.38,s)
  return ease(0,rise,q.elapsed)*ease(q.phase.dt,q.phase.dt-rise,q.elapsed)
}
function handTarget(r,s,p,angle=-1.24,roll=0,yaw=0){
  return palm(r,s,p,affine(undefined,yaw,angle,roll))
}
export function indoors(scene,t,q){
  const k=q.edge?.r?.kind
  if(t.inside)return q.room||0
  if(k==='lobby'||k==='stairs')return 1
  const name=t.shop||q.edge?.r?.door
  if(!name||!scene.doors[name])return 0
  const d=scene.doors[name],n=d.outward
  const delta=(q.x-d.p[0])*n[0]+(q.y-d.p[1])*n[1]
  if(k==='inside'||k==='threshold'||k==='service'||k==='queue'||t.role==='staff'||q.phase.action==='order'){
    const stay=name==='bakery'?q.x>=-.94&&q.y>=-1.397:name==='cafe'?q.x<-13.12:q.x>d.p[0]-6&&q.x<d.p[0]+5
    return stay?ease(.161,-.443,delta):0
  }
  return 0
}
function approachDisplay(t,q,scene){
  const slot=q.phase.data.slot
  const times=t.displays.find(e=>e.slot===slot&&e.a-2.56<=q.local&&q.local<=e.b+3.16)
  if(!times)return null
  const f=clamp(q.local,times.a+.00004,times.b-.00004)
  const d=displayAt(t,f+t.start,slot)
  if(!d?.p)return null
  const matrix=affine(d.p,d.yaw,d.pitch)
  const near=point(matrix,d.handle)
  const yaw=Math.atan2(near[1]-q.y,near[0]-q.x)
  const amount=ease(times.a-1.349,times.a-.212,q.local)*ease(times.b+1.79,times.b+.166,q.local)
  return {d,near,yaw:lerpAngle(q.yaw,yaw,amount),amount,matrix}
}
// The planning worker only sends IDs. Resolve the other person from the
// current frame so a late arrival, early departure or seek cannot leave a
// conversation running at an empty chair.
export function dialogue(q,rows){
  const {trip:t}=q
  const peer=rows?.find(p=>p.trip.id===t.partner)
  if(!peer||peer.trip.partner!==t.id)return
  let age=Math.min(q.elapsed,peer.elapsed)
  if(t.role==='guest'){
    if(!q.seated||!peer.seated)return
    const left=Math.min(q.phase.dt-q.elapsed,peer.phase.dt-peer.elapsed)
    const line=conversation(age,left,t.voice)
    line.expression*=Math.min(q.seated,peer.seated)
    return line
  }
  if(q.edge.r.kind!=='walk'||peer.edge.r.kind!=='walk')return
  const dx=peer.x-q.x,dy=peer.y-q.y
  const side=dy*Math.cos(q.yaw)-dx*Math.sin(q.yaw)
  const near=ease(1.63,.88,Math.hypot(dx,dy))*ease(.14,.55,Math.abs(side))
  if(!near)return
  // Both walkers use the first speaker's seed, even after a time jump.
  const group=t.voice?peer.trip.seed:t.seed
  for(let turn=0;age>=0;turn++){
    const {duration,pause}=speakingTurn(group,turn,1)
    if(age<duration)return walkingSpeech(t.seed,age,duration,turn%2===t.voice,Math.sign(side),near)
    age-=duration+pause
  }
}
function crossing(q,rows,opts){
  const driver=rows?.find(p=>p.phase.action==='yield'&&p.phase.data?.cause===q.trip.id)
  const side=driver?Math.sign((driver.y-q.y)*Math.cos(q.yaw)-(driver.x-q.x)*Math.sin(q.yaw)):0
  const first=q.edge.r.crossing==='rue'?Math.sign(Math.cos(q.yaw)):1
  const progress=(q.along-q.edge.s)/(q.edge.end-q.edge.s)
  const scan=crossingLook(progress,first,side)
  opts.glance=scan.look;opts.twist=scan.twist;opts.gaze=.023+scan.gaze
}
export function activity(registry,scene,q,world,state,options={}){
  const t=q.trip,key=options.body||t.asset,r=registry[key],k=r.scale||1
  const age=t.inside?q.elapsed:q.local
  const shift=random(t.seed,271)*41.54
  const time=age+shift,action=q.phase.action,info=q.phase.data||{}
  const engaged=engage(q),seat=q.seated||0
  const stationary=!q.phase.travel
  const isShop=t.role==='staff'
  const room=indoors(scene,t,q)
  const interiorLight=t.inside?q.circuit||0:(world.commerce.shops[t.shop]?.light||.216)*room
  const climate={room,circuit:interiorLight,warmth:t.shop==='bakery'?.817:.54,shade:room*.728}
  let prop=options.child?null:info.prop
  const display=prop==='display'?approachDisplay(t,q,scene):null
  const origin=options.p||[q.x,q.y,q.z]
  const yaw=display?.yaw??q.yaw
  const frame=scaledFrame(origin,yaw,k)
  const opts={p:origin,yaw,hands:{},street:scene.street,palette:outfit(t.colour,r.variant),
    person:t.seed,cargo:prop,
    cycle:options.phase,t:time,serve:t.role==='staff'||t.role==='customer'||prop==='cup'}
  // At the car the steering and door use a different elbow pole. Introduce
  // the counter clearance gradually after both feet have reached the curb.
  if(t.park)opts.serve=ease(1.70,2.38,Math.min(q.local,t.duration-q.local))
  const objects=[]
  const hands=opts.hands
  let watering=null
  function aim(s,p,a=-1.261,roll=0,left=0,amount=1,pole=null){
    hands[s]={matrix:handTarget(r,s,p,a,roll,left),amount,pole,carry:true}
  }
  function attach(key,s,yaw=0,pitch=0,roll=0,size=1,palette=null){
    objects.push({key,s,rot:affine(undefined,yaw,pitch,roll,[size,size,size]),palette})
  }
  function fixed(key,p,rot=identity){
    objects.push({key,local:mult(affine(p),rot)})
  }
  if(t.extra==='child'){
    const child=!!options.child,s=child?1:-1
    const pair=familyWalk(time,1.76*registry[t.asset].scale,1.76*registry[t.child||'nino'].scale)
    const target=localOffset(q,pair.forward,-s*.012,pair.height)
    aim(s,localPoint(frame,target),child?-1.16:-.295,s*.39,0,1,[-.74,s*.52,-.54])
    hands[s].grasp=.52
    const glance=child?pair.child:pair.adult
    opts.glance=s*.72*glance;opts.gaze=.04-s*.41*glance;opts.twist=s*.14*glance
  }
  if(options.dog){
    const watch=dogGlance(time)
    opts.glance=-.386*watch;opts.gaze=.044+.43*watch
  }
  const across=q.edge?.r?.kind==='crossing'
  if(across)crossing(q,world.all,opts)
  if(t.park||t.van){
    const l=Math.min(q.local,t.duration-q.local)
    // Settle into / rise out of the near-side seat within the vehicle.
    opts.lean=.628*ease(.923,.032,l)
    opts.gaze=.317*ease(1.42,.089,l)
  }
  if(options.stroller){
    const rel=localPoint(frame,options.stroller)
    for(const s of sides)hands[s]={matrix:gripBar(r,s,plus(rel,[0,s*.203,0]))}
    opts.lean=.052
    opts.gaze=.177*active(time,9.12,3,.637)+.06
  }
  if(display){
    opts.lean=display.amount*.093
    for(const s of sides){
      const offset=s*(t.shop==='market'?-1:1)*.121
      const end=point(display.matrix,plus(display.d.handle,[0,offset,0]))
      hands[s]={matrix:gripBar(r,s,localPoint(frame,end),-.91),amount:display.amount}
    }
    opts.gaze=.281+.057*Math.cos(time*.68)
  }
  if(engaged&&stationary&&!options.child&&!display){
    // A few gestures separated by pauses. A shopper's last gesture is
    // receiving the parcel, and the next phase carries it out of the door.
    if(action==='queue'||action==='order'){
      const left=q.phase.dt-q.elapsed
      opts.balance=weightShift(t.seed,t.seed,q.elapsed,left)
    }
    if(action==='queue'){
      const idle=waitingGesture(t.seed,t.seed,q.elapsed,q.phase.dt-q.elapsed,true)
      if(idle?.gesture==='watch'){
        const k=idle.expression
        aim(1,[.342,.015,1.192],-1.719,-.975,-1.24,k)
        opts.gaze=.049+.49*k;opts.lean=.081*k
      }else if(idle)opts.glance=-idle.look
    }
    if(action==='order'){
      opts.glance=engaged*(.148*Math.sin(.82*time)+.177*active(time,12,3))
      opts.gaze=engaged*(.064+.073*Math.sin(2.42*time)*active(time,8.34,2.8))
      const speak=active(time,13.2,3.98,.93)
      aim(1,[.324,.152,1.16+.095*Math.sin(4.23*time)],-1.44,.282,-.083,engaged*speak)
      if(!t.rainGear){
        const take=ease(q.phase.dt-1.82,q.phase.dt-.56,q.elapsed)
        aim(-1,[.499,-.092,1.112],-1.529,.816,0,take*engaged)
      }
    }
    if(['look','close','open','return','wake','dress','pause','ready'].includes(action)){
      opts.glance=.369*Math.sin(.632*time)+.123*Math.sin(.361*time)
      opts.gaze=.184+.054*Math.sin(.617*time)
      if(info.place==='Window'){
        const pull=action==='close'?ease(q.phase.dt-3,q.phase.dt-1,q.elapsed):ease(0,2,q.elapsed)
        const gesture=engaged*ease(3.65,1.53,action==='close'?q.phase.dt-q.elapsed:q.elapsed)
        aim(1,[.441,.072+.384*pull,1.458],-1.557,.1,0,gesture)
      }
    }
    if(action==='type'||action==='play'){
      const playing=active(time,23.74,16.3,1.44)*engaged
      for(const s of sides)aim(s,[.389+.025*Math.cos(3.46*time),s*.13+.038*Math.cos(2.316*time+s),seat?.861+.014*Math.sin(10.21*time+s):1.074],-1.311,-s*1.107,-s*.33,playing)
      opts.gaze=playing*(.229+.085*Math.sin(.596*time));opts.lean=.079*playing
    }
    if(action==='watch'){
      opts.gaze=-.053+.025*Math.cos(.377*time);opts.lean=-.114*seat
      opts.glance=.055*Math.cos(.448*time)
    }
    if(action==='dine'||action==='dinner'||action==='roofDinner'||action==='breakfast'){
      const bite=active(time,16.35,4.421,1.313)
      opts.gaze=.157+.076*Math.sin(.714*time);opts.lean=.061*engaged
      aim(-1,lerp3([.432,-.149,.854],[.156,-.044,1.229],bite),mix(-1.361,-1.918,bite),.467,-.648,engaged)
      aim(1,[.356,.173,.832],-1.32,-1.24,-.47,engaged)
    }
    if(action==='paint'){
      const d=active(time,18,11,1.8)*engaged
      aim(-1,[.426,-.037+.128*Math.cos(2.011*time),1.343+.135*Math.sin(2.45*time)],-1.66,0,.199,d)
      opts.gaze=.087*engaged
      attach('brush',-1,0,-.441*d)
    }
    if(['cook','grind','knead','trim','stack','sort','wash','clean','bake','wrap','receive','arrange','restock','flowers','serve'].includes(action)&&!prop){
      const duty=active(time,17.584,10.965,1.322)*engaged
      const wipe=action==='clean'||action==='wash'
      const knead=action==='knead'
      const chop=action==='cook'
      const h=chop?.988:knead?1.061:1.142
      const w=2.042*time
      const d=action==='restock'?.338:.125
      opts.gaze=.163+.219*duty
      opts.twist=.117*duty*Math.sin(w*.756)
      opts.lean=duty*(d+.043*Math.sin(2*w))
      for(const s of sides){
        const ph=knead?w:w+1.24*s
        const reach=.427+.056*Math.sin(ph)
        const z=h+.048*Math.cos(knead?2*w:chop?4*w:ph)-.221*(action==='restock')
        aim(s,[reach,s*.128+.045*Math.cos(w*(wipe?1.75:.79)),z],-1.412,-s*(knead||wipe?.93:.434),-.266*s,duty)
      }
      if(wipe)attach('teaTowel',-1,0,0,.034)
      else if(knead||action==='wrap'||action==='bake')attach('loaf',-1,.013,.047)
      else if(chop)attach('knife',-1,0,-.107+.16*duty*Math.cos(4*w))
      else if(action==='flowers'||action==='arrange'||action==='trim')attach('stems',1,.132,-.395)
      else if(action==='sort'||action==='stack')attach('fruit',1)
    }
  }
  if(stationary&&['load','secure'].includes(action)){
    opts.lean=.21*engaged
    for(const s of sides)aim(s,[.471,.236*s,1.1+.078*Math.sin(q.elapsed*1.332)],-1.456,0,0,engaged)
  }
  if(action==='load'&&registry.van?.cargo){
    const unload=takeFromShelf(registry.van,frame,yaw,q,world,k)
    if(unload){
      opts.lean=unload.lean
      opts.gaze=.224*engaged
      if(q.elapsed<.891){
        aim(1,[.331,.236,.988],-1.42,.022,0,ease(0,.266,q.elapsed)*(1-ease(.47,.887,q.elapsed)))
        delete hands[-1]
      }else for(const s of sides){
        // Reach to either side first, then bring the palms together once
        // the shelf has rolled clear of the shutter and the sill.
        const clear=1-ease(1.841,2.127,q.elapsed)
        const advance=1-ease(1.575,1.987,q.elapsed)
        const grip=wallGrip(r,s,unload.relative,-.186*advance,false,.137*clear,.175*clear)
        aim(...grip,unload.touch,[-1,s*.544,-.467])
      }
      if(unload.visible)objects.push({key:'box',local:unload.relative})
    }
  }
  if(action==='tea'||action==='coffee')prop='cup'
  const receive=receipt(scene,q,frame,k,yaw)
  const sale=options.child?null:transaction(registry,scene,q,frame,k,world)
  if(sale){
    const w=sale.weight
    if(w>.02)objects.length=0
    // Centre the hips before reaching. The barista offers a drink earlier
    // than a shopkeeper hands over a parcel, so follow the actual exchange.
    opts.balance=(opts.balance||0)*(1-w)
    opts.lean=mix(opts.lean||0,sale.lean,w)
    opts.gaze=mix(opts.gaze??.044,sale.gaze,w)
    opts.twist=(opts.twist||0)*(1-w)
    const previous=hands[sale.s]
    aim(sale.s,sale.p,sale.pitch,sale.roll,sale.twist||0,sale.amount,sale.pole||[-1,sale.s*.54,-.48])
    if(sale.hand)hands[sale.s].matrix=palm(r,sale.s,sale.p,sale.hand)
    if(sale.drink)hands[sale.s].sip=sale
    if(sale.grasp)hands[sale.s].grasp=sale.grasp
    if(sale.open)hands[sale.s].open=sale.open
    if(sale.carryGrip)hands[sale.s].carryGrip=sale.hand
    hands[sale.s].prior=previous
    hands[sale.s].fade=w
    if(hands[-sale.s]?.matrix)hands[-sale.s].amount=(hands[-sale.s].amount??1)*(1-w)
    if(sale.visible)objects.push({key:sale.item,s:sale.s,owner:sale.owner,rot:sale.rot,sale,offset:sale.offset})
  }else if(receive){
    opts.lean=receive.lean
    opts.gaze=.173*receive.amount
    for(const s of sides){
      const grip=wallGrip(r,s,receive.matrix,receive.along,receive.agent,.115*(1-receive.amount))
      aim(...grip,receive.amount,[-1,s*.544,-.467])
    }
    if(receive.visible)objects.push({key:'box',local:receive.matrix,owner:receive.owner})
  }else if(prop==='box'||prop==='tray'){
    const large=prop==='box',serve=action==='serve'||action==='deliver'||action==='restock'
    const handoff=serve?active(q.elapsed,q.phase.dt+2,Math.max(3,q.phase.dt-1),1.5):0
    const base=large?[.396+.116*handoff,0,1.176-.075*handoff]:[.402+.105*handoff,.078,1.235-.223*handoff]
    opts.lean=.042+.126*handoff
    for(const s of sides){
      const wrist=large?[0,.258*s/k,-.136/k]:[0,.108*s,0]
      aim(s,plus(base,wrist),-1.376,large?.149*s:.791*s,-.173*s,1,[-1,s*.544,-.467])
    }
    fixed(prop,base,large?affine(undefined,0,0,0,[1/k,1/k,1/k]):identity)
  }else if(prop==='phone'){
    const call=action==='call',a=call?1:phoneCheck(time)
    const p=lerp3([.046,-.293,.878],call?[.043,-.114,1.599]:[.33,-.111,1.267],a)
    aim(-1,p,call?-2.432:-1.675,.066,.175,a)
    if(!across)opts.gaze=call?.024:.353*a
    attach('phone',-1,call?-1.57:1.427,0,call?0:.268)
  }else if(prop==='cup'){
    const sip=active(time,18.947,4.156,1.375)*engaged
    const h=seat?.965:1.293
    const handle=sipPose(r,-1,sip)
    const target=lerp3([.336,-.193,h],seat?[.228,-.022,1.204]:cupTarget(r,-1),sip)
    aim(-1,plus(target,handle.offset),handle.pitch,handle.roll,handle.twist,1,handle.pole)
    if(handle.hand){
      hands[-1].matrix=palm(r,-1,plus(target,handle.offset),handle.hand)
      hands[-1].grasp=handle.grasp
    }
    if(sip>0)hands[-1].sip=handle
    opts.gaze=.038-.096*sip+.047*Math.sin(1.045*time)
    objects.push({key:'cup',s:-1,offset:handle.offset,rot:affine(undefined,0,-.726*sip)})
  }else if((prop==='journal'||prop==='book')&&stationary){
    const h=seat?.873:1.214
    const b=[.343,0,h+.016*Math.sin(.73*time)]
    for(const s of sides)aim(s,plus(b,[0,s*.146,.017]),-1.633,.473*s,-s*.377)
    opts.gaze=.432+.077*Math.sin(.671*time);opts.lean=.143
    opts.glance=.053*Math.sin(time*1.203)
    fixed(prop,b,affine(undefined,0,-.467))
  }else if(prop==='watering'){
    const pouring=(action==='water'||action==='roofWater')?active(time,12.743,6.8,1.24)*engaged:0
    aim(-1,[.316,-.173,1.092+.198*pouring],-1.392,.18,.23)
    opts.lean=.162*pouring;opts.gaze=.343*pouring
    attach(prop,-1,.159,1.018*pouring)
    watering=pouring
  }else if(prop==='flowers'){
    const s=-carryingHands(prop,t.rainGear,true).parcel
    const handle=bouquet(s)
    hands[s]={matrix:palm(r,s,[.312,s*.264,1.038],handle.hand),pole:[-.47,s*.93,-.713],carry:true}
    objects.push({key:prop,s,offset:handle.offset,rot:affine(undefined,.34,-.383)})
  }else if(['paper','marketBag','journal'].includes(prop)){
    const s=-carryingHands(prop,t.rainGear,true).parcel
    hands[s]={carry:true}
    if(prop!=='journal'&&r.grasp){
      const bag=carrying(s,q.distance)
      hands[s].carryGrip=bag.hand
      hands[s].grasp=1
      objects.push({key:prop,s,rot:bag.rot})
    }else attach(prop,s,.092,prop==='journal'?1.269:.08*Math.cos(q.distance*4.18),s*.111)
  }
  if(t.partner){
    const line=dialogue(q,world.all)
    if(line){
      const {expression:v,gesture}=line
      const free=1-(hands[-1]?.sip?.drink||0)
      opts.glance=line.look*free
      opts.twist=line.twist||0
      if(gesture==='talk'){
        const beat=Math.sin(time*3.47)
        aim(1,[.312+.043*beat,.173,(seat?1.012:1.168)+.092*beat],-1.64,.282,-.083,v*free)
      }else if(gesture==='listen'){
        opts.gaze=(opts.gaze??.044)+.166*v*free
        opts.lean=.044*v
      }else if(gesture==='farewell'){
        aim(1,[.25,.285+.096*Math.sin(11.2*time),1.29],-2.85,.18,0,v*free)
      }
    }
  }
  if(t.rainGear&&!options.child&&t.extra!=='child'&&!isShop&&!t.inside&&!hands[-1]?.matrix&&
     (!t.park||Math.min(q.local,t.duration-q.local)>1.861)){
    const {hand,open,rot,offset}=cover(r,q,state.weather,room)
    hands[-1]=hand
    objects.push({key:'canopy',s:-1,rot,open,offset,palette:outfit(t.seed%9+1,0,'umbrella')})
  }
  const life=pedestrian(r,q,opts)
  frame[11]=life.frame[11]
  Object.assign(life.rec,climate,{casts:room<.5,reflect:room<.62,ground:pavement(q)})
  const extra=[]
  for(const item of objects){
    const turn=item.key==='cup'&&life.cup
    const off=turn?vector(turn,item.offset):item.offset
    const local=item.local||mult(affine(off?minus(life.hands[item.s].centre,off):life.hands[item.s].centre),
      turn?mult(turn,item.rot):item.rot)
    const matrix=mult(frame,local)
    if(item.sale){
      const a=lerp3(item.sale.position,point(matrix,[0,0,0]),item.sale.contact)
      matrix[3]=a[0];matrix[7]=a[1];matrix[11]=a[2]
    }
    const record={key:item.key,hand:item.s,owner:item.owner,p:point(matrix,[0,0,0]),matrix,palette:item.palette,
      casts:room<.5,reflect:room<.62,ground:pavement(q),...climate}
    if(item.key==='canopy'){
      record.pose=canopyPose(registry.canopy,matrix,item.open)
      record.open=item.open
    }
    extra.push(record)
    if(item.key==='watering'&&watering>.475){
      const from=point(matrix,[.375,0,-.022])
      const stream=registry.pour
      const pose=stream.joints.map((v,i)=>{
        const u=mod(i/13+time*2.568,1)
        const fall=point(affine(from,yaw),[.128*u,Math.sin(4*i)*.005,u*(-.34-.315*u)])
        return affine(fall,yaw,.309)
      })
      extra.push({key:'pour',p:from,pose,...climate})
    }
  }
  return {...life,extra,room}
}
function pavement(q){return q.z>.12?q.z:.006+Math.min(0,q.z)}

