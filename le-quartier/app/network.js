// Metres along the Blender route graph. At a car's rear axle, distance always
// increases in the order of the points, including on a reversing segment.
import {clamp,mix,ease,lerpAngle} from './math.js'
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const interpolate=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const heading=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
const error=(a,b)=>{throw Error('Disconnected route '+a+' → '+b)}
export const reversePath=seq=>[...seq].reverse().map(k=>typeof k==='string'?(k[0]==='-'?k.slice(1):'-'+k):{...k,from:k.to,to:k.from})
const mainStreet=new Set(['crossing','walk'])
const motors=new Set(['turn','lane','cycle','bay'])

function joinIndex(route,label){
  if(route.start===label)return 0
  if(route.end===label)return route.points.length-1
  for(const [i,name] of Object.entries(route.via||{}))if(name===label)return +i
  error(route.id,label)
}
export function edge(scene,name){
  const literal=typeof name==='string'
  const id=literal?name.replace(/^-/,''):name.id
  const r=scene.routes[id]
  if(!r)throw Error('Unknown route '+id)
  const from=literal?(name[0]==='-'?r.end:r.start):name.from
  const to=literal?(name[0]==='-'?r.start:r.end):name.to
  const a=joinIndex(r,from), b=joinIndex(r,to)
  if(a===b||b<a&&!r.twoWay)error(from,to)
  const vertices=r.points.slice(Math.min(a,b),Math.max(a,b)+1)
  if(b<a)vertices.reverse()
  return {r,id,from,to,first:a,last:b,vertices}
}

