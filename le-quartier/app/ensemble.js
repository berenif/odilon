// The same frame packet is consumed by WebGL and the Blender pose importer.
// No model is derived from a screen capture, and no drawing modifies physics.
import {TAU,mod,ease,plus,minus,unit,cross,dot,scale,len3,lerp3,random,clamp} from './math.js'
import {affine,mult,point,pivot,vector,identity,ik} from './pose.js'
import {actor,axisTurn,at,on,suffix,sides} from './skeleton.js'
import {formation,localOffset} from './formation.js'
import {autoPose,riding,strollerPose} from './rides.js'
import {activity} from './acting.js'
import {seatedDriver,interval,CAB_TIME} from './boarding.js'
import {loadedParcel} from './cargo.js'
import {outfit} from './livery.js'
import {runningLights} from '../../shared/vehicle.js'
import {rainIntensity} from '../../shared/weather.js'

function swing(origin,target,base,tip){
  const u=unit(minus(tip,base)),v=unit(minus(target,origin))
  const turn=axisTurn([0,0,0],cross(u,v),Math.acos(clamp(dot(u,v),-1,1)))
  return pivot(origin,base,turn)
}
function spaniel(r,q,p){
  const cycle=q.distance/.493,pace=ease(.03,.81,q.speed)
  const t=q.local+random(q.trip.seed,733)*56
  const heading=q.yaw+.114*Math.sin(t*2.561)
  const frame=affine(p,heading)
  const phase=cycle*TAU
  const centre=[0,0,.346]
  const z=pace*(.015+.019*Math.cos(2*phase-.41))
  const b=r.pivots
  const parts={Root:pivot([0,0,.346-z],centre,affine(undefined,0,.033*Math.cos(phase),.045*Math.sin(phase)))}
  const look=.438*Math.sin(t*.633)**5
  parts.Muzzle=mult(parts.Root,at(b.Muzzle,look,-.075+.219*Math.cos(t*1.632)**3+.075*Math.sin(phase)))
  parts.Tail=mult(parts.Root,at(b.Tail,.561*Math.sin(t*10.882),.095*Math.cos(t*6.341)))
  const feet=[]
  for(const s of sides)for(const position of ['Front','Hind']){
    const h=position==='Hind'
    const phi=mod(cycle+(s<0?.5:0)+(h?.459:0),1)
    const swingPhase=clamp((phi-.534)/.466)
    const x=(.267-phi+ease(.534,1,phi))*.493*pace
    const lift=.081*Math.sin(Math.PI*swingPhase)**2*pace
    const name=position+suffix(s),lower='Paw'+name
    const base=point(parts.Root,b[name]),paw=[b[name][0],b[name][1],.011]
    const end=plus(paw,[x,0,lift])
    const joint=ik(base,end,len3(minus(b[lower],b[name])),len3(minus(b[lower],paw)),[h?1:-1,.016*s,0])
    parts[name]=swing(base,joint,b[name],b[lower])
    parts[lower]=swing(joint,end,b[lower],paw)
    feet.push(point(frame,end))
  }
  const link=point(frame,point(parts.Root,[.144,0,.522]))
  return {rec:actor(r,frame,parts,{casts:true,reflect:true}),link,feet}
}
function leash(r,a,b,time){
  const curve=t=>plus(lerp3(a,b,t),[.019*Math.sin(time*1.33)*Math.sin(t*Math.PI),0,-.485*t*(1-t)])
  const pose=r.joints.map(k=>{
    if(k==='Root')return affine(a)
    const x=+k.substring(1)/8
    return swing(curve(x),curve(x+.013),[x,0,0],[x+.013,0,0])
  })
  return {key:'leash',p:b,pose,casts:false,ground:b[2]-.5}
}

