import {rainIntensity} from './shared/weather.js';
import {feelsLike} from './shared/npc/wardrobe.js';
import {umbrellaNeed,carryingHands,opening} from './shared/npc/umbrella.js';
// Une simulation pour les deux trottoirs, la file, les carrefours et les
// passages. En amont du cadre, les retardataires restent dans la file.
import {mix,smooth} from './odilon-stage.js';
import {sun} from './odilon-soleil.js';
import {typical} from './odilon-meteo.js';
import {cle,tirage} from './odilon-hasard.js';
import {section,signals} from './odilon-voie.js';
import {activity,lengths,passing,phaseAt,signalAt,vehicle} from './odilon-trafic.js';
import {departs} from './odilon-departs.js';
import {pieton,avancerPietons} from './odilon-trottoir.js';
import {familles} from './odilon-duos.js';
import {lieux,passagePorte} from './odilon-adresses.js';
import {vehicule,avancerTrafic,passageLibre} from './odilon-file.js';
import {transversale,traverser} from './odilon-conduite.js';
import {livraisons} from './odilon-livraisons.js';
import {echanges} from './odilon-trajets.js';
import {relever} from './odilon-souvenirs.js';
import {programme} from './odilon-routines.js';
import {immeubles} from './odilon-foyers.js';
import {sol} from './odilon-appuis.js';
import {servir,admettre} from './odilon-commerces.js';
import {croiser,presenter} from './odilon-cercle.js';
import {priorites,decider,ressortir} from './odilon-imprevus.js';
import {tenue,choisirTenue} from './odilon-vestiaire.js';
import {stationner} from './odilon-stationnement.js';

const dt=1/8;
function meteo(sec,report){
  const at=sec*1000,day=sun(at),local=typical(at,day);
  const age=report?(at-report.at)/60000:-1;
  const w=age>=0?1-smooth(20,80,age):0;
  const snow=mix(local.snow,report?.snow??0,w);
  const rain=rainIntensity(mix(local.rate,report?.rate??0,w),snow);
  const temperature=mix(local.temperature,report?.temperature??local.temperature,w);
  return {...activity({...day,rain,snow}),rain,temperature,snow,gust:mix(local.gust,report?.gust??local.gust,w)};
}

function enter(a,t,walkers,cars,flow){
  if(a.type){
    const last=cars.at(-1),v=a.v??238;
    const gap=last?last.v-v-(lengths[a.type]+lengths[last.type])*.5:Infinity;
    if(gap<Math.max(2,1.2*(last?.speed??0)))return false;
    const car=vehicule(a);
    if(gap<car.speed*2)car.speed=Math.min(car.speed,last.speed);
    cars.push(car);
  }else{
    if(a.person!=null&&walkers.some(p=>p.person===a.person))return false;
    const dogX=a.kind==='dog'?a.x+.82*a.dir:undefined;
    if(walkers.some(p=>p.side===a.side&&(
      Math.abs(p.x-a.x)<1.15||p.kind==='dog'&&Math.abs(p.dogX-a.x)<.68||
      dogX!=null&&(Math.abs(p.x-dogX)<.68||p.kind==='dog'&&Math.abs(p.dogX-dogX)<.68)
    )))return false;
    const p=pieton(a);
    if(p.mood){
      const lien=p.memory?.[p.partner];
      p.speed*=1+.065*(p.mood.energy-.68)-.026*p.mood.stress;
      if(lien&&p.kind==='meet'){
        p.wait=Math.max(6,p.wait+5*(p.character.patience-.5)+4*(lien.trust-.7)-18*lien.resentment);
        p.duration*=.75+.31*lien.affection+.27*p.mood.openness;
        if(lien.resentment>.32)p.together=false;
      }
    }
    p.start=t;
    p.originX=p.x;
    priorites(p,t);
    // Le parapluie récupéré s'ouvre en sortant, une seule fois.
    if(a.recovered==='parapluie'&&flow.rain>=.18)p.averse=t;
    if(p.mission)p.duration=p.mission==='glove'?2.9:14.5;
    // Quelqu'un qui découvre l'averse depuis le porche se retire d'un
    // demi-pas, sur le côté libre. Les rendez-vous gardent leur heure.
    if(flow.rain>.37&&!a.recovered&&a.fromDoor&&a.side===-1&&a.kind==='walk'&&a.group==null&&
       tirage(p.person,516)<.32){
      const retrait=a.x-.84*a.dir;
      if(!walkers.some(q=>q.side===a.side&&
        (Math.abs(q.x-retrait)<1.02||Math.abs(q.dogX-retrait)<.71||Math.abs(q.exitX-a.x)<.8&&Math.abs(q.x-a.x)<4))){
        p.x=retrait;p.y=-section(retrait).half-2.03;p.v=0;p.faceX=0;p.faceY=1;
        p.state='threshold';p.end=t+2.7+tirage(p.id,518)*5.3;
      }
    }
    const ressenti=feelsLike(flow.temperature,flow.rain,flow.gust)+4*(tirage(p.person,512)-.5);
    p.outfit=ressenti<9?'winter':ressenti>20?'summer':a.outfit??'mid';
    if(a.closet){
      p.garment=choisirTenue(a.closet,a.day,flow,a.usage);
      p.coat=p.garment.coat;p.outfit=p.garment.outfit;
    }
    const patience=tirage(p.person,796);
    p.hesitation=.35+.7*patience+(tirage(p.id,797)<.09?1.64:0);
    walkers.push(p);
  }
  return true;
}

