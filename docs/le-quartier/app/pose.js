// Row-major affine transforms in metres. The three stored rows are also the
// three RGBA texels read by each Blender joint in the WebGL vertex shader.
import {dot,cross,minus,plus,scale,unit,clamp} from './math.js'
export const identity=[1,0,0,0,0,1,0,0,0,0,1,0]
export function affine(p=[0,0,0],yaw=0,pitch=0,roll=0,s=[1,1,1]){
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch),
        e=Math.cos(roll),f=Math.sin(roll)
  return [a*c*s[0],(a*d*f-b*e)*s[1],(a*d*e+b*f)*s[2],p[0],
          b*c*s[0],(b*d*f+a*e)*s[1],(b*d*e-a*f)*s[2],p[1],
          -d*s[0],c*f*s[1],c*e*s[2],p[2]]
}
export function matrixFrom(record){
  const r=record.r
  return affine(record.p,r[2],r[1],r[0],record.scale)
}
export function basis(p,x,y,z){
  return [x[0],y[0],z[0],p[0],x[1],y[1],z[1],p[1],x[2],y[2],z[2],p[2]]
}
export const point=(m,v)=>[
  m[0]*v[0]+m[1]*v[1]+m[2]*v[2]+m[3],
  m[4]*v[0]+m[5]*v[1]+m[6]*v[2]+m[7],
  m[8]*v[0]+m[9]*v[1]+m[10]*v[2]+m[11]]
export const vector=(m,v)=>[
  m[0]*v[0]+m[1]*v[1]+m[2]*v[2],
  m[4]*v[0]+m[5]*v[1]+m[6]*v[2],
  m[8]*v[0]+m[9]*v[1]+m[10]*v[2]]
export function mult(a,b){
  const r=new Array(12)
  for(let i=0;i<12;i+=4){
    const x=a[i],y=a[i+1],z=a[i+2]
    r[i]=x*b[0]+y*b[4]+z*b[8]
    r[i+1]=x*b[1]+y*b[5]+z*b[9]
    r[i+2]=x*b[2]+y*b[6]+z*b[10]
    r[i+3]=x*b[3]+y*b[7]+z*b[11]+a[i+3]
  }
  return r
}
export function pivot(target,bind,m){
  const v=vector(m,bind),r=m.slice()
  r[3]=target[0]-v[0];r[7]=target[1]-v[1];r[11]=target[2]-v[2]
  return r
}
export function joint(from,to,bind,hint=[0,1,0]){
  // Rest limbs point down. Keep the local Y axis near the elbow/knee axis.
  const z=unit(minus(from,to))
  const x=unit(cross(hint,z))
  const y=cross(z,x)
  return pivot(from,bind,basis([0,0,0],x,y,z))
}
export function ik(origin,wrist,first,last,pole){
  const delta=minus(wrist,origin)
  const dist=Math.max(.0001,Math.hypot(...delta))
  const dir=scale(delta,1/dist)
  const v=unit(minus(pole,scale(dir,dot(pole,dir))))
  const b=clamp(dist,Math.abs(first-last)+.00003,first+last-.00003)
  const q=(first*first-last*last+b*b)/(2*b)
  const curl=Math.sqrt(Math.max(0,first*first-q*q))
  return plus(origin,plus(scale(dir,q),scale(v,curl)))
}
