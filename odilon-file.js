// File en sens unique vers Lorette. V continue de croître pendant le virage,
// dont le quart de cercle est commun au balcon et à la reconstitution.
import {tirage} from './odilon-hasard.js';
import {mix,smooth} from './odilon-stage.js';
import {bandes,section,signals} from './odilon-voie.js';
import {lane,lengths,parked,passing,phaseAt,signalAt} from './odilon-trafic.js';
import {bodywork} from './odilon-vehicules.js';

const retrait=1.35; // pare-chocs à l'arrêt devant un passant
const ecart=(a,b)=>b.v-b.half-a.v-a.half;
const depasse=a=>a.maneuver==='pass'||a.maneuver==='return';
const visible=p=>p.state==='intent'||p.state==='cross';
const largeur=type=>type==='scooter'?.45:type==='bike'?.34:type==='kick'?.31:bodywork(type).w;
const places=parked.map(p=>({v:p.v,half:lengths[p.type]/2,bord:p.u-largeur(p.type)}));

// Les voitures obliquent vers la gauche pour doubler. Un deux-roues
// contournant une auto arrêtée garde de la marge pour une portière.
function trajectoire(a,v){
  const voie=lane(v)+a.offset;
  switch(a.maneuver){
    case 'pull-over':case 'parked':case 'merge-signal':case 'merge':
      return mix(voie,section(v).east-a.w-.36,smooth(6.85,0,Math.abs(a.stopV-v)));
    case 'bypass':return voie-(a.rider?.88:1.04)*smooth(0,5,v-a.startV)*smooth(13,4,Math.abs(a.parkV-v));
    case 'pass':return voie-1.83*smooth(0,a.turn,v-a.startV);
    case 'return':return voie-1.83*smooth(a.turn,0,v-a.startV);
    default:return voie+(a.finalOffset-a.offset)*smooth(536,554,v);
  }
}

export function vehicule({id,type,speed,stopV=null,v=238,colour,delivery}){
  const r=n=>tirage(id,80+n),rider=type==='bike'||type==='kick'||type==='scooter';
  const half=lengths[type]/2,w=largeur(type);
  // Ni débouché, ni bandes, ni place déjà occupée. Vérifier également
  // les mètres nécessaires pour rentrer puis ressortir du stationnement.
  if(rider||stopV==null||stopV<390||stopV>525||Math.abs(stopV-455)<19||
    bandes.some(x=>Math.abs(x-stopV)<10)||places.some(b=>Math.abs(b.v-stopV)<b.half+7))stopV=null;
  const a={id,type,v,cruise:speed,speed,half,w,rider,stopV,distance:v,angle:0,pedal:0,
    brake:0,signal:0,blink:false,maneuver:'cruise',target:null,
    headway:.98+.69*r(1),reaction:.27+.65*r(2),accel:rider?1.06+.55*r(3):1.81+.9*r(3),
    decel:r(4)<.052?4.4+r(5):2.15+1.23*r(5),notice:r(6)<.08?.17:.6+.64*r(7),
    dwell:4+6*r(8),gap:1.04+.76*r(9),until:0,offset:(rider?.78:0)+.16*(r(10)-.5),
    finalOffset:passing({type,id,speed,v:238},0).u-lane(238)};
  if(colour!=null)a.colour=colour;
  if(delivery&&stopV!=null){
    a.delivery={...delivery};
    a.service='en-route';
  }
  a.patience=r(11);
  a.u=trajectoire(a,v);
  return a;
}

// Si le véhicule est déjà trop près quand le passant fait un pas vers
// la chaussée, le passant le voit finir de passer. Un dépassement engagé
// garde sa réservation jusqu'au retour dans la file.
export function passageLibre(cars,x){
  for(const a of cars){
    if(depasse(a)&&a.v-a.half<x&&x<a.endV)return false;
    if(x<a.v-a.half-.82)continue;
    if(x-a.v-a.half<retrait+a.speed*a.speed/7+.22*a.speed-.02)return false;
  }
  return true;
}

