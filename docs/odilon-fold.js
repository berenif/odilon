// Repli et envol. Le repère de chaque rémige est défini par son rachis
// et la normale du vexille. La rotation porte les deux bords ensemble.
import {Matrix4,Quaternion} from './vendor/three.module.min.js';
import {V} from './odilon-feathers.js';
import {openingSplay} from './odilon-remiges.js';
import {clamp,mix,smooth} from './odilon-stage.js';

const neutral=new Quaternion();
export const carpus=188;
const wristHeight=16;
// Position du carpe dans le repère du bras, du vol (0,0) au repos (1,1).
export function setWrist(position,side,draw=0,elbow=0,advance=0,lift=0){
  return position.set(advance+9*draw-18*elbow,wristHeight+lift-15*draw-7*elbow,
    side*(mix(carpus,37,draw)-28*elbow));
}

function frame(axis,normal){
  const x=axis.clone().normalize(),z=x.clone().cross(normal).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z));
}

// La couverture et la grande rémige se déplacent en paire. Conserver
// les bornes par géométrie car le moteur peut passer au maillage léger.
export function bindPrimary(g,first,side,u,base,end,closed){
  const axis=end.clone().sub(base),local=frame(axis,V(0,1,0)).invert();
  // Le dessin au repos est mesuré depuis l'épaule. Ramener son ancrage
  // une seule fois dans la main pour que le poignet entraîne tout le rang.
  const close=closed.base.clone().sub(setWrist(V(),side,1,1));
  // Les pointes pendent dans les deux sens de passage du poignet.
  const trailing=V(-79-61*u,-158+68*u,side*(128-112*u));
  const tucked=closed.end.clone().sub(closed.base);
  const swing=frame(trailing,V(-.06,.53,side)).multiply(local);
  const sweepBack=frame(V(-149-32*u,trailing.y,side*(168-85*u)),V(.12,.23,side)).multiply(local);
  const stack=frame(tucked,V(.19,.02,side)).multiply(local);
  const length=axis.length();
  (g.shafts??=[]).push({first,last:g.type.length,u,base,length,axis:axis.normalize(),swing,stack,sweepBack,
    close,ratio:tucked.length()/length});
}

// Bases immuables pour les sous-images et la lecture à rebours. Revenir
// au repos avant de rendre un battement normal ou un étirement.
const originals=new WeakMap();
function skin(mesh){
  const geometry=mesh.geometry,{position,normal}=geometry.attributes;
  let state=originals.get(geometry);
  if(!state){
    state={p:position.array.slice(),n:normal.array.slice(),position,normal};
    originals.set(geometry,state);
  }
  state.dirty=true;
  position.needsUpdate=normal.needsUpdate=true;
  return state;
}
export function releaseFold({hand,armSkin}){
  for(const mesh of [hand,armSkin]){
    const data=originals.get(mesh.geometry);
    if(!data?.dirty)continue;
    const {position,normal,p,n}=data;
    position.array.set(p);
    normal.array.set(n);
    position.needsUpdate=normal.needsUpdate=true;
    data.dirty=false;
  }
}

function gatherSecondaries(mesh,side,wrist,draw,wrap){
  const {p,n,position,normal}=skin(mesh);
  const span=Math.abs(wrist.z);
  const tilt=wrap*1.29,c=Math.cos(tilt),s=Math.sin(tilt);
  for(let i=0,j=0;i<p.length;i+=3,j++){
    const a=side*p[i+2]/carpus,f=clamp(a),elbow=Math.sin(Math.PI*f)*draw;
    // Le coude rentre vers la queue et le carpe revient vers le cou.
    // Le bord de fuite roule sur le flanc, sous les scapulaires.
    const x=p[i],y=p[i+1],trailing=clamp(-x/183);
    const back=x*(1-.35*wrap)+f*wrist.x-47*elbow;
    const height=y+(wrist.y-wristHeight)*f-29*elbow;
    const nest=wrap*wrap;
    position.setXYZ(j,back,
      mix(height+wrap*(.37*x-10),.47*back-10+.25*y,nest),
      side*(a*span+elbow*16+wrap*(.26*y-8*trailing)-nest*(11*elbow+13*trailing)));
    normal.setXYZ(j,n[i],c*n[i+1]-side*s*n[i+2],c*n[i+2]+side*s*n[i+1]);
  }
}

export function drawElbow({wrist,armSkin},side,fold){
  if(fold<=0)return;
  const w=wrist.position;
  w.set(12*fold,wristHeight+18*fold,side*(carpus-64*fold));
  gatherSecondaries(armSkin,side,w,.83*fold,.17*fold);
}