function axis(points){
  const length=new Float64Array(points.length)
  for(let i=1;i<points.length;i++){
    const d=distance(points[i-1],points[i])
    if(!(d>1e-6))throw Error('Degenerate path at '+JSON.stringify(points[i]))
    length[i]=length[i-1]+d
  }
  return length
}
function lineIndex(x,s) {
  let lo=0,hi=x.length-1
  while(hi-lo>1){
    const i=(lo+hi)>>1
    if(x[i]<=s)lo=i
    else hi=i
  }
  return lo
}
// Rounding is entirely local to sidewalk junctions. The crossing centres,
// ramps, shop sills and off-street stops are inherited from the export.
export function rampLevel(street,x,y){
  const r=street.ramp
  let factor=0
  for(const cross of street.crossings){
    const along=cross.axis==='x'?x:y, across=cross.axis==='x'?y:x
    const a=+(cross.axis==='y'),b=1-a
    const lateral=Math.abs(across-cross.start[b])-cross.width*.5
    const k=cross.start[a],l=cross.end[a]
    const distance=Math.min(Math.abs(along-k),Math.abs(along-l))
    if(lateral<=0&&(along-k)*(along-l)<-.000001)return street.roadZ+r.sole
    factor=Math.max(factor,clamp(1-lateral/r.flare)*clamp(1-(distance-r.reveal)/r.run))
  }
  return r.sole-r.drop*factor
}
function footsteps(vertices,index,offset,links,street){
  const total=vertices.length
  const x=axis(vertices),angles=vertices.map((p,i)=>heading(vertices[Math.max(0,i-1)],vertices[Math.min(total-1,i+1)]))
  const roadWidth=idx=>idx<0||idx>=links.length?0:mainStreet.has(links[idx].r.kind)?1:0
  const bounds=[]
  links.forEach((v,i)=>{
    const a=roadWidth(i-1),b=roadWidth(i)
    if(a!==b)bounds.push([x[index[i]],a,b])
  })
  if(roadWidth(links.length-1))bounds.push([x[total-1],1,0])
  const shift=s=>{
    if(!offset)return 0
    let a=0
    for(const [d,lo,hi] of bounds){
      if(s<d-1.024)break
      if(s<=d+1.024)return offset*(hi>lo?ease(d,d+.974,s):ease(d,d-.974,s))
      a=hi
    }
    return offset*a
  }
  const v=vertices.map((p,i)=>{
    const q=shift(x[i])
    return [p[0]+q*Math.sin(angles[i]),p[1]-q*Math.cos(angles[i]),p[2]]
  })
  // A grade break is not a turn. In particular the short last section of
  // a kerb ramp can be shorter than a person's lane offset. Intersect the
  // two offset tangents first, then trim the intervening grade samples.
  const rounds=new Map(),skip=new Set()
  for(let n=1;n<links.length;n++){
    if(!roadWidth(n-1)&&!roadWidth(n))continue
    const i=index[n],p=vertices[i],a=vertices[i-1],b=vertices[i+1]
    const before=heading(a,p),after=heading(p,b)
    const cosine=Math.cos(before-after)
    if(cosine>.936||cosine<-.907)continue
    const access=roadWidth(n-1)!==roadWidth(n)
    const u=[Math.cos(before),Math.sin(before)],w=[Math.cos(after),Math.sin(after)]
    const available=direction=>{
      const end=index[n+direction]
      let j=i+direction
      while(j!==end){
        const y=heading(p,vertices[j+direction])
        if(Math.cos(y-(direction<0?before+Math.PI:after))<.99999)break
        j+=direction
      }
      return Math.min(Math.hypot(vertices[j][0]-p[0],vertices[j][1]-p[1])*.951,
        Math.abs(x[i]-x[end])*.462)
    }
    const cut=access?Math.min(.978,(x[i]-x[index[n-1]])*.426,(x[index[n+1]]-x[i])*.426):
      Math.min(1.026,available(-1),available(1))
    const q=shift(x[i])
    const pivot=[p[0]+q*(u[1]+w[1])/(1+cosine),p[1]-q*(u[0]+w[0])/(1+cosine),p[2]]
    const touch=(d,t)=>[p[0]+d[0]*t+q*d[1],p[1]+d[1]*t-q*d[0],p[2]]
    if(cut<.071||cut+q*Math.tan((after-before)*.5)<.136)continue
    for(const dir of [-1,1]){
      for(let j=i+dir;j>=0&&j<total&&Math.abs(x[j]-x[i])<=cut+.007;j+=dir)skip.add(j)
    }
    const points=[]
    // Sample a quadratic over both adjoining links. The marker stays at
    // half arc, and vertical clearance follows the same ramp as Blender.
    const sample=s=>{
      const j=lineIndex(x,s)
      const t=(s-x[j])/(x[j+1]-x[j])
      const [x0,y0,z]=interpolate(vertices[j],vertices[j+1],t)
      const f=shift(s),yaw=heading(vertices[j],vertices[j+1])
      return [x0+f*Math.sin(yaw),y0-f*Math.cos(yaw),z]
    }
    const A=access?sample(x[i]-cut):touch(u,-cut)
    const B=access?sample(x[i]+cut):touch(w,cut)
    for(let j=0;j<=16;j++){
      const t=j/16
      const pt=interpolate(interpolate(A,pivot,t),interpolate(pivot,B,t),t)
      if(street?.ramp)pt[2]=rampLevel(street,pt[0],pt[1])
      points.push(pt)
    }
    rounds.set(i,points)
  }
  const stops=index.slice()
  const out=[]
  let next=0
  const add=pt=>{if(!out.length||distance(out.at(-1),pt)>.0001)out.push(pt)}
  for(let i=0;i<total;i++){
    const p=v[i],a=v[i-1],b=v[i+1]
    const junction=index[next]===i
    let radius=0
    if(a&&b&&junction){
      const U=links[next-1].r.kind,V=links[next].r.kind
      if(mainStreet.has(U)&&mainStreet.has(V)){
        const phi=heading(p,b)-heading(a,p)
        if(Math.cos(phi)<.926)radius=Math.min(.52,.38*distance(a,p),.38*distance(p,b))
      }
    }
    if(i>0&&x[i]-x[i-1]>2.52&&offset){
      for(const s of [x[i-1]+1.1,x[i]-1.1]){
        const mid=interpolate(vertices[i-1],vertices[i],(s-x[i-1])/(x[i]-x[i-1]))
        const yaw=heading(vertices[i-1],vertices[i])
        add([mid[0]+shift(s)*Math.sin(yaw),mid[1]-shift(s)*Math.cos(yaw),mid[2]])
      }
    }
    if(skip.has(i))continue
    if(rounds.has(i)){
      for(const [j,pt] of rounds.get(i).entries()){
        add(pt)
        if(j===8)stops[next]=out.length-1
      }
    }else if(radius>0){
      const s=interpolate(p,a,radius/distance(a,p)), t=interpolate(p,b,radius/distance(p,b))
      for(let j=0;j<=6;j++){
        const f=j/6
        add(interpolate(interpolate(s,p,f),interpolate(p,t,f),f))
        if(j===3)stops[next]=out.length-1
      }
    }else{
      add(p)
      if(junction)stops[next]=out.length-1
    }
    if(junction)next++
  }
  return [out,stops]
}

