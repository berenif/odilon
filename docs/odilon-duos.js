// Une seule décision de front ou de file pour les deux marcheurs, prise
// avant que le premier des deux se déplace. Les objets des instantanés ne
// conservent aucune référence au compagnon ni au piéton qui passe.
import {tirage} from './odilon-hasard.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {rencontre} from './odilon-regards.js';
import {familyWalk,speakingTurn,walkingSpeech} from './shared/npc/social.js';

const libre=p=>!p.done&&p.kind==='walk'&&p.state==='walk'&&!p.turn&&!p.rejoin&&
  !p.entering&&!p.episode&&!p.holding&&p.group!=null;
const encombre=p=>['crate','frame','parcels'].includes(p.cargo);
const petit=p=>p.profile?.height<1.49&&(p.figure==='family'||p.age<11||p.neighbor!=null);
const enveloppe=(u,d)=>smooth(0,.27,u)*(1-smooth(d-.35,d,u));
const dispo=p=>p.mood?.openness??p.character?.sociability??.54;
const allure=p=>p.speed*p.effort*p.pace*p.approach;

function parole(p,q,t,u,d,voix,entente){
  if(p.gesture)return;
  const phrase=walkingSpeech(p.person,u,d,voix,Math.sign(p.dir*(p.y-q.y)),entente);
  if(!phrase)return;
  if(voix){
    // Quand la phrase a été suspendue, retrouver du regard la
    // personne qui écoute avant de reprendre le geste de la main.
    const reponse=smooth(.41,.78,u)*smooth(1,.36,entente);
    phrase.look=mix(phrase.look,Math.sign(p.dir*(p.y-q.y))*.913,reponse*smooth(0,.35,entente));
    phrase.twist+=.156*phrase.look*reponse;
    phrase.expression*=smooth(.18,.51,u)*smooth(.412,.96,entente);
  }
  Object.assign(p,phrase);
  if(!p.duoSpoken&&p.resident&&q.resident){
    p.duoSpoken=true;
    rencontre(p,q,t,'talk');
  }
}

// Le temps de parole s'arrête pendant un croisement difficile. Une fois
// réunis, ils reprennent la phrase interrompue, puis laissent un silence.
function conversation(a,b,t,dt,rain,ensemble){
  if(!ensemble){
    a.duoWarm=Math.max(0,a.duoWarm-dt*2);
    return;
  }
  a.duoWarm=Math.min(1,a.duoWarm+dt*1.7);
  const tour=a.duoTurn,qui=tour%2===0;
  const {duration:d,pause}=speakingTurn(a.group,tour,1.47-.47*(dispo(a)+dispo(b))+.61*rain);
  const u=a.duoClock;
  if(u>=d+pause){a.duoTurn++;a.duoClock=0;return}
  if(a.duoWarm===1)a.duoClock+=dt;
  if(u>=d)return;
  const entente=smooth(.14,1,a.duoWarm);
  parole(a,b,t,u,d,qui,entente);
  parole(b,a,t,u,d,!qui,entente);
}

// À gauche et à droite d'un tiers, il faut dégager les deux épaules.
// Si une seule des deux issues manque, se rabattre l'un derrière l'autre.
function circulation(a,b,gens,centre){
  let tiers=0,diviser=true,proche=false,fileAuMur=false;
  for(const q of gens){
    if(q===a||q===b||q.done||q.side!==a.side&&!q.across)continue;
    const dx=(q.x-centre)*a.dir;
    if(dx< -1.65||dx>10.2)continue;
    proche=true;
    // Le marcheur côté rue regarde en amont avant de décaler son pas.
    if(a.side*a.dir<0&&dx>5.04&&dx<8.693&&q.dir!==a.dir&&q.state==='walk'&&!q.across){
      const p=a.duoWall?b:a;
      if(!p.gesture&&!petit(a)&&!petit(b)&&p.offset>q.offset+.19){
        const avis=smooth(8.693,7.59,dx)*smooth(5.04,6.27,dx);
        p.look=Math.sign(p.dir*(p.y-q.y))*.737*avis;p.twist=.272*p.look;
        if(avis>.084)p.gesture='glance';
      }
    }
    if(dx>7.6)continue;
    if(q.dir===a.dir&&q.state==='walk'&&!q.turn&&!q.across&&q.kind!=='dog'&&q.pass==null&&
       q.v>Math.min(a.speed,b.speed)-.26)continue;
    tiers++;
    if(q.offset>1.737&&(q.state==='shop'||q.rejoin||q.entering))fileAuMur=true;
    const r=q.radius+Math.max(a.radius,b.radius)+.064;
    // Quand le trottoir se libère juste avant le croisement, ne pas
    // traverser la trajectoire de l'arrivant pour gagner l'autre côté.
    const mur=a.duoWall?a:b;
    const ecart=mur.offset-q.offset;
    const delai=((q.x-mur.x)*a.dir-.66)/Math.max(.5,mur.speed-q.dir*a.dir*q.v);
    diviser=diviser&&!q.turn&&!q.across&&q.kind!=='dog'&&q.pass==null&&
      (ecart>0||delai>(r-ecart)/.74+.12)&&
      q.offset>.71+r&&q.offset<1.99-r;
  }
  // Ne pas se rabattre devant le premier quand un second marche dans ses pas.
  return {proche,tiers,fileAuMur,diviser:diviser&&(tiers===1||tiers>1&&a.duoMode==='split')};
}

