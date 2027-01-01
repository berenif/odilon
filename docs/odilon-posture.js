// Le jabot s'appuie sur le bréchet tandis que la nuque suit l'occiput.
// Repartir des mêmes sommets à chaque pose, même pour les sous-images.
import {V,raiseBarbs,randomSource,chest,DOWN,FRINGE} from './odilon-feathers.js';
import {clamp,smooth} from './odilon-stage.js';

const skins=new WeakMap();
function prepare(mesh,lift,wave,wet,breeze){
  const {geometry}=mesh,{position,normal}=geometry.attributes;
  let skin=skins.get(geometry);
  if(!skin){
    skin={points:position.array.slice(),normals:normal.array.slice()};
    skins.set(geometry,skin);
  }
  position.array.set(skin.points);
  normal.array.set(skin.normals);
  // Les barbes mouillées sont d'abord couchées sur la forme au repos.
  raiseBarbs(mesh,lift,wave,wet,true,breeze);
  position.needsUpdate=normal.needsUpdate=true;
  return {p:position.array,n:normal.array};
}

// Les rangs courts du plastron s'écartent de la ligne médiane du
// menton puis recouvrent la base du cou. Ils suivent tous la même peau.
export function bib(g,shape,origin){
  const rng=randomSource(68341);
  const at=(t,a)=>shape(t,Math.cos(a),Math.sin(a));
  for(let row=0;row<4;row++){
    const count=21+4*row;
    for(let i=0;i<count;i++){
      const start=.212+.102*row+.079*rng(),length=.16+.126*rng();
      const angle=((i+rng())/count-.5)*3.49;
      const drift=.15*angle+.19*(rng()-.5);
      const width=.054+.048*rng(),gain=.61+.23*rng();
      const steps=g.compact?3:6;
      if(g.compact&&i%2)continue;
      for(let j=0;j<=steps;j++){
        const u=j/steps,l=1-(1-u)**1.39;
        const taper=.14+.9*Math.sin(Math.PI*l)**.49;
        for(const k of [-1,0,1]){
          const a=angle+drift*l+k*taper*width*(g.compact?1.54:1);
          const t=start+length*(l-.072*k*k*l**3);
          const {x,y,z,p}=at(t,a);
          const tangent=at(t+.002,a).p.sub(p).normalize();
          const side=at(t,a+.005).p.sub(p).normalize();
          const n=side.clone().cross(tangent).normalize();
          const h=-1.85+3.99*l+1.17*Math.sin(l*Math.PI)-.77*k*k;
          p.sub(origin).addScaledVector(n,h);
          n.addScaledVector(side,k*.13).addScaledVector(tangent,.1-.22*l).normalize();
          const id=g.vertex(p,null,j===steps?FRINGE:DOWN,gain*(1-.15*k*k-.085*l),
            chest(517-1.11*z,344+(y-175)*1.12-.14*(x-1210)),n,0,.12+.59*t);
          g.barb(id,n,l*l*(3.74-.8*k*k),1-2*t,side.clone().multiplyScalar(-1.26*k*l).addScaledVector(n,-2*l*l));
          if(j&&k>-1)g.quad(id-4,id-1,id,id-3,true);
        }
      }
    }
  }
}

// Le bas du bréchet avance et descend légèrement à l'inspiration.
// Les scapulaires, le bassin et les points d'appui restent en place.
export function chestPose(mesh,lift,wave,wet,breath,flank=breath,breeze){
  const {p,n}=prepare(mesh,lift,wave,wet,breeze);
  if(!breath&&!flank)return;
  for(let i=0;i<p.length;i+=3){
    if(p[i]<-86||p[i+1]>87)continue;
    const front=smooth(-40,84,p[i]),low=1-smooth(6,87,p[i+1]);
    const keel=breath*front*low;
    const belly=flank*smooth(-86,4,p[i])*(1-front)*low;
    p[i]+=3.14*keel+.77*belly;
    p[i+1]-=2.26*keel+3.1*belly;
    p[i+2]*=1+.024*keel+.041*belly;
    n[i+1]+=.031*keel*n[i]+.024*belly*n[i+2]*Math.sign(p[i+2]);
  }
}

