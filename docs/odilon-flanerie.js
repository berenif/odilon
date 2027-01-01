// Une pause au bord d'une vitrine ne remplace jamais la destination.
// Conserver l'état de marche et l'ordre des visites. Les mêmes voisins
// et les mêmes contrôles de passage qu'en marche décident de la reprise.
import {clamp,mix,smooth} from './odilon-stage.js';
import {lieux} from './odilon-adresses.js';
import {distraction} from './shared/npc/attention.js';
import {weightShift} from './shared/npc/social.js';

const disponible=p=>p&&p.kind==='walk'&&p.visited&&p.state==='walk'&&!p.done&&
  !p.turn&&!p.rejoin&&!p.entering&&!p.across&&!p.holding&&!p.episode&&
  !p.mission&&!p.courier&&!p.receiver&&!p.cargo&&!p.infant&&p.pass==null;
const espace=(p,q)=>!q.done&&q.side===p.side&&q!==p&&p.duoPartner!==q.id;
const distance=(p,v)=>(v-p.x)*p.dir;

function proposer(p,q,gens,t){
  if(p.vuVitrine||p.side!==-1||!disponible(p)||!disponible(q)||
    p.duoMode!=='side'||q.offset>=p.offset||p.offset<1.78||Math.min(p.height,q.height)<1.5)return;
  // De la baie libre au présentoir. À droite de l'étal il faut aussi
  // laisser passer une personne qui se tourne pour ressortir du magasin.
  const devant=lieux.pain.v-p.dir*(p.dir>0?2.654:5.34);
  const suivant=devant+p.dir*1.186;
  const reste=distance(p,devant);
  if(reste>4.38||reste<3.86||distance(q,suivant)<3.15)return;
  p.vuVitrine=q.vuVitrine=true;
  const voisins=gens.filter(a=>espace(p,a)&&Math.abs(a.x-devant)<12.65);
  const proche=voisins.some(a=>Math.abs(a.x-devant)<2.78||
    a.dir===p.dir&&distance(p,a.x)<.36&&distance(p,a.x)>-7.98);
  const choix=distraction(p.person,q.id,p.speed,proche?2:voisins.length>1?1:0,
    p.character,p.gesture==='talk');
  if(!choix)return;
  p.avisVitrine={at:t,fin:t+choix.glance};
  if(!choix.pause||proche||p.blocked||q.blocked||
     distance(p,p.exitX??p.x)<10.3||distance(q,q.exitX??q.x)<10.3)return;
  const instant=t+reste/p.speed;
  // Seul le couloir côté chaussée est libre pour l'arrivant. Anticiper
  // aussi la laisse du chien et les bras occupés par les livraisons.
  if(voisins.some(a=>Math.abs(a.x+a.dir*a.v*(instant-t)-devant)<5.16&&
    (a.dir===p.dir||a.offset>.94||a.kind==='dog'||a.courier||a.receiver||a.mission)))return;
  const halte={at:t,fin:t+11.89,delai:choix.hold,qui:p.id,demi:choix.delay};
  p.vitrine={...halte,x:devant};
  q.vitrine={...halte,x:suivant};
  p.avisVitrine=null;
}

function ouvrir(p,q,gens,t){
  const a=p.vitrine,b=q?.vitrine;
  const annuler=()=>{
    for(const a of [p,q])if(a?.vitrine){
      a.vitrine=null;a.vitrineDepuis=undefined;
      if(!a.turn&&!a.rejoin&&!a.episode){a.faceX=a.dir;a.faceY=0}
    }
  };
  if(!disponible(p)||!disponible(q)||!b||q.duoPartner!==p.id||
    t>a.fin||p.blocked>.48||q.blocked>.48){annuler();return}
  const proche=gens.some(r=>espace(p,r)&&Math.abs(r.x-a.x)<3.82&&
    (r.dir===p.dir||r.mission||r.courier||r.receiver||r.rejoin||r.entering));
  if(proche&&a.part==null){annuler();return}
  if(a.part!=null){
    if(t>b.part+.75)annuler();
    return;
  }
  if(distance(p,a.x)>.035||distance(q,b.x)>.035)return;
  const vide=gens.every(r=>!espace(p,r)||Math.abs(r.x-p.x)>4.16||
    (r.x-p.x)*r.dir>.78||r.offset<.91&&(r.x-p.x)*r.dir>.21);
  const pret=a.pret??t;
  if(vide&&t-pret>a.delai*.61){
    // Le premier pas de l'ami suit le déplacement du visiteur. Le
    // léger décalage garde la file en mouvement le long de l'étal.
    p.vitrine={...a,part:t+.736};
    q.vitrine={...b,part:t+.863+a.demi*.466};
  }else if(!a.pret)p.vitrine={...a,pret:t};
}

export function flaner(gens,t){
  for(const p of gens){
    if(p.vitrine){
      if(p.vitrine.qui===p.id)ouvrir(p,gens.find(q=>q.id===p.duoPartner),gens,t);
      else if(p.duoPartner!==p.vitrine.qui||t>p.vitrine.fin)p.vitrine=null;
    }else if(p.duoPartner!=null&&!p.vuVitrine&&p.side===-1&&p.offset>1.78&&
      Math.abs(p.x-lieux.pain.v)<10.2){
      proposer(p,gens.find(q=>q.id===p.duoPartner),gens,t);
    }
    const a=p.avisVitrine;
    if(a&&t>=a.fin)p.avisVitrine=null;
    else if(a&&disponible(p)){
      const vu=smooth(a.at,a.at+.26,t)*smooth(a.fin,a.fin-.31,t);
      p.look=-p.side*p.dir*.864*vu;p.twist=.19*p.look;
    }
  }
}