// Shape a detour in metres on the original centreline *before* measuring
// the route. Reinsert every edge boundary, so the turn, contact solver,
// ramp heights, reservation windows and worker all use the same path.
function sidestep(vertices,index,bends,street){
  const u=axis(vertices),out=[],stops=[],keys=new Set(index)
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[i+1]
    if(keys.has(i))stops.push(out.length)
    const span=b?u[i+1]-u[i]:0
    const n=bends.some(([lo,,,hi])=>lo<u[i]+span&&hi>u[i])?Math.max(1,Math.ceil(span/.117)):1
    for(let j=0;j<n;j++){
      const s=u[i]+span*j/n
      let d=0
      for(const [lo,inAt,outAt,hi,amount] of bends)
        d+=amount*ease(lo,inAt,s)*ease(hi,outAt,s)
      const p=j?interpolate(a,b,j/n):a
      if(!d){out.push(p);continue}
      const yaw=heading(vertices[Math.max(0,i-1)],b||a)
      const x=p[0]+Math.sin(yaw)*d,y=p[1]-Math.cos(yaw)*d
      out.push([x,y,rampLevel(street,x,y)])
    }
  }
  return [out,stops]
}

export class Path{
  constructor(scene,parts,offset=0,bends=null){
    this.parts=parts;this.offset=offset
    this.edges=parts.map(k=>edge(scene,k))
    let vertices=[],index=[0]
    this.beg=this.edges[0].from
    this.end=this.edges.at(-1).to
    this.motor=motors.has(this.edges[0].r.kind)
    for(let i=0;i<this.edges.length;i++){
      const e=this.edges[i]
      if(motors.has(e.r.kind)!==this.motor)error('mixed',e.id)
      if(i){
        const prev=this.edges[i-1]
        if(prev.to!==e.from||distance(prev.vertices.at(-1),e.vertices[0])>.0001)error(prev.id,e.id)
        if(prev.r.reverse!==e.r.reverse)error('split at reversal',e.id)
      }
      vertices.push(...e.vertices.slice(i?1:0))
      index.push(vertices.length-1)
    }
    if(!this.motor)[vertices,index]=footsteps(vertices,index,offset,this.edges,scene.street)
    if(bends){
      this.bends=bends
      ;[vertices,index]=sidestep(vertices,index,bends,scene.street)
    }
    this.points=vertices
    this.s=axis(vertices)
    this.length=this.s.at(-1)
    this.start=vertices[0]
    this.finish=vertices.at(-1)
    this.reverse=this.edges[0].r.reverse||false
    this.markers=[]
    this.edges.forEach((e,i)=>{
      e.s=this.s[index[i]]
      e.end=this.s[index[i+1]]
      this.markers.push(e.s)
    })
    this.markers.push(this.length)
    this.yaw=new Float64Array(vertices.length-1)
    this.dx=new Float64Array(this.yaw.length)
    this.dy=new Float64Array(this.yaw.length)
    this.dz=new Float64Array(this.yaw.length)
    for(let j=0;j<this.yaw.length;j++){
      const a=vertices[j],b=vertices[j+1],f=1/(this.s[j+1]-this.s[j])
      this.dx[j]=(b[0]-a[0])*f;this.dy[j]=(b[1]-a[1])*f;this.dz[j]=(b[2]-a[2])*f
      this.yaw[j]=Math.atan2(this.dy[j],this.dx[j])+(this.reverse?Math.PI:0)
    }
    this.radius=this.motor?.434:.273
  }
  locate(s){return this.edges[lineIndex(this.markers,s)]}
  mark(id){const e=this.edges.find(k=>k.id===id);if(!e)error(this.parts,id);return e}
  // Average heading over a physical interval. The result is independent of FPS.
  angle(s,radius=this.radius){
    if(this.yaw.length===1)return this.yaw[0]
    const a=clamp(s-radius,0,this.length),b=clamp(s+radius,0,this.length)
    const i=lineIndex(this.s,a), j=lineIndex(this.s,b)
    if(i===j)return this.yaw[i]
    const x=this.points[j][0]+this.dx[j]*(b-this.s[j])-this.points[i][0]-this.dx[i]*(a-this.s[i])
    const y=this.points[j][1]+this.dy[j]*(b-this.s[j])-this.points[i][1]-this.dy[i]*(a-this.s[i])
    return Math.atan2(y,x)+(this.reverse?Math.PI:0)
  }
  at(s,out={},detail=true){
    s=clamp(s,0,this.length)
    const i=lineIndex(this.s,s),ds=s-this.s[i],p=this.points[i]
    out.x=p[0]+this.dx[i]*ds;out.y=p[1]+this.dy[i]*ds;out.z=p[2]+this.dz[i]*ds
    out.yaw=this.yaw.length===1?this.yaw[0]:this.angle(s)
    out.edge=this.locate(s)
    out.along=s
    out.curvature=0
    if(detail&&this.motor&&this.yaw.length>1){
      const a=Math.max(s-.533,0),b=Math.min(s+.533,this.length)
      const y=this.angle(a)
      out.curvature=(lerpAngle(y,this.angle(b),1)-y)/(b-a)*(this.reverse?-1:1)
    }
    return out
  }
  nearest(pt){
    let best=Infinity,at=0
    for(let j=0;j<this.yaw.length;j++){
      const p=this.points[j],dx=pt[0]-p[0],dy=pt[1]-p[1]
      const t=clamp(dx*this.dx[j]+dy*this.dy[j],0,this.s[j+1]-this.s[j])
      const ds=(dx-this.dx[j]*t)**2+(dy-this.dy[j]*t)**2
      if(ds<best){best=ds;at=this.s[j]+t}
    }
    return at
  }
}

