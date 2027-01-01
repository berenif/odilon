import {clamp,hideout,place,rail} from './odilon-stage.js';
import {hash} from './odilon-paris.js';

// Trois périodes d'activité. La nuit au dortoir possède son propre cycle.
export const routines={
  guet:[[7,4,8],'Il observe les toits.'],
  pas:[[8,3,3],'Il longe le rebord et examine une fissure.'],
  toilette:[[7,6,6],'Il lisse les plumes de son aile.'],
  nuque:[[5,3,5],'Il se gratte la nuque avec une patte.'],
  etirement:[[6,2,4],'Il étire une aile et la patte du même côté.'],
  ecoute:[[3,5,4],'Il incline la tête pour écouter la rue.'],
  appel:[[4,2,5],'Il lance un appel vers les toits.'],
  eveil:[[6,3,3],'Il ébouriffe puis resserre son plumage.'],
  vent:[[3,3,3],'Il se tourne face au vent.'],
  abri:[[2,2,2],'Il se rapproche du côté abrité de la fenêtre.'],
  bord:[[7,6,6],'Il se penche pour regarder en contrebas.'],
  perchoir:[[7,7,9],'D’un petit saut, il gagne le bord de l’appui de fenêtre.'],
  descente:[[9,8,7],'Il sautille vers la fenêtre.'],
  marche:[[5,4,3],'Il fait quelques pas au bord du vide.'],
  eau:[[2,4,2],'Il boit une goutte dans un creux de la pierre.'],
  pluie:[[3,3,4],'Il secoue ses plumes mouillées.'],
  repos:[[1,3,6],'Il se repose un instant sur une patte.'],
  cache:[[4,5,7],'Il cache une noisette sous une feuille sèche.'],
  reprise:[[6,5,1],'Il dégage la noisette qu’il avait cachée.'],
  transport:[[4,5,4],'Il transporte une brindille.'],
  feuille:[[4,5,2],'Il retourne une feuille du bout du bec.'],
  picorage:[[6,5,3],'Il picore un petit morceau de noix.'],
  bec:[[5,4,4],'Il s’essuie le bec sur la pierre.'],
  noix:[[2,4,3],'Il fait rouler la noisette.']
};
export const events={
  depart:'Il prend son envol.',retour:'Il revient se poser sur le rebord de la fenêtre.',
  absent:'Le rebord est vide. Odilon est parti sur les toits.',
  repos:'Odilon dort, le bec enfoui dans ses plumes.',
  veille:'Il entrouvre les yeux, puis se rendort.',
  rue:'Un bruit monte de la rue. Odilon s’immobilise et tourne la tête.',
  arrivee:'Odilon a remarqué votre présence derrière la vitre.',
  balcon:'Odilon regarde autour de lui.',dortoir:'Il rejoint son abri pour la nuit.'
};
const ground=new Set(['pas','perchoir','eau','cache','reprise','transport','feuille','bec','noix','picorage']);
const edge=new Set(['marche','descente']);
export const goods={picorage:'cerneau',feuille:'feuille',transport:'brindille',cache:'noisette',reprise:'noisette',noix:'noisette'};

export function allowed(w,k,weather){
  if(!Object.hasOwn(routines,k))return false;
  if((rail(w.bird)?ground:edge).has(k))return false;
  if(k==='eau'&&!(weather.drop??weather.rain>=.35))return false;
  if(k==='pluie'&&(weather.featherWet??weather.rain)<.19)return false;
  if(k==='abri')return (weather.seekCover??weather.rain)>.48;
  if(k==='reprise')return !!w.cache;
  return !goods[k]||w.items[goods[k]].active;
}

export function intention(kind,now,random,w){
  const alt=Math.floor(random()*4)%4,miss=random()<.15,id=goods[kind]??null;
  const p={kind,alt,miss,id,at:now};
  if(kind==='cache')p.dest={...hideout};
  if(kind==='reprise'||kind==='transport'){
    const side=kind==='reprise'?w.preferred:w.items[id].x<0?1:-1;
    p.dest=place((.16+random()*.4)*side,random()*.92-.41);
  }
  return p;
}

