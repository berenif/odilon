// Le regard vise un endroit ou une personne, en mètres dans la rue.
// Les instantanés ne gardent jamais de référence vers un autre acteur.
import {tirage} from './odilon-hasard.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {bandes,section} from './odilon-voie.js';
import {parked} from './odilon-trafic.js';

const ample=u=>smooth(0,.24,u)*(1-smooth(.71,1,u));
const charge=p=>p.cargo==='frame'||p.cargo==='crate'||p.cargo==='parcels';
const libre=p=>p.state==='walk'&&!p.turn&&!p.rejoin&&!p.entering&&!p.across&&!p.done;
const voisin=(gens,id)=>gens.find(p=>p.id===id&&!p.done);
const orientation=(p,x,y)=>clamp(2.4*(p.faceY*(x-p.x)-p.faceX*(y-p.y))/
  Math.max(.25,Math.hypot(x-p.x,y-p.y)),-1,1);
export function rencontre(p,q,t,kind){
  p.encounter={at:t,other:q?.resident??null,kind};
}

// Hauteur des yeux sur le segment entre les deux têtes. Une personne
// nettement plus petite laisse voir le visage au-dessus de son épaule.
export function visible(p,q,gens,cars){
  const dx=q.x-p.x,dy=q.y-p.y,len=dx*dx+dy*dy;
  for(const a of gens){
    if(a===p||a===q||a.done||Math.abs(a.x-p.x)>Math.abs(dx)+.3)continue;
    const x=a.x-p.x,y=a.y-p.y,u=(x*dx+y*dy)/len;
    if(u<=0||u>=1||a.height<mix(p.height,q.height,u)-.13)continue;
    const cross=x*dy-y*dx;
    if(cross*cross<len*a.radius*a.radius)return false;
  }
  if(p.side===q.side)return true;
  // Sur l'autre trottoir, une camionnette peut masquer les deux visages.
  for(const file of [cars,cars.stationnes??parked])for(const a of file){
    if(a.type!=='van'&&a.type!=='estate'&&a.type!=='bus')continue;
    const u=(section(a.v).centre-a.u-p.y)/dy;
    if(u>0&&u<1&&Math.abs(a.v-p.x-u*dx)<(a.half??2.5)+Math.abs(dx/dy)*(a.w??1))return false;
  }
  return true;
}