// Avant l'orientation vers le bord, le conducteur ne connaît pas la
// destination du marcheur. Un pas visible suffit pour préparer le freinage.
function negotiate(walkers,cars,t){
  const visible=[];
  for(const p of walkers){
    if(p.state==='intent'){
      const s=signals.find(s=>Math.abs(p.x-s.crossing)<2);
      if(s&&(phaseAt(t,s)<39||phaseAt(t,s)>62))continue;
      p.ready??=t+p.hesitation;
      const busy=walkers.some(q=>q!==p&&Math.abs(q.x-p.x)<.65&&
        (q.state==='cross'||q.side!==p.side&&q.offset<.5));
      if(!busy&&t>=p.ready&&passageLibre(cars,p.x))p.state='cross';
    }
    if(p.state==='cross'||p.state==='intent')visible.push(p);
  }
  return visible;
}

// Les voitures des rues transversales se présentent sur le rouge. Un
// véhicule ou un marcheur encore dans le carrefour retarde leur départ.
function carrefours(state,t,seed){
  const {cars,walkers,flow,side}=state;
  for(const s of signals){
    const phase=phaseAt(t,s);
    if(phase<43||phase>=67)continue;
    const i=Math.floor((phase-43)/6);
    const base=cle(seed,Math.floor((t-s.offset)/72)),id=cle(base,800+s.offset+i);
    const prevu=43+i*6+tirage(id,67)*1.5;
    if(tirage(id,66)>flow.cars||phase<prevu||state.last.get(s)===id)continue;
    if(side.some(a=>Math.abs(a.v-s.side)<1&&t-a.at<a.libre)||
       cars.some(a=>Math.abs(a.v-s.side)<6||s.offset&&a.v>546)||
       walkers.some(p=>Math.abs(p.x-s.side)<4))continue;
    const dir=s.offset||tirage(id,68)<.5?1:-1;
    const type=vehicle(id,flow),trajet=transversale(type,tirage(id,69),flow.slow,phase-prevu>.25);
    if(phase+trajet.libre>71.75)continue;
    const v=s.side+.22*tirage(id,70);
    side.push({id,at:t,dir,v,z:section(v).z,type,...trajet,angle:dir*Math.PI/2,brake:0});
    state.last.set(s,id);
  }
  while(side.length&&t-side[0].at>side[0].libre)side.shift();
}

