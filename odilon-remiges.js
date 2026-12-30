// Flexion des rémiges primaires. Les couvertures suivent le même
// rachis. Le bord d'attaque garde son épaisseur quand la plume vrille.
import {Quaternion} from './vendor/three.module.min.js';
import {V} from './odilon-feathers.js';
import {clamp,mix,smooth} from './odilon-stage.js';

const up=V(0,1,0);
const tailAxis=V(-.28,.96,0);
const fans=new WeakMap();
export function fanTail(mesh,spread,bank){
  const {geometry}=mesh,{position,normal}=geometry.attributes;
  let rest=fans.get(geometry);
  if(!rest){
    rest={p:position.array.slice(),n:normal.array.slice()};
    fans.set(geometry,rest);
  }
  const open=clamp(spread),turn=bank*open;
  if(open===rest.open&&turn===rest.turn)return;
  rest.open=open;
  rest.turn=turn;
  // Le rachis tourne autour du calamus. Les externes s'écartent
  // d'abord, surtout du côté chargé dans le virage.
  const q=new Quaternion(),v=V();
  for(const {first,last,root,side,u} of geometry.userData.rectrices){
    const yaw=u*(.62*open+.12*open*(1-open)*(u-.5)+.1*side*turn);
    q.setFromAxisAngle(tailAxis,side*yaw);
    for(let i=3*first;i<3*last;i+=3){
      v.fromArray(rest.p,i).sub(root).applyQuaternion(q).add(root).toArray(position.array,i);
      v.fromArray(rest.n,i).applyQuaternion(q).toArray(normal.array,i);
    }
  }
  position.needsUpdate=normal.needsUpdate=true;
}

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

// Raccord continu au changement de repère entre le dépliage de
// l'aile sur le dos et le premier appui des primaires dans l'air.
export function openingSplay(u,t){
  return (.191-.36*u)*(1-smooth(.26,.64,u))*smooth(-.056,.016,t)*(1-smooth(.039,.101,t));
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
    const load=mix(pressure,earlier,outer*(1-.89*u))+side*trim*.58;
    const finger=1-smooth(.095,.41,u);
    const curl=(.18+.98*outer)*load+.12*outer*(1+glide)+
      finger*((motion.recoil??0)*.62+.088*glide);
    const pull=motion.gatherTips??fold;
    const twist=side*outer*(.55*pull+.17*load+.14*glide);
    const fan=(.107-.23*u)*outer*(1+.19*load)-.31*pull*(1-smooth(0,.69,u));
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
export function bend(hand,side,load,motion,launch){
  const {geometry}=hand,{position,normal}=geometry.attributes;
  const shape=vanes.get(geometry)??restShape(geometry);
  const opening=launch!=null&&launch>=.039&&launch<.101;
  if(!motion&&!opening&&load===shape.load)return;
  shape.load=motion||opening?null:load;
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
  if(opening){
    const q=new Quaternion(),v=V();
    for(const {first,last,base,u} of shape.rows){
      q.setFromAxisAngle(up,side*openingSplay(u,launch));
      for(let j=first;j<last;j++){
        v.fromBufferAttribute(position,j).sub(base).applyQuaternion(q).add(base).toArray(position.array,3*j);
        v.fromBufferAttribute(normal,j).applyQuaternion(q).toArray(normal.array,3*j);
      }
    }
  }
  position.needsUpdate=normal.needsUpdate=true;
}
