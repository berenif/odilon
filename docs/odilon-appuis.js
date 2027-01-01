// Le sol et les deux chaussures sont repérés en mètres dans la rue.
// On inscrit chaque contact au franchissement de sa phase, y compris si
// le rendu arrive entre deux pas de la simulation. La posture se calcule
// ensuite dans le repère du corps, indépendamment du taux de rafraîchissement.
import {tirage} from './odilon-hasard.js';
import {section} from './odilon-voie.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {gaitProfile,footOffset,footTiming,footSpread,toeAngle,shoeMotion,bodyMotion,carriedLoad,soleSupport} from './shared/npc/gait.js';
import {solveJoint,pelvisDrop} from './shared/npc/limbs.js';

const tour=2*Math.PI;
const fraction=x=>x-Math.floor(x);
const angle=x=>x-tour*Math.round(x/tour);

export const allure=gaitProfile;

// Distance parcourue entre les appuis de deux diagonales opposées.
export const pasDuChien=.284;

export const poids=carriedLoad;

// Les bateaux abaissent le trottoir au droit des rues transversales.
// Une lèvre de dalle ou le bord d'une plaque fait lever un peu le pied.
export function sol(u,v){
  const {z,centre,half}=section(v);
  const bord=Math.abs(u-centre)-half;
  const trottoir=smooth(-.13,.37,bord);
  if(!trottoir)return z;
  const rampe=Math.min(smooth(0,1.22,Math.max(361-v,v-385)),
    smooth(0,1.22,Math.max(455-v,v-470)),smooth(0,1.22,Math.max(551-v,v-566)));
  return z+rampe*trottoir*(.14+.005*Math.sin(v*2.83+u)+.007*smooth(.28,.92,bord));
}
function joint(v,side){
  const x=(v-(side<0?306.8:311.9))/9.474;
  return 1-smooth(.14,1.08,9.474*Math.abs(x-Math.round(x)));
}

const portee=(course,stride)=>stride*(course?.161:.235);
function poser(p,s,u,v,yaw,phase,lead){
  const style=p.style,k=p.height/1.76;
  // Orienter le pied de réception avant le dernier appui dans la rue.
  // Le pied extérieur avance plus loin, le pied à la corde pivote moins.
  const sortie=p.state==='cross'?smooth(.86,-.11,p.side*(section(v).centre-u)+section(v).half):0;
  const pivot=.294*sortie*angle((p.dir<0?Math.PI:0)-yaw);
  lead+=.105*sortie;
  const coin=p.kind==='cross'&&p.visited?smooth(.91,.17,Math.abs(v-p.goalX)):0;
  if(coin)yaw+=(p.checkBike?.522:.386)*coin*angle((p.dir<0?Math.PI:0)-yaw);
  // Réduire la largeur de la dernière enjambée lorsque les deux
  // chaussures se retrouvent enfin dans le sens du trottoir.
  const rejoint=coin*smooth(.52,.96,Math.abs(Math.cos(yaw)));
  const lateral=s*k*(footSpread(style,s,p.load)+.008*Math.sin(phase*7.71+style.decalage)+.027*coin-.049*rejoint+.047*sortie);
  lead*=1-.113*rejoint;
  const axe=yaw+toeAngle(style,s)+pivot;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const a=u+lateral*cos+lead*sin,b=v-lateral*sin+lead*cos;
  return {u:a,v:b,z:sol(a,b),yaw:axe,phase};
}