// Vérification à l'annonce puis juste avant le déboîtement. Le deux-roues
// garde son allure libre. Inclure la réaccélération après l'attente, le
// rabattement et les gabarits des deux véhicules dans le trajet réservé.
function disponible(a,b,cars,crossings,slow,preavis){
  if(!b?.rider||b.maneuver!=='cruise'||b.speed<b.cruise*slow*.89||b.brake)return false;
  const gain=(a.cruise-b.cruise)*slow,d=ecart(a,b);
  if(gain<1.6||d<1.1||d>10||a.speed<b.speed-.3)return false;
  const avance=d+2*(a.half+b.half)+Math.max(2.4,.8*b.speed);
  const duree=preavis+1.42+avance/gain+gain/(2*a.accel);
  const fin=a.v+b.cruise*slow*duree+avance+a.cruise*slow*1.35+a.half+2;
  // Aucune intrusion dans la transversale, même au vert. On n'amorce pas
  // non plus une manœuvre qui finirait sur des bandes ou au rétrécissement.
  const contient=x=>x>a.v-a.half-1.6&&x<fin+1.6;
  if(fin>signals[1].line-1||bandes.some(contient)||a.stopV!=null&&a.stopV<fin+12||
    signals.some(s=>a.v<s.side+4&&fin>s.line-1))return false;
  for(const p of crossings)if(visible(p)&&contient(p.x))return false;
  for(const c of cars)if(c!==a&&c!==b&&c.v>a.v&&c.v-c.half<fin+4)return false;
  // Vérifier les deux rives, y compris les voitures garées qui resserrent
  // l'espace du vélo. Les cotes sont indépendantes de la taille de l'écran.
  for(let v=a.v;v<=fin;v+=2){
    const gauche=lane(v)+a.offset-1.83;
    if(gauche-a.w<section(v).west+.29||lane(v)+b.offset-b.w-gauche-a.w<1)return false;
  }
  for(const p of places)if(contient(p.v)&&lane(p.v)+b.offset+b.w+.36>p.bord)return false;
  a.endV=fin;
  return true;
}

function clignotant(a,signal,t){
  if(a.signal!==signal){a.signal=signal;a.since=t;}
  a.blink=!!signal&&(t-a.since)%.78<.39;
}

function manoeuvre(a,cars,lead,crossings,t,slow){
  let signal=0;
  // Le livreur attend que l'emplacement se libère. Un simple arrêt
  // facultatif, lui, peut être abandonné en voyant une place occupée.
  if(!a.delivery&&a.stopV!=null&&a.stopV-a.v<25&&cars.some(b=>b.v>a.v&&b.stopV===a.stopV))a.stopV=null;
  const d=a.stopV==null?Infinity:a.stopV-a.v;
  if(a.maneuver==='cruise'&&d<=8+a.cruise*a.notice)a.maneuver='pull-over';
  if(a.maneuver==='pull-over'){
    if(d<=.002&&a.speed<.1){a.maneuver='parked';a.until=t+a.dwell;}
    else if(a.notice>.2||d<6)signal=1;
  }
  if((a.maneuver==='parked'||a.maneuver==='merge-signal')&&t>=a.until&&
     (!a.delivery||a.service==='done')){
    if(cars.some(b=>b.target===a.id&&b.maneuver==='bypass'&&b.v-b.half<a.v+a.half+2)){
      a.maneuver='parked';
    }else if(a.maneuver==='parked'){
      a.maneuver='merge-signal';a.until=t+a.notice;
    }else a.maneuver='merge';
  }
  if(a.maneuver==='merge-signal'||a.maneuver==='merge'){
    if(d<=-7.5){a.maneuver='cruise';a.stopV=null;}
    else signal=-1;
  }
  if(a.maneuver==='cruise'&&a.speed>1.5&&disponible(a,lead,cars,crossings,slow,a.notice)){
    a.maneuver='pass-signal';a.target=lead.id;a.until=t+a.notice;
  }
  if(a.maneuver==='pass-signal'){
    if(t>=a.until){
      if(lead?.id===a.target&&disponible(a,lead,cars,crossings,slow,0)){
        a.maneuver='pass';a.startV=a.v;a.turn=Math.max(5,1.14*a.speed);
      }else{a.maneuver='cruise';a.target=null;}
    }
    if(a.target!=null)signal=-1;
  }
  if(a.maneuver==='pass'){
    const b=cars.find(c=>c.id===a.target);
    if(!b||ecart(b,a)>=Math.max(2.4,.8*b.speed)){
      a.maneuver='return';a.turn=Math.max(6,1.23*a.speed);a.startV=a.v;
    }else if(a.v-a.startV<a.turn)signal=-1;
  }
  if(a.maneuver==='return'){
    if(a.v-a.startV>=a.turn){a.maneuver='cruise';a.target=null;}
    else signal=1;
  }
  if(a.maneuver==='bypass-signal')signal=-1;
  if(a.maneuver==='bypass')signal=a.v<a.parkV-3?-1:a.v>a.parkV+3?1:0;
  if(a.v>534+6*a.notice&&a.v<563&&a.maneuver!=='bypass')signal=1;
  clignotant(a,signal,t);
}

