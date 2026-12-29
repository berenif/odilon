// Le relevé naturaliste sert de banque de matières. Une aile est faite de
// plusieurs rangs de rémiges, chaque plume a son propre volume et ses UV.
// Le troisième relevé, aile déployée, sert aux couvertures et aux rémiges.
import {BufferGeometry,Float32BufferAttribute,Vector3} from './vendor/three.module.min.js';
import {clamp,mix} from './odilon-stage.js';

export const atlasWidth=2560,atlasHeight=2048;
export const DOWN=0,FLIGHT=1,HORN=2,SKIN=3,GLASS=4,MATTE=5,FLASH=6;
export const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export const unit=.305;
export const point=(x,y,z=0)=>V((x-900)*unit,(985-y)*unit,z*unit);
export const chest=(x,y)=>[1536+x,y];
export const rgb=hex=>[(hex>>16)/255,(hex>>8&255)/255,(hex&255)/255];
const tau=2*Math.PI;
const up=V(0,1,0);

export function featherAtlas(art){
  const sheet=document.createElement('canvas');
  sheet.width=atlasWidth;sheet.height=atlasHeight;
  const c=sheet.getContext('2d',{willReadFrequently:true});
  c.fillStyle='#202025';
  c.fillRect(0,0,sheet.width,sheet.height);
  c.drawImage(art.plumes,0,0,1536,1024);
  c.drawImage(art.poitrail,1536,0,1024,1536);
  c.drawImage(art.aile,0,1024,1536,1024);
  // Un peu de contraste local conserve les barbes de moins d’un pixel
  // quand le navigateur construit les niveaux de détail du plumage.
  const im=c.getImageData(0,0,sheet.width,sheet.height);
  const a=im.data,b=new Uint8ClampedArray(a),stride=sheet.width*4;
  for(let y=2;y<sheet.height-2;y++){
    const start=2;
    for(let i=y*stride+start*4;i<(y+1)*stride-8;i+=4){
      for(let j=i;j<i+3;j++){
        const avg=(b[j-8]+b[j+8]+b[j-stride*2]+b[j+stride*2])*.25;
        a[j]=b[j]+.42*(b[j]-avg);
      }
    }
  }
  // Carré libre sous le poitrail. Garder le relief de l'aile en valeurs
  // claires pour le gris perle et les irisations du biset.
  for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
    const src=(1260+y)*stride+4*(200+x),dst=(1536+y)*stride+4*(1536+x);
    const l=211+.68*a[src+1]+1.4*(a[src+1]-a[src+5]);
    a[dst]=a[dst+1]=a[dst+2]=clamp(l,173,255);
  }
  return im;
}