// On lisse l'orientation du buste et la répartition du poids, jamais le
// point de contact. Au demi-tour le corps pivote par petits pas alternés.
export function avancerAppuis(p,dt){
  const style=p.style,run=p.kind==='run';
  const u=section(p.x).centre-p.y,v=p.x;
  const du=u-p.lastU,dv=v-p.lastV;
  const distance=Math.hypot(du,dv),speed=distance/dt;
  const backwards=p.backward&&distance>.0001;
  const first=p.gait==null;
  const face=Math.atan2(-p.faceY,p.faceX);
  let souhait=face;
  if(distance>.003&&!backwards&&p.state!=='chat'&&!p.episode){
    const marche=Math.atan2(du,dv);
    const halte=p.vitrine?smooth(1.19,.15,Math.abs(p.vitrine.x-v)):0;
    souhait+=clamp(angle(marche-face),-.65,.65)*(.64-.46*halte);
    if(p.corner)souhait+=.89*p.corner*Math.abs(p.corner);
  }
  const depart=first?souhait:p.heading;
  const vitesse=p.kind==='cross'&&(p.across||p.visited&&Math.abs(v-p.goalX)<.817)?2.84:
    p.dernierPas!=null?2.45:p.avanceFile&&Math.abs(p.avanceFile.place-p.x)<.47?2.93:4.8;
  const delta=clamp(angle(souhait-depart),-dt*vitesse,dt*vitesse);
  p.heading=depart+delta;
  p.load+=clamp(poids(p.cargo??(p.kind==='groceries'?'shopping':null))-p.load,-dt*1.94,dt*1.68);
  const stride=p.stride;
  const allure=clamp(speed/Math.max(.5,p.speed),0,1.18);
  const actif=distance>.003,virage=Math.abs(delta)>.049;
  const seuil=p.turn||p.rejoin||p.entering||backwards;
  // Deux rythmes lents et une correction aux joints de pierre évitent
  // que des voisins à même vitesse finissent par marcher au même pas.
  const relief=actif&&!p.across?joint(v+.42*p.dir,p.side):0;
  const pulse=style.rythme*p.step+style.decalage;
  const modulation=style.accent*Math.sin(pulse)+.031*Math.sin(.421*pulse+style.decalage);
  p.cadence=1+modulation+.086*relief+.106*p.load;
  const tourner=clamp(Math.abs(delta)*2);
  const taille=clamp(.53+.47*allure,.48,1.07)*(seuil?.78:1)*(1-.32*tourner);
  // Sur le bord abaissé, finir sur l'autre appui. Il devient la jambe
  // porteuse et laisse repartir le pied resté en arrière.
  const marche=p.state==='cross'?smooth(-.89,.22,p.offset):0;
  // Au retour, le dernier pas depuis la chaussée porte déjà le corps
  // dans le sens du trottoir. Garder la portée quand le cap change.
  const sortie=p.kind==='cross'&&p.visited&&p.rejoin?1:0;
  p.lengthStep=stride*taille*(1-.23*marche)/p.cadence;
  p.rise=relief;
  const target=actif?Math.min(1,allure*(sortie?1.273:seuil?.74:1)):0;
  p.drive=first?target:p.drive+clamp(target-p.drive,-3.36*dt,2.77*dt);
  p.reach=actif?(backwards?-.62:1)*(1-(sortie?.22:.56)*tourner)*(1-.231*marche):0;
  if(p.state==='intent')p.reach*=.36+.64*smooth(.39,.73,p.offset);
  const phase=first?(p.fromDoor?.04:tirage(p.person,129)):p.gait;
  if(first){
    for(const s of [-1,1]){
      const age=fraction(phase-footOffset(style,s));
      const lead=actif?portee(run,p.lengthStep)-age*p.lengthStep:
        s*style.dominant*style.repos*p.height/1.76;
      p[s===1?'rightFoot':'leftFoot']=poser(p,s,p.lastU,p.lastV,depart,phase-age,lead);
    }
  }
  const inc=actif?Math.max(distance/p.lengthStep,dt*(.63+.74*tourner)):dt*1.24;
  let next=phase+inc;
  if(actif){
    // Au sortir d'un virage, l'ancienne empreinte peut se trouver sur le
    // côté du marcheur. Avancer le décollage avant de tendre le genou.
    for(const s of [-1,1]){
      const pied=s===1?p.rightFoot:p.leftFoot;
      const r2=(pied.u-u)**2+(pied.v-v)**2;
      if(r2<.154||phase-pied.phase>.73)continue;
      const r=Math.sqrt(r2)*1.76/p.height;
      const minimum=Math.min(.734,.46+.97*(r-.41));
      next=Math.max(next,Math.min(pied.phase+minimum,phase+dt*1.77));
    }
  }
  if(!actif&&!virage){
    // En fin de marche, ramener le pied en l'air à côté du pied portant.
    // Le double appui suivant met fin au cycle, sans glissement des semelles.
    if(p.stopPhase==null){
      const debut=Math.floor(phase);
      const premier=debut+footOffset(style,-1);
      p.stopPhase=(phase<=premier?premier:debut+1)+.016;
    }
    next=Math.min(p.stopPhase,phase+dt*.91);
  }else p.stopPhase=undefined;
  for(const s of [-1,1]){
    const retardement=footOffset(style,s);
    const at=Math.floor(next-retardement)+retardement;
    if(at<=phase)continue;
    const k=clamp((at-phase)/(next-phase));
    const yaw=depart+k*delta;
    const lead=actif?portee(run,p.lengthStep)*p.reach+.091*sortie:
      p.state==='intent'?-.088:s*style.dominant*style.repos*p.height/1.76;
    p[s===1?'rightFoot':'leftFoot']=poser(p,s,mix(p.lastU,u,k),mix(p.lastV,v,k),yaw,at,lead);
  }
  p.gait=next;p.lastU=u;p.lastV=v;
}

