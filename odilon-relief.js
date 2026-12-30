// Tampon de profondeur limité à la rue. Toutes les poses, y compris dans le
// navigateur sans WebGL, passent par le même test contre le relief de Cycles.
import {axes} from './odilon-optique.js';
import {project,sensor,streetBox} from './odilon-voie.js';

const {right,down,forward,focus}=axes(),focal=focus*sensor.height;
const sample=2;
const {x:left,y:top,w,h}=streetBox,width=w*sample,height=h*sample;
const {min,max,ceil,floor}=Math;
export const indexOf=(x,y)=>x<left||x>=left+w||y<top||y>=top+h?-1:(floor(y)-top)*w+floor(x)-left;

// Les couleurs sont écrites en RGBA dans le tampon ImageData.
const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
export const rgba=(r,g,b,a=255)=>little?r|(g<<8)|(b<<16)|(a<<24):a|(b<<8)|(g<<16)|(r<<24);

export function relief(){
  const paper=typeof document==='undefined'?new OffscreenCanvas(width,height):document.createElement('canvas');
  paper.width=width;paper.height=height;
  const g=paper.getContext('2d',{willReadFrequently:true});
  const picture=g.createImageData(width,height);
  const colour=new Uint32Array(picture.data.buffer);
  const parked=new Uint32Array(width*height);
  const fixed=new Float32Array(width*height),z=new Float32Array(width*height);
  let coordinates=new Float32Array(4096);
  function develop(map){
    for(let i=0;i<w*h;i++){
      const d=map[4*i];
      // La portée est codée par pas en racine carrée. La limite supérieure
      // de la cellule évite que la chaussée ne coupe les semelles.
      const far=d?((d+.5)/5.45)**2+.36:0;
      const j=2*((i/w|0)*width+i%w);
      z[j]=z[j+1]=z[j+width]=z[j+width+1]=far;
    }
    colour.fill(0);
  }
  function save(){
    parked.set(colour);
    fixed.set(z);
  }
  function clear(){
    colour.set(parked);
    z.set(fixed);
  }

  function triangle(i,j,k,shade,mat,normals,n){
    const p=coordinates;
    const ax=p[i],ay=p[i+1],bx=p[j],by=p[j+1],cx=p[k],cy=p[k+1];
    const x0=max(0,ceil(min(ax,bx,cx))),x1=min(width-1,floor(max(ax,bx,cx)));
    if(x1<x0)return;
    const y0=max(0,ceil(min(ay,by,cy))),y1=min(height-1,floor(max(ay,by,cy)));
    if(y1<y0)return;
    const u=bx-ax,v=by-ay,m=cx-ax,q=cy-ay;
    const det=u*q-v*m;
    if(det>-.0001&&det<.0001)return;
    const dx=q/det,dy=-m/det,ex=-v/det,ey=u/det;
    const db=p[j+2]-p[i+2],dc=p[k+2]-p[i+2],az=p[i+2];
    let pixel;
    for(let y=y0;y<=y1;y++){
      let b=(x0-ax)*dx+(y-ay)*dy,c=(x0-ax)*ex+(y-ay)*ey;
      for(let pos=y*width+x0,end=y*width+x1;pos<=end;pos++,b+=dx,c+=ex){
        if(b<0){if(dx<=0)break;continue}
        if(c<0){if(ex<=0)break;continue}
        if(b+c>1){if(dx+ex>0)break;continue}
        const d=az+b*db+c*dc;
        if(d>z[pos])continue;
        pixel??=shade(mat,normals[n],normals[n+1],normals[n+2]);
        colour[pos]=pixel;
        z[pos]=d;
      }
    }
  }

  function draw(mesh,actor,scale,shade){
    const {vertices:v,faces,normals}=mesh;
    if(v.length>coordinates.length)coordinates=new Float32Array(v.length);
    const out=coordinates;
    const {u,angle}=actor;
    const center=project(u,actor.v,actor.z),d=center.depth;
    if(center.y-center.k*2.7>top+h||center.y+center.k*.31<top||
      center.x+center.k*3<left||center.x-center.k*3>left+w)return;
    const a=scale*Math.cos(angle),b=scale*Math.sin(angle);
    const x=(center.x-sensor.width/2)*d,y=(center.y-sensor.height/2)*d;
    // Le même roulis et la même projection perspective jusque sur les
    // rétroviseurs. Les longueurs locales restent en mètres.
    for(let i=0;i<v.length;i+=3){
      const U=a*v[i]+b*v[i+1],V=a*v[i+1]-b*v[i],Z=scale*v[i+2];
      const depth=d+forward[0]*U+forward[1]*V+forward[2]*Z;
      out[i]=((x+focal*(right[0]*U+right[1]*V+right[2]*Z))/depth+sensor.width/2-left)*sample-.5;
      out[i+1]=((y+focal*(down[0]*U+down[1]*V+down[2]*Z))/depth+sensor.height/2-top)*sample-.5;
      out[i+2]=depth;
    }
    for(let i=0,n=0;i<faces.length;i+=4,n+=3)
      triangle(3*faces[i],3*faces[i+1],3*faces[i+2],shade,faces[i+3],normals,n);
  }

  // Visibilité du disque lumineux. De profil, le bord du capot passe
  // par le centre du phare. Un seul test de profondeur le ferait clignoter
  // à chaque franchissement d'un demi-pixel. Intégrer la partie dégagée
  // de la lentille, y compris derrière une voiture ou un passant.
  function coverage({x,y,depth},radius){
    const u=(x-left)*sample-.5,v=(y-top)*sample-.5;
    const r=max(1.5,radius*sample),inv=1/(r*r);
    const x0=ceil(u-r),x1=floor(u+r),y0=ceil(v-r),y1=floor(v+r);
    if(x1<0||x0>=width||y1<0||y0>=height)return 0;
    let open=0,total=0;
    for(let j=y0;j<=y1;j++){
      const line=1-(j-v)*(j-v)*inv;
      for(let i=x0;i<=x1;i++){
        const weight=line-(i-u)*(i-u)*inv;
        if(weight<=0)continue;
        total+=weight;
        if(i>=0&&i<width&&j>=0&&j<height&&z[j*width+i]>depth-.12)open+=weight;
      }
    }
    return open/total;
  }
  function print(){
    g.putImageData(picture,0,0);
  }
  return {develop,clear,save,draw,print,coverage,paper};
}
