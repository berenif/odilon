// Follow the local pavement surface with the convex support profiles exported
// from the actual left and right shoes. Vertical correction is a translation of
// the whole rig, keeping both hand grips and the coat-to-knee spacing intact.
import {clamp,ease} from './math.js'
import {point,mult} from './pose.js'

function nearby(street,p){
  for(const c of street.crossings){
    const i=+(c.axis==='y'),j=1-i
    if(Math.abs(p[j]-c.start[j])<c.width*.5+street.ramp.flare+.83&&
        p[i]>Math.min(c.start[i],c.end[i])-street.ramp.run-.99&&
        p[i]<Math.max(c.start[i],c.end[i])+street.ramp.run+.99)return c
  }
  return null
}
function grade(street,c,p){
  const i=+(c.axis==='y'),j=1-i,r=street.ramp
  const side=Math.abs(p[j]-c.start[j])-c.width*.5
  const a=p[i]-c.start[i],b=p[i]-c.end[i]
  const d=Math.min(Math.abs(a),Math.abs(b))
  if(a*b<0&&side<0){
    // Use the exposed paint as the road support envelope. Blend the 13 mm
    // change in grade over the last few cm of the gutter, below the shoe.
    return street.roadZ+.0067+.0073*(1-ease(.0,.13,d))
  }
  const ramp=-r.drop*clamp(1-side/r.flare)*clamp(1-(d-r.reveal)/r.run)
  // 4.1 mm base, 4.8 mm warning studs, small skirt. Blend between studs
  // so that the compression of the sole is continuous during toe rotation.
  const studs=.00938*ease(.414,.503,d)*(1-ease(.904,.992,d))*(1-ease(0,.1,side))
  return ramp+Math.max(studs,.00105)
}
export function shoeCorrection(street,q,frame,feet,r){
  const e=q.edge,kind=e?.r.kind
  if(!street?.ramp||!r.sole||(kind!=='walk'&&kind!=='crossing'))return 0
  let correction=-.01057
  const c=nearby(street,[frame[3],frame[7]])
  // Inspection slabs and the edges of cast tree grilles sit proud of
  // the stones. Query only the local patch, padding for a full stride.
  const X=frame[3],Y=frame[7]
  const cover=street.covers?.find(h=>Math.abs(X-h.p[0])<1.097&&Math.abs(Y-h.p[1])<1.097)
  const tree=street.grate&&street.trees?.find(h=>Math.abs(X-h[0])<1.435&&Math.abs(Y-h[1])<1.435)
  if(c||cover||tree){
    let high=-Infinity
    const a=cover?Math.cos(cover.yaw):0,b=cover?Math.sin(cover.yaw):0
    const width=r.child?.046:.055
    for(const s of [-1,1]){
      const m=mult(frame,feet[s]),y=r.pivots[s>0?'Foot.L':'Foot.R'][1]
      for(const [x,z] of r.sole)for(const edge of [y-width,y+width]){
        const v=point(m,[x,edge,z])
        let level=c?grade(street,c,v):.0008
        if(cover){
          const dx=v[0]-cover.p[0],dy=v[1]-cover.p[1]
          const u=Math.abs(dx*a+dy*b),w=Math.abs(-dx*b+dy*a)
          const gap=Math.max(u-cover.size[0]*.5,w-cover.size[1]*.5)
          level=Math.max(level,cover.z*(1-ease(.007,.103,gap)))
        }
        if(tree){
          const gap=Math.max(Math.abs(v[0]-tree[0]),Math.abs(v[1]-tree[1]))-street.grate.size*.5
          level=Math.max(level,street.grate.z*(1-ease(-.019,.133,gap)))
        }
        high=Math.max(high,level-v[2])
      }
    }
    correction=clamp(high+.00108,-.021,.038)
  }
  // Fade when approaching a shop threshold, a boarding step or a seat.
  const path=q.phase.path
  if(path&&q.along!==undefined){
    const on=n=>['crossing','walk'].includes(path.locate(clamp(n,0,path.length)).r.kind)
    if(!on(q.along-.29))correction*=ease(0,.29,q.along-e.s)
    if(!on(q.along+.29))correction*=ease(0,.29,e.end-q.along)
  }
  return correction
}


// The delivery path crosses a sharp granite return at the back of the van.
// The centre of a shoe can be over the gutter while its heel is still over
// the stone. Resolve each ankle against both edges of the entire outsole.
// Let the toe start lifting before it reaches the vertical front face.
export function bayContact(street,q,frame,feet,r){
  const route=q.edge?.r
  if(!street?.parking||!r.sole||route?.bay!=='delivery')return 0
  const stop=street.parking.find(b=>b.id==='delivery')
  const border=street.side[1]
  if(q.y<stop.center[1]+1.58||q.x>border+.885)return 0
  const k=r.scale||1
  for(const s of [-1,1]){
    const f=feet[s],m=mult(frame,f),y=r.pivots[s>0?'Foot.L':'Foot.R'][1]
    let high=-1
    for(const [x,z] of r.sole)for(const edge of [y-.054,y+.054]){
      const p=point(m,[x,edge,z])
      const support=street.roadZ+.007+(.001-street.roadZ-.007)*ease(-.219,-.013,p[0]-border)
      high=Math.max(high,support+.00152-p[2])
    }
    const raise=.5*(high+Math.sqrt(high*high+.000016))
    f[11]+=raise*ease(1.58,2.1,q.y-stop.center[1])/k
  }
  // Start flexing the knees before the leading foot leaves the pavement.
  // Descend over a full stride. The ankle follows the sharper profile.
  const key=ease(.885,-.125,q.x-border)
  const target=.012+(street.roadZ+.014-.012)*key
  return Math.max(0,q.z-target)*ease(1.58,2.1,q.y-stop.center[1])/k
}