function unir(a,b){
  a.duoPartner=b.id;b.duoPartner=a.id;
  a.duoTurn=tirage(a.group,1282)>.5?0:1;
  const accord=petit(a)||petit(b)||a.side*a.dir>0?0:.86-.26*dispo(a);
  a.duoClock=-tirage(a.group,1283)*1.38-accord;
  a.duoWarm=0;
  a.duoElapsed=0;
  a.duoChange=7.6+tirage(a.group,1285)*16;
  a.duoWall=Math.abs(a.offset-b.offset)>.3?a.offset>b.offset:a.index>b.index;
  a.duoFront=(a.x-b.x)*a.dir>0;
  a.duoSwap=a.duoArc=undefined;
  a.duoSpeed=b.duoSpeed=undefined;
}

function marcher(a,b,gens,t,dt,rain,large){
  if(a.duoPartner!==b.id||b.duoPartner!==a.id)unir(a,b);
  if(a.vitrine&&b.vitrine){
    // L'une peut avoir dépassé l'autre. Ne pas retrouver, même pendant
    // un seul pas de simulation, la position d'avant l'arrêt.
    a.duoWarm=a.ecartLateral=b.ecartLateral=0;
    a.duoOffset=b.duoOffset=undefined;
    a.duoSpeed=a.v;b.duoSpeed=b.v;
    return;
  }
  const dir=a.dir,lag=(a.x-b.x)*dir,centre=(a.x+b.x)*.5;
  const curb=a.side*dir>0;
  const famille=petit(a)&&b.height>=1.5||petit(b)&&a.height>=1.5;
  // Garder l'enfant du côté des maisons et préserver la main libre.
  if(famille)a.duoWall=a.height<b.height;
  const fin=Math.min(a.exitX==null?Infinity:(a.exitX-a.x)*dir,b.exitX==null?Infinity:(b.exitX-b.x)*dir);
  const duo=x=>large(x,a.side,famille&&curb);
  const terrain=duo(a.x)&&duo(b.x)&&duo(centre+dir*3.6)&&fin>3;
  const {proche,tiers,diviser,fileAuMur}=circulation(a,b,gens,centre);
  const rattraper=Math.abs(lag)>2.25;
  const mode=rattraper?'catch':!terrain?'file':diviser&&!famille?'split':tiers?'file':'side';
  const obstacle=mode==='split'||mode==='file'&&tiers;
  if((mode==='file'||rattraper)&&Math.abs(lag)>.19)a.duoFront=lag>0;
  const charge=encombre(a)||encombre(b);
  const file=1.01+(charge?.14:0)+.064*Math.sin(.82*a.duoElapsed);
  // Ne jamais engager un changement de côté sans une dizaine de mètres
  // libres. D'abord s'échelonner, puis décrire deux arcs à distance sûre.
  if(mode==='side'&&!proche&&!charge&&!famille&&rain<.29&&a.duoElapsed>=a.duoChange&&
      fin>10&&large(centre+dir*10,a.side)){
    a.duoSwap=t;
    a.duoFront=lag>0;
    a.duoChange=a.duoElapsed+38+tirage(a.group,1291)*63;
  }
  if(a.duoSwap!=null&&(mode!=='side'||tiers||t-a.duoSwap>4.8)){
    a.duoWall=a.offset>b.offset;
    a.duoSwap=a.duoArc=undefined;
  }
  const exchange=a.duoSwap!=null;
  const bas=curb?.71:1.35,haut=curb?1.39:1.99;
  let gauche=a.duoWall?haut:bas,droite=a.duoWall?bas:haut;
  const ordre=a.duoFront?1:-1;
  const ecart=Math.abs(a.offset-b.offset);
  const join=mode==='side'&&ecart>.52&&!exchange&&Math.abs(lag)<1.02;
  if(join)a.duoElapsed+=dt;
  const periode=.57+.13*tirage(a.group,1284);
  let avance=ordre*file;
  if(mode==='side'&&!exchange){
    // Quand la personne qui parle passe devant, l'autre accélère à son
    // tour. Côté bordure la paire reste un peu décalée, prête à se ranger.
    const delta=curb&&!famille?ordre*.76:.17*Math.sin(a.duoElapsed*periode)+(a.duoTurn%2===0?.08:-.08);
    avance=mix(avance,delta,smooth(.33,.56,ecart));
  }else if(exchange){
    avance=ordre*1.25;
    if(lag*ordre>1.02)a.duoArc??=t;
    if(a.duoArc!=null){
      const u=smooth(0,1.52,t-a.duoArc);
      [gauche,droite]=[mix(gauche,droite,u),mix(droite,gauche,u)];
      if(u===1&&ecart>.54){
        a.duoWall=!a.duoWall;
        a.duoSwap=a.duoArc=undefined;
      }
    }
  }else if(mode==='split'){
    gauche=a.duoWall?1.99:.71;
    droite=a.duoWall?.71:1.99;
    avance=ordre*.52;
  }else if(Math.abs(lag)>.83||ecart<.24||a.duoMode==='file'&&a.duoOffset==null){
    // Une fois engagé dans la file, finir le rabattement même si le
    // marcheur de tête ralentit et que la distance entre eux diminue.
    // À deux sur une bande large, laisser un léger décalage entre les
    // deux sacs. Le contrôle des obstacles garde la priorité à l'étal.
    const mur=a.duoWall?a:b;
    if(!famille&&!curb&&mode==='file'&&fin>3&&
        (duo(centre)||mur.offset>bas+.027||duo(mur.x+dir*1.436))){
      // Lire la largeur un pas en avant. Céder la place avant l'étal,
      // puis rouvrir l'intervalle pendant que l'ami finit de passer.
      const pret=!fileAuMur&&duo(mur.x+dir*.74);
      const sortie=!fileAuMur&&!duo(mur.x-dir*.74)&&duo(mur.x+dir*1.436);
      const retrait=sortie?1.641:pret?1.664:bas;
      gauche=a.duoWall?retrait:bas;
      droite=a.duoWall?bas:retrait;
    }else gauche=droite=undefined;
  }
  a.duoMode=b.duoMode=exchange?'exchange':mode;
  // Le pas oblique prend lui aussi une partie de la vitesse disponible.
  // Limiter la décélération volontaire avant le changement de côté.
  const commun=Math.min(allure(a),allure(b));
  const corriger=.86*(avance-lag);
  ajuster(a,gauche,commun+corriger,dt,rattraper);
  ajuster(b,droite,commun-corriger,dt,rattraper);
  const seParler=join&&a.v>.35&&b.v>.35&&!a.gesture&&!b.gesture;
  conversation(a,b,t,dt,rain,seParler);
  if(obstacle||rattraper){
    const p=lag>0?a:b,q=lag>0?b:a;
    if(!p.gesture&&Math.abs(lag)>.45&&p.v>.35){
      p.duoCheck??=t;
      const v=enveloppe(t-p.duoCheck,1.12);
      if(v>0){
        p.gesture='glance';
        p.expression=v;
        p.look=p.twist=v*Math.sign(dir*(p.y-q.y)||p.side*dir);
      }
    }
  }else if(join)a.duoCheck=b.duoCheck=undefined;
}