function reconnaitre(p,gens,cars,t,rain){
  if(!p.resident||!p.ties||p.state!=='wait'&&!libre(p))return;
  const dog=p.kind==='dog',patience=p.character?.patience??.5;
  const range=(dog?10:7.3)+3.6*(p.character?.curiosity??0)-rain*2.7;
  let choice,score=-Infinity;
  for(const q of gens){
    if(q===p||q.done||q.across||!q.resident)continue;
    const bond=p.ties[q.resident];
    if(!bond||p.duoPartner===q.id||p.leftTogether&&p.group===q.group)continue;
    const dx=(q.x-p.x)*p.dir,d=Math.hypot(dx,q.y-p.y);
    const answer=q.greeted===p.id&&q.offered!=null&&t-q.offered<2.8;
    const known=p.greeted===q.id;
    if(known&&t-p.noticed>4||!known&&d>range||known&&d>range+1)continue;
    if(p.state!=='wait'&&!known&&(dx<-.1||
       !answer&&q.state==='walk'&&q.dir===p.dir&&q.v>=p.v))continue;
    if(p.side!==q.side&&(bond<2||rain>.48))continue;
    if(dx<-.62&&p.state!=='wait'||!visible(p,q,gens,cars))continue;
    const rank=(known?8:0)+(answer?3:0)+bond-.23*d;
    if(rank>score){choice=q;score=rank}
  }
  const q=choice;
  if(!q)return;
  const bond=p.ties[q.resident],memory=p.memory?.[q.resident];
  if(p.greeted!==q.id){
    p.greeted=q.id;p.noticed=t;p.recognized=q.resident;p.offered=undefined;
    const stress=p.mood?.stress??0,open=p.mood?.openness??.5;
    const interest=p.character?.sociability??.5,confidence=p.character?.confidence??.5;
    const reserve=(memory?.resentment??0)+.36*stress-.24*(memory?.trust??0);
    p.aloof=p.kind!=='meet'&&(reserve>.69||interest+open<.32&&bond<3);
    p.subdued=reserve>.41||bond===1||charge(p);
    p.answerAt=t+(dog?1.16:p.character?.confidence!=null?
      .14+.45*(1-confidence)+.28*tirage(p.person,q.person)+.21*stress:0);
    p.attention={source:'person',id:q.id,at:t};
  }
  const elapsed=t-p.noticed;
  p.look=orientation(p,q.x,q.y);
  if(!p.aloof&&p.state!=='wait'&&bond>=2&&Math.abs(q.x-p.x)>2.1&&p.side===q.side)
    p.effort*=1.17;
  if(dog&&elapsed<1.16){
    p.gesture='pull';p.expression=ample(elapsed/1.16);
    p.effort*=1+.14*p.expression;
    return true;
  }
  if(t<p.answerAt)return true;
  if(p.offered==null){
    if(p.character&&q.greeted===p.id&&!q.aloof&&q.answerAt<=t&&
       (q.offered===t||q.offered==null&&q.id<p.id)){
      p.answerAt=t+.15+.23*patience;
      return true;
    }
    const answer=q.greeted===p.id&&q.offered!=null&&!q.aloof&&q.offered<t;
    if(p.aloof){
      p.look=-p.look;
      if(answer&&p.declined!==q.id){
        p.declined=q.id;p.avoidUntil=t+.64+.54*patience;
        // C'est le voisin laissé sans réponse qui s'en souviendra.
        rencontre(q,p,t,'snub');
      }
      if(p.declined===q.id){
        p.gesture='avert';p.expression=ample((p.avoidUntil-t)/(.64+.54*patience));
      }
      return true;
    }
    p.offered=t;
    rencontre(p,q,t,answer?'return':'greet');
  }
  const u=(t-p.offered)/(p.subdued?1.12:1.88);
  if(u>=1)return;
  p.gesture=p.subdued?'nod':'wave';p.expression=ample(u);
  return true;
}

// On ne s'arrête pour bavarder qu'après deux signes effectivement échangés.
// Il faut de la place dans les deux sens et du temps avant le prochain but.
function envie(p,q,rain){
  const m=p.memory?.[q.resident],c=p.character,h=p.mood;
  const sympathie=(m?.affection??.4)+.48*(m?.trust??.5)-(m?.resentment??0);
  return .34*(c?.sociability??.5)+.22*(c?.patience??.5)+.29*(h?.openness??.5)+
    .13*(h?.energy??.5)+.18*sympathie-.33*(h?.stress??.25)-.37*rain;
}
function disponible(p){
  return libre(p)&&p.pass==null&&p.group==null&&!p.courier&&!p.episode&&
    (p.kind==='walk'||p.kind==='groceries')&&(p.exitX==null||Math.abs(p.exitX-p.x)>3);
}
function calme(p,q,gens){
  // Éviter les bandes, les carrefours et les goulots près des potelets.
  if(!(p.side===-1&&((p.x>310&&p.x<347)||(p.x>474&&p.x<542)))||
     bandes.some(x=>Math.abs(p.x-x)<4))return false;
  return !gens.some(a=>a!==p&&a!==q&&!a.done&&a.side===p.side&&Math.abs(a.x-p.x)<5.4);
}
function ensemble(p,q,t,kind,duree){
  const base={kind,at:t,end:t+duree,
    midX:q?(q.x+p.x)/2:p.x+p.dir*.43,midY:q?(q.y+p.y)/2:p.y};
  const dx=base.midX-p.x,dy=base.midY-p.y,d=Math.hypot(dx,dy);
  base.x=p.x+(.31*dy+.11*dx)/d;base.y=p.y+(-.31*dx+.11*dy)/d;
  p.episode={...base,first:true,other:q?.id};
  if(q)q.episode={...base,first:false,other:p.id};
  for(const a of q?[p,q]:[p]){
    a.attention={source:kind,at:t,id:a.episode.other};
    a.lastPause=t;
  }
}

