// The visible workbench, back room, displays and service rounds share
// one daily timetable. Longer working days are divided between two actors.
import {Trip,onFoot} from './kinematics.js'
import {reversePath} from './network.js'
import {stage} from './calendar.js'
import {keyOf,random,ease,mix,clamp} from './math.js'
const title=k=>k[0].toUpperCase()+k.slice(1)
export const job={
  bakery:{entry:'northF',exit:'eastF',face:-Math.PI*.761,prepare:'knead',back:'bake',till:'wrap'},
  florist:{entry:'eastF',exit:'eastS',face:-2.388,prepare:'arrange',back:'trim',till:'flowers'},
  market:{entry:'northF',exit:'eastF',face:-.694,prepare:'sort',back:'stack',till:'serve'},
  cafe:{entry:'westF',exit:'northC',face:-1.012,prepare:'grind',back:'wash',till:'coffee'}
}

function excursions(t,g,h,slot,purpose){
  const k=h.key,name=title(k),cafe=k==='cafe'
  const path=['-staff'+name,'-inside'+name,...(cafe?['-enterCafe','wait'+slot]:['tend'+name+slot])]
  const data={slot,shop:k,prop:cafe?'tray':k==='florist'&&purpose==='water'?'watering':k==='market'?'box':null}
  const a=t.duration
  onFoot(t,g.path(path),1.012,{data,action:'outward'})
  const dwell=purpose==='water'?23.1:purpose==='set'||purpose==='clear'?16.4:11.2
  t.note(purpose,{shop:k,slot})
  t.hold(dwell,purpose,Math.PI*.5,data)
  onFoot(t,g.path(reversePath(path)),1.08,{data:{shop:k,slot,prop:purpose==='water'||cafe?data.prop:null},action:'return'})
  t.occupy('round',a,t.duration,{slot,shop:k,purpose})
}
function roll(t,g,h,slot,headingOut){
  const k=h.key,name=title(k)
  const tag=name+slot
  const path=['roll'+name,'push'+tag]
  const access=['-release'+tag,'-inside'+name,'-staff'+name]
  // On exit we pass through the aisle with the equipment. On return the
  // worker goes through the counter aisle, leaving the stand on the pavement.
  const approach=headingOut?['handling'+name]:['-staff'+name,'-inside'+name,'-release'+tag]
  const depart=headingOut?['release'+tag,'inside'+name,'staff'+name]:['-handling'+name]
  onFoot(t,g.path(approach),.961,{action:'fetch'})
  const data={shop:k,slot,headingOut,prop:'display'}
  t.hold(2.545,'grip',headingOut?-Math.PI/2:(k==='market'?Math.PI:0),data)
  const a=t.duration
  onFoot(t,g.path(headingOut?path:reversePath(path)),k==='market'?.563:.642,{action:headingOut?'push':'pull',data,a:.917,b:1.074})
  const b=t.duration
  const movement=t.phases.at(-1)
  t.displays.push({a,b,k,slot,headingOut,movement})
  t.note(headingOut?'displayOut':'displayIn',{shop:k,slot})
  t.occupy(k+'Door',a-.7,b+.63,{door:k})
  // Reserve the swing of the load, including the 90° turn out of the
  // doorway. Someone whose route would intersect it can arrive a few
  // seconds later, once the cross-section of pavement is free again.
  const positions=g.scene.furnishings[k==='market'?'carts':'flores']
  const x=g.scene.doors[k].p[0],end=positions[slot][0]
  t.exclusions.push({a:a-.84,b:b+.622,x0:Math.min(x,end)-1.12,x1:Math.max(x,end)+1.12,y0:-4.161,y1:.85})
  t.hold(3.13,'release',headingOut?(k==='market'?Math.PI:0):-Math.PI/2,data)
  onFoot(t,g.path(depart),.939,{action:'return'})
}