// Seule la tête de la file peut contourner le fourgon. Les plus pressés
// observent la place à gauche et le débouché avant de mettre le clignotant.
// Les vélos passent sans remonter une file de voitures.
function contourner(a,b,devant,crossings,t){
  if(a.maneuver==='bypass'){
    if(a.v-a.parkV>13){a.maneuver='cruise';a.target=null;}
    return;
  }
  const annonce=a.maneuver==='bypass-signal';
  if(annonce)a.maneuver='cruise';
  if(!b||b.maneuver!=='parked'&&b.maneuver!=='merge-signal'||b.v-a.v>16)return;
  const libre=(!devant||ecart(b,devant)>(a.rider?8:14))&&
    !crossings.some(p=>visible(p)&&Math.abs(p.x-b.v)<14);
  if(!a.rider){
    if(!b.delivery||a.maneuver!=='cruise'||a.stopV!=null&&a.stopV<b.v+25)return;
    if(a.followVan!==b.id){a.followVan=b.id;a.queueAt=t;}
    if(!libre||b.service==='boarding'||b.service==='done'||a.patience>.64||
      t-a.queueAt<.4+7*a.patience||a.speed>5.5)return;
    if(!annonce)a.until=t+a.notice;
    if(t<a.until){a.maneuver='bypass-signal';return;}
    // Deux contrôles du gabarit pour le déport puis pour le retour.
    for(let v=a.v;v<=b.v+13;v+=1){
      if(lane(v)+a.offset-1.04-a.w<section(v).west+.42||v+a.half>signals[1].line-1)return;
    }
  }
  if(!libre)return;
  if(b.v-a.v<8&&Math.abs(a.u-b.u)<a.w+b.w+.31)return;
  a.maneuver='bypass';a.target=b.id;a.parkV=b.v;a.startV=a.v;
}

function obstacle(a,crossings,t){
  const front=a.v+a.half,speed=a.speed;
  let stop=a.stopV!=null&&a.maneuver!=='merge'?a.stopV-a.v:Infinity;
  for(const p of crossings){
    if(!visible(p)||p.x<front)continue;
    const d=p.x-front-retrait;
    if(p.state==='intent'&&(d+.01<speed*speed/12||depasse(a)&&a.endV>=p.x))continue;
    stop=Math.min(stop,d);
  }
  for(const s of signals){
    const d=s.line-front;
    if(d<-.00001||d>45)continue;
    const phase=phaseAt(t,s),etat=signalAt(t,s);
    // Pour un cycle lent, anticiper aussi le temps de dégagement du
    // carrefour avant de laisser entrer les véhicules de la transversale.
    const arrivee=phase+d/Math.max(1,Math.min(speed,a.pace));
    if(etat!=='rouge'&&arrivee<37.4&&
       (arrivee+(s.side-s.line+3+2*a.half)/a.pace<42.1||d<speed*speed/12))continue;
    stop=Math.min(stop,Math.max(0,d));
  }
  return stop;
}