function occasion(p,gens,cars,t,rain){
  if(p.episode||t-p.lastPause<18)return;
  if(p.kind==='phone'&&p.state==='phone'&&p.end-t>2.65&&p.x>310&&p.x<540){
    // Quelqu'un cherche son chemin sur son téléphone. Un passant libre
    // indique la direction avant de reprendre sa route.
    for(const q of gens){
      const d=(p.x-q.x)*q.dir;
      if(!disponible(q)||q.side!==p.side||d<1||d>1.8||p.offset-q.offset<.42||
        (q.character?.kindness??tirage(q.person,617))<.55||q.mood?.stress>.75||
        !calme(p,q,gens)||!visible(p,q,gens,cars))continue;
      ensemble(p,q,t,'directions',2.55);
      rencontre(p,q,t,'ask');return;
    }
  }
  if(!disponible(p))return;
  if(p.greeted!=null&&t-p.offered<5&&p.ties[p.recognized]>=2&&!charge(p)){
    const q=voisin(gens,p.greeted);
    const distance=q&&(q.x-p.x)*p.dir;
    if(q&&q.offered!=null&&q.greeted===p.id&&q.side===p.side&&q.dir!==p.dir&&
      disponible(q)&&!charge(q)&&t-Math.max(q.offered,p.offered)>.44&&
      distance>.83&&distance<3.12&&calme(p,q,gens)&&
      Math.min(envie(p,q,rain),envie(q,p,rain))>.54){
      // Quand les deux ont répondu, raccourcir les derniers pas. Si
      // quelqu'un s'interpose entre-temps, la marche ordinaire continue.
      if(distance>=1.48){
        p.approach=q.approach=.35+.65*smooth(1.44,3.12,distance);
        return;
      }
      ensemble(p,q,t,'exchange',2.9+1.6*(p.character?.patience??.5));
      rencontre(p,q,t,'talk');rencontre(q,p,t,'talk');return;
    }
  }
  if(p.kind!=='groceries'&&p.cargo!=='shopping')return;
  const glisse=p.spillAt!=null&&p.step>=p.spillAt&&p.step<=p.spillAt+12;
  if(p.dropped||!glisse&&(p.step<3||p.side!==-1))return;
  // Une pomme s'échappe du cabas. Si personne n'est assez près ou
  // disponible, c'est le client lui-même qui doit se baisser.
  let helper;
  for(const q of gens){
    const d=(q.x-p.x)*p.dir;
    if(q.mood?.stress>.85)continue;
    if(d>.75&&d<1.22&&q.side===p.side&&q.dir!==p.dir&&disponible(q)&&
       !q.cargo&&q.kind==='walk'&&serviable(q)>.42){
      helper=q;break;
    }
  }
  // En serrant le cabas pour croiser quelqu'un on peut aussi le renverser.
  // Un seul tirage pour ce croisement, plus de risque avec une anse mouillée.
  if(!glisse&&(!helper||p.v<.9||tirage(p.id,helper.id)>.022+.047*rain+.025*(p.mood?.stress??0)))return;
  if(!calme(p,helper,gens))return;
  p.spillAt=undefined;p.dropped=true;
  ensemble(p,helper,t,'apple',3.24);
  rencontre(p,null,t,'drop');
}