// La phase d'appui commence au talon. La semelle bascule ensuite autour
// de la pointe. Pendant le vol, elle rejoint la prochaine empreinte.
const semelle=[[0,0],[.236,0]];
function chaussure(a,style,s,phase,stride,run,move,scale){
  const signe=s*style.dominant,load=a.load??poids(a.cargo);
  // En ralentissant, la course retrouve un double appui. La dernière
  // chaussure ne doit pas rester suspendue une fois l'élan épuisé.
  const course=run?smooth(.09,.78,move):0;
  const sortie=a.kind!=='cross'||a.gait==null?0:a.visited?smooth(1.43,.04,Math.abs(a.v-a.goalX)):
    a.across?smooth(.61,-.32,section(a.v).half+a.side*(section(a.v).centre-a.u)):0;
  let timing=footTiming(style,s,phase,load,course);
  if(sortie){
    // Commencer à dérouler le talon sur le dernier appui plus tôt.
    // Les deux empreintes et l'instant de réception ne changent pas.
    const avance=.057*sortie*smooth(.398,.627,timing.phase)*smooth(.976,.733,timing.phase);
    timing=footTiming(style,s,phase+avance,load,course);
  }
  if(a.avanceFile&&!a.avanceFile.late){
    const fin=smooth(.74,.276,Math.abs(a.avanceFile.place-a.v));
    const avance=.061*fin*smooth(.389,.609,timing.phase)*smooth(.955,.733,timing.phase);
    timing=footTiming(style,s,phase+avance,load,course);
  }
  const {phase:u,stance:contact,swing:vol,progress:swing}=timing;
  const air=mix(swing,vol,course);
  const live=a.gait!=null;
  const foot=s===1?a.rightFoot:a.leftFoot;
  const next=s===1?a.nextRight:a.nextLeft;
  const lateral=s*footSpread(style,s,load);
  let x=lateral,y=(portee(run,stride)-u*stride)*move,z=0;
  let yaw=toeAngle(style,s),rabat=0;
  if(live&&foot){
    const c=Math.cos(a.angle),si=Math.sin(a.angle);
    const du=(foot.u-a.u)/scale,dv=(foot.v-a.v)/scale;
    x=du*c-dv*si;y=du*si+dv*c;
    z=a.z==null?0:(foot.z-a.z)/scale;yaw=angle(foot.yaw-a.angle);
    if(swing>0){
      const avance=a.reach??1;
      let tx=lateral,ty=avance*(portee(run,stride)+(1-u)*stride)+
        (1-Math.abs(avance))*signe*style.repos;
      let tz=0,ta=toeAngle(style,s);
      // Lever le pied vers la hauteur de la prochaine empreinte dès
      // le début de la montée. Attendre la dernière borne de simulation
      // ferait heurter la lèvre, puis remonter brusquement la chaussure.
      const seuil=a.kind==='cross'&&(a.across||a.rejoin);
      if(seuil&&a.z!=null){
        const au=a.u+scale*(tx*c+ty*si),av=a.v+scale*(ty*c-tx*si);
        tz=(sol(au,av)-a.z)/scale;
      }
      if(next&&next.phase>phase){
        const dx=(next.u-a.u)/scale,dy=(next.v-a.v)/scale;
        tx=dx*c-dy*si;ty=dx*si+dy*c;
        tz=a.z==null?0:(next.z-a.z)/scale;
        ta=angle(next.yaw-a.angle);
      }
      const coude=smooth(.23,1.31,Math.abs(angle(ta-yaw)));
      // Sur la marche basse, ramener la cheville sous le genou sans
      // livrer tout le changement de direction au dernier quart du vol.
      const retour=swing+sortie*swing*(1-swing)*(.837-.958*vol+.774*coude*(1-vol));
      rabat=sortie*coude*smooth(0,.27,vol)*smooth(.94,.48,vol);
      // En tournant, décrire un petit arc autour de la jambe porteuse.
      // Laisser les deux extrémités de l'arc fixes.
      x=mix(x,tx,retour)+s*.119*sortie*coude*Math.sin(Math.PI*retour)**2;
      // Dans une sortie oblique, le passage par l'intérieur du virage
      // est plus étroit. Contourner le soulier qui tient encore le sol.
      const support=s===1?a.leftFoot:a.rightFoot;
      if(sortie&&support){
        const ux=(support.u-a.u)/scale,vy=(support.v-a.v)/scale;
        const ecart=s*(x-(ux*c-vy*si));
        x+=s*Math.max(0,.162-ecart)*sortie*smooth(0,.22,retour)*smooth(1,.79,retour);
      }
      y=mix(y,ty,retour);
      z=mix(z,tz,seuil&&tz>z?smooth(.09,.79,vol):retour);
      // Engager la pointe dans la direction de la prochaine empreinte
      // avant que le genou ne passe à hauteur de la jambe d’appui.
      yaw+=angle(ta-yaw)*retour*(1+.586*sortie*coude*(1-retour));
    }
  }else{
    y+=stride*swing*move+signe*style.repos*(1-move);
  }
  const avance=live?Math.max(move,Math.min(.6,air*5,(1-air)*5)):move;
  const mouvement=shoeMotion(style,s,timing,avance,load,run,a.rise,course);
  const halte=a.vitrine?smooth(1.37,.16,Math.abs(a.v-a.vitrine.x)):0;
  const dernier=halte*smooth(.49,.08,a.speed);
  const rise=mouvement.lift*(1-.348*halte-.249*dernier-.388*rabat);
  const pitch=mouvement.pitch*(1-.171*halte-.183*dernier-.39*rabat);
  const c=Math.cos(pitch),si=Math.sin(pitch),cx=Math.sin(yaw),cy=Math.cos(yaw);
  // Les deux arêtes du dessous sont les vrais pivots de la chaussure.
  const heel=-.071+.236*(pitch<0?1-c:0);
  const hx=x+cx*heel,hy=y+cy*heel;
  let hz=z+rise+soleSupport(semelle,-pitch,0);
  if(air>0&&live&&foot&&a.z!=null){
    // Au passage d'une bordure, vérifier le talon et la pointe dans la
    // rue. Laisser les empreintes déjà posées à leurs coordonnées exactes.
    const co=Math.cos(a.angle),sn=Math.sin(a.angle);
    const niveau=(u,v)=>(sol(a.u+scale*(co*u+sn*v),a.v+scale*(co*v-sn*u))-a.z)/scale;
    const relief=Math.max(niveau(hx,hy),niveau(hx+.236*cx*c,hy+.236*cy*c)-.236*si);
    hz+=Math.max(0,relief+Math.min(.012,rise)-hz)*smooth(0,.15,air)*(1-smooth(.85,1,air));
  }
  const ax=.071*c-.096*si;
  return {heel:[hx,hy,hz],toe:[hx+.236*c*cx,hy+.236*c*cy,hz+.236*si],
    ankle:[hx+ax*cx,hy+ax*cy,hz+.071*si+.096*c],yaw,pitch,air:rise,contact:u<=contact};
}

