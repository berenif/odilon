// Le carnet et la prise de lumière avancent tous deux au huitième de seconde.
// Les distances suivent l'axe de la rue jusqu'au virage, puis sa courbe.
import {clamp,smooth} from './odilon-stage.js';

// Raccords à courbure linéaire de part et d'autre du cercle. On travaille
// en rayons. L'angle croît comme le carré de la distance sur le raccord.
const entree=.36,quart=Math.PI/2,fin=quart+entree;
function raccord(s){
  const angle=s*s/(2*entree),q=angle*angle;
  // Intégrales de sin(angle) et cos(angle) jusqu'à 0,18 radian.
  return {x:s*angle*(1/3-q/42+q*q/1320),y:s*(1-q/10+q*q/216),angle};
}
const joint=raccord(entree);
const cx=joint.x+Math.cos(joint.angle),cy=joint.y-Math.sin(joint.angle);
const portee=cx+cy;
const rayon=decalage=>(6.4-decalage)/portee;

export function virage(distance,decalage){
  const r=rayon(decalage),s=distance/r;
  let x,y,angle;
  if(s<entree){
    ({x,y,angle}=raccord(s));
  }else if(s<quart){
    angle=s-entree/2;
    x=cx-Math.cos(angle);y=cy+Math.sin(angle);
  }else{
    const sortie=raccord(Math.max(0,fin-s));
    angle=quart-sortie.angle;
    x=portee-sortie.y+Math.max(0,s-fin);y=portee-sortie.x;
  }
  return {x:x*r,y:y*r,angle};
}

// Vitesse sur la courbe déduite d'une accélération latérale confortable.
// La reprise commence quand le conducteur redresse les roues.
export function allureVirage(a,slow){
  const r=rayon(a.finalOffset),d=a.v-554;
  const lateral=a.type==='van'?2.08:a.type==='bike'||a.type==='kick'?1.91:
    a.type==='scooter'?2.84:2.46;
  const sommet=Math.sqrt(lateral*r)*slow;
  const sortie=smooth(quart*r-.55,fin*r+1.4,d);
  return sommet+sortie*Math.max(0,a.cruise*slow-sommet);
}

export function freinage(a,slow){
  const leger=a.type==='bike'||a.type==='kick';
  return slow*(leger?1.13+.14*a.decel:Math.min(3.2,a.decel));
}

// La réserve de distance augmente avec l'allure. Elle permet de lever le
// pied avant de freiner et de relâcher progressivement à l'arrêt.
function approche(v,d,b,finale){
  const h=.21*b;
  const limite=Math.sqrt((finale+h)**2+2*b*Math.max(0,d));
  const relache=finale?smooth(0,.92,v-finale):1;
  return (limite-h-v)/.57-b*v*relache/limite;
}

// Une place courte demande de ralentir avant le coup de volant. À la
// sortie, retrouver la vitesse de la file une fois la voiture redressée.
function ranger(a,b){
  const entree=a.maneuver!=='merge';
  const rampe=a.bay?(entree?a.bay.entree:a.bay.sortie):a.type==='bike'?5.15:6.85;
  const limite=a.bay?Math.min(2.55,.395*rampe):a.type==='bike'?2.17:3.18;
  const d=rampe-Math.abs(a.stopV-a.v);
  if(entree){
    if(d<0)return approche(a.speed,-d,b,limite);
    return (limite-a.speed)/.34;
  }
  const reprise=smooth(.6,1.08,1-d/rampe);
  return (limite+reprise*a.cruise-a.speed)/.42;
}

export function allure(a,dt,slow,cible,stop){
  const v=a.speed,b=freinage(a,slow);
  const leger=a.type==='bike'||a.type==='kick';
  let effort=Math.min(a.accel*slow,(cible-v)/(cible<v?.46:.54));
  // Le ralentissement peut précéder le clignotant du conducteur distrait.
  if(a.maneuver==='pull-over'||a.maneuver==='merge'||
     a.maneuver==='cruise'&&a.stopV!=null&&a.stopV-a.v<28)
    effort=Math.min(effort,ranger(a,b));
  if(a.v>509){
    const limite=allureVirage(a,slow);
    if(a.v<554&&v>limite){
      effort=Math.min(effort,approche(v,554-a.v,b*.78,limite));
    }else if(a.v>=554||554-a.v<6){
      effort=Math.min(effort,(limite-v)/.39);
    }
  }
  if(stop<Infinity)effort=Math.min(effort,approche(v,stop,b,0));
  const precedent=a.effort??0;
  const variation=dt*(leger?2.45:3.72);
  const accel=clamp(effort,precedent-variation,precedent+variation);
  let speed=Math.max(0,v+dt*accel);
  if(stop<Infinity){
    // Même en cas d'apparition tardive, réserver le demi-pas du freinage
    // et toute la distance nécessaire pour immobiliser le véhicule.
    const urgence=Math.max(1.32*b,v*v/(2*Math.max(stop,.001)));
    const h=urgence*dt*.5;
    speed=Math.min(speed,Math.sqrt(h*h+2*urgence*Math.max(0,stop-v*dt*.5))-h);
  }
  return speed;
}

// Les façades masquent le départ des rues transversales. Quand le passage
// vient de se libérer, le conducteur entre encore en pleine accélération.
export function transversale(type,choix,slow,attente){
  const velo=type==='bike';
  const cruise=(velo?3.58+1.32*choix:type==='scooter'?5.27+2.06*choix:6.1+1.6*choix)*slow;
  const reprise=attente?.38:velo?.16:.09;
  const duree=attente?2.75:1.75;
  // La reprise se termine toujours avant les 24 m de la traversée.
  return {cruise,reprise,duree,libre:24/cruise+reprise*duree/3};
}

export function traverser(a,temps){
  const {cruise,reprise,duree}=a;
  const q=Math.max(0,1-temps/duree);
  const speed=cruise*(1-reprise*q*q);
  const distance=cruise*(temps-reprise*duree*(1-q*q*q)/3);
  const pose={distance,speed,u:11+a.dir*(distance-12)};
  if(a.type==='bike'){
    // Roue libre au-delà du croisement. Après avoir cédé le passage,
    // continuer à pédaler plus longtemps pour retrouver son allure.
    const elan=9+11*reprise+4*(a.id%7)/7;
    pose.pedal=Math.min(distance,elan)/4.15;
  }
  return pose;
}
