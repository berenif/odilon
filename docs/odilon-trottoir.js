// Coordonnées de la rue Laffitte, en mètres. La distance d'un passant au
// bord du trottoir se conserve même là où la largeur de la chaussée change.
import {lieux,fournil} from './odilon-adresses.js';
import {tirage} from './odilon-hasard.js';
import {section,sections,signals} from './odilon-voie.js';
import {phaseAt} from './odilon-trafic.js';
import {clamp,smooth} from './odilon-stage.js';
import {lien,reagir,orienter} from './odilon-gestes.js';
import {curbChoice} from './shared/npc/attention.js';
import {observer,rencontre,visible} from './odilon-regards.js';
import {flaner,versVitrine,croiser} from './odilon-flanerie.js';
import {compagnons,accompagner} from './odilon-duos.js';
import {ajuster,avancerFile,achever,reprendreFile} from './odilon-attente.js';
import {allure,avancerAppuis,pasDuChien,poids} from './odilon-appuis.js';

// Potelets et vitrines de blender/architecture/quartier.py. Dans les deux
// passages étroits on ne double pas. La file côté chaussée s'écarte des
// potelets puis se resserre pour laisser passer les gens en sens inverse.
const posts=[];
for(let i=1;i<sections.length;i++){
  const a=sections[i-1][0],b=sections[i][0];
  if(a===361||a===455||a===551)continue;
  for(let n=1;n<Math.floor((b-a)/4.737);n++)posts.push(a+n*4.737);
}
function crossing(x){
  for(const post of posts)if(Math.abs(post-x)<.48)return post+(x>post?.48:-.48);
  return x;
}
const etal=lieux.pain.v+fournil.centre;
const seuils=new Map(Object.values(lieux).map(({u,v})=>[v,u]));
const passage=(x,side)=>side<0?smooth(fournil.demi+1.69,fournil.demi+.36,Math.abs(x-etal)):0;
const wide=(x,side)=>side<0?
  (x>307&&x<353)||x>469:
  x<305||(x>349&&x<389)||x>450;
const curb=(x,side)=>side<0?.71-.24*clamp((x-361)/4)*clamp((385-x)/4):.71;
const lane=(x,side,dir)=>curb(x,side)+(side*dir>0?0:.64)-.086*passage(x,side);
const goal={shop:328.2,shelter:346.6,meet:342.4,phone:320,cross:350.82,dog:329.948};

export function pieton(options){
  const {id,person=id,kind='walk',side=-1,dir=1,x,index=0}=options;
  const trait=k=>tirage(person,100+k),trip=k=>tirage(id,200+k);
  const run=kind==='run',profile=options.profile??{};
  // La somme recentre les tailles, mais ne synchronise ni la cadence ni
  // les bras de deux personnes de même corpulence.
  const height=profile.height??1.71+.113*(trait(1)+trait(2)+trait(3)+trait(4)+trait(5)-2.5);
  const width=profile.width??.365+.139*trait(6),arm=profile.arm??.112+.238*trait(9);
  const stride=run?1.87+.52*trait(7):profile.stride??1.13+.52*trait(7);
  const speed=options.speed??(run?2.45+.84*trait(8):profile.speed??1.07+.69*trait(8));
  const lean=run?.128+.139*trait(10):profile.lean??-.014+.139*trait(10);
  const carried=kind==='groceries'||!!options.cargo;
  const radius=width*.5+(carried?.048:0);
  let goalX=options.goalX??goal[kind];
  if(kind==='cross')goalX=crossing(goalX);
  if(kind==='meet')goalX+=.97*index;
  if(kind==='dog')goalX-=dir*.82;
  const {half:edge}=section(x);
  const depart=options.fromDoor&&side===-1?seuils.get(x):undefined;
  // Avec les bras chargés, approcher le seuil de plus loin pour
  // que les battants aient le temps de s'écarter devant le pain.
  const bras=x===lieux.pain.v&&options.cargo==='bread';
  const offset=options.fromDoor?Math.max(2.03,(depart??0)-section(x).east+(bras?fournil.depart:.221)):lane(x,side,dir);
  const p={...options,id,person,kind,index,dir,side,x,y:side*(edge+offset),
    height,width,stride,speed,arm,lean,radius,step:0,v:options.fromDoor?0:speed,faceX:dir,faceY:0,
    style:allure(person),load:poids(options.cargo??(kind==='groceries'?'shopping':null)),
    launch:!!options.fromDoor,seuilSortie:depart,
    goalX,visited:goalX===undefined||(goalX-x)*dir<-.05,state:'walk',
    across:false,done:false,rejoin:!!options.fromDoor,turn:false,blocked:0,pass:null,slot:null,wait:18+12*trip(1),
    duration:kind==='meet'?12+13*trip(2):kind==='shelter'?10+13*trip(2):3+5*trip(2),
    hurry:trip(3)>.36,pace:1,offset,effort:1,hunch:0,expression:0,look:0,twist:0};
  if((kind==='groceries'||options.cargo==='shopping')&&trip(11)<.052+.059*(p.mood?.stress??0))
    p.spillAt??=4+trip(12)*32;
  if(depart!=null){p.faceX=0;p.faceY=1;}
  if(kind==='dog'){
    p.dogX=x+.82*dir;
    p.dogY=side*(section(p.dogX).half+offset);
    p.dogYaw=dir<0?Math.PI:0;
    p.dogPhase=0;
    p.lastDogU=section(p.dogX).centre-p.dogY;
    p.lastDogV=p.dogX;
  }
  return p;
}