export function foulee(a){
  const style=a.style??allure(a.person),run=a.kind==='run',scale=a.height/1.76;
  const move=a.drive??smooth(.015,.42,a.speed),stride=(a.lengthStep??a.stride)/scale;
  const phase=a.gait??(a.distance/a.stride+(a.gaitOffset??0)+tirage(a.person,129));
  const gauche=chaussure(a,style,-1,phase,stride,run,move,scale);
  const droite=chaussure(a,style,1,phase,stride,run,move,scale);
  const charge=a.load??poids(a.cargo);
  const balance=a.balance??Math.sin((a.time??0)*1.07+style.decalage);
  const repos=(1-move)*balance;
  const {shift:sway,pelvis,shoulders,roll,bounce,swing,t}=bodyMotion(style,phase,move,charge,balance,run);
  const shift=sway+.039*repos*(a.vitrine?1:0)+
    clamp((gauche.ankle[0]+droite.ankle[0])*.5,-.05,.05)*(1-move)+
    clamp((droite.ankle[0]-gauche.ankle[0])*.42,0,.097)*repos;
  const hip=mix(.973,run?.889:.931,move)+move*bounce-.032*charge;
  const appuiBord=a.state==='cross'?smooth(-1.04,-.29,a.offset):0;
  return {style,gauche,droite,hip,pelvis,shoulders,roll,shift,swing,t,move,charge,appuiBord};
}

