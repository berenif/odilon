// File en sens unique vers Lorette. V continue de croître pendant le virage,
// dont le tracé est commun au balcon et à la reconstitution.
import {tirage} from './odilon-hasard.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {bandes,section,signals} from './odilon-voie.js';
import {lane,lengths,parked,passing,phaseAt,signalAt} from './odilon-trafic.js';
import {bodywork} from './odilon-vehicules.js';
import {allure,allureVirage,freinage} from './odilon-conduite.js';
import {crossingDelay,crossingSetback as retrait,driverProfile,followingSpeed} from './shared/driving.js';
import {indicatorPulse,frontArc} from './shared/vehicle.js';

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
      if(a.bay){
        const rampe=v<a.bay.v?a.bay.entree:a.bay.sortie;
        const ecart=section(a.bay.v).east-a.bay.u;
        return mix(voie,section(v).east-ecart,smooth(rampe,0,Math.abs(a.bay.v-v)));
      }
      if(a.type==='bike')return mix(voie,section(v).east-a.w-.055,smooth(5.15,0,Math.abs(a.stopV-v)));
      return mix(voie,section(v).east-a.w-.36,smooth(6.85,0,Math.abs(a.stopV-v)));
    case 'bypass':return voie-(a.rider?.88:1.04)*smooth(0,5,v-a.startV)*smooth(13,4,Math.abs(a.parkV-v));
    case 'pass':return voie-1.83*smooth(0,a.turn,v-a.startV);
    case 'return':return voie-1.83*smooth(a.turn,0,v-a.startV);
    default:return voie+(a.finalOffset-a.offset)*smooth(536,554,v);
  }
}

// En créneau le cap ne peut pas suivre la tangente du centre de la
// carrosserie. Le bout du capot, puis le coin arrière au déboîtement,
// longent le bord du trottoir. Garder les deux roues côté chaussée.
function braquage(a,u,v,angle){
  if(!a.bay||a.maneuver!=='pull-over'&&a.maneuver!=='merge')return angle;
  const rive=Math.min(section(v-a.half).east,section(v+a.half).east,section(v).east);
  const rayon=Math.hypot(a.w,a.half);
  const limite=Math.asin(Math.min(1,Math.max(0,(rive-u-.032)/rayon)))-Math.atan2(a.w,a.half);
  return Math.sign(angle)*Math.max(0,Math.min(Math.abs(angle),limite,.58));
}