export function choose(w,now,random,weather){
  const period=weather.phase==='matin'?0:weather.phase==='après-midi'?1:2;
  const choices=[];
  let total=0;
  for(const [kind,[weights]] of Object.entries(routines)){
    if(!allowed(w,kind,weather))continue;
    const i=w.recent.indexOf(kind);
    // Garder les longs silences, varier ce qui les sépare.
    if(i===0||i===1)continue;
    let weight=weights[period]*(i===-1?1:.15);
    if(kind==='pluie')weight*=(weather.featherWet??weather.rain)*3;
    if(kind==='eau')weight*=weather.drop?1.35:weather.rain*3;
    if(kind==='abri')weight*=weather.seekCover>0?60:1;
    if(weather.sheltered&&['marche','perchoir','bord','transport','pas','noix','picorage','cache','reprise','feuille','eau'].includes(kind))weight*=.065;
    if(kind==='vent')weight*=.6+Math.abs(weather.wind);
    if(kind==='perchoir'&&weather.rain>.7)weight*=.38;
    if(kind==='appel'&&weather.night>.24)weight*=.08;
    if(kind==='descente'&&w.recent.includes('marche'))weight*=2.6;
    if(kind==='nuque'&&w.recent[0]==='toilette')weight*=1.6;
    if(kind==='bec'&&['reprise','eau','noix','picorage'].includes(w.recent[0]))weight*=1.8;
    if(kind==='reprise'&&w.recent.slice(0,4).includes('cache'))weight*=.12;
    if(goods[kind]&&Math.sign(w.items[goods[kind]].x)===w.preferred)weight*=1.22;
    total+=weight;choices.push([kind,total]);
  }
  const r=random()*total;
  const [k]=choices.find(([,n])=>r<n)??choices.at(-1);
  return intention(k,now,random,w);
}