export function randomSource(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function curve(rows,t){
  const index=clamp(t)*(rows.length-1),a=Math.floor(index),u=index-a;
  const p=rows[Math.max(0,a-1)],q=rows[a],r=rows[Math.min(a+1,rows.length-1)];
  const s=rows[Math.min(a+2,rows.length-1)];
  return q.map((v,k)=>{
    const m=(r[k]-p[k])*.5,n=(s[k]-v)*.5;
    return v+u*(m+u*(3*(r[k]-v)-2*m-n+u*(2*(v-r[k])+m+n)));
  });
}

const white=[1,1,1];
export class Plumage{
  constructor(compact=false){this.compact=compact}
  p=[]; c=[]; type=[]; indices=[]; uv=[]; override=[];
  loose=[];
  // Seule la partie libre de la plume se soulève. Conserver les points
  // de repos dans le maillage, y compris au changement de définition.
  barb(id,n,distance,delay){
    if(distance<=0)return;
    const j=id*3;
    this.loose.push(j,this.p[j],this.p[j+1],this.p[j+2],
      n.x*distance,n.y*distance,n.z*distance,delay);
  }
  vertex(p,colour,kind,gain=1,uv,normal){
    const id=this.type.length;
    this.p.push(p.x,p.y,p.z);
    const col=typeof colour==='number'?rgb(colour):colour??white;
    this.c.push(col[0]*gain,col[1]*gain,col[2]*gain);
    this.type.push(kind);
    this.uv.push(uv?uv[0]/atlasWidth:-1,uv?uv[1]/atlasHeight:-1);
    if(normal)this.override.push([id,normal]);
    return id;
  }
  quad(a,b,c,d,flip=false){
    if(flip)this.indices.push(a,c,b,c,a,d);
    else this.indices.push(a,b,c,c,d,a);
  }
  rings(n,m,sample,flip=false){
    if(this.compact){
      n=n>8?Math.max(6,2*Math.round(n*.29)):Math.max(4,n-2);
      if(m>=10)m=Math.ceil(m*.58);
    }
    const base=this.type.length;
    for(let i=0;i<=m;i++){
      const t=i/m;
      for(let j=0;j<n;j++){
        const a=tau*j/n;
        sample(t,Math.cos(a),Math.sin(a),j);
        if(!i)continue;
        const b=base+i*n+j,c=b-j+(j+1)%n;
        this.quad(b-n,b,c,c-n,flip);
      }
    }
  }
  oval(o,w,h,d,paint,kind=DOWN,n=13,m=8,rot=0){
    const cr=Math.cos(rot),sr=Math.sin(rot);
    this.rings(n,m,(t,c,s)=>{
      const z=Math.sin(Math.PI*t),u=z*w*c,v=-h*Math.cos(Math.PI*t);
      this.vertex(V(o.x+cr*u-sr*v,o.y+sr*u+cr*v,o.z+z*d*s),paint,kind);
    });
  }
  // Tubes de section décroissante, pour les barbes de la cire et les griffes.
  tube(points,paint,kind=HORN,n=7){
    const a=points[0][0],b=points.at(-1)[0],dir=b.clone().sub(a).normalize();
    const u=dir.clone().cross(Math.abs(dir.y)>.93?V(0,0,1):up).normalize();
    const v=u.clone().cross(dir);
    this.rings(n,points.length-1,(t,c,s)=>{
      const [o,w,d=w,gain=1]=points[Math.round(t*(points.length-1))];
      this.vertex(o.clone().addScaledVector(u,w*c).addScaledVector(v,d*s),paint,kind,gain);
    });
  }
  build(){
    const geo=new BufferGeometry();
    if(this.loose.length)geo.userData.barbs=new Float32Array(this.loose);
    geo.setIndex(this.indices);
    geo.setAttribute('position',new Float32BufferAttribute(this.p,3));
    geo.setAttribute('dye',new Float32BufferAttribute(this.c,3));
    geo.setAttribute('finish',new Float32BufferAttribute(this.type,1));
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geo.computeVertexNormals();
    const n=geo.attributes.normal;
    for(const [id,p] of this.override)n.setXYZ(id,p.x,p.y,p.z);
    return geo;
  }
}

// Une onde du cou au croupion, calculée depuis la pose de repos.
// Les rangs se lèvent successivement et reviennent sans accumulation.
export function raiseBarbs(mesh,lift,wave){
  const {userData,attributes:{position}}=mesh.geometry;
  const {barbs}=userData;
  if(!barbs||!lift&&!wave&&!userData.raised)return;
  userData.raised=!!(lift||wave);
  const p=position.array;
  for(let i=0;i<barbs.length;i+=8){
    const j=barbs[i],k=lift+wave*barbs[i+7];
    p[j]=barbs[i+1]+k*barbs[i+4];
    p[j+1]=barbs[i+2]+k*barbs[i+5];
    p[j+2]=barbs[i+3]+k*barbs[i+6];
  }
  position.needsUpdate=true;
}

// Surfaces à sections elliptiques. Le rayon et le centre changent
// indépendamment pour dessiner les courbes du crâne et de la poitrine.
export function contour(rows,horizontal=false){
  return (t,c,s)=>{
    const [a,min,max,z,r,skew=0]=curve(rows,t);
    const b=(max+min)/2+(max-min)*c/2+skew*s*s;
    const x=horizontal?a:b,y=horizontal?b:a;
    return {p:point(x,y,z+r*s),x,y,z:z+r*s};
  };
}

export function cover(g,surface,options){
  const {origin,texture,count,rng,length,span,flip=false,move,shade,trim=()=>1,
    sections=24,sides=28,starts=0,ends=1,raise}=options;
  const axis=flip?-1:1;
  function sample(t,a){
    const c=Math.cos(a),s=Math.sin(a);
    const q=surface(t,c,s);
    return {...q,c,s,t,uv:texture(q,t,c,s),gain:shade(q,t,c,s)};
  }
  g.rings(sides,sections,(t,c,s,j)=>{
    const q=sample(t,Math.atan2(s,c));
    g.vertex(q.p.sub(origin),white,DOWN,q.gain,q.uv);
  },flip);
  // Plumes de couverture. Leur direction suit la surface. La pointe quitte
  // le duvet, la base y reste enfouie. Les deux côtés reçoivent le même
  // éclairage que la peau, y compris au bord de la silhouette.
  for(let i=0;i<count;i++){
    const t=mix(starts,ends,(i+rng())/count),a=(i*.61803398875+rng()*.13)*tau;
    const q=sample(t,a);
    if(!trim(q,t,q.c,q.s)||g.compact&&i%7)continue;
    const da=sample(t,a+.018).p.sub(q.p),dt=sample(t+.002,a).p.sub(q.p);
    const normal=dt.cross(da).normalize().multiplyScalar(axis);
    const tangent=move(q,t,q.c,q.s);
    tangent.addScaledVector(normal,-normal.dot(tangent)).normalize();
    if(tangent.lengthSq()<.5)continue;
    const side=normal.clone().cross(tangent);
    const w=span*(.39+rng()*.87),l=length*(.38+rng()*.81);
    const lift=(.24+rng()*.8)*Math.min(.2*l,1.42);
    const o=q.p.sub(origin),v=o.clone().addScaledVector(tangent,-.32*l);
    const mid=o.clone().addScaledVector(tangent,.1*l).addScaledVector(normal,.25*lift);
    const end=o.clone().addScaledVector(tangent,.68*l).addScaledVector(normal,lift)
      .addScaledVector(side,(rng()-.5)*w*1.04);
    const gain=q.gain*(.77+.34*rng());
    const [x,y]=q.uv;
    const id=g.vertex(v.addScaledVector(normal,-.49),white,DOWN,gain*.91,[x,y-6],normal);
    g.vertex(mid.clone().addScaledVector(side,w),white,DOWN,gain*.92,[x+w*2.7,y],normal);
    g.vertex(end,white,DOWN,gain*1.05,[x-4,y+l*1.67],normal);
    g.vertex(mid.addScaledVector(side,-w),white,DOWN,gain,[x-w*2.7,y],normal);
    g.quad(id,id+1,id+2,id+3);
    if(raise){
      const height=l*raise(q),delay=q.t*2-1;
      g.barb(id+1,normal,.23*height,delay);
      g.barb(id+2,normal,height,delay);
      g.barb(id+3,normal,.23*height,delay);
    }
  }
}

// Rémiges primaires et secondaires, rectrices. La nervure suit l'arc du
// rachis. Chaque bord se cambre et se resserre séparément autour de lui.
export function vane(g,base,end,width,normal,settings){
  const {arch=2,camber=1,gain=1,skew=.25,source,rng}=settings;
  const segments=g.compact?5:(settings.segments??8);
  const rounded=settings.rounded??0;
  const along=end.clone().sub(base).normalize();
  const across=along.clone().cross(normal).normalize();
  const n=across.clone().cross(along).normalize();
  const first=g.type.length;
  const phase=rng()*tau;
  for(let i=0;i<=segments;i++){
    const u=i/segments,t=rounded?1-(1-u)**1.39:u;
    const h=Math.sin(Math.PI*t);
    const taper=mix(.024+.976*h**.47*(1.12-.29*t),.27+.83*h**.179,rounded);
    const mid=base.clone().lerp(end,t).addScaledVector(n,arch*h);
    for(const [j,fraction] of [-1,-.06,.06,1].entries()){
      const d=width*taper*fraction*(1-skew*Math.sign(fraction));
      const p=mid.clone().addScaledVector(across,d);
      p.addScaledVector(n,camber*taper*(.94-Math.abs(fraction)));
      if(rounded)p.addScaledVector(along,-width*t**4*rounded*(Math.abs(fraction)**2)*.57);
      const norm=n.clone().addScaledVector(across,fraction*.32)
        .addScaledVector(along,(t-.5)*.16).normalize();
      const f=1-.11*Math.abs(fraction)+.03*Math.sin(t*4+phase);
      g.vertex(p,white,FLIGHT,gain*f,source(t,fraction,p),norm);
      const idx=first+i*4+j;
      if(j&&i)g.quad(idx-5,idx-1,idx,idx-4);
    }
  }
}