function leave(p){
  if(p.kind==='meet'){
    p.missed=p.metAt==null;
    if(!p.missed&&!p.joined&&p.resident&&
       (p.character?.sociability??tirage(p.person,621))>.38)
      p.farewell={at:p.end,id:p.partnerId};
    if(p.joined){
      p.dir=p.togetherDir;p.exitX=p.togetherExit;
      p.toDoor=p.exitX>=302&&p.exitX<550;
      p.kind='walk';p.leftTogether=true;
    }
  }
  p.state='walk';
  p.visited=true;
  p.rejoin=Math.abs(p.offset-lane(p.x,p.side,p.dir))>.06;
  p.slot=null;
  p.faceX=p.dir;p.faceY=0;
}
function stop(p,t){
  p.state=p.kind==='meet'?'wait':p.kind;
  p.waitingSince=t;
  p.v=0;
  p.end=Math.min(p.until??Infinity,t+(p.state==='wait'?p.wait:p.duration));
  if(p.state==='shop'||p.state==='shelter'){
    p.faceX=0;p.faceY=p.coteBord?-p.side:p.side;
  }
}
function pause(p,walkers,t,rain){
  if(p.state==='threshold'){
    if(t>=p.end||rain<.19){
      p.state='walk';p.rejoin=true;p.faceX=p.dir;p.faceY=0;
      if(rain>=.19)p.pace=1.09;
    }
    return;
  }
  if(t>=p.end||p.state==='shelter'&&rain<.12&&t>=(p.eclaircie??0))return leave(p);
  if(p.kind!=='meet'||p.group==null)return;
  for(const q of walkers){
    if(q===p||q.group!==p.group||q.side!==p.side||q.end<=t||
      q.state!=='wait'&&q.state!=='chat'||Math.abs(q.x-p.x)>2.7||
      lien(p,q)<3||lien(q,p)<3)continue;
    if(p.state==='wait'){
      // L'heure de départ commune ne change que lorsque les deux personnes
      // sont vraiment au rendez-vous. Avant cela chacun conserve son trajet.
      const end=Math.min(p.until??Infinity,q.until??Infinity,t+p.duration,
        q.state==='chat'?q.end:Infinity);
      const together=p.together&&q.together&&lien(p,q)>=4&&lien(q,p)>=4&&
        p.togetherDir===q.togetherDir&&Math.abs(p.togetherDir)===1;
      for(const a of [p,q]){
        if(a.state==='wait'){
          const b=a===p?q:p;
          a.partnerId=b.id;
          if(a.resident)rencontre(a,b,t,'talk');
          a.metAt=t;a.metWith=b.resident??b.person;
          a.state='chat';a.voice=a===p?0:1;a.speakers=2;
        }
        a.end=end;
        if(together)a.joined=true;
      }
    }
    const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
    if(d>0){p.faceX=dx/d;p.faceY=dy/d}
    break;
  }
}

function awning(p,walkers,rain){
  // De part et d'autre de la porte, deux places seulement. La réservation
  // n'a lieu qu'à l'approche du store et expire dès le départ.
  if(rain>.2){
    for(const slot of [p.goalX-p.dir*1.14,p.goalX+p.dir*1.14]){
      if(walkers.some(q=>q!==p&&q.side===p.side&&
        (q.slot===slot||Math.abs(q.x-slot)<.66&&q.offset>1.55)))continue;
      p.slot=slot;p.goalX=slot;
      return;
    }
    if(p.hurry)p.pace=1.18;
  }
  p.visited=true;
}

