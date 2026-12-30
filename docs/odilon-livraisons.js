// Le fourgon et le livreur appartiennent au même trajet. Conserver une
// clé, pas une référence au personnage dans les instantanés du véhicule.
import {cle,tirage} from './odilon-hasard.js';
import {smooth} from './odilon-stage.js';
import {passageLibre} from './odilon-file.js';
import {pieton} from './odilon-trottoir.js';

function sortir(a,walkers,t){
  const x=a.stopV-1.98;
  const libre=walkers.every(p=>p.done||p.person!==a.delivery.person&&
    (p.side===1&&!p.across||Math.abs(p.x-x)>.95&&(p.kind!=='dog'||Math.abs(p.dogX-x)>.79)));
  if(!libre)return;
  const p=pieton({...a.delivery,receiver:false,id:cle(a.id,914),kind:'shop',courier:true,shipment:a.id,
    start:t,side:-1,dir:-1,x,goalX:a.delivery.door});
  p.v=0;
  p.duration=(p.cargo==='frame'?4.25:2.8)+2*tirage(a.id,915);
  walkers.push(p);
  a.courierId=p.id;
  a.service='outbound';
}

// Un battant libre suffit. La personne reste en retrait de la file qui
// longe la vitrine. Si elle est déjà dehors ou si les deux côtés du seuil
// sont pris, la remise se fait à l'intérieur, sans prolonger l'arrêt.
function accueil(a,p,walkers,t){
  const qui=a.delivery.receiver;
  if(!qui||walkers.some(q=>!q.done&&(q.person===qui.person||q.resident===qui.resident)))return;
  for(const dir of [1,-1]){
    const x=p.x-dir*.98;
    if(walkers.some(q=>!q.done&&q!==p&&q.side===p.side&&(
      Math.abs(q.x-x)<.86||q.kind==='dog'&&Math.abs(q.dogX-x)<.72||
      q.toDoor&&Math.abs(q.exitX-p.x)<1.2&&Math.abs(q.x-p.x)<3)))continue;
    const q=pieton({...qui,id:qui.id??cle(a.id,919),receiver:true,receiving:a.id,kind:'receive',
      fromDoor:true,start:t,originX:p.x,x,dir,side:p.side});
    // Un salut de connaissance si le carnet ne connaît pas de lien plus fort.
    q.ties={...qui.ties,[p.resident]:qui.ties?.[p.resident]||1};
    Object.assign(q,{v:0,state:'wait',rejoin:false,waitingSince:t,end:p.end,posture:q.lean});
    a.receiverId=q.id;
    walkers.push(q);
    return q;
  }
}

function remettre(a,p,walkers,t){
  const q=a.service==='outbound'?accueil(a,p,walkers,t):
    a.receiverId==null?null:walkers.find(q=>q.id===a.receiverId&&!q.done);
  a.service='handoff';
  if(p.cargo&&t>=p.end-.54*p.duration){
    if(q){
      q.cargo=p.cargo;q.receivedAt=t;q.state='receive';
      q.radius=q.width*.5+.048;
    }
    p.cargo=null;
    p.radius=p.width*.5;
    p.deliveredAt=a.deliveredAt=t;
  }
  if(q){
    // Les deux regards se croisent. Seuls les bras du destinataire
    // restent chargés quand il se retourne vers la boutique.
    const retour=q.receivedAt==null?0:smooth(.31,1.04,t-q.receivedAt);
    const angle=Math.PI*.5*retour;
    q.faceX=q.dir*Math.cos(angle);q.faceY=q.side*Math.sin(angle);
    q.lean=q.posture+.093*smooth(0,.68,t-q.start)*(1-retour);
    p.faceX=-q.dir*Math.cos(angle);p.faceY=p.side*Math.sin(angle);
    if(retour===1||t>=p.end)q.done=true;
  }
  if(t<p.end)return;
  // Demi-tour sur le pas de la porte. La même personne repart les mains
  // libres et attend sa place dans le courant en sens inverse.
  Object.assign(p,{kind:'board',state:'walk',dir:1,faceX:1,faceY:0,rejoin:true,
    turn:false,slot:null,visited:false,goalX:a.stopV-1.98,blocked:0,pace:1});
  a.service='returning';
}

// Si la porte est occupée, s'arrêter un pas avant. Deux personnes
// exactement face à face ne pourraient plus se rendre le passage.
function devanture(p,walkers){
  if(p.state!=='walk'&&p.state!=='clearance'||p.x-p.goalX>1.17)return;
  const occupe=walkers.some(q=>q!==p&&!q.done&&q.side===p.side&&
    Math.abs(q.x-p.goalX)<.7&&(q.offset>1.43||q.turn||q.rejoin));
  if(occupe){
    p.state='clearance';p.end=Infinity;p.v=0;
  }else if(p.state==='clearance')p.state='walk';
}

// Un passant qui allait traverser plus loin peut profiter de l'ouverture
// laissée derrière la camionnette. Il doit encore rejoindre la bordure,
// regarder, puis obtenir le passage comme à toute autre traversée.
function raccourci(a,cars,walkers){
  const x=a.stopV-4.6;
  if(a.shortcutBy!=null||a.service==='boarding'||a.service==='done'||
     !cars.some(b=>b.v<x&&x-b.v<15&&b.speed<.6)||
     !passageLibre(cars,x)||cars.some(b=>b.target===a.id&&b.maneuver==='bypass')||
     walkers.some(p=>p.across&&Math.abs(p.x-x)<2))return;
  let premier,proche=4.8;
  for(const p of walkers){
    const d=(x-p.x)*p.dir;
    if(d<0||d>=proche||p.done||p.state!=='walk'||p.turn||p.rejoin||p.group!=null||
       p.resident||p.cargo||p.courier||p.shortcut!=null)continue;
    const traverse=p.kind==='cross'&&!p.visited&&(p.goalX-x)*p.dir>6;
    const flane=p.kind==='walk'&&p.exitX==null&&tirage(p.person,916)<.37;
    if(!traverse&&!flane)continue;
    premier=p;proche=d;
  }
  if(!premier)return;
  Object.assign(premier,{kind:'cross',visited:false,goalX:x,shortcut:a.id,pass:null});
  premier.hesitation??=.5+.55*tirage(premier.person,917);
  a.shortcutBy=premier.id;
}

export function livraisons(cars,walkers,t,dt,flow){
  for(const a of cars){
    if(!a.delivery||a.maneuver!=='parked'||a.service==='done')continue;
    if(a.service==='en-route'){
      a.service='unloading';
      a.stoppedAt=t;
      a.unloadAt=t+1.5+tirage(a.id,913)+.8*flow.rain;
    }
    raccourci(a,cars,walkers);
    if(a.service==='unloading'){
      if(t>=a.unloadAt)sortir(a,walkers,t);
      continue;
    }
    const p=walkers.find(p=>p.id===a.courierId);
    if(!p)continue;
    if(a.service==='outbound')devanture(p,walkers);
    if(p.state==='shop')remettre(a,p,walkers,t);
    if(p.state==='board'){
      p.faceX=0;p.faceY=1;
      a.service='boarding';
      if(t-p.waitingSince+dt<.88)continue;
      p.done=true;
      a.service='done';
      a.until=t+.86+.66*tirage(a.id,918);
    }
  }
}