export function versVitrine(p,t,dt,ami){
  const a=p.vitrine,reste=distance(p,a.x),curieux=a.qui===p.id;
  const fin=a.part??Infinity,depart=t>=fin;
  const arrive=reste<.02&&!depart;
  const voit=smooth(a.at+(curieux?0:1.91),a.at+(curieux?.56:2.57),t);
  const tourne=voit*smooth(1.43,.13,reste)*smooth(.08,.72,fin-t);
  const retour=smooth(curieux?.74:.974,.162,fin-t)*smooth(-.71,-.09,fin-t);
  const sens=-p.side*p.dir;
  if(!p.gesture||['talk','listen','glance','look'].includes(p.gesture)){
    p.look=sens*((curieux?.97:1.19)*voit*smooth(.107,curieux?.77:1.08,fin-t)-.76*retour);
    p.twist=.34*p.look;
    p.gaze=(curieux?.115:.03)*tourne;
    p.gesture='look';p.expression=voit*smooth(-.23,.14,fin-t);
    p.faceX=p.dir*Math.cos(tourne*(curieux?.928:.748));
    p.faceY=p.side*Math.sin(tourne*(curieux?.928:.748));
    p.corner=-.365*sens*retour;
  }
  if(arrive){
    p.vitrineDepuis??=t;
    const vise=(curieux?-1:1)*.875*smooth(curieux?.33:-.254,.701,t-p.vitrineDepuis)*smooth(.067,.732,fin-t);
    p.balance+=clamp(vise+.116*weightShift(p.person,a.qui,t-p.vitrineDepuis,fin-t)-p.balance,-dt*3.1,dt*3.1);
  }
  // D'abord le visiteur, puis son ami se placent devant la baie.
  // Le léger décalage entre les deux reste suffisant pour repartir.
  const avant=smooth(curieux?3.79:4.83,curieux?1.54:2.17,reste);
  const retrait=curieux?.354*smooth(2.32,.527,reste)-.145*smooth(.609,.113,reste):0;
  const couloir=curieux?1.758:1.172;
  const ligne=mix(curieux?1.99:1.35,couloir,avant)-retrait;
  // L'ami finit son pas à côté. Attendre d'avoir un appui de
  // retard avant de s'engager derrière lui sur la même bande.
  const manque=curieux&&ami&&!depart?smooth(1.043,.717,distance(p,ami.x)):0;
  const place=manque?Math.max(ligne,Math.min(1.99,ami.offset+.621)):ligne;
  const cible=mix(ligne,place,manque)+(1.35-ligne)*smooth(.17,.821,t-fin);
  const departLent=.217+.783*smooth(0,.775,t-fin);
  const frein=Math.sqrt(Math.max(0,2*(curieux?.465:.827)*reste));
  const observer=curieux?mix(p.speed,Math.min(p.speed,.953),smooth(.244,1.271,t-a.at)):p.speed;
  const vitesse=depart?p.speed*departLent:Math.min(observer,frein);
  return {cible,vitesse,libre:depart?Infinity:Math.max(0,reste),arrive};
}

// Le bras qui passe près d'une autre manche réduit sa course. Une
// correction possible de la trajectoire reste soumise à move().
export function croiser(p,proches,t,dt){
  let angle=0,ecart=0;
  if(!p.vitrine&&!p.courier&&!p.receiver&&!p.mission&&!p.across&&!p.turn&&
    p.state==='walk'&&p.kind==='walk'&&p.duoMode!=='exchange'){
    let force=0;
    for(const q of proches)if(espace(p,q)&&q.dir!==p.dir&&
        (p.duoPartner!=null||q.duoPartner!=null)&&q.state==='walk'&&!q.across){
      const d=distance(p,q.x),b=p.offset-q.offset;
      const groupe=p.duoPartner!=null?p:q;
      const charge=groupe.side*groupe.dir<0&&(groupe.duoMode==='file'||groupe.vitrine);
      const plage=charge?1.473:1.366,arriere=charge?-1.67:-1.32;
      if(d<arriere||d>3.64||Math.abs(b)>plage||Math.abs(b)<.17)continue;
      const appui=smooth(3.63,.88,d)*smooth(arriere,charge?-.39:-.34,d)*smooth(plage,charge?.827:.635,Math.abs(b));
      if(appui<=force)continue;
      force=appui;
      const cote=Math.sign(p.dir*(p.y-q.y));
      angle=cote*appui;
      ecart=Math.sign(b)*(charge?.168:.118)*appui;
      if(!p.gesture){
        p.look=cote*.565*appui*smooth(.026,1.43,d);
        p.twist=-.489*angle;
      }
    }
  }
  const bras=p.ranger??0;
  if(angle||bras)p.ranger=bras+clamp(angle-bras,-dt*2.7,dt*2.7);
  return ecart;
}