// Un pas est un segment entier, pas seulement la position à l'arrivée.
// Limiter l'avancée au premier point de contact, y compris sac et chien.
function free(dx,dy,x,y,r){
  const dot=dx*x+dy*y;
  if(dot<=0)return 1;
  const span=dx*dx+dy*dy;
  const disc=dot*dot-span*(x*x+y*y-r*r);
  return disc<=0?1:clamp((dot-Math.sqrt(disc))/span);
}
function move(p,walkers,dx,dy,dt){
  let scale=1;
  const dog=p.kind==='dog';
  const sniff=dog&&!p.visited&&Math.abs(p.goalX-p.x)<1.9;
  const sniffOffset=p.side*p.dir<0?.93:.79;
  const loose=dog&&!p.turn&&p.offset<1.38&&wide(p.dogX,p.side)&&
    !walkers.some(q=>q!==p&&!q.done&&q.side===p.side&&Math.abs(q.x-p.dogX)<4);
  // Le chien peut revenir au pied. Rester exactement 82 cm devant son
  // maître emprisonne parfois le passant qui doit se rabattre devant lui.
  const court=dog&&p.rappel>0;
  const proche=court?clamp(p.offset+(p.side*p.dir>0?-.22:.22),.46,1.95):0;
  // S'il y a déjà quelqu'un contre le mur, le chien recule dans l'axe
  // de la laisse avant de revenir au pied, jamais contre cette personne.
  const serre=court&&walkers.some(q=>q!==p&&!q.done&&q.side===p.side&&
    Math.abs(q.x-p.dogX)<.7&&(q.offset-p.offset)*(proche-p.offset)>0&&
    Math.abs(q.offset-proche)<q.radius+.26);
  const seuil=court&&p.entering;
  const dogOffset=seuil?p.offset-.26:serre?p.offset:court?proche:sniff?sniffOffset:p.offset+(loose?.34:0);
  const lead=seuil?.34:serre?.46:court?.38:.82+(loose&&p.gesture==='pull'?.22*p.expression:0);
  const dogStep=dog?dx+clamp(p.x+lead*p.dir-p.dogX,-dt*.62,dt*.62):0;
  const leash=dog?clamp(p.side*(section(p.dogX+dogStep).half+dogOffset)-p.dogY,-dt,dt):0;
  for(const q of walkers){
    if(q===p||q.done||Math.abs(q.x-p.x)>3)continue;
    const x=q.x-p.x,y=q.y-p.y;
    scale=Math.min(scale,free(dx,dy,x,y,p.radius+q.radius+.035));
    if(dog)scale=Math.min(scale,free(dogStep,leash,q.x-p.dogX,q.y-p.dogY,q.radius+.2));
    if(q.kind==='dog'){
      scale=Math.min(scale,free(dx,dy,q.dogX-p.x,q.dogY-p.y,p.radius+.2));
      if(dog)scale=Math.min(scale,free(dogStep,leash,q.dogX-p.dogX,q.dogY-p.dogY,.36));
    }
  }
  if(scale<.01&&dx!==0&&(Math.abs(dy)>.001||Math.abs(leash)>.001))return move(p,walkers,0,dy,dt);
  const length=Math.hypot(dx,dy)*scale;
  p.step+=length;p.v=length/dt;
  p.x+=dx*scale;p.y+=dy*scale;
  p.offset=p.side*p.y-section(p.x).half;
  if(dog){p.dogX+=dogStep*scale;p.dogY+=leash*scale}
}

// L'élan commence au seuil, avant de rejoindre le flot. Intégrer la
// rampe de vitesse sur la durée du pas évite de bondir ou de piétiner
// juste avant le virage. Un passant qui cède le passage reprend son élan.
function franchir(p,gap,dt){
  if(!p.launch||!p.rejoin||gap>=0)return clamp(gap,-dt,dt);
  if(!p.departure||p.v<.001){
    const sortie=p.seuilSortie!=null?1.236:1;
    const duration=Math.max(.375,Math.ceil(-gap/(dt*sortie))*dt);
    const ramp=Math.min(.76*duration,1.39/p.style.demarrage+.12*p.load);
    p.departure={duration,ramp,remaining:-gap};
  }
  const {duration,ramp,remaining}=p.departure;
  const avancer=t=>t<ramp?t*t/(2*ramp):t-ramp*.5;
  const fin=avancer(duration);
  const prog=(remaining+gap)/remaining*fin;
  const t=prog<ramp*.5?Math.sqrt(Math.max(0,2*ramp*prog)):prog+ramp*.5;
  return -Math.min(-gap,(avancer(t+dt)-prog)*remaining/fin);
}

// Le détour se décide avant le bord. La trajectoire reste soumise au
// même balayage que les pas ordinaires, y compris devant un potelet.
function bord(p,walkers,cars,t){
  if(p.kind!=='cross'||p.visited||p.state!=='walk'||p.rejoin)return;
  const reste=(p.goalX-p.x)*p.dir;
  if(reste>2.65||reste<.01)return;
  if(!p.checkBike)for(const a of cars){
    if(a.type!=='bike'||a.speed<1.6||a.v>=p.goalX||a.v<p.goalX-23)continue;
    const choix=curbChoice(p.person,a.id,(p.goalX-a.v)/a.speed,p.speed,p.character?.caution??tirage(p.person,623));
    if(!choix)continue;
    const y=section(a.v).centre-a.u;
    if(!visible(p,{x:a.v,y,height:1.61,side:0},walkers,cars))continue;
    p.checkBike={...choix,id:a.id,at:t};
    break;
  }
  if(!p.checkBike)return;
  const a=cars.find(q=>q.id===p.checkBike.id);
  if(!a||a.v>p.goalX)return;
  const {at,fraction}=p.checkBike;
  const poids=smooth(0,.39,t-at)*smooth(2.48,.46,reste);
  p.approach*=1-(1-fraction)*poids;
  const dx=a.v-p.x,dy=section(a.v).centre-a.u-p.y;
  p.look=clamp(Math.atan2(-p.dir*dy,p.dir*dx),-.91,.91)*smooth(0,.49,t-at)*smooth(2.84,1.97,t-at);
  p.twist=.29*p.look*smooth(.16,.71,t-at);
  p.gesture='glance';
}