export function vehicule({id,type,speed,stopV=null,v=238,colour,delivery,journey,vehicleId,owner,bay}){
  const r=n=>tirage(id,80+n),rider=type==='bike'||type==='kick'||type==='scooter';
  const body=rider?null:bodywork(type);
  const half=lengths[type]/2,w=body?.w??largeur(type);
  // Ni débouché, ni bandes, ni place déjà occupée. Vérifier également
  // les mètres nécessaires pour rentrer puis ressortir du stationnement.
  const arceau=journey&&type==='bike'&&stopV===344.6;
  if(bay)stopV=bay.v;
  else if(!arceau&&(rider||stopV==null||stopV<390||stopV>525||Math.abs(stopV-455)<19||
    bandes.some(x=>Math.abs(x-stopV)<10)||places.some(b=>Math.abs(b.v-stopV)<b.half+7)))stopV=null;
  const a={id,type,v,cruise:speed,speed,half,w,rider,stopV,distance:v,angle:0,pedal:0,
    wheelbase:body?body.front-body.rear:0,track:body?.track,curvature:0,yawTravel:0,frontLeft:0,frontRight:0,
    brake:0,signal:0,blink:false,maneuver:'cruise',target:null,
    ...driverProfile(id,type),
    dwell:4+6*r(8),until:0,offset:(rider?.78:0)+.16*(r(10)-.5),
    finalOffset:passing({type,id,speed,v:238},0).u-lane(238)};
  if(colour!=null)a.colour=colour;
  if(bay){
    a.bay=bay;
    a.notice=Math.max(.79,a.notice);
  }
  if(vehicleId!=null)Object.assign(a,{vehicleId,owner});
  if(journey&&stopV!=null){
    a.journey=journey;a.stage='approach';
    const {person,coat,accent,outfit}=journey.who;
    if(journey.mode==='pickup')a.person=null;
    else Object.assign(a,{person,coat,accent,outfit});
  }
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
  const retour=a.v+b.cruise*slow*duree+avance;
  const longueur=Math.max(8,a.cruise*slow*1.95),fin=retour+longueur+a.half+2;
  // Aucune intrusion dans la transversale, même au vert. On n'amorce pas
  // non plus une manœuvre qui finirait sur des bandes ou au rétrécissement.
  const contient=x=>x>a.v-a.half-1.6&&x<fin+1.6;
  if(fin>signals[1].line-1||bandes.some(contient)||a.stopV!=null&&a.stopV<fin+12||
    b.stopV!=null&&b.stopV<fin+12||
    signals.some(s=>a.v<s.side+4&&fin>s.line-1))return false;
  for(const p of crossings)if(visible(p)&&contient(p.x))return false;
  for(const c of cars)if(c!==a&&c!==b&&c.v>a.v&&c.v-c.half<fin+4)return false;
  // Vérifier les deux rives, y compris les voitures garées qui resserrent
  // l'espace du vélo. Les cotes sont indépendantes de la taille de l'écran.
  for(let v=a.v;v<=fin;v+=2){
    // Au rétrécissement, vérifier le gabarit sur la trajectoire de
    // rabattement. Le vélo est alors derrière le pare-chocs arrière.
    const gauche=lane(v)+a.offset-1.83*smooth(retour+longueur,retour,v);
    if(gauche-a.w<section(v).west+.29||v<=retour&&lane(v)+b.offset-b.w-gauche-a.w<1)return false;
  }
  for(const p of cars.stationnes??places)if(contient(p.v)&&lane(p.v)+b.offset+b.w+.36>p.bord)return false;
  a.endV=fin;
  return true;
}

function clignotant(a,signal,t){
  if(a.signal!==signal){a.signal=signal;a.since=t;}
  a.blink=!!signal&&indicatorPulse(t-a.since);
}

function stationnement(a,cars){
  if(a.stopV==null||a.stopV-a.v>=25||a.maneuver!=='cruise')return;
  const pris=x=>cars.some(b=>b!==a&&b.v>a.v&&b.stopV===x);
  if(!pris(a.stopV))return;
  // Un livreur doit garder son adresse. Si l'auto est entièrement
  // rangée, il faut lui laisser de quoi ressortir avant de s'engager.
  if(a.delivery)return;
  if(a.journey){
    a.missedV=a.stopV;
    // Dans le sens de circulation, on ne peut essayer que l'emplacement
    // suivant. Au-delà, il faudra faire le tour du pâté de maisons.
    if(a.stopV===496&&!pris(524)){
      a.stopV=524;
      return;
    }
    a.stage='missed';
  }
  a.stopV=null;
}

