// Une course est rattachée à une personne et à un véhicule. L'identité
// du véhicule survit au changement de jour, celle du trajet non.
import {cle,tirage} from './odilon-hasard.js';
import {lieux,ouvert} from './odilon-adresses.js';
import {pieton} from './odilon-trottoir.js';
import {section} from './odilon-voie.js';
import {smooth} from './odilon-stage.js';

export function trajets({plan,people,list}){
  const {base,key,parti,weekday,seed}=plan;
  const r=n=>tirage(key,9230+n);
  const heure=(h,n)=>base+Math.round(h*3600+1320*(r(n)-.5));
  const libre=(who,place,at)=>ouvert(plan,place,at)&&ouvert(plan,place,at+330)&&
    !list.some(a=>(a.delivery??a).person===who.person&&Math.abs(a.at-at)<600);
  function course(who,at,type,speed,stopV,colour,place,cargo,mode='visit'){
    const owner=type==='taxi'?cle(seed,9250):who.person;
    const id=cle(who.id,mode==='pickup'?9252:9251);
    list.push({...who,id,at,type,speed,stopV,colour,owner,vehicleId:cle(owner,9253),
      journey:{who,mode,place,door:lieux[place].v,cargo,duration:42+62*tirage(id,9254)}});
  }
  for(const a of list)if(a.delivery){
    a.owner=a.delivery.person;
    a.vehicleId=cle(a.owner,9255);
  }

  // Sam a ramené le chien. Il attache son vélo avant le feu et fait
  // les derniers mètres vers la boulangerie à pied.
  const matin=heure(plan.weekend?9.8:9.5,1);
  if(!parti(4)&&r(0)<(plan.saison==='winter'?.38:.77)&&libre(people.sam,'pain',matin)){
    const sam=people.sam;
    if(sam.routes?.rue>.7){
      // Après une mauvaise expérience, il laisse le vélo chez lui et
      // revient à pied avec le pain. L'habitude revient en quelques jours.
      const p={...sam,side:-1,kind:'walk',visit:'pain',adaptedFrom:'bike'};
      list.push({...p,id:cle(sam.id,9260),at:matin,x:260,exitX:lieux.pain.v,dir:1,vers:'pain'});
      list.push({...p,id:cle(sam.id,9261),at:matin+210,x:lieux.pain.v,exitX:260,dir:-1,
        de:'pain',fromDoor:true,cargo:'bread'});
    }else course(sam,matin,'bike',4.28,344.6,4,'pain','bread');
  }
  // Après sa tournée en fourgon, Inès récupère son déjeuner avec sa
  // petite voiture. Elle connaît bien les deux places devant le restaurant.
  const midi=heure(13.25,3);
  if(!parti(20)&&r(2)<.69&&libre(people.ines,'table',midi)){
    // Si la dernière recherche a pris du temps, essayer dès la première
    // place au lieu de parier sur la seconde, un peu plus proche.
    const premiere=people.ines.routes?.table>.55||r(4)<.15;
    course(people.ines,midi,'compact',6.73,premiere?496:524,6,'table','shopping');
  }

  // Chiara réserve le même taxi pour l'aller et le retour. Le chauffeur
  // travaille ailleurs pendant la visite. Il n'attend pas deux heures ici.
  const aller=heure(15.16,6),retour=heure(17.25,8);
  if(!parti(8)&&!plan.vernissage&&(weekday===2||weekday===5||r(7)<.13)&&
    libre(people.chiara,'galerie',aller)&&libre(people.chiara,'galerie',retour)){
    course(people.chiara,aller,'taxi',7.54,496,1,'galerie','luggage','dropoff');
    course(people.chiara,retour,'taxi',7.13,496,1,'galerie','luggage','pickup');
  }
}

function marcher(a,walkers,t,retour){
  const {who,door,mode,cargo}=a.journey;
  // Le passager descend du côté du trottoir. Le cycliste se baisse
  // à hauteur du cadre. La place réellement obtenue détermine la marche.
  const bord=a.stopV-(a.rider?.18:a.type==='taxi'?.81:.39);
  const x=retour?door:bord;
  if(walkers.some(p=>!p.done&&(p.person===who.person||
    (p.side===-1||p.across)&&(Math.abs(p.x-x)<1.02||p.kind==='dog'&&Math.abs(p.dogX-x)<.86))))return;
  const dir=Math.sign(door-bord)*(retour?-1:1);
  const p=pieton({...who,lookbook:a.lookbook&&{...a.lookbook,head:'none'},id:cle(a.id,retour?9257:9256),vehicleId:a.vehicleId,ride:a.id,
    start:t,originX:x,x,side:-1,dir,fromDoor:retour,visit:a.journey.place,
    cargo:retour||mode==='dropoff'?cargo:undefined,
    ...retour?{kind:'board',goalX:bord}:{kind:'walk',toDoor:true,exitX:door}});
  p.v=0;
  if(!retour){
    p.offset=a.rider?.44:.71;
    p.y=-section(x).half-p.offset;
    p.rejoin=dir>0;
    a.person=null;
    a.parked=mode==='visit';
    if(a.rider)antivol(p,t,'lock');
  }
  walkers.push(p);
  a.walkerId=p.id;
  a.stage=retour?'returning':'outbound';
}

function antivol(p,t,state){
  Object.assign(p,{state,faceX:0,faceY:1,end:Infinity,waitingSince:t,
    duration:2.55+1.6*tirage(p.id,9258),posture:p.lean});
}

function pret(a,t){
  a.stage='ready';
  a.parked=false;
  a.until=t+.65+.47*tirage(a.id,9259);
}

export function echanges(cars,walkers,t,dt,flow){
  for(const a of cars){
    if(!a.curbside||a.stage==='ready')continue;
    const {mode,who,duration}=a.journey;
    if(a.stage==='approach'){
      a.stage='arrived';
      a.openAt=t+(a.rider?.45:1.04)+.55*flow.rain;
    }
    if(a.stage==='arrived'||a.stage==='inside'){
      if(t>=a.openAt)marcher(a,walkers,t,a.stage==='inside'||mode==='pickup');
      continue;
    }
    const p=walkers.find(p=>p.id===a.walkerId&&!p.done);
    if(!p){
      // La durée de la course ne commence qu'une fois le seuil franchi,
      // même si le feu ou les piétons ont retardé l'arrivée.
      a.stage='inside';
      a.openAt=t+duration;
      continue;
    }
    if(mode==='dropoff'&&t>=p.start+2.35){pret(a,t);continue;}
    if(p.state==='board'){
      p.faceX=0;p.faceY=1;
      if(a.rider)antivol(p,t,'unlock');
      else if(t+dt-p.waitingSince<(mode==='pickup'?2.45:1.18))continue;
    }
    if(p.state==='lock'||p.state==='unlock'){
      const progress=(t-p.waitingSince)/p.duration;
      p.grasp=smooth(0,.27,progress)*smooth(1,.74,progress);
      p.lean=p.posture+.236*p.grasp;
      if(progress<1)continue;
      if(p.state==='lock'){
        a.locked=true;
        p.state='walk';p.faceX=p.dir;p.faceY=0;
        continue;
      }
      a.locked=false;
    }else if(p.state!=='board')continue;
    // Un seul porteur du sac. Il ne disparaît de la rue que lorsque
    // le passager est vraiment arrivé à la portière ou à la selle.
    p.done=true;
    a.person=who.person;
    a.loaded=p.cargo;
    pret(a,t);
  }
}