function along(p,walkers,t,dt,rain,near){
  if(p.backward)p.backward=false;
  const {x,dir,side}=p;
  const own=lane(x,side,dir),other=lane(x,side,-dir);
  const arrived=!p.visited&&(p.goalX-x)*dir<.01;
  const optional=!p.courier&&p.kind!=='cross'&&p.kind!=='board';
  if(p.rejoin||arrived||p.entering){
    // Quelqu'un peut ouvrir juste après qu'un autre a choisi le battant.
    // Celui qui sort longe le mur jusqu'au second vantail. Il ne disparaît
    // pas et ne force pas celui qui entre à reculer dans le courant.
    if(p.rejoin&&p.offset>1.94&&p.blocked>.5&&p.seuilLibre==null){
      const entrant=walkers.find(q=>q!==p&&!q.done&&q.side===side&&
        Math.abs(q.x-x)<.66&&(q.entering||q.rejoin&&q.offset>1.94&&q.id<p.id));
      if(entrant){
        const sens=Math.sign(x-entrant.x)||dir;
        const place=entrant.x+sens*.84;
        if(!walkers.some(q=>q!==p&&!q.done&&q.side===side&&q.offset>1.45&&
          Math.abs(q.x-place)<.68))p.seuilLibre=place;
      }
    }
    if(p.seuilLibre!=null){
      const dx=clamp(p.seuilLibre-p.x,-.74*dt,.74*dt);
      p.faceX=Math.sign(dx);p.faceY=0;
      move(p,walkers,dx,side*(section(p.x+dx).half+p.offset)-p.y,dt);
      p.blocked=p.v<.02?p.blocked+dt:0;
      if(Math.abs(p.x-p.seuilLibre)<.01||p.blocked>1.5)p.seuilLibre=undefined;
      return;
    }
    // Attendre un creux avant de quitter la devanture. Une personne
    // déjà dans le courant ne recule pas pour libérer une place.
    // La largeur du trottoir varie. Finir le trajet derrière le
    // battant réel, pas à une distance fixe du caniveau.
    const profondeur=p.seuilU!=null?p.seuilU-section(x).east:0;
    const fond=p.dedans?fournil.arrivee:.497;
    const target=p.entering?Math.max(2.03,profondeur+fond):p.rejoin||p.kind==='dog'?own:
      p.coteBord?.84:
      p.kind==='cross'||p.kind==='board'?curb(x,side):
        p.kind==='meet'&&p.index===1?1.49:wide(x,side)?1.99:1.28;
    const gap=target-p.offset;
    if(Math.abs(gap)>.01){
      p.turn=true;
      p.faceX=0;p.faceY=side*Math.sign(gap);
      const occupied=walkers.some(q=>q!==p&&!q.done&&q.side===side&&
        // Déjà épaule contre épaule, s'éloigner reste possible. La laisse
        // et les deux trajectoires seront aussi vérifiées pendant le pas.
        !(p.rejoin&&p.blocked>.375&&((q.offset-p.offset)*gap<0||
          q.kind!=='dog'&&(Math.abs(q.x-x)>p.radius+q.radius+.042||
            q.offset<Math.min(p.offset,target)-p.radius-q.radius-.08||
            q.offset>Math.max(p.offset,target)+p.radius+q.radius+.08)))&&
        !(p.entering&&q.offset<p.offset-.61)&&
        !(p.seuilU!=null&&q.kind!=='dog'&&(Math.abs(q.x-x)>p.radius+q.radius+.042||q.offset<p.offset-.16))&&
        !(p.entering&&q.dir===dir&&q.kind!=='dog'&&(x-q.x)*dir>p.radius+q.radius+.04)&&
        !(q.rejoin&&!q.turn&&q.offset>1.96&&Math.max(target,p.offset)<1.36)&&
        (Math.abs(q.x-x)<.66||q.kind==='dog'&&Math.abs(q.dogX-x)<.57||
        p.kind==='dog'&&(Math.abs(q.x-p.dogX)<(p.entering&&p.rappel?q.radius+.208:.57)||
          q.kind==='dog'&&Math.abs(q.dogX-p.dogX)<.47)));
      if(occupied&&p.rejoin&&p.offset>1.4){
        // Tant qu'on est encore à l'abri, laisser le courant passer.
        // Deux amis qui repartent ne doivent pas enfermer un passant.
        p.turn=p.offset<1.96;
        move(p,walkers,0,side*clamp(2.03-p.offset,0,dt),dt);
      }
      else if(occupied&&p.rappel)move(p,walkers,0,0,dt);
      else if(occupied)p.v=0;
      else{
        // Deux places de file peuvent se vider et se remplir à la fois.
        // Voir l'autre quitter le mur avant de présenter l'épaule au seuil.
        const croise=p.commerce?.nom==='pain'&&gap>0&&
          walkers.find(q=>q!==p&&!q.done&&q.side===side&&q.rejoin&&
            q.offset>own-.06&&Math.abs(q.x-x)<2.57);
        let allure=1;
        if(croise&&!p.gesture){
          const avis=smooth(2.07,1.63,croise.offset)*smooth(.12,.59,gap);
          p.twist=side*Math.sign(croise.x-x)*.61*avis;
          p.look=1.27*p.twist;
          allure-=.39*avis;
        }
        if(p.seuilU!=null){
          // Les deux approches arrivent de part et d'autre de la file.
          // Présenter l'épaule, puis viser sa moitié de l'ouverture.
          const devant=walkers.find(q=>q!==p&&!q.done&&q.side===side&&
            Math.abs(q.x-p.exitX)<.22&&q.offset>own&&p.offset<q.offset+.23);
          const demi=devant?Math.max(.401,p.radius+devant.radius+.063):.401;
          const largeur=clamp(p.exitX-p.x,-demi,demi);
          const reste=p.exitX-p.x-largeur;
          const allonge=clamp(p.speed,1.14,1.53)*dt*allure;
          const pas=clamp(reste,-.56*allonge,.56*allonge);
          move(p,walkers,pas,side*Math.min(gap,Math.sqrt(allonge*allonge-pas*pas)),dt);
        }else move(p,walkers,0,side*franchir(p,gap,dt)*allure,dt);
        // À la sortie, le regard se porte dans la future direction de la
        // marche. Le dernier pied posé près du bord s'oriente déjà en biais.
        if(p.rejoin)p.corner=p.faceY*dir*smooth(.64,0,Math.abs(target-p.offset));
        if(p.kind==='cross'&&p.rejoin)p.corner=p.faceY*dir*(.812+.348*smooth(.28,.025,Math.abs(target-p.offset)));
      }
      if(p.entering&&p.offset>=target-.06)p.done=true;
      p.blocked=p.v<.02?p.blocked+dt:0;
      if(p.blocked>2&&arrived&&optional){
        p.turn=false;leave(p);
      }
      return;
    }
    if(p.entering){p.done=true;return}
    p.turn=false;p.blocked=0;
    p.faceX=dir;p.faceY=0;
    p.rejoin=false;p.launch=false;
    if(arrived){
      if(p.kind==='cross'){
        p.faceX=0;p.faceY=-side;p.across=true;
        p.state='intent';p.v=0;p.waitingSince=t;
      }else stop(p,t);
      return;
    }
  }
  let speed=p.speed*p.pace*p.effort*p.approach;
  let target=own,space=Infinity,front,partner,passer,room=true,oncoming=false;
  const broad=wide(x,side)&&wide(x+dir*3,side);
  // Réutiliser les voisins à moins de 4 m pour la file (3,5 m) et les
  // contacts (3 m). Les deux côtés comptent à l'arrivée d'une traversée.
  // Garder le lien avec un ami ou une personne doublée même au-delà de 12 m.
  near.length=0;
  const group=p.kind==='walk'?p.group:null,pass=p.pass;
  for(const q of walkers){
    if(q===p)continue;
    const dx=q.x-x,d=dx*dir,local=Math.abs(dx)<4;
    if(!local&&(d< -1.2||d>12)&&pass==null&&group==null)continue;
    if(q.done)continue;
    if(local)near.push(q);
    if(q.across&&Math.abs(d)<4){
      if(!p.visited&&p.kind==='cross'&&Math.abs(p.goalX-q.x)<.7&&d>.66){
        space=Math.min(space,d-.76);
      }
      if(q.side!==side&&q.y*side>section(x).half-1.6&&own<1.11){
        // Garder le débouché du passage libre pendant les derniers pas.
        // Le courant qui longe les façades peut continuer à s'écouler.
        const margin=p.kind==='dog'?1.66:.83;
        if(d>margin-.13)space=Math.min(space,d-margin);
        continue;
      }
    }
    if(q.side!==side)continue;
    if(pass!=null&&q.id===pass)passer=q;
    if(group!=null&&q.group===group&&q.kind==='walk')partner=q;
    if(d< -1.2||d>12)continue;
    if(q.dir!==dir||q.pass!=null||q.state!=='walk'||q.kind==='dog'||q.turn)room=false;
    if(q.dir!==dir&&d<5)oncoming=true;
    if(q.dir===dir&&d>0&&Math.abs(q.offset-own)<.57&&(!front||d<(front.x-x)*dir))front=q;
  }

  let volontaire=false;
  if(p.vitrine){
    const pause=versVitrine(p,t,dt,partner);
    target=pause.cible;speed=Math.min(speed,pause.vitesse);
    space=pause.libre;volontaire=pause.arrive;
  }else if(partner){
    ({target,speed}=accompagner(p,partner,own,speed));
  }else{
    if(!passer||(x-passer.x)*dir>1.25||!broad||oncoming)p.pass=null;
    if(p.pass==null&&room&&broad&&front&&p.kind==='run'&&speed>front.speed+.22&&(front.x-x)*dir<3.15){
      const duration=((front.x-x)*dir+1.35)/(speed-front.speed)+.65;
      const end=x+dir*duration*speed;
      // Le plus rapide doit pouvoir se rabattre et la personne en face
      // ne doit pas être forcée de s'arrêter pour laisser finir le geste.
      if(wide(end,side)&&!walkers.some(q=>q!==p&&q!==front&&q.side===side&&
        (q.x-x)*dir>0&&(q.dir!==dir?(q.x-x)*dir<(q.speed+speed)*duration+1:
        (q.group==null||q.group!==front.group)&&Math.abs(q.x-front.x)<2.6)))p.pass=front.id;
    }
    if(p.pass!=null)target=other;
  }
  const margeEpaule=croiser(p,near,t,dt);
  if(margeEpaule&&broad&&(!partner||side*dir<0&&!p.vitrine&&p.duoMode==='file')){
    // Le premier est déjà à l'écart. Seul l'ami près de la bordure
    // gagne encore quelques centimètres, sans croiser les pieds.
    const marge=partner?margeEpaule*.682*smooth(1.634,1.389,p.offset):margeEpaule;
    target=clamp(partner?Math.max(target,own+marge):target+marge,.579,2.025);
  }
  const remaining=(p.goalX-x)*dir;
  if(!p.visited&&(t>=p.until||remaining<-.05))leave(p);
  if(!p.visited&&p.kind==='shelter'&&p.slot==null&&remaining<3)awning(p,walkers,rain);
  const goalDistance=(p.goalX-x)*dir;
  if(!p.visited){
    space=Math.min(space,goalDistance);
    if(goalDistance<2.2)target=own;
  }
  const door=p.toDoor&&side===-1;
  if(door&&p.thresholdX==null&&(p.exitX-x)*dir<2){
    // Deux battants distincts quand une autre personne franchit déjà le seuil.
    const busy=walkers.some(q=>q!==p&&!q.done&&q.side===side&&(
      q.toDoor&&q.exitX===p.exitX&&q.dir!==dir&&Math.abs(q.x-p.exitX)<6||
      q.kind==='shop'&&q.goalX===p.exitX&&Math.abs(q.x-p.exitX)<5||
      Math.abs(q.x-p.exitX)<.7&&(q.rejoin||q.turn||q.offset>1.8)));
    const aile=p.exitX===lieux.pain.v&&dir<0?.684:.86;
    p.thresholdX=busy&&dir*(p.exitX-x)>aile?p.exitX-dir*aile:p.exitX;
  }
  const toExit=((p.thresholdX??p.exitX)-x)*dir;
  if(toExit<2){
    if(door&&p.exitX===lieux.pain.v){
      const sortant=walkers.find(q=>q!==p&&!q.done&&q.side===side&&q.rejoin&&!q.holding&&
        Math.abs(q.x-p.exitX)<.97&&q.offset>own-.19);
      if(sortant&&toExit>.53){
        space=Math.min(space,toExit-.56);
        speed*=.54+.46*smooth(.52,1.56,toExit);
        if(!p.gesture){p.look=dir*side*.71;p.twist=.19*p.look;p.gesture='glance';}
      }
    }
    space=Math.min(space,toExit);
    if(door)target=own;
  }
  for(const q of near){
    if(side!==q.side)continue;
    const d=(q.x-x)*dir;
    if(d<-.78||d>3.5)continue;
    // Le porteur a déjà réservé l'autre battant. Son client peut
    // franchir l'ouverture sous le contrôle de move().
    if(q.holding?.id===p.id)continue;
    if(q.turn||q.state!=='walk'&&!q.across&&Math.abs(q.offset-target)<.59){
      const buffer=(p.kind==='dog'?.82:0)+(q.kind==='dog'&&q.dir!==dir?.82:0);
      if(d>buffer+.66)space=Math.min(space,d-buffer-.77);
    }
    if(d>=0&&q.dir===dir&&Math.abs(q.offset-target)<.55){
      const gap=p.radius+q.radius+(q===partner?.24:.36)+(p.kind==='dog'?.8:0);
      space=Math.min(space,d-gap);
    }
  }
  // La chaussée transversale se vide avant la reprise de son trafic.
  // On ne s'engage que dans les 24 premières secondes, jamais d'arrêt
  // facultatif au milieu, même si les amis viennent de se retrouver.
  const limit=dir>0?359:375;
  const distance=(limit-x)*dir;
  const rouge=distance>=0&&phaseAt(t,signals[0])>=24;
  if(rouge)space=Math.min(space,distance);
  if(distance<0&&distance>-16)speed=Math.max(speed,1.18);
  if(p.blocked>1.5){
    p.pass=null;
    if(!partner)target=own;
    if(!p.visited&&optional&&goalDistance<2.2)leave(p);
    // Deux personnes se rabattent au même endroit. Celle qui se trouve
    // déjà en retrait s'écarte et laisse l'autre finir de passer.
    if(p.offset>own+.08&&walkers.some(q=>q!==p&&q.side===side&&
        Math.abs(q.x-x)<.67&&q.offset<p.offset)&&
      !near.some(q=>q.side===side&&Math.abs(q.x-x)<.66&&q.offset>p.offset)){
      move(p,walkers,0,side*clamp(2.04-p.offset,0,dt),dt);
      if(p.offset>=2.01)p.rejoin=true;
      return;
    }
  }
  // Quand un passant s'est rabattu entre les deux files, ne pas maintenir
  // coûte que coûte le milieu de sa bande. Laisser de la place à l'épaule
  // et rester de ce côté jusqu'au passage du dernier pied.
  if(p.blocked>.375||p.ecart!=null){
    const mur=side*dir<0;
    let autre;
    for(const q of near){
      if(q.side!==side||q.across||q.state!=='walk'||q.turn)continue;
      const d=(q.x-p.x)*dir;
      if(q.dir===dir){
        const recul=p.radius+q.radius+.09-d;
        if(q.ecart!=null&&d>0&&recul>.001&&Math.abs(q.offset-p.offset)<.71){
          p.backward=true;
          move(p,walkers,-dir*Math.min(recul,.47*dt),0,dt);
          return;
        }
        continue;
      }
      if(d<-.68||d>(p.kind==='dog'?1.65:.85))continue;
      if(Math.abs(q.offset-own)>p.radius+q.radius+.09&&
         Math.abs(q.offset-p.offset)>p.radius+q.radius+.09)continue;
      if(!autre||Math.abs(d)<Math.abs(autre.x-p.x))autre=q;
    }
    if(autre){
      const marge=p.radius+autre.radius+.092;
      const cote=mur?1:-1;
      // L'abscisse de la bordure change à l'approche du carrefour.
      // Les sacs s'évitent en mètres et non en distance au trottoir.
      const separation=cote*side*(p.y-autre.y);
      const ecart=p.offset+cote*(marge-separation);
      target=clamp(mur?Math.max(own,ecart):Math.min(own,ecart),.52,broad?1.98:1.41);
      const retrait=(autre.x-p.x)*p.dir;
      p.ecart=autre.id;
      if(!p.gesture){
        p.gesture='glance';
        p.expression=.61*smooth(-.62,.21,retrait);
        p.look=p.expression*Math.sign(dir*(p.y-autre.y));
        p.twist=.55*p.look;
      }
      // Si les deux épaules sont déjà engagées du mauvais côté, libérer
      // d'abord l'espace longitudinal. Les personnes derrière font place.
      if(retrait>=0&&retrait<marge-.001&&separation<.02){
        const recul=Math.min(marge-retrait,.47*dt);
        p.backward=true;
        move(p,walkers,-p.dir*recul,0,dt);
        return;
      }
      if(retrait>=0&&separation<marge-.04&&Math.abs(target-p.offset)>.008){
        const deplacer=clamp(side*(target-p.offset),-dt*.79,dt*.79);
        move(p,walkers,0,deplacer,dt);
        return;
      }
    }else p.ecart=undefined;
  }
  if(!p.visited&&p.kind==='cross'&&!oncoming&&goalDistance<1.54){
    // Marcher en biais dans le dernier appui plutôt que pivoter sur place.
    const avance=smooth(1.54,.02,goalDistance);
    const bord=curb(x,side),angle=p.checkBike?.aside??0;
    target+=(bord+Math.min(.24,own-bord)-target)*avance*.82-angle*avance;
    target=Math.max(bord,target);
    p.corner=side*dir*.51*avance;
  }
  const obstacle=p.eviter??p.obstacle;
  if(obstacle!=null&&target<.91&&!oncoming&&!partner&&
     !near.some(q=>q.side===side&&Math.abs(q.offset-.91)<.58)){
    target+=(p.eviter!=null?.29:.2)*smooth(3.5,1.1,Math.abs(obstacle-x));
  }
  if(p.eviter!=null&&(p.eviter-x)*dir< -3.5)p.eviter=undefined;
  if(side<0&&Math.abs(x-etal)<2.65){
    // L'étal occupe la troisième bande. Préparer l'épaule et la
    // chaussure en amont et rester dehors jusqu'au dernier pas.
    const plafond=lieux.pain.u-fournil.bord-section(x).east-p.radius-.13;
    target=Math.min(target,2.05-(2.05-plafond)*passage(x+dir*.28,side));
  }
  const advance=Math.max(0,Math.min(space,dt*Math.min(speed,p.v+dt*1.94)));
  const devanture=side<0&&Math.abs(x-lieux.pain.v);
  if(advance>.008&&devanture>1.8&&devanture<6.56&&p.kind==='walk'&&
    !partner&&!p.courier&&!p.receiver&&!p.mission&&toExit>1.94&&
    (p.finGeste||p.immobile!=null)&&reprendreFile(p,t)){
    p.v=0;
    return;
  }
  const dy=side*(section(x+dir*advance).half+target)-p.y;
  // Même longueur de pas dans le petit arc devant l'étal. Une
  // correction transversale a déjà consommé une partie de l'avance.
  const contour=side<0&&Math.abs(x-etal)<2.65&&Math.abs(dy)<.12&&advance>Math.abs(dy);
  const dx=dir*(contour?Math.sqrt(advance*advance-dy*dy):advance);
  // Le jeu de la laisse dépend du voisinage du chien, décalé du maître.
  move(p,p.kind==='dog'?walkers:near,dx,clamp(dy,-.94*dt,.94*dt),dt);
  // L'attente au feu ne doit jamais provoquer une manoeuvre de dégagement.
  p.feu=rouge&&Math.abs(limit-p.x)<=.01;
  p.blocked=!volontaire&&p.v<.02&&Math.abs(distance)>.01?p.blocked+dt:0;
  const left=((p.thresholdX??p.exitX)-p.x)*dir;
  if(door&&left<.6){
    const turn=Math.PI*.5*(1-smooth(0,.6,left));
    p.faceX=dir*Math.cos(turn);p.faceY=side*Math.sin(turn);
  }
  if(left<.01){
    if(door){
      p.entering=true;p.turn=true;p.faceX=0;p.faceY=side;
      p.seuilU=seuils.get(p.exitX);
    }else p.done=true;
  }
}