function manoeuvre(a,cars,lead,crossings,t,slow){
  let signal=0;
  const d=a.stopV==null?Infinity:a.stopV-a.v;
  if(a.maneuver==='cruise'&&d<=8+a.cruise*a.notice)a.maneuver='pull-over';
  if(a.maneuver==='pull-over'){
    if(d<=.002&&a.speed<.1){
      a.maneuver='parked';a.until=t+a.dwell;
      if(a.journey){a.curbside=true;a.until=Infinity;}
    }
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
  if(!a.rider&&a.maneuver==='cruise'&&a.speed>1.5&&disponible(a,lead,cars,crossings,slow,a.notice)){
    a.maneuver='pass-signal';a.target=lead.id;a.until=t+a.notice;
  }
  if(a.maneuver==='pass-signal'){
    if(t>=a.until){
      if(lead?.id===a.target&&disponible(a,lead,cars,crossings,slow,0)){
        a.maneuver='pass';a.startV=a.v;a.turn=Math.max(7.5,1.82*a.speed);
      }else{a.maneuver='cruise';a.target=null;}
    }
    if(a.target!=null)signal=-1;
  }
  if(a.maneuver==='pass'){
    const b=cars.find(c=>c.id===a.target);
    if(!b||ecart(b,a)>=Math.max(2.4,.8*b.speed)){
      a.maneuver='return';a.turn=Math.max(8,1.95*a.speed);a.startV=a.v;
    }else if(a.v-a.startV<a.turn)signal=-1;
  }
  if(a.maneuver==='return'){
    if(a.v-a.startV>=a.turn){a.maneuver='cruise';a.target=null;}
    else signal=1;
  }
  if(a.maneuver==='bypass-signal')signal=-1;
  if(a.maneuver==='bypass')signal=a.v<a.parkV-3?-1:a.v>a.parkV+3?1:0;
  if(!a.rider&&a.v>534+6*a.notice&&a.v<563&&a.maneuver!=='bypass')signal=1;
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
  // Le temps passé derrière le fourgon qui se range compte déjà dans
  // l'attente. Il faut encore le voir immobilisé pour déboîter.
  if(b?.delivery&&b.maneuver==='pull-over'&&b.stopV-b.v<5&&
     !a.rider&&b.v-a.v<16&&a.followVan!==b.id){
    a.followVan=b.id;a.queueAt=t;
  }
  if(!b||b.maneuver!=='parked'&&b.maneuver!=='merge-signal'||b.v-a.v>16)return;
  if(a.rider&&a.stopV!=null&&a.stopV<b.v+19)return;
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

function obstacle(a,crossings,t,slow){
  const front=a.v+a.half,speed=a.speed;
  let stop=a.stopV!=null&&a.maneuver!=='merge'?a.stopV-a.v:Infinity;
  if(a.waitingForBay)stop-=12;
  for(const p of crossings){
    if(!visible(p)||p.x<front)continue;
    // Un piéton peut rester au bord opposé, le temps qu'un passant
    // dégage le trottoir. Si la voie est libre sur toute la largeur
    // du véhicule, ne pas bloquer l'autre sens de traversée derrière lui.
    if(p.state==='cross'&&p.v<.01&&a.maneuver==='cruise'){
      const {half,centre}=section(p.x);
      if(p.side*p.y+half<=.121&&Math.abs(centre-p.y-lane(p.x)-a.offset)>a.w+.62)continue;
    }
    const d=p.x-front-retrait;
    if(p.state==='intent'&&(d+.01<speed*speed/12||depasse(a)&&a.endV>=p.x))continue;
    // Au passage, prendre le temps de vérifier les deux côtés avant de
    // relâcher le frein. Un second marcheur peut suivre le premier.
    if(d<.6&&speed<.05)a.untilGo=t+crossingDelay(a.reaction,slow);
    stop=Math.min(stop,d);
  }
  for(const s of signals){
    const d=s.line-front;
    if(d<-.00001||d>45)continue;
    const phase=phaseAt(t,s),etat=signalAt(t,s);
    // Pour un cycle lent, anticiper aussi le temps de dégagement du
    // carrefour avant de laisser entrer les véhicules de la transversale.
    const arrivee=phase+d/Math.max(1,Math.min(speed,a.pace));
    const sortie=s===signals[1]?Math.min(a.pace,allureVirage(a,slow)):a.pace;
    if(etat!=='rouge'&&arrivee<37.4&&
       (arrivee+(s.side-s.line+3+2*a.half)/sortie<42.1||d<speed*speed/12))continue;
    stop=Math.min(stop,Math.max(0,d));
  }
  return stop;
}

function avancer(a,lead,second,crossings,t,dt,slow){
  const gap=lead?ecart(a,lead):Infinity;
  const b=freinage(a,slow);
  let cible=a.cruise*slow;
  if(a.maneuver==='bypass'||a.maneuver==='bypass-signal')
    cible=Math.min(cible,4.5);
  // L'intervalle disponible permet de rattraper une partie de l'écart de
  // vitesse avant la sortie. Un voisin lointain n'influe pas sur l'approche.
  a.pace=lead?Math.min(a.cruise*slow,lead.pace+Math.max(0,gap-6)/6):a.cruise*slow;
  let stop=obstacle(a,crossings,t,slow),urgence=0;
  const double=lead&&a.target===lead.id&&(a.maneuver==='pass-signal'||a.maneuver==='pass');
  // Le cycliste décalé ne masque pas la voiture qui le précède. Préparer
  // son arrêt avant que les deux silhouettes échangent leur ordre.
  if(lead?.maneuver==='bypass'&&second?.id===lead.target)stop=Math.min(stop,ecart(a,second)-a.gap);
  // Le conducteur de devant se décale pour doubler. Le vélo reste
  // dans notre voie, même si sa silhouette disparaît derrière la voiture.
  const cycle=second?.rider&&lead?.target===second.id?second:
    lead?.rider&&second?.target===lead.id?lead:null;
  if(cycle){
    const marge=a.gap+.67+a.headway*cycle.speed;
    cible=Math.min(cible,cycle.speed+.27*Math.max(0,ecart(a,cycle)-marge));
    a.pace=Math.min(a.pace,cible);
  }
  // Solution de v*temps + v²/(2b) <= place + v_devant²/(2b).
  if(lead){
    // Garder le dégagement arrière du fourgon. La queue se propage à
    // partir de cet espace et se résorbe au rythme propre à chaque conducteur.
    const loading=lead.delivery&&a.maneuver!=='bypass'&&lead.stopV!=null&&
      lead.stopV-lead.v<19&&lead.maneuver!=='merge';
    const marge=loading?4.1+.9*a.patience:a.gap;
    const libre=Math.max(0,gap-marge);
    const suivi=followingSpeed(a.headway,b,libre,lead.speed);
    // Rester derrière le cycliste tant que le déport latéral ne suffit
    // pas. En préparant le dépassement, se caler sur son allure.
    cible=Math.min(cible,double?Math.max(suivi,lead.speed):suivi);
    // Une arrivée rapide sur un vélo lent demande parfois de freiner
    // sans délai. Mesurer la fermeture de l'intervalle, pas l'allure seule.
    if(a.speed>lead.speed){
      const relatif=a.speed-lead.speed;
      const besoin=relatif*relatif/(2*Math.max(.01,libre));
      if(besoin>b*.72)urgence=besoin;
    }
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
  let speed=allure(a,dt,slow,cible,stop);
  if(urgence)speed=Math.min(speed,Math.max(lead.speed,a.speed-dt*urgence));
  if(double&&stop===Infinity&&!lead.brake)speed=Math.max(speed,Math.min(a.speed,lead.speed));
  // Finir les derniers centimètres du créneau au pas, jusqu'au repère
  // du trottoir dont dépend aussi la descente du livreur.
  if(a.maneuver==='pull-over'&&stop===a.stopV-a.v&&stop>.002&&stop<.04)
    speed=Math.max(.052,speed);
  // Un délai individuel à la reprise propage le départ dans la file.
  if(speed<.025&&a.speed<.04){
    a.untilGo=Math.max(a.untilGo??0,t+a.reaction);
    speed=0;
  }
  if(a.speed===0&&t<a.untilGo)speed=0;
  // Le pare-chocs ne peut atteindre la position précédente du véhicule
  // suivi, même dans le pas où l'on découvre un freinage tardif.
  const dx=Math.max(0,Math.min(stop,gap-.68,(a.speed+speed)*dt/2));
  if(dx+.00001<(a.speed+speed)*dt/2)speed=Math.max(0,2*dx/dt-a.speed);
  a.nextV=a.v+dx;a.nextSpeed=speed;
  // Seuil de relâchement distinct pour éviter un éclair du feu stop
  // entre deux corrections de faible amplitude dans la file.
  a.nextBrake=Number(speed<.05||speed-a.speed<dt*(a.brake?-.12:-.39));
}

// Un conducteur revenu de sa course attend une trouée. On ne demande
// jamais à une voiture déjà à sa hauteur de freiner pour le laisser sortir.
function rejoindre(a,cars,crossings,t){
  if(a.stage!=='ready'||a.maneuver==='parked'&&t<a.until)return;
  if(a.maneuver==='parked'){
    a.maneuver='merge-signal';a.until=t+Math.max(.7,a.notice);
  }
  clignotant(a,-1,t);
  if(t<a.until||crossings.some(p=>visible(p)&&Math.abs(p.x-a.v)<8))return;
  if(a.type==='bike'&&phaseAt(t,signals[0])>30)return;
  for(const b of cars){
    if(b===a||b.curbside)continue;
    if(depasse(b)&&b.v<a.v&&b.endV>a.v-5)return;
    if(b.maneuver==='bypass'&&Math.abs(b.v-a.v)<16)return;
    if(b.v>=a.v?ecart(a,b)<2.1:ecart(b,a)<b.gap+1.1+b.speed*(b.reaction+.6)+b.speed**2/(2*b.decel))return;
  }
  a.curbside=false;a.maneuver='merge';a.stage='departed';
}

export function avancerTrafic(all,crossings,t,dt,slow=1){
  // Même identité à l'arrêt et en marche. Une auto complètement rangée
  // réserve sa place mais n'est plus l'obstacle de tête dans la file.
  let cars=all;
  if(all.some(a=>a.curbside)){
    for(const a of all)if(a.curbside)rejoindre(a,all,crossings,t);
    cars=all.filter(a=>!a.curbside);
    cars.stationnes=all.stationnes;
  }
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
    if(a.stopV!=null)stationnement(a,all);
    if(a.delivery)a.waitingForBay=all.some(q=>q.curbside&&q.stopV===a.stopV);
    if(!a.rider||a.stopV!=null)manoeuvre(a,cars,b,crossings,t,slow);
    if(b&&(a.target===b.id||b.target===a.id)&&Math.abs(a.u-b.u)>a.w+b.w+.28)b=cars[i-2];
    avancer(a,b,cars[i-2],crossings,t,dt,slow);
  }
  let tri=false,precedent=Infinity;
  for(const a of cars){
    const dx=a.nextV-a.v,u=trajectoire(a,a.nextV),capAvant=a.angle;
    if(dx>.00001){
      let cap=Math.atan2(u-a.u,dx);
      if(a.maneuver==='pull-over'||a.maneuver==='merge'){
        const vitesse=dt*(a.rider?1.18:.91);
        cap=clamp(cap,a.angle-vitesse,a.angle+vitesse);
      }
      a.angle=braquage(a,u,a.nextV,cap);
    }
    a.effort=(a.nextSpeed-a.speed)/dt;
    a.distance+=dx;
    a.v=a.nextV;a.u=u;a.speed=a.nextSpeed;a.brake=a.nextBrake;
    if(a.v>=precedent)tri=true;
    precedent=a.v;
    if(a.v>=554){
      const turn=passing(a,0);
      a.u=turn.u;a.angle=turn.angle;
    }
    // L'essieu avant parcourt un arc plus long. À l'arrêt, figer le
    // braquage et les deux compteurs, même si le dessin continue.
    if(dx>.00001&&a.wheelbase){
      const rotation=a.angle-capAvant;
      a.yawTravel+=rotation;
      // Angle limite de la roue intérieure, y compris au dernier
      // centimètre d'un créneau où la tangente peut changer très vite.
      const limite=.75/(a.wheelbase+.75*a.w);
      a.curvature=clamp(rotation/dx,-limite,limite);
      const shift=rotation*a.track,across=rotation*a.wheelbase;
      a.frontLeft+=frontArc(dx+shift,across);
      a.frontRight+=frontArc(dx-shift,across);
    }
    if(a.type==='bike'&&!a.brake&&a.speed>.3&&
      (a.speed<a.cruise*.9||Math.sin(a.distance*.23+a.id%20)>-.3))a.pedal+=dx/4.15;
  }
  if(tri||cars!==all)all.sort((a,b)=>b.v-a.v||a.id-b.id);
}
