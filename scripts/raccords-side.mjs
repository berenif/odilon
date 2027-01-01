// Render a parallel view of the actual Blender skins for the contact
// check. Do not alter the cameras or material shaders of the street.
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {film} from './film.mjs'
import scene from '../docs/le-quartier/assets/scene.json' with {type:'json'}
import calendar from '../docs/le-quartier/assets/calendar.json' with {type:'json'}
import actors from '../docs/le-quartier/assets/actors.json' with {type:'json'}
const [run,key='crossing',first='0',duration]=process.argv.slice(2)
const dir='dist/raccords/'+run
const load=name=>import(pathToFileURL((process.env.SNAPSHOT||'.')+'/docs/le-quartier/app/'+name+'.js'))
const {Simulation}=await load('simulation'),{Ensemble}=await load('ensemble')
const sim=new Simulation(scene,calendar),people=new Ensemble(scene,actors.meshes)
const meta=JSON.parse(await readFile(dir+'/'+key+'.json'))
const data=gunzipSync(await readFile('docs/le-quartier/assets/actors.gz'))
const xyz=new Int16Array(data.buffer,data.byteOffset,actors.vertexCount*10)
const ix=new Uint32Array(data.buffer,data.byteOffset+actors.vertexCount*20,actors.indexCount)
const groups={
  cafe:[['walk/7423718/cafe0/']],terrasse:[['walk/7423718/cafe0/']],
  crossing:[['midday/cycle/'],['midday/follower/']],
  coast:[['avenue/7423692/19']],west:[['avenue/7423740/36']],
  family:[['walk/7425152/pass2']],queue:[['dejeuner/']],
  pass:[['walk/7423768/pass22','walk/7423768/pass22/friend','walk/7423768/pass34']],
  window:[['walk/7424205/pass48','walk/7424205/pass48/friend','walk/7424205/pass67']]
}
const friends=['pass','window'].includes(key)
const fields=groups[key],sw=key==='queue'||friends?896:556,width=sw*fields.length,height=496
const size=height*width,z=new Float32Array(size),rgb=Buffer.alloc(3*size)
const pts=new Float32Array(6*Math.max(...actors.meshes.map(m=>m.vertices)))
function draw(part,centre,col){
  const m=actors.meshes.find(m=>m.key===part.key)
  if(!m)return
  const matrices=part.pose||[part.matrix]
  const {x:ox,y:oy,z:oz,yaw}=centre
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const scale=key==='queue'?188:232
  const low=col*sw,high=low+sw-1
  for(let i=0;i<m.vertices;i++){
    const v=m.first+i,a=v*20,b=6*i
    const x=xyz[10*v]/4096,y=xyz[10*v+1]/4096,h=xyz[10*v+2]/4096
    const t=data[a+16]/255
    const A=matrices[data[a+14]],B=t?matrices[data[a+15]]:A
    const tx=A[0]*x+A[1]*y+A[2]*h+A[3],ty=A[4]*x+A[5]*y+A[6]*h+A[7],tz=A[8]*x+A[9]*y+A[10]*h+A[11]
    const X=tx+t*(B[0]*x+B[1]*y+B[2]*h+B[3]-tx)-ox
    const Y=ty+t*(B[4]*x+B[5]*y+B[6]*h+B[7]-ty)-oy
    const H=tz+t*(B[8]*x+B[9]*y+B[10]*h+B[11]-tz)-oz
    const depth=Y*c-X*s
    pts[b]=low+sw*.5-scale*(c*X+s*Y)
    pts[b+1]=height-32-scale*(H-.05*depth)
    pts[b+2]=depth
    const nx=data.readInt8(a+6),ny=data.readInt8(a+7),nz=data.readInt8(a+8)
    const l=.76+.0032*(A[8]*nx+A[9]*ny+A[10]*nz)+.0018*(A[4]*nx+A[5]*ny+A[6]*nz)
    const pal=part.palette?.[data[a+13]]
    for(let j=0;j<3;j++){
      const v=data[a+10+j]
      const tint=pal?v+((pal[j]*255)-v)*(pal[3]??1):v
      pts[b+3+j]=Math.min(255,6+l*tint)
    }
  }
  for(let i=m.start;i<m.start+m.opaque;i+=3){
    const a=6*(ix[i]-m.first),b=6*(ix[i+1]-m.first),d=6*(ix[i+2]-m.first)
    const x=pts[a],y=pts[a+1],u=pts[b]-x,v=pts[b+1]-y,r=pts[d]-x,s=pts[d+1]-y
    const det=u*s-r*v
    if(Math.abs(det)<.001)continue
    const l=Math.max(low,Math.ceil(Math.min(x,pts[b],pts[d])))
    const h=Math.min(high,Math.floor(Math.max(x,pts[b],pts[d])))
    if(l>h)continue
    const bot=Math.min(height-1,Math.floor(Math.max(y,pts[b+1],pts[d+1])))
    for(let j=Math.max(0,Math.ceil(Math.min(y,pts[b+1],pts[d+1])));j<=bot;j++){
      for(let k=l;k<=h;k++){
        const w=((k-x)*s-r*(j-y))/det,f=(u*(j-y)-v*(k-x))/det,g=1-w-f
        if(w<0||f<0||g<0)continue
        const n=j*width+k,depth=pts[a+2]*g+pts[b+2]*w+pts[d+2]*f
        if(z[n]>=depth)continue
        z[n]=depth
        for(let l=0;l<3;l++)rgb[3*n+l]=pts[a+3+l]*g+pts[b+3+l]*w+pts[d+3+l]*f
      }
    }
  }
}
const fps=meta.fps,start=meta.start+1000*Number(first)
const frames=duration?fps*Number(duration):meta.frames-fps*Number(first)
const out=key+'-side'
await film(dir+'/'+out,{key:out,seed:meta.seed,start,width,height,frames,fps,fields,
  diagnostic:'Parallel projection of the two-weight skins. Neutral light, moving local origin.'},async(i,ms)=>{
  z.fill(-1e9);rgb.fill(241);rgb.fill(215,(height-32)*width*3)
  const all=sim.frame(ms),world={all,commerce:sim.commerce(ms,all)}
  const {records}=people.frame({weather:{}},world)
  for(const [col,ids] of fields.entries()){
    const owns=id=>ids.some(k=>k.endsWith('/')?id.startsWith(k):id===k)
    const p=all.find(p=>friends?p.trip.id===ids[0]:owns(p.trip.id))
    if(!p)continue
    const pivot=['cafe','terrasse'].includes(key)?{x:-15.25,y:1.666,z:.012,yaw:.54}:friends?{x:p.x-.389,y:-3.29,z:0,yaw:.91}:key==='queue'?{x:0,y:-.74,z:0,yaw:2.537}:
      key==='family'?{...p,yaw:p.yaw-1.30}:
        {...p,x:p.x+.54*Math.cos(p.yaw),y:p.y+.54*Math.sin(p.yaw)}
    for(const a of records)if(owns(a.owner))draw(a,pivot,col)
  }
  return rgb
},true)