function evolve(state,seed,report,agenda,since){
  const t=state.next;
  state.next+=dt;
  const {cars,walkers,pending,settings}=state;
  const firstArrival=walkers.length;
  const minute=Math.floor(t/60);
  if(minute!==state.minute){
    state.minute=minute;
    state.flow=meteo(t,report);
    pending.push(...agenda(seed,minute,since,state.history,settings??state.expanded,state.flow));
    if(agenda===departs){
      state.plan=programme(seed,t,since,state.history,settings).plan;
      pending.sort((a,b)=>a.at-b.at||a.id-b.id);
    }
  }else if(t%10===0){
    state.flow=meteo(t,report);
  }
  if(agenda===departs){
    servir(state,t);
    stationner(state,seed,t);
  }
  for(let i=0;i<pending.length&&pending[i].at<=t;){
    const a=pending[i];
    if(enter(a,t,walkers,cars,state.flow)||t-a.at>60)pending.splice(i,1);
    else i++;
  }
  if(agenda===departs)carrefours(state,t,seed);
  const crossings=negotiate(walkers,cars,t);
  avancerTrafic(cars,crossings,t,dt,state.flow.slow);
  livraisons(cars,walkers,t,dt,state.flow);
  echanges(cars,walkers,t,dt,state.flow);
  // Régler l'allure une seule fois à l'arrivée, y compris à la descente
  // d'un véhicule. La circulation et la course gardent leur propre vitesse.
  // Habiller une seule fois à l'arrivée, y compris les sorties de véhicule.
  if(state.plan){
    for(const a of cars)if(a.rider&&!a.lookbook){
      a.lookbook=tenue({...a.journey?.who,type:a.type,id:a.id},state.plan,state.flow);
    }
    for(const p of walkers)if(!p.lookbook&&!p.garment)p.lookbook=tenue(p,state.plan,state.flow);
    for(const a of state.side)if(!a.lookbook&&['bike','kick','scooter'].includes(a.type))
      a.lookbook=tenue(a,state.plan,state.flow);
  }
  const scale=settings?.speedScale??1;
  if(scale!==1)for(let i=firstArrival;i<walkers.length;i++){
    const p=walkers[i];
    if(p.kind==='run')continue;
    p.speed*=scale;
    p.v*=scale;
  }
  for(const a of cars)if(a.journey&&a.missedV!=null)
    relever(state.events,{id:a.id,resident:a.journey.who.resident,blocked:6,vers:a.journey.place},state.next);
  if(agenda===departs){
    if(t%.5===0){
      decider(state,state.plan,t);
      croiser(state,t);
    }
    presenter(state,t);
  }
  // Après le contrôle du dernier appui au seuil, le client finit
  // de marcher dans le magasin sans retenir la file sur le trottoir.
  if(state.entres.length){
    avancerPietons(state.entres,t,dt,state.flow.rain,[]);
    state.entres=state.entres.filter(p=>!p.done);
  }
  avancerPietons(walkers,t,dt,state.flow.rain,cars);
  while(cars.length&&cars[0].v>575)cars.shift();
  for(let i=walkers.length-1;i>=0;i--){
    const p=walkers[i];
    const dedans=p.done&&p.entering&&p.exitX===lieux.pain.v&&p.seuilU!=null;
    if(dedans)state.entres.push({...p,dedans:true,done:false});
    if(p.resident)relever(state.events,p,state.next);
    if(!dedans&&p.entering&&p.done&&p.seuilU!=null)state.portes={...state.portes,[p.exitX]:state.next};
    if(p.commerce&&p.done)admettre(state,p,state.next);
    if(p.reprise&&p.done)ressortir(state,p,state.next);
    if(p.done||p.x>556&&p.dir>0||p.x<258&&p.dir<0)walkers.splice(i,1);
  }
}

function walker(p,t){
  const {x,y,faceX,faceY}=p;
  const u=section(x).centre-y;
  const dedans=p.seuilU!=null&&p.exitX===lieux.pain.v;
  const exit=p.entering?dedans?1-smooth(1.217,1.426,u-p.seuilU):
    p.seuilU!=null?1-smooth(.027,.421,u-p.seuilU):1-smooth(1.63,2.03,p.offset):
    p.toDoor||p.exitX===undefined?1:smooth(0,1.15,Math.abs(p.exitX-x));
  const arrivee=p.seuilSortie!=null&&p.rejoin&&p.state==='walk'?
    (p.originX===lieux.pain.v?1:smooth(.226,.009,u-p.seuilSortie)):smooth(0,.63,t-p.start);
  const alpha=exit*arrivee*(1-smooth(553,556,x));
  return {...p,type:'walk',u,v:x,z:sol(u,x),
    angle:p.heading??Math.atan2(-faceY,faceX),distance:p.step,speed:p.v,preferred:p.speed,
    alpha,time:t};
}
function poses(state){
  const t=state.next;
  const actors=[];
  for(const car of state.cars){
    if(car.v<272)continue;
    const a={...car,z:section(car.v).z};
    if(a.v>=554)Object.assign(a,passing(car,0));
    actors.push(a);
  }
  for(const p of state.walkers)if(p.x>272)actors.push(walker(p,t));
  for(const p of state.entres)actors.push(walker(p,t));
  for(const a of state.side){
    if(t-a.at<=a.libre)actors.push({...a,...traverser(a,t-a.at)});
  }
  return actors;
}