function ajuster(p,offset,v,dt,rattraper){
  let pas=offset==null?0:clamp((offset-p.offset)*4.3,-.74,.74);
  if(petit(p)||p.side*p.dir<0&&!rattraper&&p.figure!=='family'&&offset!=null){
    // Prendre d'abord appui sur la jambe opposée au pas de côté.
    if(!petit(p)&&p.duoElapsed>0&&(p.duoMode==='side'||p.duoMode==='file'))pas=clamp(pas,-.422,p.duoMode==='side'?.361:.422);
    pas=clamp(pas,(p.ecartLateral||0)-2.36*dt,(p.ecartLateral||0)+2.36*dt);
    p.ecartLateral=pas;
  }
  p.duoOffset=offset==null?undefined:p.offset+pas*dt;
  const avance=clamp(v,0,1.12*allure(p));
  const vise=Math.sqrt(Math.max(0,avance*avance-.68*pas*pas));
  p.duoSpeed=rattraper||p.duoSpeed==null?vise:
    clamp(vise,p.duoSpeed-1.42*dt,p.duoSpeed+1.57*dt);
}

export function compagnons(gens,t,dt,rain,large){
  for(const a of gens){
    if(a.group==null||a.kind!=='walk')continue;
    const b=libre(a)&&gens.find(p=>p!==a&&p.group===a.group&&p.side===a.side&&p.dir===a.dir&&libre(p));
    if(!b){a.duoPartner=a.duoMode=undefined;continue}
    if(a.id<b.id)marcher(a,b,gens,t,dt,rain,large);
  }
}

