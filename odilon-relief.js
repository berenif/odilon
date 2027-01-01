// Tampon de profondeur limité à la rue. Toutes les poses, y compris dans le
// navigateur sans WebGL, passent par le même test contre le relief de Cycles.
import {axes} from './odilon-optique.js';
import {rouler} from './odilon-volumes.js';
import {project,section,sections,sensor,streetBox} from './odilon-voie.js';

const paris={...axes(),...sensor,focal:axes().focus*sensor.height,box:streetBox,project};
const {x:left,y:top,w,h}=streetBox;
const {min,max,ceil,floor}=Math;
export const indexOf=(x,y)=>x<left||x>=left+w||y<top||y>=top+h?-1:(floor(y)-top)*w+floor(x)-left;

// Une case de profondeur peut couvrir plusieurs potelets. Retrouver
// leur distance sur l'axe optique avec l'implantation de quartier.py.
// Conserver la silhouette en fer de Cycles, sans toucher aux garde-corps
// qui se projettent au même endroit à une autre distance.
function bollards(){
  const depths=new Map(),spacing=4.737;
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1][0],b=sections[i][0];
    if(a>=355&&a<385||a===455||a>=551&&a<566)continue;
    for(let n=1;n<floor((b-a)/spacing);n++){
      const v=a+n*spacing,{east,west,z}=section(v);
      for(const u of [east+.317,west-.317]){
        const base=project(u,v,z+.133),tip=project(u,v,z+.133+.891);
        const r=.068*base.k;
        // Le canal de Cycles code la longueur du rayon, pas sa projection.
        const distance=Math.hypot(base.depth,(base.x-sensor.width/2)/base.k,(base.y-sensor.height/2)/base.k);
        const code=Math.round(5.45*Math.sqrt(distance));
        for(let y=floor(tip.y);y<=floor(base.y);y++)for(let x=floor(tip.x-r);x<=floor(base.x+r);x++){
          const j=indexOf(x,y);
          if(j>=0&&!depths.has(j*256+code))depths.set(j*256+code,base.depth);
        }
      }
    }
  }
  return depths;
}
let posts;

// Les couleurs sont écrites en RGBA dans le tampon ImageData.
const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
export const rgba=(r,g,b,a=255)=>little?r|(g<<8)|(b<<16)|(a<<24):a|(b<<8)|(g<<16)|(r<<24);