export function counterFacing(g,k){
  const a=g.hubs[k+'Counter'].p,b=g.hubs[k+'Till'].p
  return Math.atan2(b[1]-a[1],b[0]-a[0])
}
export function staffing(g,h,seed){
  if(!h)return null
  const k=h.key,name=title(k),employee=job[k]
  const salt=keyOf(k,seed)
  const u=c=>random(salt,h.day,c)
  const id='staff/'+h.day+'/'+k
  const t=new Trip(id,h.shop.role,salt,{role:'staff',shop:k,hours:h,displays:[],exclusions:[],radius:.241})
  const approach=g.walk(employee.entry,k+'Door',.328)
  const inside=g.path('shift'+name)
  const back=g.path('work'+name),counter=g.path('-work'+name)
  onFoot(t,approach,1.3,{v0:1.3,v1:.778})
  t.anchor(h.first-t.duration)
  t.note('prepare',{shop:k})
  onFoot(t,inside,.99,{v0:.778})
  t.hold(49+u(631)*46,employee.prepare,Math.PI*.5)
  onFoot(t,counter,.873)
  const jobs=[]
  function add(at,kind,slot=-1){jobs.push({at,kind,slot})}
  if(k==='market'||k==='florist'){
    const first=k==='market'?0:1
    add(h.opens-454,'out',first)
    add(h.opens-370,'out',1-first)
    add(h.closes+103,'in',1-first)
    add(h.closes+185,'in',first)
  }
  if(k==='cafe'){
    for(let i=0;i<3;i++){
      add(h.opens-557+i*91,'set',i)
      add(h.closes+132+i*93,'clear',2-i)
    }
    for(let q=h.opens+73,j=0;q<h.closes-110;j++,q+=373+u(95+j)*281)add(q,'serve',j%3)
  }
  h.stock.forEach((s,i)=>{
    const at=Math.min(h.closes-192,Math.max(h.opens+13,s))
    add(at,k==='cafe'?'serve':k==='florist'&&i%2===0?'water':'restock',i%(k==='cafe'?3:2))
  })
  // Both workers can reach the till when a delivery is due.
  if(h.delivery)add(h.delivery-20,'receive')
  jobs.sort((a,b)=>a.at-b.at)
  let n=0
  function fill(time){
    while(time-t.end>531){
      let dt=time-t.end
      const wait=Math.min(dt-158,303+u(209+n)*392)
      const action=t.end<h.opens?employee.prepare:t.end>=h.closes?'clean':employee.till
      t.hold(wait,action,employee.face)
      onFoot(t,back,.764+.161*u(900+n),{action:'fetch'})
      t.hold(28+68*u(430+n),employee.back,1.76)
      onFoot(t,counter,.79+.177*u(719+n++),{action:'return'})
    }
    if(time>t.end){
      const action=t.end<h.opens?employee.prepare:t.end>=h.closes?'clean':employee.till
      t.hold(time-t.end,action,employee.face)
    }
  }
  for(const a of jobs){
    if(a.at<t.end-87||a.at>h.last-240)continue
    fill(a.at)
    if(a.kind==='out'||a.kind==='in')roll(t,g,h,a.slot,a.kind==='out')
    else if(a.kind==='receive'){
      // Leave the till only after both people have finished the handover.
      // The crate goes all the way to the preparation bench with the seller.
      const face=counterFacing(g,k)-Math.PI
      t.note('receive',{shop:k}).hold(91.54,'receive',face)
      onFoot(t,back,.857,{action:'putAway'})
      // Face the stock table, keeping the open carton on the aisle side.
      t.hold(7.86,'unpack',k==='market'?-Math.PI*.5:k==='florist'?Math.PI:1.76)
      onFoot(t,counter,.861,{action:'return'})
    }
    else if(k==='bakery'){
      onFoot(t,back,.847,{action:'fetch'})
      t.note('restock',{shop:k})
      t.hold(36.8,'bake',Math.PI*.5)
      onFoot(t,counter,.8,{action:'return',data:{prop:'tray'}})
      t.hold(22.54,'restock',employee.face)
    }else excursions(t,g,h,a.slot,a.kind)
  }
  fill(h.last-28)
  onFoot(t,back,.84)
  const door=g.path('-shift'+name)
  t.hold(Math.max(1.47,h.last-t.end-door.length/.917),'clean',1.31)
  onFoot(t,door,.972,{v1:.731})
  t.note('secure',{shop:k})
  onFoot(t,g.walk(k+'Door',employee.exit,.337),1.197,{v0:.731,v1:1.197})
  t.note('open',{shop:k},h.opens-t.start)
  t.note('close',{shop:k},h.closes-t.start)
  t.events.sort((a,b)=>a.at-b.at)
  return t
}
// Recover the display's transform from the distance of its worker. The two
// motions cannot drift by a frame. The apron and doorway have their own z.
export function sillZ(y,rollers){
  // A caster reaches the nosing before its axle does. Follow the envelope of
  // a rotating tyre on the 12 mm lip, pitched apron and stone threshold.
  const {apron:[a,b],sillEnd,radius:r,inside}=rollers
  function mount(edge,z){
    const t=clamp(edge-y,0,r)
    return z-r+Math.sqrt(Math.max(0,r*r-t*t))
  }
  if(y<a)return Math.max(0,mount(a,.012))
  if(y<b)return mix(.012,.028,clamp((y-a)/(b-a)))
  if(y<sillEnd)return Math.max(.028,mount(sillEnd,inside))
  return inside
}
export function displayAt(t,sec,slot){
  const local=sec-t.start
  let shown=t.inheritedFront?.[slot]??false
  for(const v of t.displays){
    if(v.slot!==slot||v.a>local)continue
    if(v.b<=local){shown=v.headingOut;continue}
    const {path,travel}=v.movement
    const s=travel.distance(local-v.a)
    const p=path.at(s,{},false)
    const data=path.edges.find(e=>e.r.handling).r
    const side=v.k==='market'?1:-1
    let yaw=side*Math.PI*.5
    if(p.edge.r.handling){
      const ds=s-p.edge.s
      const pos=clamp(v.headingOut?ds:data.length-ds,0,data.length)
      let j=0
      while(j<data.s.length-2&&data.s[j+1]<pos)j++
      yaw=mix(data.cart[j][2],data.cart[j+1][2],(pos-data.s[j])/(data.s[j+1]-data.s[j]))
    }
    const y=p.y-Math.sin(yaw)*side*data.grip
    // Offset the one-sided row of flower pails towards the open jamb.
    const tuck=v.k==='florist'?.131*ease(-2.39,-1.936,y)*Math.abs(Math.sin(yaw)):0
    const x=p.x-Math.cos(yaw)*side*data.grip+tuck
    const d=data.rollers.halfBase
    const front=sillZ(y+Math.sin(yaw)*d,data.rollers)
    const rear=sillZ(y-Math.sin(yaw)*d,data.rollers)
    const pitch=Math.asin((rear-front)/(2*d))
    return {p:[x,y,(front+rear)*.5],yaw,pitch,indoor:ease(-1.68,-1.17,y),handle:data.rollers.handle}
  }
  return shown
}
export function storefront(t,sec){
  if(!t)return {stage:'closed',light:0,open:false,staff:false,front:[false,false],covers:[false,false,false]}
  const h=t.hours,status=stage(h,sec)
  const staffed=sec>=h.first&&sec<h.last
  const light=staffed?Math.min(ease(h.first,h.first+8,sec),ease(h.last,h.last-13,sec)):0
  const front=t.displays.length||t.inheritedFront?[displayAt(t,sec,0),displayAt(t,sec,1)]:[false,false]
  const covers=t.inheritedCovers?.slice()||[false,false,false]
  if(t.shop==='cafe')for(const e of t.events){
    if(e.at>sec-t.start)break
    if(e.kind==='set'||e.kind==='clear')covers[e.slot]=e.kind==='set'
  }
  return {stage:status,open:status==='service',staff:staffed,light,front,covers}
}