export class Ensemble {
  constructor(scene,meshes){
    this.scene=scene
    this.rigs={}
    this.simple=new Set()
    for(const m of meshes){
      if(m.rig)this.rigs[m.key]=m.rig
      if(m.lowOf)this.simple.add(m.lowOf)
    }
  }
  frame(state,world,options={}){
    const records=[],contacts=[],r=this.rigs,visible=options.visible||(()=>true)
    const stats={walkers:0,drivers:0,bikes:0,residents:0,dogs:0,pushchairs:0}
    const contact=(p,a,x,y,density,lamp=0,tail=0,amber=0)=>contacts.push([p,a,x,y,density,lamp,tail,amber])
    const {rain=0,fog=0,wet=0}=state.weather||{}
    const lamp=state.sun?runningLights(state.sun.altitude,rainIntensity(rain),0,state.u?.uAir?.[2]??fog):state.lamp||0
    // This small index joins a driver's street appointment to their car
    // irrespective of the stable trip order received from the planner.
    const cabins=new Map()
    for(const q of world.all){
      if(q.trip.operator&&interval(q).time<CAB_TIME)cabins.set(q.trip.appointment,q)
    }
    for(const q of world.all){
      const t=q.trip,key=t.asset
      if(cabins.has(t.id))continue
      const p=[q.x,q.y,q.z]
      const yaw=q.yaw,vehicle=t.type!=='foot'
      if(!visible(p,vehicle?4.7:t.extra?1.89:1.291,2.1))continue
      const add=(part,label=null,owner=t.id)=>{
        if(!part)throw Error('Missing part '+t.id)
        part.owner=owner;part.role=label||t.role
        if(options.low&&this.simple.has(part.key))part.key+='~'
        records.push(part)
      }
      if(vehicle){
        const body=r[key],motor=t.type==='car',wheelbase=body.wheelbase
        const colour=outfit(t.colour,motor?0:3,'vehicle')
        let occupied=true
        if(motor){
          const car=autoPose(body,q,{palette:colour,lamp})
          add(car)
          if(body.cargo){
            const parcel=loadedParcel(body,car,q)
            if(parcel)add(parcel,'prop',t.appointment)
          }
          const seat=t.driverAway
          occupied=!seat||q.local<seat[0]||q.local>seat[1]
          stats.drivers+=+occupied
          // Project each lens separately. Braking and signalling can overlap
          // without one erasing the other or lighting an empty parked car.
          const [head,stop,left,right]=car.vehicle
          const tail=(.046*head+.164*stop)*(.3+.7*wet)
          if(occupied)for(const s of sides){
            const amber=(s>0?left:right)*(.048+.133*wet)
            if(tail||amber)contact(localOffset(q,body.rear-.31,s*body.track),yaw,
              .74+wet*.71,.386,0,0,tail,amber)
          }
          if(t.operator&&cabins.has(t.appointment)){
            const seat=t.operator
            const out=world.all.find(k=>k.trip.id===seat.id)
            const walk=out?activity(r,this.scene,out,world,state):null
            const life=seatedDriver(body,r[seat.asset],car,q,walk)
            add(life.person,seat.role,seat.id)
            if(walk){
              stats.walkers++
              for(const prop of walk.extra){
                // The rainy-day grip can switch hands to accommodate the umbrella.
                const side=prop.hand??-1
                const end=point(life.frame,life.hands[side===1?0:1].centre)
                const d=minus(end,point(walk.frame,walk.hands[side].centre))
                if(prop.matrix)prop.matrix=mult(affine(d),prop.matrix)
                prop.p=plus(prop.p,d)
                add(prop,'prop',seat.id)
              }
              if(life.lift>.12)contact([out.x,out.y,Math.max(-.12,out.z)],out.yaw,.391,.274,.306*life.lift)
            }
          }
          // Broad ground contact and four high frequency tyre patches.
          contact(localOffset(q,(body.front+body.rear)*.5,0),yaw,(body.front-body.rear)*.69,body.width*.696,.789)
          for(const x of [0,wheelbase])for(const s of sides)contact(localOffset(q,x,s*body.track),yaw,.418,.331,.814)
        }else{
          const rider=t.rider||(key==='cycle'?'thomas':'marcel')
          const pair=riding(body,r[rider],q,{rows:world.all,lamp,paint:colour,palette:outfit(t.colour,r[rider].variant)})
          add(pair.machine);add(pair.person,'rider')
          stats.bikes++
          contact(localOffset(q,wheelbase*.5,0),yaw,wheelbase*.953,.342,.309)
          for(const x of [0,wheelbase])contact(localOffset(q,x,0),yaw,.254,.103,.771)
          if(q.speed<1.225){
            // The left foot braces at a stop independently of the wheels.
            const shoe=r[rider],f=shoe.pivots['Foot.L']
            const ball=point(pair.person.pose[shoe.joints.indexOf('Foot.L')],[f[0]+.108,f[1],0])
            const weight=1-ease(.019,.151,ball[2]-q.z)
            if(weight>.0001){
              const centre=[ball[0]-.031*Math.cos(yaw),ball[1]-.031*Math.sin(yaw),q.z]
              contact(centre,yaw,.184,.093,.673*weight)
            }
          }
        }
        if(lamp>.025&&occupied){
          const front=motor?body.front:wheelbase+.315
          for(const w of (motor?[-.625,.625]:[0])){
            contact(localOffset(q,front+1.872,w),yaw,3.546,.986,0,lamp*(motor?.76:.59))
          }
        }
        continue
      }
      const offsets=formation[t.extra]
      const o=offsets?localOffset(q,...offsets[0].slice(0,2)):p
      const extra=offsets?localOffset(q,...offsets[1].slice(0,2)):null
      const person=(point,details={})=>{
        const life=activity(r,this.scene,q,world,state,{p:point,...details})
        add(life.rec,details.child?'child':null)
        for(const item of life.extra)add(item,'prop',item.owner||t.id)
        if(t.inside)stats.residents++
        else if(life.room<.81)stats.walkers++
        // Indoor shoes have the same weight as street shoes. The narrow
        // contact shadow still has to land on an exposed floor sample.
        if(life.contacts){
          // Ribbing on the shop mat runs parallel to the walk. A broader
          // patch across the ribs keeps the feet on that horizontal surface.
          const mat=t.shop==='bakery'&&t.role==='customer'?life.room:0
          const shade=1-.29*life.room+.37*mat
          contact(point,yaw,.433,.317,.346*shade)
          for(const foot of life.contacts){
            const dy=Math.max(0,foot.p[2]-q.z)
            const a=foot.p.slice();a[2]=q.z
            contact(a,foot.yaw,.214+.054*mat,.109+.047*mat,.659*shade*(1-ease(.023,.164,dy)))
          }
        }
        return life
      }
      if(t.extra==='child'){
        person(o);person(extra,{body:t.child||'nino',child:true})
      }else if(t.extra==='stroller'){
        const stroller=strollerPose(r.stroller,extra,yaw,q.distance,q.curvature||0)
        person(o,{stroller:point(stroller.pose[0],[-.346,0,1.016])})
        add(stroller,'stroller')
        stats.pushchairs++
        contact(extra,yaw,.74,.428,.431)
        for(const x of [0,.63])for(const s of sides)contact(localOffset(q,.091+x,s*.273),yaw,.175,.1,.753)
      }else if(t.extra==='dog'){
        const walker=person(o,{dog:true})
        const dog=spaniel(r.dog,q,extra)
        const wrist=point(walker.frame,walker.hands[-1].centre)
        add(dog.rec,'dog');add(leash(r.leash,wrist,dog.link,q.local),'leash')
        stats.dogs++
        contact(extra,yaw,.394,.174,.412)
        for(const foot of dog.feet)contact(foot,yaw,.098,.066,.519)
      }else person(p)
    }
    return {records,contacts,stats}
  }
  draw(meshPass,state,world,low=false){
    const packet=this.frame(state,world,{low,visible:(...p)=>meshPass.visible(...p)})
    for(const x of packet.records)meshPass.add(x.key,x)
    for(const c of packet.contacts)meshPass.ellipse(...c)
    return packet
  }
}
