// Follow offset paths with the same orientation and formation as the cast.
// The companion Python check traces the samples over evaluated Blender solids.
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import {Network} from '../../docs/le-quartier/app/network.js'
import {job} from '../../docs/le-quartier/app/trades.js'
import {formation,localOffset} from '../../docs/le-quartier/app/formation.js'
import fs from 'node:fs'
const graph=new Network(scene),samples=[],records=[]
const gates=['northF','westF','eastS','westS','eastF','northC']
const destinations=['bakery','cafe','market','florist','home'].map(n=>n+'Counter')
const counters=destinations.slice(0,4)
function follow(label,p,extra=null){
  const step=.027
  const body=extra?formation[extra]:[[0,0,label.includes('delivery')?.283:.242,'body']]
  const id=records.length
  const row={label,id,turnRatePerMetre:0,turn:null,extra,steps:0,samples:0}
  const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))
  for(let i=0,k=Math.ceil(p.length/step);i<=k;++i){
    const s=i*p.length/k,q=p.at(s)
    const rate=turn(p.angle(s+.005),p.angle(s-.005))*100*180/Math.PI
    row.steps++
    if(rate>row.turnRatePerMetre){
      row.turnRatePerMetre=+rate.toFixed(2)
      row.turn=[q.edge.id,+q.x.toFixed(3),+q.y.toFixed(3)]
    }
    function check(x,y,r,name){
      if(x< -21.4||x>24.4||y< -20.4||y>24.4)return
      samples.push(id,x,y,r,name,Math.cos(q.yaw),Math.sin(q.yaw));row.samples++
    }
    for(const [d,a,r,name] of body){
      const [x,y]=localOffset(q,d,a)
      check(x,y,r,name==='stroller'?1:name==='child'?2:name==='dog'?3:0)
      if(name==='stroller')for(const v of [.25,.5,.653]){
        const [u,w]=localOffset(q,d+v,a)
        check(u,w,.297,1)
      }
    }
  }
  records.push(row)
}
const route=(a,b,f,e=null)=>follow([a,b,f,e].join('/'),graph.walk(a,b,f),e)
for(const start of gates){
  for(const end of gates)if(end!==start){
    for(const d of [0,.26,.298,.335,.366])route(start,end,d)
    for(const e of ['dog','child','stroller'])route(start,end,0,e)
  }
  for(const k of destinations){
    route(start,k,.317);route(k,start,.351)
    if(k==='homeCounter'){route(start,k,.319);route(k,start,.306)}
  }
}
for(const k of counters){
  route('deliveryRamp',k,.32);route(k,'deliveryRamp',.338)
  if(k!=='cafeCounter'){route('parkingRamp',k,.327);route(k,'parkingRamp',.304)}
}
for(const k of [0,1,2])for(const side of [0,1]){
  const n='chair'+k+side
  route('westF',n,.319);route(n,'westF',.319)
}
for(const n of ['eastS','westS']){
  route(n,'benchSeat',.319);route('benchSeat',n,.319)
}
for(const [shop,route] of Object.entries(job)){
  for(const delta of [.326,.328])follow('shift/'+shop+'/in/'+delta, graph.walk(route.entry,shop+'Door',delta))
  for(const delta of [.337,.338])follow('shift/'+shop+'/out/'+delta, graph.walk(shop+'Door',route.exit,delta))
}
follow('queue/in',graph.path('-eastWalk -marketWalk -flowerWalk joinQueue queue insideBakery',.346))
follow('queue/out',graph.path('-insideBakery -enterBakery -corner -sideByShops',.341))
fs.writeFileSync('work/approaches.f32',new Uint8Array(new Float32Array(samples).buffer))
fs.writeFileSync('work/approaches.json',JSON.stringify(records))
console.log(records.length,'paths',samples.length/7,'samples')
for(const x of records.sort((a,b)=>b.turnRatePerMetre-a.turnRatePerMetre).slice(0,6))console.log(x.label,x.turnRatePerMetre,x.turn.join())