// Deux bornes du pas, jamais d'extrapolation. Même appui et même
// clignotant à l'instant demandé, quelle que soit la cadence du dessin.
const dims=['u','v','z','x','y','step','dogX','dogY','dogPhase','dogYaw','distance','speed','pedal','alpha','time',
  'curvature','yawTravel','frontLeft','frontRight','plant','brace','push','checkLead','heel','toeOffset',
  'expression','look','hunch','twist','fruitX','fruitY','fruitZ','idlePhase','releaseHand','balance',
  'load','cadence','lengthStep','gait','drive','rise','grasp','reach',
  'headTurn','chestTurn','speechHand','gaze','readPhone','ranger'];
function interpolate(a,b,k){
  const out={...a};
  if(!b)return out;
  for(const key of dims)if(a[key]!=null&&b[key]!=null)out[key]=mix(a[key],b[key],k);
  // Un changement de pied peut tomber entre deux bornes de la simulation.
  // Conserver l'empreinte précédente jusqu'à l'instant précis du contact.
  if(a.type==='walk'){
    // Un nouveau regard peut commencer à pleine intensité sans
    // rouvrir le coude qu'on vient de baisser. Les deux gestes ont
    // chacun leur propre horloge, même entre deux pas de simulation.
    if(a.gesture!==b.gesture){
      if(a.idlePhase>0){
        out.expression=a.expression*(1-k);
        out.idlePhase=mix(a.idlePhase,1,k);
        out.releaseHand=(a.releaseHand??1)*(1-k);
      }else if(b.idlePhase>0&&(a.gesture==='look'||!a.gesture)){
        out.gesture=b.gesture;out.idleHand=b.idleHand;
        out.expression=b.expression*k;out.idlePhase=b.idlePhase*k;
        out.wallReach=b.wallReach;
      }
    }
    if(a.dogLeft&&b.dogLeft){
      out.previousDogPhase=a.dogPhase;
      for(const field of ['dogLeft','dogRight']){
        if(b[field].phase<=out.dogPhase)out[field]=b[field];
        else if(!out.dogNext||out.dogNext.phase>b[field].phase)out.dogNext=b[field];
      }
    }
    out.previousGait=a.gait;
    if(b.rightFoot!==a.rightFoot){
      if(b.rightFoot.phase<=out.gait)out.rightFoot=b.rightFoot;
      else out.nextRight=b.rightFoot;
    }
    if(b.leftFoot!==a.leftFoot){
      if(b.leftFoot.phase<=out.gait)out.leftFoot=b.leftFoot;
      else out.nextLeft=b.leftFoot;
    }
  }
  const angle=b.angle-a.angle;
  out.angle+=Math.atan2(Math.sin(angle),Math.cos(angle))*k;
  return out;
}

// Seuls les départs admis dans l'intervalle de rendu peuvent ouvrir
// le battant. Un passant qui attend encore à l'intérieur ne l'actionne
// pas. La porte finit de glisser après le passage des épaules.
function battants(bornes,t){
  const largeur={};
  for(const [v,fin] of Object.entries(bornes[0].portes))
    if(t-fin<.76)largeur[v]=smooth(.76,.076,t-fin);
  for(const pose of bornes)for(const p of pose.sorties){
    const v=p.originX;
    largeur[v]=Math.max(largeur[v]||0,smooth(0,1,passagePorte(v,t-p.start)));
  }
  return largeur;
}

