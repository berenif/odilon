import {traveller} from './odilon-passants.js';
import {automobile} from './odilon-vehicules.js';
import {Volume} from './odilon-volumes.js';
import {hash} from './odilon-vent.js';

function autobus(){
  const g=new Volume();
  g.box(0,0,0,1.66,2.38,9,2.63);
  g.box(1,0,0,2.1,2.4,9.03,1.27);
  g.box(10,0,0,1.04,2.41,9.05,.35);
  g.box(2,0,4.54,2.72,2.25,.04,.32);
  g.box(8,0,4.57,2.73,1.48,.02,.1);
  g.box(0,0,-1.7,3.06,1.8,3.6,.24);
  for(const s of [-1,1]){
    for(let i=-4;i<=4;i++)g.box(2,s*1.21,i,2.07,.04,.07,1.33);
    for(const y of [-2.9,2.9]){
      g.rod(2,[s*1.01,y,.47],[s*1.26,y,.47],.47,.47,18);
      g.rod(3,[s*1.26,y,.47],[s*1.27,y,.47],.26,.26,16);
    }
    g.box(6,s*.86,4.55,.72,.44,.07,.17);
  }
  return g.finish();
}
const bus=autobus();
function seated(mesh){
  // Plier les hanches, puis les genoux au bord du banc.
  const vertices=mesh.vertices.slice();
  for(let i=0;i<vertices.length;i+=3){
    const z=vertices[i+2];
    vertices[i+1]+=Math.max(0,Math.min(.43,.92-z));
    vertices[i+2]-=Math.max(0,Math.min(.43,z-.49));
  }
  return {...mesh,vertices};
}
const coats=[0x354260,0x964a38,0xc3ac91,0x363339,0x52736f,0x647c99,0x835e70,0xb5b6b0];
const paints=[0x455b70,0x9b443c,0xdddfe2,0x32353b,0x928981];
const palette=[0xe9e9df,0x314256,0x171820,0x8e949b,0xf1351f,0xffa51b,0xfffcd3,0xf8250c,
  0xffc95b,0xff7733,0x245697,0x292a34,0x342626,0xd19372,0x875552,0x423e53,0x644b37,
  0xe89939,0x975e39,0xadd0df,0xc5c4ba,0xb68468,0x47372e,0xaa6347,0x343546,0xc9c7bc,
  0x423529,0x4b362b,0x212429,0xb58a76,0x352927,0xe9d2be,0x989fac,0x262537,0x999999,
  0x2a2a2a,0xaaaeb4,0x282929,0x1e2c36,0x758199,0x868d9b,0x323237,0xb75536];

// Tampon de profondeur local à chaque pose. Un seul calcul pour tous les passants
// vus sous le même angle, quelle que soit leur distance à la fenêtre.
function raster(mesh,angle,colors,k){
  const {vertices:v,faces:f,normals:n}=mesh;
  const p=new Float32Array(v.length),s=Math.sin(angle),c=Math.cos(angle);
  let left=0,top=0,right=0,bottom=0;
  for(let i=0;i<v.length;i+=3){
    const y=v[i+1]*c-v[i]*s;
    const x=p[i]=k*(v[i]*c+v[i+1]*s);
    const h=p[i+1]=-k*(v[i+2]*.94+y*.34);
    p[i+2]=v[i+2]*.34-y*.94;
    left=Math.min(left,Math.floor(x));right=Math.max(right,Math.ceil(x));
    top=Math.min(top,Math.floor(h));bottom=Math.max(bottom,Math.ceil(h));
  }
  const canvas=document.createElement('canvas'),w=canvas.width=right-left+1,h=canvas.height=bottom-top+1;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h),pixels=image.data;
  const z=new Float32Array(w*h).fill(-Infinity);
  for(let i=0,j=0;i<f.length;i+=4,j+=3){
    const a=3*f[i],b=3*f[i+1],d=3*f[i+2];
    const x=p[a],y=p[a+1],u=p[b]-x,v=p[b+1]-y,l=p[d]-x,m=p[d+1]-y;
    const det=u*m-v*l;
    if(Math.abs(det)<.001)continue;
    const color=colors[f[i+3]],light=.61+.49*Math.abs(n[j]*.35+n[j+1]*.32+n[j+2]*.88);
    const x1=Math.floor(x+Math.max(0,u,l)),y1=Math.floor(y+Math.max(0,v,m));
    for(let Y=Math.ceil(y+Math.min(0,v,m));Y<=y1;Y++){
      for(let X=Math.ceil(x+Math.min(0,u,l));X<=x1;X++){
        const r=((X-x)*m-(Y-y)*l)/det,q=((Y-y)*u-(X-x)*v)/det;
        if(r<0||q<0||r+q>1)continue;
        const depth=p[a+2]+r*(p[b+2]-p[a+2])+q*(p[d+2]-p[a+2]),index=(Y-top)*w+X-left;
        if(depth<=z[index])continue;
        z[index]=depth;
        const t=index*4;
        pixels[t]=(color>>16)*light;pixels[t+1]=(color>>8&255)*light;
        pixels[t+2]=(color&255)*light;pixels[t+3]=255;
      }
    }
  }
  ctx.putImageData(image,0,0);
  return {canvas,left,top,k};
}
export function silhouettes(){
  const cache=new Map();
  return (a,w)=>{
    const {id,kind,vehicle,stopped}=a;
    const far=a.k<17;
    const coat=Math.floor(hash(id+96)*(far?3:8));
    const angle=Math.round(a.angle*(far?1:6))/(far?1:6);
    const pose=vehicle||stopped?0:far?Math.floor(a.gait*6)*4:Math.floor(a.gait*12)*2;
    const cover=w.rain>.06&&hash(id+92)<.74&&kind==='walk';
    const shade=Math.round((1-w.sky)*4);
    const key=[kind,far,angle,kind==='taxi'||kind==='bus'?0:coat,pose,cover,stopped,shade].join('/');
    if(cache.has(key)){
      const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;
    }
    const colors=palette.slice();
    let mesh;
    if(vehicle){
      mesh=kind==='bus'?bus:automobile(kind);
      colors[0]=kind==='taxi'?0xffb019:kind==='bus'?0xe4e8eb:paints[coat%5];
    }else{
      colors[10]=coats[coat];colors[14]=coats[(coat+3)%8];
      colors[13]=[0xdeab89,0xc08d71,0x92624b,0xe8c2a8][coat%4];
      mesh=kind==='bike'?traveller({id:coat,type:'bike',speed:3},pose):
        traveller({type:'walk',person:coat+2,kind,state:kind==='chat'?'chat':stopped?'wait':'walk',
          time:pose/24*3,expression:.6+.4*Math.sin(pose*Math.PI/12),
          height:1.76,width:.42,speed:stopped?0:1.39,gait:pose/24,stride:1.39,
          arm:.22,lean:.058,umbrella:cover?1:0,angle:0,dogX:1,dogY:8,u:0,v:0});
    }
    if(kind==='sit')mesh=seated(mesh);
    for(let i=0;i<colors.length;i++){
      if(vehicle&&[4,6,7,8].includes(i))continue;
      const v=colors[i],k=1-shade*.135;
      colors[i]=(v>>16)*k<<16|(v>>8&255)*k<<8|Math.min(255,(v&255)*k+shade*4);
    }
    const sprite=raster(mesh,angle,colors,far?23:vehicle?58:68);
    if(cache.size>=540)cache.delete(cache.keys().next().value);
    cache.set(key,sprite);
    return sprite;
  };
}
