// The steel ribs have five flexible segments. A sliding collar and eight
// struts, each of fixed length, support the second bend of each rib.
import {ease,lerp3,mix} from './math.js'
import {affine,mult,pivot,vector} from './pose.js'
import {axisTurn,palm} from './skeleton.js'

function arc(r,closure){
  const chain=r.spine
  const angles=[],after=[[...chain[0]]]
  for(let j=0;j<chain.length-1;j++){
    const [x,z]=chain[j],dx=chain[j+1][0]-x,dz=chain[j+1][1]-z
    const a=closure*(Math.atan2(dx,-dz)-.045)
    const s=Math.sin(a),c=Math.cos(a)
    after.push([after[j][0]+c*dx+s*dz,after[j][1]-s*dx+c*dz])
    angles.push(a)
  }
  const [radius,z]=chain[2],[reach,height]=after[2]
  const length=Math.hypot(radius,z-r.runner)
  const runner=height-Math.sqrt(Math.max(0,length*length-reach*reach))
  const strut=Math.atan2(reach,height-runner)-Math.atan2(radius,z-r.runner)
  return {angles,after,runner,strut}
}

export function canopyPose(r,frame,open){
  if(!r?.spine)return [frame]
  if(open>=1)return Array(r.joints.length).fill(frame)
  const {angles,after,runner,strut}=arc(r,1-open)
  const at=[0,0,runner],base=[0,0,r.runner],start=[0,0,0]
  const transforms={Root:frame,Runner:mult(frame,affine([0,0,runner-r.runner]))}
  for(let i=0;i<8;i++){
    const c=Math.cos(i*Math.PI/4),s=Math.sin(i*Math.PI/4)
    const side=[-s,c,0],radial=([x,z])=>[x*c,x*s,z]
    const bend=(p,b,a)=>mult(frame,pivot(p,b,axisTurn(start,side,a)))
    transforms['Strut'+i]=bend(at,base,strut)
    for(let j=0;j<5;j++)transforms['Spring'+i+'.'+j]=bend(radial(after[j]),radial(r.spine[j]),angles[j])
  }
  return r.joints.map(k=>transforms[k])
}

export function cover(r,q,weather,room){
  const t=q.trip
  const near=t.intervals.reduce((a,e)=>e.door?Math.min(a,Math.max(0,e.begin-q.local,q.local-e.end)):a,5)
  // Hold a folded umbrella on the right while reaching for purchases
  // with the other hand. Clear the shoulder before the ribs start to move.
  const car=t.park?ease(1.896,3.588,Math.min(q.local,t.duration-q.local)):1
  const amount=ease(.11,1.843,near)*ease(.123,.281,weather.rain)*(1-room)*car
  const open=ease(.296,.845,amount),lift=ease(0,.348,amount),back=ease(.73,1,amount)
  const location=lerp3(lerp3([.177,-.318,.943],[.438,-.287,1.244],lift),[.307,-.167,1.213],back)
  const pitch=mix(mix(.189,.097,lift),-.123,back)
  const rot=affine(undefined,.07,pitch,mix(.036,-.069,back))
  const turn=mult(rot,affine(undefined,0,-Math.PI/2))
  const hand={matrix:palm(r,-1,location,turn),carry:true,grasp:r.grasp?(r.female?.82:.91):0}
  const centre=r.female?[0,-.00235,-.00075]:[0,-.00182,-.00147]
  return {hand,open,rot,offset:r.grasp?vector(turn,centre):null}
}