export function relief(sample=2,camera=paris){
  const {right,down,forward,focal,project,box:{x:left,y:top,w,h}}=camera;
  const sensor=camera;
  const ortho=camera.pixelsPerMeter;
  const width=w*sample,height=h*sample;
  const paper=typeof document==='undefined'?new OffscreenCanvas(width,height):document.createElement('canvas');
  paper.width=width;paper.height=height;
  const g=paper.getContext('2d',{willReadFrequently:true});
  const picture=g.createImageData(width,height);
  const colour=new Uint32Array(picture.data.buffer);
  const parked=new Uint32Array(width*height);
  const fixed=new Float32Array(width*height),z=new Float32Array(width*height);
  const scene={width,height,z,colour};
  let loupe;
  let coordinates=new Float32Array(4096),roues=new Float32Array(4096);
  const eclairage={normals:new Float32Array(0),vertexNormals:new Float32Array(0)};
  function develop(map){
    const exact=map instanceof Float32Array;
    const iron=!exact&&camera===paris&&(posts??=bollards());
    for(let i=0;i<w*h;i++){
      const d=exact?map[i]:map[4*i];
      // La portée est codée par pas en racine carrée. La limite supérieure
      // de la cellule évite que la chaussée ne coupe les semelles.
      let far=exact?d:d?((d+.5)/5.45)**2+.36:0;
      if(iron&&map[4*i+1]===19)far=iron.get(i*256+d)??far;
      const j=sample*((i/w|0)*width+i%w);
      if(sample===2)z[j]=z[j+1]=z[j+width]=z[j+width+1]=far;
      else for(let k=j;k<j+width*sample;k+=width)z.fill(far,k,k+sample);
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

  // Les vitres teintent le siège et les occupants situés derrière elles.
  // Le tampon temporaire est propre à une seule voiture, même en file.
  function vitrage(dessous,dessus,part){
    const k=Math.round(part*256);
    const rb=((dessous&0xff00ff)*k+(dessus&0xff00ff)*(256-k))>>>8;
    const ga=(((dessous>>>8)&0xff00ff)*k+((dessus>>>8)&0xff00ff)*(256-k));
    return (rb&0xff00ff)|(ga&0xff00ff00);
  }
  function triangle(i,j,k,shade,mat,normals,n,surface,cible,local,transmission){
    const {width,height,z,colour}=cible;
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
        if(surface){
          const a=1-b-c;
          const nx=a*surface[i]+b*surface[j]+c*surface[k];
          const ny=a*surface[i+1]+b*surface[j+1]+c*surface[k+1];
          const nz=a*surface[i+2]+b*surface[j+2]+c*surface[k+2];
          const l=nx*nx+ny*ny+nz*nz;
          if(l>.12&&Math.abs(nx*normals[n]+ny*normals[n+1]+nz*normals[n+2])>.25){
            const r=1/Math.sqrt(l);
            const light=local?shade(mat,nx*r,ny*r,nz*r,
              a*local[i]+b*local[j]+c*local[k],
              a*local[i+1]+b*local[j+1]+c*local[k+1],
              a*local[i+2]+b*local[j+2]+c*local[k+2]):
              shade(mat,nx*r,ny*r,nz*r);
            colour[pos]=transmission&&z[pos]<Infinity?vitrage(colour[pos],light,transmission):light;
            z[pos]=d;
            continue;
          }
        }
        pixel??=shade(mat,normals[n],normals[n+1],normals[n+2]);
        colour[pos]=transmission&&z[pos]<Infinity?vitrage(colour[pos],pixel,transmission):pixel;
        z[pos]=d;
      }
    }
  }

  // En mode Performance, ne calculer la lumière que pour la dernière
  // face visible de chaque échantillon. Garder les poids en double pour
  // retrouver exactement la même normale après le test de profondeur.
  let pending;
  function visibleFaces(faces,shade,normals,surface,local){
    const {ids,indices,beta,gamma}=pending??={
      ids:new Uint32Array(z.length),indices:new Uint32Array(z.length),
      beta:new Float64Array(z.length),gamma:new Float64Array(z.length)
    };
    const p=coordinates;
    let count=0;
    for(let f=0;f<faces.length;f+=4){
      const i=3*faces[f],j=3*faces[f+1],k=3*faces[f+2];
      const ax=p[i],bx=p[j],cx=p[k];
      const x0=max(0,ceil(min(ax,bx,cx))),x1=min(width-1,floor(max(ax,bx,cx)));
      if(x1<x0)continue;
      const ay=p[i+1],by=p[j+1],cy=p[k+1];
      const y0=max(0,ceil(min(ay,by,cy))),y1=min(height-1,floor(max(ay,by,cy)));
      if(y1<y0)continue;
      const u=bx-ax,v=by-ay,m=cx-ax,q=cy-ay;
      const det=u*q-v*m;
      if(det>-.0001&&det<.0001)continue;
      const dx=q/det,dy=-m/det,ex=-v/det,ey=u/det;
      const db=p[j+2]-p[i+2],dc=p[k+2]-p[i+2],az=p[i+2];
      for(let y=y0;y<=y1;y++){
        let b=(x0-ax)*dx+(y-ay)*dy,c=(x0-ax)*ex+(y-ay)*ey;
        for(let pos=y*width+x0,end=y*width+x1;pos<=end;pos++,b+=dx,c+=ex){
          if(b<0){if(dx<=0)break;continue}
          if(c<0){if(ex<=0)break;continue}
          if(b+c>1){if(dx+ex>0)break;continue}
          const d=az+b*db+c*dc;
          if(d>z[pos])continue;
          if(!ids[pos])indices[count++]=pos;
          ids[pos]=f+1;
          beta[pos]=b;gamma[pos]=c;
          z[pos]=d;
        }
      }
    }
    // Les faces planes ont une couleur constante, même si plusieurs
    // échantillons adjacents leur appartiennent.
    let last=-1,pixel;
    for(let index=0;index<count;index++){
      const pos=indices[index],f=ids[pos]-1,n=f*3/4;
      ids[pos]=0;
      const i=3*faces[f],j=3*faces[f+1],k=3*faces[f+2],mat=faces[f+3];
      const b=beta[pos],c=gamma[pos];
      if(surface){
        const a=1-b-c;
        const nx=a*surface[i]+b*surface[j]+c*surface[k];
        const ny=a*surface[i+1]+b*surface[j+1]+c*surface[k+1];
        const nz=a*surface[i+2]+b*surface[j+2]+c*surface[k+2];
        const l=nx*nx+ny*ny+nz*nz;
        if(l>.12&&Math.abs(nx*normals[n]+ny*normals[n+1]+nz*normals[n+2])>.25){
          const r=1/Math.sqrt(l);
          colour[pos]=local?shade(mat,nx*r,ny*r,nz*r,
            a*local[i]+b*local[j]+c*local[k],
            a*local[i+1]+b*local[j+1]+c*local[k+1],
            a*local[i+2]+b*local[j+2]+c*local[k+2]):
            shade(mat,nx*r,ny*r,nz*r);
          continue;
        }
      }
      if(last!==f){
        last=f;
        pixel=shade(mat,normals[n],normals[n+1],normals[n+2]);
      }
      colour[pos]=pixel;
    }
  }

  // Les yeux et les doigts tiennent parfois dans un seul pixel du carnet.
  // Échantillonner quatre fois sur le seul rectangle de la silhouette, en
  // conservant les occultations du décor. La fenêtre garde son coût usuel.
  function agrandir(v,x0,y0,x1,y1){
    const w=2*(x1-x0),h=2*(y1-y0);
    if(!loupe||loupe.z.length<w*h){
      const taille=Math.ceil(w*h/8192)*8192;
      const couleur=new Uint32Array(taille);
      loupe={z:new Float32Array(taille),colour:couleur,rgba:new Uint8Array(couleur.buffer)};
    }
    loupe.width=w;loupe.height=h;
    for(let i=0;i<v.length;i+=3){
      coordinates[i]=(coordinates[i]-x0)*2+.5;
      coordinates[i+1]=(coordinates[i+1]-y0)*2+.5;
    }
    loupe.z.fill(Infinity,0,w*h);
    return loupe;
  }

  // Le Quartier embarque l'occlusion ambiante dans ses modèles. Pour
  // une pose assemblée à la volée, estimer le ciel masqué par les plis,
  // le menton et les bras dans la profondeur de cette seule silhouette.
  function masque(ecart){
    return ecart>.009&&ecart<.24?min(1,(ecart-.009)*26,(.24-ecart)*7):0;
  }
  function reduire(x0,y0,x1,y1,echelle){
    const {width:ligne,z:profondeur,rgba:source}=loupe,dest=picture.data;
    const rayon=Math.round(echelle*.044),haut=rayon*ligne;
    for(let y=y0;y<y1;y++){
      let p=(y-y0)*2*ligne;
      for(let pos=y*width+x0,end=y*width+x1;pos<end;pos++,p+=2){
        const d=z[pos],q=p+ligne;
        const pres=min(profondeur[p],profondeur[p+1],profondeur[q],profondeur[q+1]);
        if(pres>d||pres===Infinity)continue;
        // Intégrer l'alpha avant la couleur aux contours de la silhouette.
        let r=0,g=0,b=0,a=0,couvert=0;
        for(let i=0;i<4;i++){
          const j=(i<2?p:q)+(i&1);
          const devant=profondeur[j]<=d;
          if(devant)couvert++;
          const v=devant?source:dest,k=4*(devant?j:pos),opacite=v[k+3];
          a+=opacite;r+=v[k]*opacite;g+=v[k+1]*opacite;b+=v[k+2]*opacite;
        }
        if(!a)continue;
        let gain=1;
        if(rayon&&couvert===4&&p>=haut*2){
          const x=p%ligne;
          const gauche=x>=rayon?masque(pres-profondeur[p-rayon])+masque(pres-profondeur[p-haut-rayon]):0;
          const droite=x+rayon<ligne?masque(pres-profondeur[p+rayon])+masque(pres-profondeur[p-haut+rayon]):0;
          const dessus=masque(pres-profondeur[p-haut])+masque(pres-profondeur[p-2*haut]);
          gain-=.047*(gauche+droite)+.073*dessus;
        }
        const k=4*pos;
        dest[k]=gain*r/a;dest[k+1]=gain*g/a;dest[k+2]=gain*b/a;dest[k+3]=a*.25;
        if(couvert>=2)z[pos]=pres;
      }
    }
  }

  // Sonder quelques sommets avant de mesurer toute la silhouette.
  // Une ouverture suffit pour conserver le tracé normal. Seul le test
  // exhaustif du rectangle peut éliminer un modèle.
  function hidden(length){
    const p=coordinates;
    for(let i=0;i<length;i+=3*128){
      const x=Math.round(p[i]),y=Math.round(p[i+1]);
      if(x>=0&&x<width&&y>=0&&y<height&&z[y*width+x]>=p[i+2]-.01)return false;
    }
    let x0=width,y0=height,x1=-1,y1=-1,nearest=Infinity;
    for(let i=0;i<length;i+=3){
      x0=min(x0,p[i]);y0=min(y0,p[i+1]);
      x1=max(x1,p[i]);y1=max(y1,p[i+1]);
      nearest=min(nearest,p[i+2]);
    }
    // Le décor, les voitures garées et les passants déjà dessinés
    // partagent le même tampon. Préserver les égalités de profondeur.
    x0=max(0,ceil(x0));x1=min(width-1,floor(x1));
    y0=max(0,ceil(y0));y1=min(height-1,floor(y1));
    return covered(x0,y0,x1+1,y1+1,nearest);
  }
  function covered(x0,y0,x1,y1,nearest){
    for(let y=y0;y<y1;y++){
      for(let i=y*width+x0,end=y*width+x1;i<end;i++){
        if(z[i]>=nearest-.0001)return false;
      }
    }
    return true;
  }

  function draw(mesh,actor,scale,shade,cull=false,glance=0){
    const {vertices,faces}=mesh;
    if(vertices.length>coordinates.length)coordinates=new Float32Array(vertices.length);
    if(mesh.rotations&&vertices.length>roues.length)roues=new Float32Array(vertices.length);
    // Le cycliste vérifie le côté de la chaussée indépendamment du
    // pédalier, y compris quand il est en roue libre.
    const distance=actor.distance??0;
    const regard=mesh.casque ? actor.headTurn??.98*Math.max(0,Math.sin(.21*distance+actor.id)-.61)*
      Math.cos(.105*distance+.5*actor.id-.78) : glance;
    // Les jantes planes conservent leur normale pendant le roulement,
    // mais toute la roue avant tourne avec le braquage.
    const mobile=mesh.rotations&&(mesh.carrosserie?actor.curvature||glance:distance||regard);
    if(mobile)for(const cle of ['normals','vertexNormals']){
      if(mesh[cle].length>eclairage[cle].length)eclairage[cle]=new Float32Array(mesh[cle].length);
    }
    const v=rouler(mesh,distance,roues,regard,mobile?eclairage:null,actor);
    const {normals,vertexNormals}=mobile?eclairage:mesh;
    const out=coordinates;
    const {u,angle}=actor;
    const center=project(u,actor.v,actor.z),d=center.depth;
    if(!ortho&&(center.y-center.k*2.7>top+h||center.y+center.k*.31<top||
      center.x+center.k*3<left||center.x-center.k*3>left+w))return;
    const a=scale*Math.cos(angle),b=scale*Math.sin(angle);
    const base=ortho?1:d,zoom=ortho??focal;
    const x=(center.x-sensor.width/2)*base,y=(center.y-sensor.height/2)*base;
    const fin=sample>=4&&vertexNormals;
    let x0=width,y0=height,x1=0,y1=0,nearest=Infinity;
    // En projection orthographique, seule l’occultation dépend de la
    // profondeur. En perspective elle détermine aussi la taille apparente.
    for(let i=0;i<v.length;i+=3){
      const U=a*v[i]+b*v[i+1],V=a*v[i+1]-b*v[i],Z=scale*v[i+2];
      const depth=d+forward[0]*U+forward[1]*V+forward[2]*Z;
      const divisor=ortho?1:depth;
      out[i]=((x+zoom*(right[0]*U+right[1]*V+right[2]*Z))/divisor+sensor.width/2-left)*sample-.5;
      out[i+1]=((y+zoom*(down[0]*U+down[1]*V+down[2]*Z))/divisor+sensor.height/2-top)*sample-.5;
      out[i+2]=depth;
      if(fin){
        nearest=min(nearest,out[i+2]);
        x0=min(x0,out[i]);y0=min(y0,out[i+1]);
        x1=max(x1,out[i]);y1=max(y1,out[i+1]);
      }
    }
    if(cull&&!fin){
      if(hidden(v.length))return false;
      visibleFaces(faces,shade,normals,vertexNormals,mesh.carrosserie?v:null);
      return;
    }
    let cible=scene;
    if(fin){
      x0=max(0,floor(x0));y0=max(0,floor(y0));
      x1=min(width,ceil(x1)+1);y1=min(height,ceil(y1)+1);
      // Conserver la marge des sous-pixels avant d'écarter une silhouette
      // entièrement cachée par le décor, même au grossissement maximal.
      if(x0>=x1||y0>=y1||covered(x0,y0,x1,y1,nearest))return;
      cible=agrandir(v,x0,y0,x1,y1);
    }
    const local=mesh.carrosserie||fin&&actor.type==='walk'?v:null;
    for(let i=0,n=0;i<faces.length;i+=4,n+=3)
      triangle(3*faces[i],3*faces[i+1],3*faces[i+2],shade,faces[i+3],normals,n,vertexNormals,cible,
        local,fin&&mesh.glazing?.[faces[i+3]]);
    if(fin)reduire(x0,y0,x1,y1,actor.type==='walk'?2*sample*(ortho??center.k):0);
  }

  // Visibilité du disque lumineux. De profil, le bord du capot passe
  // par le centre du phare. Un seul test de profondeur le ferait clignoter
  // à chaque franchissement d'un demi-pixel. Intégrer la partie dégagée
  // de la lentille, y compris derrière une voiture ou un passant.
  function coverage({x,y,depth},radius){
    const u=(x-left)*sample-.5,v=(y-top)*sample-.5;
    const r=max(.75,radius)*sample,inv=1/(r*r);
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