function jouer(p,gens,t){
  const e=p.episode,q=e.other!=null?voisin(gens,e.other):null,u=t-e.at;
  const presse=e.kind!=='apple'&&gens.some(a=>a!==p&&a!==q&&!a.done&&a.side===p.side&&
    Math.abs(a.x-e.midX)<2.9);
  if(t>=e.end||e.other!=null&&!q||presse){
    if(e.kind==='exchange'&&q&&!presse)p.farewell={at:t,id:q.id};
    p.episode=undefined;p.fruitX=p.fruitY=p.fruitZ=undefined;
    p.faceX=p.dir;p.faceY=0;
    return;
  }
  p.v=0;
  const angle=Math.atan2((e.midY-p.y)*p.dir,(e.midX-p.x)*p.dir)*
    smooth(0,.4,u)*smooth(0,.34,e.end-t);
  p.faceX=Math.cos(angle)*p.dir;p.faceY=Math.sin(angle)*p.dir;
  if(e.kind==='apple'){
    const lift=smooth(1.33,2.14,u),roll=smooth(0,.66,u)*(1-smooth(2.42,3.04,u));
    p.fruitX=mix(e.x,e.midX,roll);p.fruitY=mix(e.y,e.midY,roll);
    p.fruitZ=.078+.82*Math.max(0,1-(u/.41)**2)+.098*ample((u-.41)/.25)+
      .98*lift-.17*smooth(2.45,3.04,u);
    if(!e.first||!q){
      if(q&&u>=.57&&(!p.encounter||p.encounter.at<e.at))
        rencontre(p,q,t,'help');
      p.gesture='collect';p.expression=smooth(.38,1.3,u)*(1-lift);
    }else{
      if(u>2.38&&p.encounter?.kind==='drop')rencontre(p,q,t,'thanks');
      p.gesture=u<.63?'flinch':u<2.5?'accept':'nod';
      p.expression=u<.63?ample(u/.63):u<2.5?ample((u-.63)/1.87):ample((u-2.5)/.74);
    }
  }else if(e.kind==='directions'){
    if(!e.first&&u>=.71&&(!p.encounter||p.encounter.at<e.at))rencontre(p,q,t,'guide');
    p.gesture=e.first?(u<.72?'ask':u<1.88?'listen':'nod'):(u<.72?'listen':'point');
    p.expression=u<.72?ample(u/.72):e.first&&u>=1.88?ample((u-1.88)/.67):ample((u-.72)/1.83);
    p.look=.85*p.faceY*(e.first?p.dir:q.dir)*ample((u-.76)/1.54);
  }else{
    const v=2*u/(e.end-e.at);
    p.gesture=e.first===(v<1)?'talk':'listen';p.expression=ample(v%1);
    p.look=.22*Math.sin(5*u);
  }
  return true;
}

function serviable(p){
  return (p.character?.kindness??tirage(p.person,618))-.44*(p.mood?.stress??0)+
    .13*(p.character?.patience??.5);
}

// Le sortant peut tenir le battant. Il reste sur le côté du seuil et
// l'autre passe à côté, par le second battant déjà prévu par le trottoir.
function porte(p,gens,t){
  if(p.holding){
    const q=voisin(gens,p.holding.id);
    if(!q||q.entering&&q.offset>1.82||t>=p.holding.end){
      p.holding=undefined;p.faceX=p.dir;p.faceY=0;
    }
    return;
  }
  if(!p.rejoin||p.offset<1.98||p.offset>2.31||p.doorHeld||p.side!==-1||!p.fromDoor||
     p.kind!=='walk'||p.group!=null||p.state!=='walk'||charge(p)||serviable(p)<.49)return;
  for(const q of gens){
    if(q===p||!q.toDoor||q.side!==p.side||!libre(q)||q.exitX!==p.x||
       q.thresholdX===p.x||!q.visited||q.kind==='dog')continue;
    const d=(p.x-q.x)*q.dir;
    if(d<1.3||d>3.1)continue;
    p.doorHeld=true;p.holding={id:q.id,at:t,end:t+2.94};
    p.faceX=-q.dir;p.faceY=0;p.v=0;
    p.attention={source:'door',at:t,id:q.id};
    rencontre(p,q,t,'help');
    q.thanks={id:p.id,at:t+.36};
    break;
  }
}