export class Network{
  constructor(scene){
    this.scene=scene;this.cache=new Map();this.routes=new Map()
    this.hubs=scene.nodes
    this.adj={}
    for(const r of Object.values(scene.routes)){
      const keys=[[0,r.start],...Object.entries(r.via||{}).map(([k,v])=>[+k,v]),[r.s.length-1,r.end]].sort((a,b)=>a[0]-b[0])
      for(let i=1;i<keys.length;i++){
        const [a,from]=keys[i-1],[b,to]=keys[i]
        const length=r.s[b]-r.s[a]
        for(const [u,v] of r.twoWay?[[from,to],[to,from]]:[[from,to]]){
          const list=this.adj[u]||=[]
          list.push({id:r.id,from:u,to:v,length,kind:r.kind})
        }
      }
    }
  }
  path(parts,offset=0,bends=null){
    if(typeof parts==='string')parts=parts.split(' ')
    // Encounter-specific paths belong to their trip, never to the global cache.
    if(bends)return new Path(this.scene,parts,offset,bends)
    const key=parts.map(k=>typeof k==='string'?k:k.id+'('+k.from+','+k.to+')').join(' ')+':'+offset
    let p=this.cache.get(key)
    if(!p){
      p=new Path(this.scene,parts,offset)
      this.cache.set(key,p)
    }
    return p
  }
  // Waypoint graph includes the real entry branches inside the flats and
  // service joins on the side street. Use only permitted travel modes.
  legs(start,end,kinds=null){
    if(start===end)return []
    const tag=start+'/'+end+':'+(kinds||[]).join(',')
    if(this.routes.has(tag))return this.routes.get(tag)
    const cost=new Map([[start,0]]),via=new Map(),queue=new Set([start])
    while(queue.size){
      let current=null,distance=Infinity
      for(const id of queue)if(cost.get(id)<distance){distance=cost.get(id);current=id}
      if(current===end)break
      queue.delete(current)
      for(const e of this.adj[current]||[]){
        if(kinds&&!kinds.includes(e.kind))continue
        const score=distance+e.length
        if(score>=(cost.get(e.to)??Infinity)-1e-8)continue
        cost.set(e.to,score);via.set(e.to,e);queue.add(e.to)
      }
    }
    if(!via.has(end))error(start,end)
    const chain=[]
    while(end!==start){
      const e=via.get(end)
      if(chain[0]?.id===e.id)chain[0]={...chain[0],from:e.from}
      else chain.unshift(e)
      end=e.from
    }
    this.routes.set(tag,chain)
    return chain
  }
  walk(start,end,offset=0,kinds=['walk','crossing','threshold','inside','access','seating']){
    return this.path(this.legs(start,end,kinds),offset)
  }
}