// Les poses se composent de mouvements courts, avec une vraie immobilité
// entre deux fixations. Les angles de la tête sont locaux au thorax.
export function actions(w,p,weather){
  const seq=[],q=p.alt/3,other=p.alt%2===1,face=w.bird.face,dir=other?-1:1;
  const sign=w.bird.x>0?-1:1;
  const pause=(time,pose={},more={})=>seq.push({time,pose,...more});
  const seed=w.seed+(p.at??0)%7927+q*23;
  const glance=(time,y=0,x=0,r=0)=>{
    const n=seed+seq.length*13;
    const pitch=y+.061*(hash(n)-.5),yaw=x+.15*(hash(n+1)-.5);
    pause(time*(.86+.31*hash(n+2)),{
      nod:pitch,look:yaw*face,roll:r+.087*(hash(n+3)-.5),gaze:yaw,aim:-pitch,
      lean:.048*pitch,crouch:.073*hash(n+4)
    },{fixation:true,pace:.079+.04*hash(n+5),blink:hash(n+6)<.47});
  };
  const walk=(x,z,slow=false,side)=>seq.push({go:place(x,z),slow,face:side,pose:{}});
  const step=(x,z,slow=false)=>walk(w.bird.x+x,clamp(w.bird.z+z,-.84,.84),slow);
  const approach=target=>seq.push({go:target,slow:true,pose:{}});
  const peck=(target,mode='tap',time=.7)=>pause(time,{}, {reach:target,mode});
  const scan=()=>{glance(1.59+q,.06+.13*q,.43*dir,.12);glance(1.76,-.15,-.32*dir)};
  const fluff=()=>pause(.89,{puff:.98,shake:.93,wing:.17,tail:.09},{sound:'rustle',pace:.14});
  const jump=(site,x,z=0)=>seq.push({jump:{...place(x,z),site},pose:{}});
  const settle=()=>pause(1.16+q,{crouch:.12,lean:.06});
  switch(p.kind){
    case 'guet':
      glance(3.2+q,-.14,.9*dir,.06);
      glance(3.1,-.28,-.48*dir,-.11);
      pause(1.74,{lean:.08,nod:.11});
      glance(3.48+q,-.13,.53*dir);
      break;
    case 'pas':
      glance(1.64,.53,-.16,.13);
      step(sign*(.24+.32*q),.28*dir,other);
      pause(1.84,{lean:.36,nod:.39,roll:-.2});
      peck('pierre');
      glance(1.31,.5,0,.24);
      if(other)peck('pierre');
      scan();break;
    case 'toilette':
      pause(1.93,{puff:.43,crouch:.18});
      for(let i=0;i<3+(p.alt%3);i++){
        // Chaque passe a son point d'appui et sa durée dans la séquence.
        // L'horloge de la rue peut s'écouler sans déplacer ce point.
        const patch=(1+Math.sin(((p.at??0)%89)*.19+q+i*2.39))*.5;
        const pace=.46+patch*.24;
        pause(pace+.19+q*.17,{preen:.91+.08*patch,preenWing:.56+.44*patch,nod:.04+.17*patch,
          lean:.10+.058*patch,crouch:.24,eyes:.11+.16*(1-patch),puff:.4,open:.026},{stroke:true,pace,patch});
        // Une courte veille entre deux séries. Si une longue observation
        // est déjà prévue, rester dans les plumes jusqu'à celle-ci.
        const rest=.55+.38*(1-patch);
        if(i===1&&!other){
          pause(rest,{look:-.22*face,nod:-.24,roll:.13*face,eyes:1,puff:.14,gaze:-.52*face},
            {pace:.41,peek:true});
        }else{
          pause(rest,{preen:.68+.07*patch,preenWing:.23,lean:.05,crouch:.13,nod:-.13,eyes:.69,puff:.31});
        }
        if(i===1&&other)glance(1.37,-.07,-.32);
      }
      pause(1.1);fluff();settle();break;
    case 'nuque':
      pause(1.45,{puff:.34});
      pause(.77,{crouch:.31,roll:-.23*face,nod:.31,scratch:.8});
      pause(1.27+q*.82,{crouch:.37,roll:-.27*face,nod:.37,scratch:1,puff:.38},{scratch:true,sound:'rustle'});
      pause(.88,{nod:.11});fluff();scan();break;
    case 'etirement':
      pause(1.47,{crouch:.22,puff:.24});
      pause(2.2+q,{stretch:1,lean:.31,nod:-.38,tail:.19,eyes:.57},{pace:1.13,sound:'rustle'});
      pause(1.39,{wing:.1,lean:-.06},{pace:1});
      pause(.86,{wing:.19,shake:.51});
      scan();break;
    case 'ecoute':
      glance(1.79,-.08,-.32,.19);
      glance(2.48,.21,.63,.41*dir);
      if(!rail(w.bird))step(sign*.22,-.13,true);
      glance(1.28,-.13,-.78,-.31);
      pause(2.39+q,{lean:.16,nod:-.21,roll:.24});break;
    case 'appel':
      scan();
      for(let i=0;i<(other?2:1);i++){
        pause(.28,{crouch:.19,nod:.18});
        const bow=p.alt>=2?(i?.77:1):0;
        pause(.44,{lean:.14,open:.27,nod:-.38,tail:.16,puff:.28},{pace:.091,sound:'caw',bow});
        pause(.48,{lean:.24,nod:-.14},{bow,recovery:true});
      }
      pause(3.38+q,{look:-.39*face,roll:.11});break;
    case 'eveil':
      pause(2.48,{crouch:.36,puff:.61,eyes:.63});
      pause(1.25,{lean:-.09,puff:.69,eyes:.87});
      fluff();pause(1.47,{wing:.19,nod:.09,tail:.12});scan();break;
    case 'vent':{
      const intoWind=weather.wind>0?-1:1;
      scan();
      if(intoWind!==face)walk(w.bird.x,w.bird.z,true,intoWind);
      pause(2.4,{puff:.49,crouch:.16,lean:.16,eyes:.63,tail:-.11});
      pause(1.16,{shake:.39,puff:.38,wing:.23,tail:.15},{sound:'rustle'});
      glance(2.19,-.25,-.6*dir);break;
    }
    case 'abri':{
      const dest=p.shelter??{x:-.43,z:.8,face:1};
      glance(.75+q*.5,.34,.5*dir);
      if(rail(w.bird))jump('pierre',w.bird.x+.1*sign,.28);
      walk(dest.x,dest.z,true,dest.face);
      pause(1.7+q,{crouch:.33,puff:.16,lean:.06});
      glance(2.9+q,.02,.49*dir,.08);
      pause(2.3+2*q,{crouch:.22,eyes:.86});
      break;
    }
    case 'bord':
      glance(1.67,.07,.45*dir);
      if(!rail(w.bird))step(.18*sign,-.58,true);
      pause(2.46+q,{lean:.48,nod:.58,roll:-.14,tail:.10});
      glance(1.24,.3,-.17,.23);
      pause(1.61,{lean:.31,nod:.46,roll:.2});settle();break;
    case 'perchoir':
      glance(2,.31,.46);
      jump('fer',w.bird.x+sign*(.115+q*.105));
      pause(1.8,{tail:.13,lean:.05});
      scan();break;
    case 'descente':
      glance(2.15,.42,.13);
      jump('pierre',w.bird.x+sign*(.122+.104*q),.04+q*.41);
      settle();scan();break;
    case 'marche':
      glance(1.67,-.23,-.27);
      step(sign*(.19+.23*q),0,true);
      pause(2.92,{crouch:.17,tail:.14});scan();break;
    case 'pluie':
      glance(2.39,.12,.43*dir);
      fluff();pause(.88,{wing:.34,crest:.41,tail:.27});
      pause(1.1,{puff:1,wing:.21,shake:1},{sound:'rustle'});
      pause(2.85+q,{crouch:.3,eyes:.71,puff:.45});break;
    case 'eau':
      glance(1.54,.41,.13);
      approach('goutte');
      peck('goutte','drink',1.22);
      pause(1.42+.45*q,{nod:-.53,open:.04,eyes:.55},{swallow:true});
      scan();break;
    case 'repos':
      scan();
      pause(2.3,{puff:.4,crouch:.38,eyes:.69});
      pause(6.39+3*q,{puff:.81,fold:1,crouch:.53,look:dir*.26,eyes:.11},{pace:1.13});
      pause(1.97,{eyes:.87,puff:.49},{pace:1.12});break;
    case 'cache':
    case 'reprise':
    case 'transport':
      if(!p.carrying){
        glance(1.41,.4,0,.16);
        approach('source');
        pause(1.29,{lean:.26,nod:.43,roll:.13});
        if(p.miss||p.kind==='reprise')peck('source');
        peck('source','take',.87);
      }
      pause(1.23,{nod:-.13,look:-.27*face});
      approach('dest');
      pause(1.14+q,{lean:.21,nod:.22,roll:-.19});
      peck('dest','put',1.07);
      if(p.kind==='cache')peck('dest');
      scan();break;
    case 'picorage':
      glance(1.7,.32,.11,.24);
      approach('source');
      pause(1.48+q,{lean:.33,nod:.42,roll:.18});
      if(p.miss)peck('source');
      peck('source','pick',.68);
      pause(.71,{nod:-.27,open:.071,eyes:.61},{pace:.17});
      pause(.53,{nod:-.47,crest:.39,puff:.14},{pace:.14});
      pause(.91,{nod:-.11,puff:.08});
      scan();break;
    case 'feuille':
    case 'noix':
      scan();approach('source');
      pause(1.73,{lean:.31,nod:.51,roll:.28});
      if(p.kind==='noix'&&p.miss&&p.alt===0){
        glance(1.3,-.17,-.37*dir);
        settle();break;
      }
      if(p.miss)peck('source');
      peck('source','nudge',.79);
      pause(2.93,{nod:.41,roll:-.21});break;
    case 'bec':
      pause(1.62,{nod:.07,look:.72*face});
      for(let i=0;i<2+Number(other);i++){
        peck('pierre','wipe',1.16);
        glance(.75,.1,-.21);
      }
      scan();break;
  }
  return seq;
}