function gatherPrimaries(mesh,side,t,draw,wrap,opening=false){
  const {p,n,position,normal}=skin(mesh);
  const q=new Quaternion(),v=V(),root=V(),bend=V(),axis=V();
  // Les pointes restent pendantes pendant la reprise de poids, puis
  // décrivent un arc au-dessus des rectrices avant de se superposer.
  const fan=opening?0:smooth(.241,.359,t)*(1-smooth(.37,.465,t));
  const roll=new Quaternion(),pivot=V(0,0,1);
  const up=V(0,1,0);
  let last=0;
  const knuckle=new Quaternion(),cap=V();
  const sheath=opening?1-smooth(-.11,-.009,t):smooth(.103,.335,t);
  for(const row of mesh.geometry.userData.shafts){
    const {first,u,base,close}=row;
    last=row.last;
    // Les plumes intérieures se rangent d'abord. Le doigt externe
    // continue sa course vers le bas puis balaie l'arrière du flanc.
    // À l'envol les doigts s'écartent en dernier, alors que le carpe
    // monte déjà. Au poser la main passe plus bas et devant le flanc.
    const sweep=opening?1-smooth(-.057-.021*u,.039-.012*u,t):
      smooth(.008+.032*(1-u),.208+.026*(1-u),t);
    const stack=opening?1-smooth(-.118-.019*u,-.019-.013*u,t):
      smooth(.165+.068*(1-u),.392+.066*(1-u),t);
    q.identity().slerp(opening?row.sweepBack:row.swing,sweep).slerp(row.stack,stack);
    if(opening)q.premultiply(roll.setFromAxisAngle(up,side*openingSplay(u,t)));
    if(fan)q.premultiply(roll.setFromAxisAngle(pivot,-fan*(.263-.208*u)));
    if(opening)bend.set(13-84*u,14-23*u,side*(-2-5*u));
    else bend.set(-8-61*u,-9*u,side*(-16+10*u));
    root.copy(base).lerp(bend,sweep).lerp(close,stack);
    if(row===mesh.geometry.userData.shafts[3]){
      knuckle.copy(q);
      cap.copy(root).sub(bend.copy(base).applyQuaternion(q));
    }
    const scale=1+(row.ratio-1)*stack;
    const compression=1-.45*stack;
    axis.copy(row.axis).applyQuaternion(q);
    const bendY=(15*draw-8*wrap)*(1-stack);
    for(let j=first;j<last;j++){
      const i=3*j;
      v.fromArray(p,i).sub(base).applyQuaternion(q);
      const along=v.dot(axis);
      v.multiplyScalar(compression).addScaledVector(axis,along*(scale-compression)).add(root);
      v.y+=bendY*(along/250)**2;
      position.setXYZ(j,v.x,v.y,v.z);
      v.fromArray(n,i).applyQuaternion(q);
      normal.setXYZ(j,v.x,v.y,v.z);
    }
  }
  // La peau du poignet accompagne la base des longues rémiges.
  for(let j=last;j<position.count;j++){
    const i=3*j;
    v.fromArray(p,i).applyQuaternion(knuckle).add(cap);
    // La peau entre le carpe et le doigt se replie dans le creux
    // de l'aile, à l'intérieur des couvertures au repos.
    const x=-68-.75*side*p[i+2]+.32*p[i];
    v.lerp(root.set(x,.49*x-9+p[i+1]*.46,side*(3+.12*p[i])),sheath);
    position.setXYZ(j,v.x,v.y,v.z);
    v.fromArray(n,i).applyQuaternion(knuckle);
    normal.setXYZ(j,v.x,v.y,v.z);
  }
}

export function foldWing(rig,side,t){
  const {arm,armSkin,wrist,hand}=rig;
  const draw=smooth(0,.325,t),wrap=smooth(.063,.397,t);
  const high=smooth(0,.104,t)*(1-smooth(.118,.318,t));
  const elbow=smooth(.16,.388,t),finish=smooth(.35,.47,t);
  // D'abord le carpe monte au-dessus de l'épaule. Ensuite il revient
  // en avant, la main pend encore, puis se plaque sous les couvertures.
  arm.quaternion.slerp(neutral,draw);
  wrist.quaternion.slerp(neutral,wrap);
  const w=setWrist(wrist.position,side,draw,elbow,26*high,45*high+2*(finish-elbow));
  gatherSecondaries(armSkin,side,w,draw,wrap);
  gatherPrimaries(hand,side,t,draw,wrap);
}

// L'épaule écarte le coude du flanc. Le pli du poignet passe au-dessus
// du dos avec les pointes encore groupées dans le sillage de la queue.
export function unfoldWing({arm,armSkin,wrist,hand},side,t){
  const draw=1-smooth(-.114,.012,t),wrap=1-smooth(-.131,-.014,t);
  const elbow=1-smooth(-.155,-.069,t),high=smooth(-.14,-.043,t)*(1-smooth(-.043,.03,t));
  arm.quaternion.slerp(neutral,1-smooth(-.149,-.009,t));
  wrist.quaternion.slerp(neutral,1-smooth(-.083,.022,t));
  const w=setWrist(wrist.position,side,draw,elbow,33*high,43*high);
  gatherSecondaries(armSkin,side,w,draw,wrap);
  gatherPrimaries(hand,side,t,draw,wrap,true);
}
