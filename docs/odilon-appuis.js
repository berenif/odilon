// Le sol et les deux chaussures sont repérés en mètres dans la rue.
// On inscrit chaque contact au franchissement de sa phase, y compris si
// le rendu arrive entre deux pas de la simulation. La posture se calcule
// ensuite dans le repère du corps, indépendamment du taux de rafraîchissement.
import {tirage} from './odilon-hasard.js';
import {section} from './odilon-voie.js';
import {clamp,mix,smooth} from './odilon-stage.js';

const tour=2*Math.PI;
const fraction=x=>x-Math.floor(x);
const angle=x=>x-tour*Math.round(x/tour);

export function allure(person){
  const r=n=>tirage(person,3400+n);
  const dominant=r(0)<.5?-1:1;
  return {dominant,ecart:.063+.048*r(1),ouverture:.025+.174*r(2),
    asym:dominant*(.007+.019*r(3)),bassin:.13+.15*r(4),epaules:.12+.23*r(5),
    roulis:.009+.016*r(6),balancement:.032+.023*r(7),rebond:.017+.014*r(8),
    degagement:.057+.042*r(9),attaque:.17+.13*r(10),poussee:.57+.34*r(11),
    rythme:.38+.28*r(12),decalage:tour*r(13),accent:.018+.041*r(14),
    demarrage:2.55+.45*r(15),repos:.057+.064*r(16)};
}

// Distance parcourue entre les appuis de deux diagonales opposées.
export const pasDuChien=.284;

export const poids=cargo=>cargo==='crate'?1:cargo==='parcels'?.84:cargo==='frame'?.68:
  cargo==='shopping'?.34:cargo==='luggage'?.28:cargo==='bread'?.09:0;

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

const retard=(style,s)=>s===1?0:.5+style.asym;
const ecart=(style,s,load)=>style.ecart+.013*load+.008*s*style.dominant;
const portee=(course,stride)=>stride*(course?.161:.235);
function poser(p,s,u,v,yaw,phase,lead){
  const style=p.style,k=p.height/1.76;
  const lateral=s*k*(ecart(style,s,p.load)+.008*Math.sin(phase*7.71+style.decalage));
  const axe=yaw+s*style.ouverture*(s===style.dominant?1.13:.87);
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
    souhait+=clamp(angle(marche-face),-.65,.65)*.64;
    if(p.corner)souhait+=.89*p.corner*Math.abs(p.corner);
  }
  const depart=first?souhait:p.heading;
  const delta=clamp(angle(souhait-depart),-dt*4.8,dt*4.8);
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
  p.lengthStep=stride*taille/p.cadence;
  p.rise=relief;
  const target=actif?Math.min(1,allure)*(seuil?.74:1):0;
  p.drive=first?target:p.drive+clamp(target-p.drive,-3.36*dt,2.77*dt);
  p.reach=actif?(backwards?-.62:1)*(1-.56*tourner):0;
  const phase=first?(p.fromDoor?.04:tirage(p.person,129)):p.gait;
  if(first){
    for(const s of [-1,1]){
      const age=fraction(phase-retard(style,s));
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
      const premier=debut+.5+style.asym;
      p.stopPhase=(phase<=premier?premier:debut+1)+.016;
    }
    next=Math.min(p.stopPhase,phase+dt*.91);
  }else p.stopPhase=undefined;
  for(const s of [-1,1]){
    const retardement=retard(style,s);
    const at=Math.floor(next-retardement)+retardement;
    if(at<=phase)continue;
    const k=clamp((at-phase)/(next-phase));
    const yaw=depart+k*delta;
    const lead=actif?portee(run,p.lengthStep)*p.reach:
      s*style.dominant*style.repos*p.height/1.76;
    p[s===1?'rightFoot':'leftFoot']=poser(p,s,mix(p.lastU,u,k),mix(p.lastV,v,k),yaw,at,lead);
  }
  p.gait=next;p.lastU=u;p.lastV=v;
}