// Une tête se retourne d'abord au son d'un moteur qui se rapproche par
// derrière. Le regard suit ensuite le véhicule, ou le freinage au passage.
function moteur(p,cars,t,rain){
  const attente=p.state==='intent';
  if(!attente&&(!libre(p)||p.offset>1.41||p.group!=null||p.courier))return;
  const prudence=p.character?.caution??tirage(p.person,623);
  if(!attente&&prudence<.48&&rain<.5)return;
  const previous=p.attention;
  let a;
  if(previous?.source==='vehicle'&&t-previous.at<1.64)
    a=cars.find(c=>c.id===previous.id);
  else if(previous?.source==='vehicle'&&t-previous.at<7)return;
  if(!a)for(const c of cars){
    const dx=c.v-p.x;
    if(dx< -13||dx>2||c.id===p.lastCar)continue;
    if(attente){
      if(dx>0||dx< -4-1.6*c.speed)continue;
    }else{
      const gap=Math.abs(section(c.v).centre-c.u-p.y)-(c.w??.95);
      if(gap>(c.speed>6?4.2:2.8)||c.speed<2.6||c.rider&&dx*p.dir<0&&c.type!=='scooter'||
         -dx>c.speed*(.59+.54*prudence)||p.dir===-1&&!c.brake&&rain<.38)continue;
    }
    a=c;
    p.attention={source:'vehicle',id:c.id,at:t,x:c.v,y:section(c.v).centre-c.u};
    p.lastCar=c.id;
    break;
  }
  if(!a)return;
  const dx=a.v-p.x,age=t-p.attention.at;
  p.expression=ample(age/1.64);
  if(attente){
    p.look=orientation(p,a.v,section(a.v).centre-a.u)*p.expression;
    const frein=a.speed<.65&&a.brake;
    p.gesture=frein?'nod':'glance';
    if(frein&&p.thankedCar!==a.id){
      p.thankedCar=a.id;rencontre(p,null,t,'thanks');
    }
  }else{
    p.look=p.dir*p.side*p.expression;
    p.twist=p.look*smooth(.5,-1.7,dx*p.dir);
    const eau=rain>.38&&a.speed>4&&Math.abs(section(a.v).centre-a.u-p.y)-(a.w??.95)<2.64;
    p.gesture=eau?'shield':'glance';
    p.effort*=1-(eau?.34:.12)*p.expression;
  }
  return true;
}

function apres(p,gens,t){
  if(!libre(p)||p.leftTogether)return;
  if(p.farewell){
    const q=voisin(gens,p.farewell.id),d=t-p.farewell.at;
    if(!q||d>5.8){p.farewell=undefined;return}
    if((p.x-q.x)*p.dir>.92){
      p.lookBack??=t;
      const u=(t-p.lookBack)/1.44;
      if(u<1){
        if(p.lookBack===t)rencontre(p,q,t,'farewell');
        p.gesture=charge(p)?'nod':'farewell';p.expression=ample(u);
        p.look=p.twist=Math.sign(p.dir*(p.y-q.y)||p.dir)*p.expression;
        p.effort*=1-.17*p.expression;
        return true;
      }
    }
  }
  if(p.kind==='shop'&&p.visited&&!p.courier&&t-p.end<4.2&&
     (p.character?.curiosity??tirage(p.person,620))>.44){
    const u=((p.x-p.goalX)*p.dir-.35)/2.28;
    if(u>0&&u<1){
      p.attention??={source:'window',x:p.goalX,y:p.side*(section(p.goalX).half+2.4),at:t};
      p.gesture='glance';p.expression=ample(u);
      p.look=p.twist=-p.side*p.dir*p.expression;p.effort*=1-.28*p.expression;
      return true;
    }
  }
}