// Les deux fémurs partent d'un seul bassin tourné et incliné. Déduire sa
// hauteur maximale de la portée de chaque cheville, puis résoudre chaque
// genou dans le plan du pied. La jambe d'appui ne change pas de longueur.
const cuisse=.447,tibia=.438;
export function jambes(pas,largeur,hauteur,deport,recul){
  const demi=clamp(largeur*.445,.083,.11),c=Math.cos(pas.pelvis),s=Math.sin(pas.pelvis);
  let maximum=Infinity;
  const legs=[pas.gauche,pas.droite].map((foot,i)=>{
    const signe=i?1:-1;
    const x=deport+signe*demi*c,y=recul+signe*demi*s,z=signe*pas.roll;
    const [u,v,h]=foot.ankle;
    const flexion=.002+.006*(pas.appuiBord??0);
    const max=h-z+Math.sqrt(Math.max(0,(cuisse+tibia-flexion)**2-(x-u)**2-(y-v)**2));
    maximum=Math.min(maximum,max);
    return {signe,foot,root:[x,y,z]};
  });
  const hip=Math.max(.77*hauteur,hauteur-pelvisDrop(hauteur-maximum,cuisse+tibia));
  for(const leg of legs){
    const {root,foot,signe}=leg;
    root[2]+=hip;
    const yaw=clamp(angle(foot.yaw),-.44,.44)*.61+signe*.082;
    leg.knee=solveJoint(root,foot.ankle,cuisse,tibia,[Math.sin(yaw),Math.cos(yaw),0]);
  }
  return {legs,hip};
}
