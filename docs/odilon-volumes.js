// Petits maillages en mètres. X à droite du voyageur, Y dans le sens du
// déplacement, Z vers le haut. Les couleurs s'appliquent lors de la prise.
export class Volume {
  constructor(arrondir=false){
    this.vertices=[];
    this.faces=[];
    if(arrondir)this.bandes=[];
  }
  point(x,y,z){
    this.vertices.push(x,y,z);
    return this.vertices.length/3-1;
  }
  face(mat,...ids){
    for(let i=2;i<ids.length;i++)this.faces.push(ids[0],ids[i-1],ids[i],mat);
  }
  panel(mat,...points){
    this.face(mat,...points.map(p=>this.point(...p)));
  }
  join(a,b,mat,arrondir=true){
    if(this.bandes&&arrondir)this.bandes.push(this.faces.length,a.length);
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      this.face(Array.isArray(mat)?mat[i]:mat,a[i],a[j],b[j],b[i]);
    }
  }
  // Rangées horizontales d'une caisse à coins biseautés.
  hull(mat,levels){
    let prev;
    for(const [z,w,rear,front,r=.075] of levels){
      const ids=[[-w+r,rear],[w-r,rear],[w,rear+r],[w,front-r],
        [w-r,front],[-w+r,front],[-w,front-r],[-w,rear+r]].map(([x,y])=>this.point(x,y,z));
      if(prev)this.join(prev,ids,mat);
      else this.face(mat,...ids);
      prev=ids;
    }
    this.face(mat,...prev);
  }
  box(mat,x,y,z,w,d,h){
    const row=a=>[this.point(x-w/2,y-d/2,a),this.point(x+w/2,y-d/2,a),
      this.point(x+w/2,y+d/2,a),this.point(x-w/2,y+d/2,a)];
    const p=row(z-h/2),q=row(z+h/2);
    this.join(p,q,mat,false);
    this.face(mat,...p);this.face(mat,...q);
  }
  oval(mat,x,y,z,rx,ry,rz,n=6){
    const bottom=this.point(x,y,z-rz),top=this.point(x,y,z+rz);
    const ring=f=>Array.from({length:n},(_,i)=>{
      const a=i*Math.PI*2/n;
      return this.point(x+rx*Math.cos(a),y+ry*Math.sin(a),z+f*rz);
    });
    const lo=ring(-.4),hi=ring(.38);
    this.join(lo,hi,mat);
    for(let i=0;i<n;i++){
      this.face(mat,bottom,lo[i],lo[(i+1)%n]);
      this.face(mat,top,hi[i],hi[(i+1)%n]);
    }
  }
  rod(mat,a,b,r,end=r,n=5){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const l=Math.hypot(dx,dy,dz)||1;
    const h=Math.hypot(dy,dz);
    const cy=h?dz/h:1,cz=h?-dy/h:0;
    const lo=[],hi=[];
    for(let i=0;i<n;i++){
      const angle=Math.PI*2*i/n,c=Math.cos(angle),s=Math.sin(angle);
      const x=-s*h/l,y=c*cy-s*cz*dx/l,z=c*cz+s*cy*dx/l;
      lo.push(this.point(a[0]+r*x,a[1]+r*y,a[2]+r*z));
      hi.push(this.point(b[0]+end*x,b[1]+end*y,b[2]+end*z));
    }
    this.join(lo,hi,mat);
    this.face(mat,...lo);this.face(mat,...hi);
  }
  finish(){
    const v=new Float32Array(this.vertices),f=new Uint16Array(this.faces);
    const normals=new Float32Array(3*f.length/4);
    for(let i=0,j=0;i<f.length;i+=4,j+=3){
      const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
      const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2];
      const p=v[c]-v[a],q=v[c+1]-v[a+1],r=v[c+2]-v[a+2];
      const u=y*r-z*q,w=z*p-x*r,h=x*q-y*p;
      const size=Math.sqrt(u*u+w*w+h*h)||1;
      normals[j]=u/size;normals[j+1]=w/size;normals[j+2]=h/size;
    }
    const mesh={vertices:v,faces:f,normals};
    if(this.bandes)mesh.vertexNormals=normales(v,f,normals,this.bandes);
    return mesh;
  }
}

// Chaque quadrilatère compte une seule fois à chacun de ses quatre coins.
// En tournant le buste, la diagonale du triangle ne marque donc pas le tissu.
// Les bouchons et les accessoires à arêtes vives gardent leur normale plane.
function normales(v,f,normals,bandes){
  const out=new Float32Array(v.length);
  for(let k=0;k<bandes.length;k+=2){
    const debut=bandes[k],fin=debut+8*bandes[k+1];
    for(let i=debut,n=debut*3/4;i<fin;i+=8,n+=6){
      const a=3*f[i],b=3*f[i+1],c=3*f[i+2],d=3*f[i+6];
      for(let j=0;j<3;j++){
        const x=normals[n+j]+normals[n+3+j];
        out[a+j]+=x;out[b+j]+=x;out[c+j]+=x;out[d+j]+=x;
      }
    }
  }
  for(let i=0;i<out.length;i+=3){
    const x=out[i],y=out[i+1],z=out[i+2],l=x*x+y*y+z*z;
    if(l<1e-10)continue;
    const k=1/Math.sqrt(l);
    out[i]=x*k;out[i+1]=y*k;out[i+2]=z*k;
  }
  return out;
}