// Les deux diagonales du trot alternent à chaque demi-foulée. Mesurer
// celle du chien, qui peut encore avancer quand son maître s'arrête.
function trotter(p,dt){
  const u=p.lastDogU,v=p.lastDogV;
  const du=section(p.dogX).centre-p.dogY-u,dv=p.dogX-v;
  const distance=Math.hypot(du,dv),phase=p.dogPhase,yaw=p.dogYaw;
  const moving=distance>.0001;
  p.lastDogU=u+du;p.lastDogV=v+dv;
  const angle=Math.atan2(du,dv)-yaw;
  if(moving)p.dogYaw+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-4*dt,4*dt);
  const step=pasDuChien*p.height/1.76,reach=moving?.5*step/distance:0;
  if(!p.dogRight){
    p.dogLeft={u:u-du*reach,v:v-dv*reach,yaw,phase:-1};
    p.dogRight={u:u+du*reach,v:v+dv*reach,yaw,phase:0};
  }
  p.dogPhase=moving?phase+distance/step:Math.min(Math.ceil(phase),phase+dt*4);
  // L'empreinte désigne le milieu des deux pattes au sol, en mètres.
  for(let i=Math.floor(phase)+1;i<=p.dogPhase;i++){
    const k=(i-phase)/(p.dogPhase-phase);
    p[i%2?'dogLeft':'dogRight']={u:u+du*(k+reach),v:v+dv*(k+reach),
      yaw:yaw+(p.dogYaw-yaw)*k,phase:i};
  }
}