// La phase d'appui commence au talon. La semelle bascule ensuite autour
// de la pointe. Pendant le vol, elle rejoint la prochaine empreinte.
function chaussure(a,style,s,phase,stride,run,move,scale){
  const signe=s*style.dominant,load=a.load??poids(a.cargo);
  const u=fraction(phase-retard(style,s));
  // En ralentissant, la course retrouve un double appui. La dernière
  // chaussure ne doit pas rester suspendue une fois l'élan épuisé.
  const course=run?smooth(.09,.78,move):0;
  const contact=mix(.588+.042*load,.37,course)+.01*signe;
  const swing=smooth(contact,1,u);
  const air=course?mix(swing,Math.max(0,u-contact)/(1-contact),course):swing;
  const live=a.gait!=null;
  const foot=s===1?a.rightFoot:a.leftFoot;
  const next=s===1?a.nextRight:a.nextLeft;
  const lateral=s*ecart(style,s,load);
  let x=lateral,y=(portee(run,stride)-u*stride)*move,z=0;
  let yaw=s*style.ouverture;
  if(live&&foot){
    const c=Math.cos(a.angle),si=Math.sin(a.angle);
    const du=(foot.u-a.u)/scale,dv=(foot.v-a.v)/scale;
    x=du*c-dv*si;y=du*si+dv*c;
    z=a.z==null?0:(foot.z-a.z)/scale;yaw=angle(foot.yaw-a.angle);
    if(swing>0){
      const avance=a.reach??1;
      let tx=lateral,ty=avance*(portee(run,stride)+(1-u)*stride)+
        (1-Math.abs(avance))*signe*style.repos;
      let tz=0,ta=s*style.ouverture*(s===style.dominant?1.13:.87);
      if(next&&next.phase>phase){
        const dx=(next.u-a.u)/scale,dy=(next.v-a.v)/scale;
        const k=smooth(a.previousGait,next.phase,phase);
        tx=mix(tx,dx*c-dy*si,k);ty=mix(ty,dx*si+dy*c,k);
        tz=a.z==null?0:k*(next.z-a.z)/scale;ta+=k*angle(next.yaw-a.angle-ta);
      }
      x=mix(x,tx,swing);y=mix(y,ty,swing);z=mix(z,tz,swing);
      yaw+=angle(ta-yaw)*swing;
    }
  }else{
    y+=stride*swing*move+signe*style.repos*(1-move);
  }
  const avance=live?Math.max(move,Math.min(.6,air*5,(1-air)*5)):move;
  const hauteur=(run?.206:style.degagement+.036*(a.rise??0))*(1+.072*signe-.18*load);
  const rise=hauteur*4*air*(1-air)*avance;
  const pitch=avance*(style.attaque*(1-smooth(0,.085,u)+smooth(.86,1,u))
    -(run?1.103:style.poussee)*smooth(contact*.71,contact+.061,u)*(1-smooth(contact+.12,.866,u)));
  const c=Math.cos(pitch),si=Math.sin(pitch),cx=Math.sin(yaw),cy=Math.cos(yaw);
  // Les deux arêtes du dessous sont les vrais pivots de la chaussure.
  const heel=-.071+.236*(pitch<0?1-c:0);
  const hx=x+cx*heel,hy=y+cy*heel,hz=z+rise-.236*Math.min(0,si);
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
  const t=phase*tour,charge=a.load??poids(a.cargo);
  const appui=Math.sin(t-.16)*move;
  const swing=move*Math.cos(t);
  const rotation=Math.cos(t-.18)*move;
  const balance=a.balance??Math.sin((a.time??0)*1.07+style.decalage);
  const repos=(1-move)*balance;
  const shift=style.balancement*appui*(1+.08*style.dominant*appui)+
    clamp((gauche.ankle[0]+droite.ankle[0])*.5,-.05,.05)*(1-move)+
    clamp((droite.ankle[0]-gauche.ankle[0])*.42,0,.097)*repos;
  const pelvis=style.bassin*rotation*(1-.38*charge);
  const shoulders=-style.epaules*Math.cos(t-.51)*move*(1-.72*charge);
  const roll=style.roulis*(appui+.94*repos);
  const bounce=run?-.068*Math.cos(2*t-2.32):style.rebond*Math.cos(2*t-3.69);
  const hip=mix(.973,run?.889:.931,move)+move*bounce-.032*charge;
  return {style,gauche,droite,hip,pelvis,shoulders,roll,shift,swing,t,move,charge};
}

// Les deux fémurs partent d'un seul bassin tourné et incliné. Déduire sa
// hauteur maximale de la portée de chaque cheville, puis résoudre chaque
// genou dans le plan du pied. La jambe d'appui ne change pas de longueur.
const cuisse=.447,tibia=.438;
export function jambes(pas,largeur,hauteur,deport,recul){
  const demi=clamp(largeur*.445,.083,.11),c=Math.cos(pas.pelvis),s=Math.sin(pas.pelvis);
  let hip=hauteur;
  const legs=[pas.gauche,pas.droite].map((foot,i)=>{
    const signe=i?1:-1;
    const x=deport+signe*demi*c,y=recul+signe*demi*s,z=signe*pas.roll;
    const [u,v,h]=foot.ankle;
    const max=h-z+Math.sqrt(Math.max(0,(cuisse+tibia-.002)**2-(x-u)**2-(y-v)**2));
    hip=Math.min(hip,max);
    return {signe,foot,root:[x,y,z]};
  });
  hip=Math.max(.77*hauteur,hip);
  for(const leg of legs){
    const {root,foot,signe}=leg;
    root[2]+=hip;
    const dx=foot.ankle[0]-root[0],dy=foot.ankle[1]-root[1],dz=foot.ankle[2]-root[2];
    const r=Math.hypot(dx,dy,dz)||.001;
    const a=dx/r,b=dy/r,c=dz/r;
    const along=(r*r+cuisse*cuisse-tibia*tibia)/(2*r);
    const bend=Math.sqrt(Math.max(0,cuisse*cuisse-along*along));
    const yaw=clamp(angle(foot.yaw),-.44,.44)*.61+signe*.082;
    const q=Math.sin(yaw),w=Math.cos(yaw),dot=a*q+b*w;
    const k=bend/Math.sqrt(Math.max(.0001,1-dot*dot));
    leg.knee=[root[0]+a*along+k*(q-a*dot),root[1]+b*along+k*(w-b*dot),
      root[2]+c*along-k*c*dot];
  }
  return {legs,hip};
}