export function quartier(seed,agenda=departs,since,history,profile){
  const settings=profile&&typeof profile==='object'?Object.freeze({...profile}):undefined;
  let state,tick,begin,end,bulletin,book,events,stationnes,comptoir;
  // Conserver cinq huitièmes de seconde, soit le vol d'une chaussure.
  // Une même simulation, une seule évolution par pas. Le rendu peut
  // joindre deux vraies empreintes, même après un changement de cap.
  const bornes=[];
  function initial(anchor){
    return {anchor,portes:{},entres:[],next:Math.floor((anchor-420)/60)*60,cars:[],walkers:[],pending:[],side:[],
      history,settings,expanded:profile===true,events:new Map(),last:new Map()};
  }
  return (time,weather,report)=>{
    const at=Math.floor(time*8)/8;
    // Au retour après une absence on reconstitue au moins sept minutes,
    // feux et livraisons compris. En lecture continue, ne jamais remplacer
    // une file déjà visible par une autre issue d'un historique plus court.
    const anchor=Math.floor((at+seed%180)/180)*180-seed%180;
    if(!state||at<tick||at-tick>60&&anchor!==state.anchor){
      state=initial(anchor);
      bulletin=report?.at;
      begin=null;bornes.length=0;
    }else{
      if(anchor!==state.anchor){
        state.anchor=anchor;
        const oldest=Math.floor((anchor-420)/60)*60;
        for(const [key,e] of state.events)if(e.at<=oldest)state.events.delete(key);
      }
      if(bulletin!==report?.at){
        // Le nouveau bulletin vaut pour la suite. Conserver les deux
        // poses déjà calculées, même s'il arrive entre deux dessins.
        state.flow=meteo(state.next,report);
        bulletin=report?.at;
      }
    }
    if(tick!==at||!begin){
      while(state.next<at)evolve(state,seed,report,agenda,since);
      tick=at;
      if(agenda===departs)book=programme(seed,at,since,history,settings);
      while(bornes.length&&bornes[0].at<at)bornes.shift();
      while(state.next<=at+.625){
        const pose=poses(state);
        const sorties=pose.filter(p=>p.seuilSortie!=null&&p.start===state.next-dt);
        bornes.push({at:state.next,pose,sorties,parId:new Map(pose.map(p=>[p.id,p])),
          events:[...state.events.values()],stationnes:state.cars.stationnes,comptoir:state.comptoir,portes:state.portes});
        evolve(state,seed,report,agenda,since);
      }
      ({pose:begin,events,stationnes,comptoir}=bornes[0]);
      end=bornes[1].parId;
    }
    const actors=begin.map(a=>{
      const b=interpolate(a,end.get(a.id),(time-at)*8);
      if(b.type==='walk'){
        // Les bornes ultérieures ne décident ni du regard ni du passage
        // au feu. Seule la destination du pied déjà levé nous intéresse.
        if(b.gait!=null)for(let i=2;i<bornes.length;i++){
          const pose=bornes[i].parId.get(b.id);
          if(!pose)break;
          if(!b.nextRight&&pose.rightFoot?.phase>b.gait)b.nextRight=pose.rightFoot;
          if(!b.nextLeft&&pose.leftFoot?.phase>b.gait)b.nextLeft=pose.leftFoot;
          if(b.nextLeft&&b.nextRight)break;
        }
        const libre=carryingHands(b.cargo,true).handle&&b.kind!=='run'&&b.kind!=='dog'&&b.kind!=='phone'&&
          !b.abandoned&&!['threshold','lock','unlock','phone'].includes(b.state);
        const range=b.state==='threshold'||b.state==='shelter'||b.reprise||b.sansParapluie||b.commerce?.tache==='balai';
        const seuil=b.recovered==='parapluie'?0:tirage(b.person,507);
        const besoin=umbrellaNeed(weather.rain,seuil,weather.speed);
        const secouer=b.apresPluie==null?0:1-smooth(.5,2.4,time-b.apresPluie);
        b.umbrella=libre&&!range?Math.max(besoin,secouer):0;
        if(b.umbrella>.35){
          const ouvrir=smooth(.04,1.08,time-(b.averse??b.start));
          const abri=b.kind==='shelter'&&!b.visited&&b.slot!=null?
            smooth(.06,1.84,Math.abs(b.goalX-b.v)):1;
          const geste=opening(Math.min(ouvrir,abri,b.entering?1-smooth(1.34,2,b.offset):1,
            b.apresPluie==null||besoin>.35?1:secouer));
          b.ouverture=geste.open;
          b.levee=geste.lift;
        }
      }
      return b;
    });
    const facades=book?immeubles(book,time,actors,weather,events,comptoir,battants(bornes,time)):[];
    const interieur=[];
    for(let i=actors.length-1;i>=0;i--)if(actors[i].dedans)interieur.push(...actors.splice(i,1));
    familles(actors);
    return {actors,interieur,events,stationnes,facades,
      signals:signals.map(s=>signalAt(time,s)),time};
  };
}
