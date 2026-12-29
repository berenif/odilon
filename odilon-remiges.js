// Flexion des rémiges primaires. Les couvertures suivent le même
// rachis. Le bord d'attaque garde son épaisseur quand la plume vrille.
import {Quaternion} from './vendor/three.module.min.js';
import {V} from './odilon-feathers.js';
import {clamp,mix,smooth} from './odilon-stage.js';

const up=V(0,1,0);
const vanes=new WeakMap();
function restShape(geometry){
  const {position,normal}=geometry.attributes;
  const p=position.array.slice(),n=normal.array.slice();
  const along=new Float32Array(position.count),point=V();
  const rows=geometry.userData.shafts.map(row=>{
    const {base,axis,first,last}=row;
    const across=axis.clone().cross(up).normalize();
    const rise=across.clone().cross(axis);
    for(let i=first;i<last;i++)along[i]=point.fromArray(p,3*i).sub(base).dot(axis);
    return {...row,across,rise};
  });
  const shape={p,n,along,rows};
  vanes.set(geometry,shape);
  return shape;
}

function loadFeathers(hand,shape,side,motion){
  const {geometry}=hand;
  const {rows,p,n,along}=shape,{position,normal}=geometry.attributes;
  const {fold,cruise,pressure,earlier,trim,glide}=motion;
  const point=V(),rest=V(),rotation=new Quaternion(),bend=new Quaternion(),splay=new Quaternion();
  const forearm=hand.parent.quaternion.clone().invert(),overlap=new Quaternion();
  for(const {first,last,base,axis,across,rise,u,length} of rows){
    // Les doigts externes se séparent en hauteur et gardent un léger
    // retard sur les plumes plus courtes attachées près du carpe.
    const outer=1-smooth(.02,.63,u);
    const load=mix(pressure,earlier,.87*outer)+side*trim*.58;
    const curl=(.18+.98*outer)*load+.12*outer*(1+glide);
    const twist=side*outer*(.42*fold+.17*load+.14*glide);
    const fan=(.107-.23*u)*outer*(1-2.65*fold+.19*load);
    splay.setFromAxisAngle(up,side*fan);
    // Les rémiges intérieures recouvrent le dernier rang de secondaires.
    // Répartir la torsion sur l'éventail pour garder le bord de fuite joint.
    overlap.identity().slerp(forearm,.86*smooth(.42,1,u)*(1-smooth(.09,.89,motion.hinge)));
    for(let j=first;j<last;j++){
      const i=3*j,r=along[j],t=clamp(r/length),angle=curl*t*t,aa=angle*angle;
      // Intégrer la tangente d'angle croissant θ(t) = θmax t².
      // Le rachis se courbe sans allonger la pointe. Les deux bords
      // tournent autour de ce même axe ainsi que leurs normales.
      const dx=r*(1-aa*(.1-aa*(1/216-aa/9360)));
      const dy=r*angle*(1/3-aa*(1/42-aa*(1/1320-aa/75600)));
      rotation.setFromAxisAngle(axis,twist*t*t);
      rotation.premultiply(bend.setFromAxisAngle(across,angle));
      point.fromArray(p,i).sub(base).addScaledVector(axis,-r).applyQuaternion(rotation)
        .addScaledVector(axis,dx).addScaledVector(rise,dy).applyQuaternion(splay).add(base)
        .applyQuaternion(overlap);
      if(cruise<1)point.lerp(rest.fromArray(position.array,i),1-cruise);
      point.toArray(position.array,i);
      point.fromArray(n,i).applyQuaternion(rotation).applyQuaternion(splay).applyQuaternion(overlap);
      if(cruise<1)point.lerp(rest.fromArray(normal.array,i),1-cruise).normalize();
      point.toArray(normal.array,i);
    }
  }
}

// Le décollage, l'étirement et la prise d'appui ont leur propre
// déformation. Toujours repartir des mêmes sommets, même après un
// changement de définition ou un échantillonnage dans le désordre.
export function bend(hand,side,load,motion){
  const {geometry}=hand,{position,normal}=geometry.attributes;
  const shape=vanes.get(geometry)??restShape(geometry);
  if(!motion&&load===shape.load)return;
  shape.load=motion?null:load;
  const {p,n}=shape;
  position.array.set(p);
  normal.array.set(n);
  if(load&&motion?.cruise!==1){
    for(let i=0;i<p.length;i+=3){
      const z=Math.max(0,side*p[i+2])/256,tip=z*z*load;
      position.array[i+1]+=tip*(1-p[i]*.002);
      normal.array[i]+=.002*tip*n[i+1];
      normal.array[i+2]-=side*load*z*(1-p[i]*.002)*n[i+1]/128;
    }
  }
  if(motion)loadFeathers(hand,shape,side,motion);
  position.needsUpdate=normal.needsUpdate=true;
}