function avancer(a,lead,second,crossings,t,dt,slow){
  const gap=lead?ecart(a,lead):Infinity;
  const b=a.decel*slow;
  let speed=Math.min(a.cruise*slow,a.speed+a.accel*dt);
  if(a.maneuver==='bypass'||a.maneuver==='bypass-signal')
    speed=Math.min(speed,Math.max(4.5,a.speed-b*dt));
  // L'intervalle disponible permet de rattraper une partie de l'écart de
  // vitesse avant la sortie. Un voisin lointain n'influe pas sur l'approche.
  a.pace=lead?Math.min(a.cruise*slow,lead.pace+Math.max(0,gap-6)/6):a.cruise*slow;
  let stop=obstacle(a,crossings,t);
  // Le cycliste décalé ne masque pas la voiture qui le précède. Préparer
  // son arrêt avant que les deux silhouettes échangent leur ordre.
  if(lead?.maneuver==='bypass'&&second?.id===lead.target)stop=Math.min(stop,ecart(a,second)-a.gap);
  // Solution de v*temps + v²/(2b) <= place + v_devant²/(2b).
  if(lead){
    const h=b*a.headway;
    // Garder le dégagement arrière du fourgon. La queue se propage à
    // partir de cet espace et se résorbe au rythme propre à chaque conducteur.
    const loading=lead.delivery&&a.maneuver!=='bypass'&&lead.stopV!=null&&
      lead.stopV-lead.v<19&&lead.maneuver!=='merge';
    const marge=loading?4.1+.9*a.patience:a.gap;
    const suivi=Math.sqrt(h*h+lead.speed**2+2*b*Math.max(0,gap-marge))-h;
    speed=Math.min(speed,Math.max(a.speed-dt*1.4*b,suivi));
    // Ne pas se retrouver à l'arrêt en travers de la rue latérale.
    const {side,line,crossing}=signals[0],front=a.v+a.half,queue=lead.tail-a.gap-2*a.half;
    if(front<=line+.00001&&queue<crossing+2.4&&lead.tail>line)
      stop=Math.min(stop,line-front);
    if(front<=side-3+.00001&&queue<side+3&&lead.tail>side-3)
      stop=Math.min(stop,(front<=line+.00001?line:side-3)-front);
  }
  // Un piéton qui se présente en aval peut encore immobiliser une voiture
  // après le premier feu. Attendre la fin du rouge au bord du carrefour.
  const s=signals[0],avant=s.side-a.v-a.half;
  if(avant>=2.99999&&a.v+a.half>s.line+.00001&&phaseAt(t,s)>38&&
     phaseAt(t,s)+(avant+2*a.half+3)/Math.max(.5,a.speed)>42.8)stop=Math.min(stop,avant-3);
  a.tail=Math.min(a.v+stop-a.half,lead?lead.tail-a.gap-2*a.half:Infinity);
  if(stop<Infinity){
    const frein=Math.max(b,a.speed*a.speed/(2*Math.max(stop,.01)));
    const h=frein*dt/2;
    speed=Math.min(speed,Math.sqrt(h*h+2*frein*Math.max(0,stop-a.speed*dt/2))-h);
  }
  // Un délai individuel à la reprise propage le départ dans la file.
  if(speed<.025&&a.speed<.04){
    a.untilGo=t+a.reaction;
    speed=0;
  }
  if(a.speed===0&&t<a.untilGo)speed=0;
  // Le pare-chocs ne peut atteindre la position précédente du véhicule
  // suivi, même dans le pas où l'on découvre un freinage tardif.
  const dx=Math.max(0,Math.min(stop,gap-.68,(a.speed+speed)*dt/2));
  if(dx+.00001<(a.speed+speed)*dt/2)speed=Math.max(0,2*dx/dt-a.speed);
  a.nextV=a.v+dx;a.nextSpeed=speed;
  a.nextBrake=Number(speed<a.speed-.043||speed<.05);
}

export function avancerTrafic(cars,crossings,t,dt,slow=1){
  // Une seule lecture des positions au début du pas. Les réservations des
  // deux-roues précèdent le contrôle des angles morts lors de la réinsertion.
  for(let i=0;i<cars.length;i++){
    const a=cars[i],b=cars[i-1];
    if(a.rider||b?.delivery||a.maneuver==='bypass'||a.maneuver==='bypass-signal')
      contourner(a,b,cars[i-2],crossings,t);
  }
  for(let i=0;i<cars.length;i++){
    const a=cars[i];
    let b=cars[i-1];
    if(!a.rider)manoeuvre(a,cars,b,crossings,t,slow);
    if(b&&(a.target===b.id||b.target===a.id)&&Math.abs(a.u-b.u)>a.w+b.w+.28)b=cars[i-2];
    avancer(a,b,cars[i-2],crossings,t,dt,slow);
  }
  let tri=false,precedent=Infinity;
  for(const a of cars){
    const dx=a.nextV-a.v,u=trajectoire(a,a.nextV);
    a.angle=dx>.004?Math.atan2(u-a.u,dx):0;
    a.distance+=dx;
    a.v=a.nextV;a.u=u;a.speed=a.nextSpeed;a.brake=a.nextBrake;
    if(a.v>=precedent)tri=true;
    precedent=a.v;
    if(a.v>=554){
      const turn=passing(a,0);
      a.u=turn.u;a.angle=turn.angle;
    }
    if(a.type==='bike'&&!a.brake&&a.speed>.3&&
      (a.speed<a.cruise*.9||Math.sin(a.distance*.23+a.id%20)>-.3))a.pedal+=dx/4.15;
  }
  if(tri)cars.sort((a,b)=>b.v-a.v||a.id-b.id);
}