// Le client qui regarde la vitrine attire parfois un autre regard. Une
// personne pressée, ou qui tourne déjà la tête, ne l'imite pas.
function suivre(p,gens,cars,t){
  if(!libre(p)||p.group!=null||p.mood?.stress>.65||
     (p.character?.curiosity??tirage(p.person,619))<.61)return;
  if(p.attention?.source==='follow'){
    const a=p.attention,u=(t-a.at)/1.79;
    if(u<1){
      const car=a.vehicle==null?null:cars.find(c=>c.id===a.vehicle);
      const x=car?.v??a.x,y=car?section(car.v).centre-car.u:a.y;
      p.expression=ample(u);p.look=orientation(p,x,y)*p.expression;
      p.gesture='glance';return true;
    }
    if(u<5)return;
  }
  for(const q of gens){
    const dx=(q.x-p.x)*p.dir,a=q.attention;
    if(!a||dx<.66||dx>4.8||q.side!==p.side||q.done||
       a.source!=='window'&&a.source!=='vehicle'||q.id===p.followed||
       t-a.at<.33||t-a.at>1.86||!visible(p,q,gens,cars))continue;
    p.attention={source:'follow',id:q.id,x:a.x,y:a.y,at:t,
      vehicle:a.source==='vehicle'?a.id:undefined};
    p.followed=q.id;return true;
  }
}

function passage(p,gens,t){
  if(!libre(p)||p.group!=null||p.kind!=='walk'||p.courier)return;
  if(p.yieldTo){
    const q=voisin(gens,p.yieldTo.id),u=(t-p.yieldTo.at)/1.33;
    if(!q||u>=1){p.yieldTo=undefined;return}
    p.gesture='invite';p.expression=ample(u);
    p.look=orientation(p,q.x,q.y)*p.expression;
    p.effort*=1-.69*p.expression;
    return true;
  }
  if(serviable(p)<.66||t-p.lastYield<9||p.x>354&&p.x<387)return;
  for(const q of gens){
    if(q===p||q.done||q.side!==p.side||!q.rejoin||!q.fromDoor||q.offset<1.38||
       q.state!=='walk'||q.holding||q.thanks||q.courier)continue;
    const d=(q.x-p.x)*p.dir;
    if(d<1.64||d>3.08)continue;
    p.lastYield=t;p.yieldTo={id:q.id,at:t};q.thanks={id:p.id,at:t+.38};
    p.attention={source:'door',at:t,id:q.id};
    rencontre(p,q,t,'yield');
    return true;
  }
}

export function observer(gens,cars,t,rain){
  for(const p of gens)p.approach=1;
  for(const p of gens)if(!p.done){
    if(p.rejoin||p.holding)porte(p,gens,t);
    if(p.kind==='groceries'||p.cargo==='shopping'||t-p.offered<5||p.state==='phone')
      occasion(p,gens,cars,t,rain);
  }
}

export function attention(p,gens,cars,t,rain){
  if(p.holding){
    p.gesture='hold';p.expression=ample((t-p.holding.at)/2.94);
    p.look=-.57*p.side*p.faceX*p.expression;
    return true;
  }
  if(p.episode&&jouer(p,gens,t))return true;
  if(p.thanks&&t>=p.thanks.at){
    const q=voisin(gens,p.thanks.id),u=(t-p.thanks.at)/.94;
    if(q&&u<1){
      if(u<.125)rencontre(p,q,t,'thanks');
      p.gesture='nod';p.expression=ample(u);p.look=orientation(p,q.x,q.y)*p.expression;
      return true;
    }
    p.thanks=undefined;
  }
  if(p.state==='intent')return moteur(p,cars,t,rain);
  if(p.across||p.turn||p.rejoin)return;
  if(apres(p,gens,t))return true;
  if(reconnaitre(p,gens,cars,t,rain))return true;
  if(p.state==='shop'&&!p.courier&&p.attention?.source!=='window')
    p.attention={source:'window',x:p.x,y:p.side*(section(p.x).half+2.4),at:t};
  return moteur(p,cars,t,rain)||passage(p,gens,t)||suivre(p,gens,cars,t);
}
