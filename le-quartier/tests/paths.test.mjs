import {test} from 'node:test'
import strict from 'node:assert/strict'
import scene from '../../docs/le-quartier/assets/scene.json' with {type:'json'}
import {Network,reversePath} from '../../docs/le-quartier/app/network.js'
import {Trip,onFoot,Speed} from '../../docs/le-quartier/app/kinematics.js'
const graph=new Network(scene)
function near(x,y,eps=1e-5){strict.ok(Math.abs(x-y)<eps,x+' differs from '+y)}
test('All route endpoints, nonnegative lengths, camera coordinates and reversals',()=>{
  for(const [name,r] of Object.entries(scene.routes)){
    const path=graph.path(name)
    near(path.length,r.length,2e-5)
    const p=path.at(path.length)
    for(const [i,t] of [p.x,p.y,p.z].entries())near(t,scene.nodes[r.end].p[i])
    if(r.twoWay)near(graph.path('-'+name).length,r.length,2e-5)
    else strict.throws(()=>graph.path('-'+name))
  }
  strict.throws(()=>graph.path('east bikeWest'))
  strict.throws(()=>graph.path('inbound deliveryExit'))
  strict.ok(scene.calibration.maxPixelError<.00001)
})
test('Gate-to-gate and indoor routing in both directions',()=>{
  for(const n of ['eastF','westF','northC','northF','westS','eastS','deliveryRamp']){
    for(const dest of ['bakery','florist','market','cafe','home']){
      const p=graph.walk(n,dest+'Counter',.31)
      strict.equal(p.end,dest+'Counter')
      const q=graph.walk(dest+'Counter',n,.31)
      const id=n+'→'+dest
      const t=onFoot(new Trip(id,'lise',21),p,1.3,{v0:1.3})
      t.hold(12,'order')
      onFoot(t,q,1.32,{v1:1.32})
      strict.equal(t.events.filter(e=>e.kind==='enter').length,1)
      strict.equal(t.events.filter(e=>e.kind==='exit').length,1)
      const pt=t.local(t.duration)
      strict.equal(pt.edge.to,n)
      strict.ok(Math.abs(pt.x-scene.nodes[n].p[0])<.00005)
    }
  }
  for(const home of scene.residence.homes){
    for(const dest of ['a','b','Window',...(home.id==='L4D'?['Terrace']:[])]){
      const ids=graph.legs(home.id+'Entry',home.id+dest,['home'])
      const q=graph.path(ids)
      near(q.length,graph.path(reversePath(ids)).length)
    }
  }
})
test('Smooth bounded kinematics retain distance and time through every stop',()=>{
  for(const D of [.082,.501,1,7.44,25,158])for(const v of [.693,1.35,4.52,7.8]){
    const f=new Speed(D,v,0,0,1.698,2.65)
    const s={}
    let last=0
    for(let i=0;i<=200;i++){
      const now=i*f.duration/200,d=f.evaluate(now,s)
      near(d,f.distance(now));near(now,f.timeAt(d),1e-6)
      strict.ok(Math.abs(s.accel)<=2.65&&s.speed<=v+.001&&s.speed>=-.001&&last<=d)
      last=d
    }
    near(last,D)
  }
  strict.throws(()=>new Speed(.3,8,7.1,0))
})
test('Delivery reversal preserves pose and signed wheel distance',()=>{
  const approach=graph.path('deliveryApproach'),back=graph.path('deliveryReverse'),exit=graph.path('deliveryExit')
  const t=new Trip('load','van',0,{type:'car'})
  t.go(approach,{speed:5.2,v0:5.2}).hold(1.31)
  t.go(back,{speed:1.11}).hold(53).go(exit,{speed:1.17})
  near(t.length,approach.length+2*back.length)
  near(t.roll,approach.length)
  const pt=t.local(t.duration-1)
  strict.ok(pt.yaw<0&&pt.yaw>-2.35)
  const start=t.phases[2].t
  strict.ok(Math.abs(Math.cos(t.local(start-.04).yaw)-Math.cos(t.local(start+.04).yaw))<.05)
})