export function avancerPietons(walkers,t,dt,rain=0,cars=[]){
  const near=[];
  observer(walkers,cars,t,rain);
  for(const p of walkers)if(!p.done){
    // L'abri et la portière peuvent décaler l'origine après la création.
    // Le premier appui appartient au vrai départ, sans pas fictif jusque-là.
    if(p.gait==null){p.lastU=section(p.x).centre-p.y;p.lastV=p.x}
    p.corner=0;
    reagir(p,walkers,t,dt,rain,cars);
    bord(p,walkers,cars,t);
  }
  compagnons(walkers,t,dt,rain,(x,side,enfant)=>wide(x,side)&&!(!enfant&&side<0&&Math.abs(x-etal)<2.21));
  flaner(walkers,t);
  for(const p of walkers){
    if(p.done||p.episode||p.holding)continue;
    if(p.kind==='dog'){
      const gene=p.blocked>.375&&walkers.some(q=>q!==p&&!q.done&&q.side===p.side&&
        Math.abs(q.x-p.dogX)<.78&&Math.abs(q.y-p.dogY)<.91);
      p.rappel=gene?1.38:Math.max(0,(p.rappel??0)-dt);
    }
    if(p.state==='walk')along(p,walkers,t,dt,rain,near);
    else if(p.state==='intent'){
      if(p.ready!=null){
        const angle=smooth(.49,.08,p.ready-t);
        p.balance+=clamp(p.style.dominant*.46*angle-p.balance,-dt*1.57,dt*1.57);
      }
      move(p,walkers,0,-p.side*clamp(p.offset-.34,0,.68*dt),dt);
    }else if(p.state==='cross'){
      const gap=p.side*p.y+section(p.x).half;
      const busy=gap<1.3&&walkers.some(q=>!q.done&&q.side!==p.side&&
        Math.abs(q.x-p.x)<(q.kind==='dog'?1.48:.66)&&q.offset<1.11);
      const d=busy?Math.max(0,gap-.12):gap+.49;
      const vitesse=Math.min(Math.max(1.24,p.speed),Math.max(.171,p.v)+dt*p.style.demarrage);
      const entree=smooth(-.52,.23,p.offset);
      const biais=p.checkBike&&!walkers.some(q=>q!==p&&q.across&&Math.abs(q.x-p.x)<.98)?
        p.dir*dt*.165*entree:0;
      move(p,walkers,biais,-p.side*Math.min(d,dt*vitesse),dt);
      if(!busy)p.corner=-p.side*p.dir*.839*smooth(.63,-.58,gap);
      if(p.side*p.y<=-section(p.x).half-.48){
        p.side=-p.side;p.across=false;
        p.offset=.49;
        leave(p);
        p.rejoin=true;
        p.faceX=0;p.faceY=p.side;
      }
    }else{
      if(p.dernierPas!=null&&p.state==='shop'&&p.dernierPas<t){p.v=0;p.dernierPas=null;}
      if(p.state!=='shop'||!avancerFile(p,walkers,t,dt,move))ajuster(p,walkers,t,dt,move);
      pause(p,walkers,t,rain);
    }
  }
  for(const p of walkers)if(!p.done||p.entering&&p.seuilU!=null){
    if(p.kind==='dog')trotter(p,dt);
    avancerAppuis(p,dt);
    if(p.finGeste)achever(p,t);
    orienter(p,t,dt);
  }
}