export function accompagner(p,q,own,speed){
  if(p.duoPartner!==q.id||p.duoMode==null){
    const lag=(p.x-q.x)*p.dir;
    const attente=lag>1.2?.41:Math.min(speed,q.speed*q.effort);
    return {target:own,speed:attente};
  }
  return {target:p.duoOffset??own,speed:clamp(p.duoSpeed,.41,speed*1.12)};
}

// Après interpolation, calculer une seule cible dans la rue, puis la
// convertir dans les deux repères. Lâcher la main dès qu'on se met en file.
export function familles(actors){
  for(const enfant of actors){
    if(enfant.duoPartner==null||!petit(enfant)||enfant.cargo||enfant.umbrella>.35)continue;
    const adulte=actors.find(a=>a.id===enfant.duoPartner&&a.duoPartner===enfant.id);
    if(!adulte||adulte.height<1.5||adulte.cargo||adulte.umbrella>.35||adulte.infant)continue;
    const du=enfant.u-adulte.u,dv=enfant.v-adulte.v;
    const file=enfant.duoMode==='file'&&dv*enfant.dir>.17;
    const sortie=file?smooth(.27,.82,Math.abs(dv)):0;
    const cote=smooth(.41,.59,Math.abs(du))*smooth(.91,.70,Math.abs(du));
    const k=cote*(file?smooth(.893,.646,Math.abs(dv)):smooth(.69,.31,Math.abs(dv)));
    if(!k)continue;
    const moment=familyWalk(enfant.time-(enfant.start??0),adulte.height,enfant.height,enfant.group,adulte.gait);
    const u=adulte.u+.54*du,v=adulte.v+.54*dv+adulte.dir*moment.forward*(1-sortie);
    const z=(adulte.z+enfant.z)*.5+moment.height+.082*sortie;
    function joindre(a,regard,sens){
      const c=Math.cos(a.angle),s=Math.sin(a.angle),taille=a.height/1.76;
      const x=(u-a.u)*c-(v-a.v)*s,y=(v-a.v)*c+(u-a.u)*s;
      const main=Math.sign(x);
      const appui=file&&sens>0?cote*smooth(.951,.686,Math.abs(dv)):k;
      a.liaison={main,k:appui,sortie:sens<0?sortie:0,cible:[(x-main*.021)/taille,y/taille,(z-a.z)/taille]};
      if(!a.gesture||a.gesture==='talk'||a.gesture==='listen'){
        // Une seule intention conduit la tête. Une réplique peut
        // continuer de la main libre sans rappeler le visage à elle.
        const contact=k*regard*(file?sens>0?smooth(.686,.285,Math.abs(dv)):smooth(.742,.408,Math.abs(dv)):1);
        const parole=1-.79*k;
        a.gaze=(a.gaze??0)+sens*.511*contact;
        a.headTurn=mix((a.headTurn??0)*parole,main*.934,contact);
        a.chestTurn=mix((a.chestTurn??0)*parole,main*.142,contact);
      }
    }
    joindre(adulte,moment.adult,1);
    joindre(enfant,moment.child,-1);
  }
}