// Les couvertures pincées se soulèvent ensemble sur quelques millimètres.
// Limiter l'effet aux extrémités voisines du bec, avec un peu de retard
// au relâchement. Les ancrages restent enfouis dans l'épaule.
const patches=new WeakMap();
export function combCoverts(mesh,side,pressure,patch,draw){
  const {geometry}=mesh,{position,normal}=geometry.attributes;
  const {first,last,step}=geometry.userData.coverts;
  let rest=patches.get(geometry);
  if(!rest){
    if(!pressure)return;
    rest={p:position.array.slice(3*first,3*last),n:normal.array.slice(3*first,3*last)};
    patches.set(geometry,rest);
  }
  if(!pressure&&!rest.active)return;
  rest.active=!!pressure;
  const stroke=pressure*(.36+.64*Math.sin(Math.PI*draw));
  const shaft=4-Math.round(3*patch);
  for(let j=first;j<last;j++){
    const index=j-first,row=Math.floor(index/step);
    const u=Math.floor((index%step)/6)/(step/6-1);
    const range=Math.abs(row-shaft)+Math.abs(u-.27-.6*draw)*3.1;
    const force=stroke*smooth(0,.39,u)*(1-smooth(.22,2.52,range));
    const i=3*index;
    position.setXYZ(j,rest.p[i]-3.2*force,rest.p[i+1]+6.8*force,rest.p[i+2]+side*7.9*force);
    normal.setXYZ(j,rest.n[i]-.24*force,rest.n[i+1]+.17*force,rest.n[i+2]);
  }
  position.needsUpdate=normal.needsUpdate=true;
}

// Au retournement, les mèches de la nuque glissent sur la gorge au
// lieu de former une pointe rigide dans le prolongement du crâne.
export function nape(mesh,lift,wave,wet,fold,breeze){
  const {p,n}=prepare(mesh,lift,wave,wet,breeze);
  if(!fold)return;
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1];
    if(x>=-21||y>=-1)continue;
    const k=fold*smooth(-21,-55,x)*smooth(-1,-33,y);
    p[i]+=17*k;
    p[i+1]+=5*k;
    n[i+1]-=.43*k;
  }
}

export function neckPose(mesh,anchor,baseAxis,torso,head,a,air,wave,wet){
  const joint=mesh.parent;
  const {p,n}=prepare(mesh,air,wave,wet,a.breeze?.neck);
  const grooming=a.preen??0;
  const delta=head.position.clone().sub(anchor);
  const length=delta.length();
  const stretch=clamp(length/79,.57,1.43);
  joint.position.copy(anchor).addScaledVector(delta,.307);
  joint.quaternion.setFromUnitVectors(baseAxis,delta.normalize());
  // Lorsque l'occiput revient au-dessus du dos, les sections basses
  // restent appuyées sur le torse. Répartir le reste du virage le long
  // du cou au lieu de renverser le jabot avec la tête.
  const folded=smooth(.41,.94,grooming)*smooth(.62,.04,delta.x);
  if(folded)joint.quaternion.slerp(torso.quaternion,.69*folded);
  const inverse=joint.quaternion.clone().invert();
  const shear=delta.applyQuaternion(inverse).sub(baseAxis).multiplyScalar(length);
  joint.scale.set(1,stretch,1);
  // Courbe entre le bas du cou et le dessous du crâne. Normaliser le
  // déport pour que la nuque se tasse lors d'une rotation très serrée.
  const tuck=V(-9,-12,0).applyQuaternion(head.quaternion).applyQuaternion(inverse);
  const topX=tuck.x+6,topZ=tuck.z;
  const bend=2.2+4*grooming+2.7*(1-stretch);
  const depth=1+.024*grooming+clamp(1-stretch)*.14;
  const across=.975+.075*grooming+.05*(a.puff??0)+.017*(a.breath??0)+.082*(a.cold??0)*(1-.66*wet);
  const front=across+.36*a.open+Math.min(.08,a.crest*.2);
  for(let i=0;i<p.length;i+=3){
    const y=p[i+1],u=clamp((y+32)/86);
    const cap=u*u*(3-2*u),arch=4*u*(1-u),lower=1-cap;
    const recess=(.17+.12*folded)*smooth(.37,.84,u)*smooth(0,39,p[i]);
    const sx=1+(front-1)*lower+(depth-1)*arch-recess,sz=1+(across-1)*lower;
    const offset=.78*(u-.37);
    p[i]=p[i]*sx+topX*cap+bend*arch+grooming*lower*6+offset*shear.x;
    p[i+1]+=offset*shear.y/stretch;
    p[i+2]=p[i+2]*sz+topZ*cap+offset*shear.z;
    // La normale suit le cisaillement de la section, pour conserver
    // le reflet des plumes dans le creux d'un cou fléchi.
    const slope=6*u*(1-u)/86;
    n[i]/=sx;n[i+2]/=sz;
    n[i+1]-=n[i]*(topX*slope+(4*bend*(1-2*u)+.78*shear.x)/86)+n[i+2]*(topZ*slope+.78*shear.z/86);
  }
}
