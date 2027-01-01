// Le programme fixe un but. Sur place, il reste à décider si le temps,
// l'affluence et ce qui vient de se passer justifient un détour.
import {cle,tirage} from './odilon-hasard.js';
import {umbrellaNeed} from './shared/npc/umbrella.js';
import {lieux,ouvert} from './odilon-adresses.js';
import {clamp,smooth} from './odilon-stage.js';
import {incidents} from './odilon-traces.js';
import {gesteGant} from './odilon-gant.js';

const boutiques=['pain','galerie','table'];
const libre=p=>p.state==='walk'&&!p.turn&&!p.rejoin&&!p.entering&&!p.across&&
  !p.episode&&!p.holding&&p.pass==null&&!p.done;
const seul=p=>p.group==null&&!p.commerce&&!p.courier&&!p.ride&&!p.receiver&&!p.mission;
const entre=(p,v)=>(v-p.x)*p.dir>2&&(p.exitX==null||(p.exitX-v)*p.dir>2.6);
const objet=(p,nom,t,duree,regard,frein=1)=>{
  p.reactionRue={nom,at:t,duree,regard,frein};
};

export function priorites(p,t){
  const r=n=>tirage(p.person,5430+n);
  const but=p.mission??(p.commerce?'achat':p.kind==='meet'?'rendezvous':
    p.figure==='commuter'?'travail':p.figure==='relative'?'visite':
    p.figure==='family'?'ecole':p.cargo?'course':p.kind==='walk'?'passage':p.kind);
  const presse=but==='rendezvous'||but==='ecole'||but==='travail'||p.courier;
  const urgence=clamp(.24*r(0)+.24*tirage(p.id,5411)+(presse?.46:p.hurry?.28:.06)+
    .17*(p.mood?.stress??0));
  const libre=p.insideUntil??p.until??t+Math.abs((p.exitX??p.x+p.dir*110)-p.x)/p.speed+6+74*(1-urgence);
  p.projet={but,urgence,curiosite:p.character?.curiosity??r(1),abri:r(2),
    reserve:p.character?.caution??r(3),limite:libre,oubli:tirage(p.id,7493)};
  // Celui qui a laissé le parapluie dans l'entrée ne peut pas déjà
  // l'avoir en main au premier passage sous la pluie.
  p.sansParapluie=p.fromDoor&&seul(p)&&!p.recovered&&!p.resident&&!p.figure&&
    p.kind==='walk'&&!p.cargo&&(p.projet.oubli<.039||p.projet.abri>.79);
}

function halte(p,kind,x,duree,motif){
  p.kind=kind;p.goalX=x;p.visited=false;p.duration=duree;p.detour=motif;
  p.slot=null;p.thresholdX=undefined;
}

function rebrousser(p,t,motif){
  p.reprise={id:cle(p.id,23041),person:p.person,dir:p.dir,x:p.originX,exitX:p.exitX,
    fromDoor:true,side:p.side,kind:'walk',toDoor:p.toDoor,coat:p.coat,signature:p.signature,
    accent:p.accent,profile:p.profile,recovered:motif,cargo:motif==='oubli'?'shopping':undefined};
  p.exitX=p.originX;p.toDoor=true;p.dir=-p.dir;p.faceX=p.dir;p.faceY=0;
  p.detour=motif;p.thresholdX=undefined;p.v=0;p.rejoin=true;
  objet(p,'pocket',t,1.67,-p.dir*.57,.32);
}

// Le deuxième départ n'existe qu'après le vrai franchissement du seuil.
export function ressortir(state,p,t){
  if(!p.entering||!p.done||!p.reprise)return;
  const attente=p.reprise.visite??14+Math.floor(tirage(p.id,5899)*39);
  state.pending.push({...p.reprise,at:t+attente});
  state.pending.sort((a,b)=>a.at-b.at||a.id-b.id);
  p.reprise=null;
}

function changer(p,gens,plan,t,rain){
  const a=p.projet,x=p.x,marche=p.step;
  if(!a||!libre(p)||p.side!==-1||!seul(p)||p.detour||p.recovered||p.blocked>.1)return;
  const marge=a.limite-t-Math.abs((p.exitX??x)-x)/p.speed;
  if(p.kind==='shop'&&!p.visited&&entre(p,p.goalX)&&Math.abs(p.goalX-x)<8){
    const plein=gens.filter(q=>q!==p&&q.side===p.side&&Math.abs(q.x-p.goalX)<2.5&&
      (q.entering||q.state==='shop'||q.state==='shelter')).length;
    if(plein>=2&&a.urgence>.37||marge<2){
      p.visited=true;p.detour='renonce';objet(p,'watch',t,1.36,-.28,.68);
    }
    return;
  }
  if(p.kind!=='walk'||p.cargo||p.partner||p.missed||p.cercleActif||p.abandoned)return;
  if(p.resident){
    // Laisser passer un visage qu'on n'a pas envie d'affronter.
    if(!p.memory||p.mood?.stress<.24||marge<5)return;
    const froid=gens.find(q=>q!==p&&q.resident&&q.side===p.side&&q.dir!==p.dir&&
      (q.x-x)*p.dir>4&&(q.x-x)*p.dir<8&&(p.memory[q.resident]?.resentment??0)>.31);
    if(froid&&x>312&&x<346){
      halte(p,'shop',x+p.dir*.98,3.8,'eviter');
      objet(p,'avert',t,1.45,-p.dir*.72,.48);
    }
    return;
  }
  if(!p.figure&&p.fromDoor&&marche>5&&marche<11&&x>307&&x<543&&
     ((a.oubli<.039&&marge>9)||(rain>.33&&p.dry===false&&a.abri>.79))&&
     !gens.some(q=>q!==p&&q.side===p.side&&Math.abs(q.x-x)<2.6)){
    rebrousser(p,t,rain>.33?'parapluie':'oubli');
    return;
  }
  if(marge<5||p.figure==='family')return;
  if(rain>.28&&a.abri>.39&&a.urgence<.78){
    for(const nom of boutiques){
      const v=lieux[nom].v,d=(v-x)*p.dir;
      if(d<3.6||d>12||!entre(p,v)||!ouvert(plan,nom,t))continue;
      if(gens.filter(q=>q.side===p.side&&q.kind==='shelter'&&Math.abs(q.goalX-v)<2).length>=2)continue;
      halte(p,'shelter',v,Math.min(marge,8+27*a.abri),'abri');
      p.pace=1.07+.15*rain;
      objet(p,'glance',t,1.03,-p.dir*.83);
      return;
    }
  }
  if(rain>.24||p.figure==='commuter'||a.curiosite<.5||a.urgence>.64)return;
  for(const nom of boutiques){
    const v=lieux[nom].v,d=(v-x)*p.dir;
    if(d<3.1||d>5.3||!entre(p,v)||!ouvert(plan,nom,t))continue;
    const arret=gens.some(q=>q!==p&&q.side===p.side&&Math.abs(q.x-v)<1.9&&q.state==='shop');
    if(tirage(p.id,nom==='galerie'?4513:4514)>(arret?.63:nom==='galerie'?.5:.2))continue;
    const place=v-p.dir*1.18;
    if(gens.some(q=>q!==p&&q.side===p.side&&Math.abs(q.x-place)<1.1))continue;
    // Quelqu'un de passage peut pousser la porte. Garder la destination
    // d'origine et réserver assez de temps pour ressortir avant la fermeture.
    if(nom==='galerie'&&!p.figure&&a.curiosite>.79&&marge>32&&ouvert(plan,nom,t+75)){
      const visite=Math.min(54,Math.floor(marge-7));
      p.reprise={id:cle(p.id,23042),person:p.person,dir:p.dir,x:v,exitX:p.exitX,
        fromDoor:true,side:p.side,kind:'walk',toDoor:p.toDoor,coat:p.coat,signature:p.signature,
        accent:p.accent,profile:p.profile,recovered:'galerie',visite};
      p.exitX=v;p.toDoor=true;p.detour='galerie';p.thresholdX=undefined;
      objet(p,'look',t,2.1,-p.dir*.84,.48);
      return;
    }
    halte(p,'shop',place,Math.min(3+8*a.curiosite,marge),'vitrine');
    objet(p,'look',t,1.68,-p.dir*.71,.67);
    return;
  }
}

// On imite parfois quelqu'un qui vient de s'abriter avant même d'avoir
// senti les premières gouttes. Les deux places sous un store restent finies.
function onde(p,gens,t,rain){
  if(rain<.12){
    if(p.averse!=null){
      if(p.ouvert)p.apresPluie=t;
      p.ouvert=false;p.averse=undefined;
      if(p.state==='shelter')p.eclaircie=t+.6+tirage(p.person,2201)*5.3;
    }
    return;
  }
  if(!libre(p)||rain<.18||p.courier)return;
  if(!p.sansParapluie&&umbrellaNeed(rain,p.recovered==='parapluie'?0:tirage(p.person,507))>.35)p.ouvert=true;
  if(p.averse!=null)return;
  const premier=rain>.24+.29*(p.projet?.abri??.5);
  const temoin=!premier&&gens.find(q=>q!==p&&q.side===p.side&&q.averse!=null&&
    t-q.averse>=.38&&t-q.averse<2.8&&Math.abs(q.x-p.x)<5.4&&
    (q.x-p.x)*p.dir>0);
  if(!premier&&!temoin)return;
  p.averse=t;
  if(temoin)p.imite=temoin.id;
  if(!p.reactionRue&&!p.cargo&&p.kind!=='dog')
    objet(p,temoin?'glance':'shield',t,1.3,temoin?.71:-.28,.82);
}

function sousStore(p,gens,t){
  if(p.confident!=null||p.state!=='shelter'||p.end-t<2)return;
  const q=gens.find(q=>q!==p&&q.state==='shelter'&&q.side===p.side&&
    Math.abs(q.x-p.x)<2.6&&q.confident==null&&q.end-t>2);
  if(!q||tirage(p.person,q.person)<.28)return;
  p.confident=q.person;q.confident=p.person;
  objet(p,'talk',t,2.38,Math.sign(q.x-p.x)*p.side,.8);
  objet(q,'listen',t+.26,2.12,-Math.sign(q.x-p.x)*q.side,.8);
  if(p.dir===q.dir&&p.exitX!=null&&q.exitX!=null&&p.group==null&&q.group==null){
    const depart=Math.min(p.end,q.end);
    p.end=depart;q.end=depart+.48;
    p.abriCommun=q.abriCommun=cle(p.id,q.id);
  }
}

export function decider(state,plan,t){
  const {walkers,flow}=state;
  const traces=incidents(plan,t);
  if(flow.rain>.23)state.dernieresGouttes=t;
  const mouille=state.dernieresGouttes!=null&&t-state.dernieresGouttes<175;
  for(const p of walkers){
    if(!p.projet)continue;
    onde(p,walkers,t,flow.rain);
    if(p.kind==='shelter'&&(p.detour==='abri'||p.abriCommun!=null)&&p.visited&&p.state==='walk'){
      p.pace=1;p.kind='walk';
      if(p.abriCommun!=null)p.group=p.abriCommun;
    }
    if(p.state==='shelter')sousStore(p,walkers,t);
    if(!libre(p))continue;
    changer(p,walkers,plan,t,flow.rain);
    if(p.side!==-1||p.turn||p.rejoin||p.group!=null||p.courier||p.mission)continue;
    // Après l'éclaircie, il reste de l'eau au bas des deux premiers
    // stores. On ne dévie vers le mur qu'en l'absence de vis-à-vis.
    if(mouille&&flow.rain<.12&&p.projet.reserve>.53&&p.kind==='walk'&&p.visited&&
       p.offset<1.01&&!p.episode&&!p.reactionRue){
      for(const seuil of [lieux.pain.v,lieux.porche.v]){
        const creux=seuil-1.14,d=(creux-p.x)*p.dir;
        if(d>2.1&&d<3.5&&p.eviter!==creux){
          p.eviter=creux;
          objet(p,'nod',t,1.22,.21,.78);
        }
      }
    }
    for(const trace of traces){
      const d=(trace.v-p.x)*p.dir;
      if(d<1.6||d>4.6||p.remarque===trace.id||trace.stage==='patch')continue;
      p.remarque=trace.id;
      if(trace.stage==='barrier'){
        p.obstacle=trace.v;objet(p,'glance',t,1.68,p.dir*.56,.72);
      }else if(!p.reactionRue&&p.projet.curiosite>.58){
        const bas=trace.kind==='glove'||trace.kind==='carton';
        objet(p,bas?'nod':'look',t,1.94,p.dir*(bas?.74:-.65),.74);
      }
    }
    if(p.obstacle!=null&&(p.obstacle-p.x)*p.dir< -2)p.obstacle=undefined;
  }
}

export function attitude(p,t){
  if(p.mission&&p.state==='shop'){
    const u=(t-p.waitingSince)/p.duration;
    p.gesture=p.mission==='glove'?'collect':p.mission==='works'?'point':'look';
    p.expression=p.mission==='glove'&&p.objet?gesteGant(p,t).flexion:
      smooth(0,.27,u)*smooth(1,.66,u);
    p.look=.46*Math.sin(u*6.28);
    return true;
  }
  const action=p.reactionRue;
  if(!action||t<action.at)return false;
  const u=(t-action.at)/action.duree;
  if(u>=1){p.reactionRue=undefined;return false}
  if(p.turn||p.entering||p.rejoin||p.episode||p.holding||p.across||p.state==='chat')return false;
  const k=smooth(0,.23,u)*smooth(1,.68,u);
  p.gesture=action.nom;p.expression=k;p.look=k*action.regard;
  p.twist=p.look*.42;p.effort*=1-(1-action.frein)*k;
  return true;
}

// Le passage de l'ouvrier ou de la personne qui cherche son gant a lieu
// dans le trafic ordinaire. Une obstruction peut les mettre en retard.
export function interventions(plan,minute,put){
  const start=minute*60;
  const traces=incidents(plan,start).filter(e=>e.kind==='glove');
  // Le propriétaire passe une première fois, avec la même écharpe qu'au
  // retour. Chercher aussi le gant dont la chute est encore à venir.
  for(const tr of incidents(plan,start+90)){
    if(tr.stage!=='lost')continue;
    const v=tr.v,x=v>390?425.5:v<335?302:346.6;
    const at=Math.round(tr.start-Math.abs(v-x)/1.24-1);
    if(at<start||at>=start+60)continue;
    const person=cle(tr.id,87),dir=Math.sign(v-x);
    put({id:cle(person,235),person,at,x,dir,side:-1,fromDoor:true,kind:'walk',
      speed:1.24,exitX:dir===1?539.5:302,mission:'drop',objet:tr,
      signature:'scarf',coat:0x524458,accent:0x9a6f53});
  }
  traces.push(...incidents(plan,start+120).filter(e=>e.kind!=='glove'));
  for(const tr of traces){
    const gant=tr.kind==='glove';
    if(!(tr.stage==='barrier'||tr.stage==='repair'||tr.stage==='lost'||tr.stage==='rail'&&tr.retrouve))continue;
    const v=tr.v+(gant?.169:0),x=v>390?425.5:v<335?302:346.6;
    const dir=Math.sign(v-x),vitesse=1.24;
    const instant=gant?tr.end:tr.start+132;
    const at=Math.round(instant-Math.abs(v-x)/vitesse-3);
    if(at<start||at>=start+60)continue;
    const personnage=cle(tr.id,tr.stage==='lost'?99:87);
    put({id:cle(personnage,236),person:personnage,at,x,dir,side:-1,fromDoor:true,kind:'shop',
      speed:vitesse,goalX:v,exitX:dir===1?539.5:302,mission:tr.kind,objet:tr,
      coteBord:gant||tr.kind==='works',
      signature:gant?'scarf':'cap',coat:tr.stage==='lost'?0x365856:gant?0x524458:0x394550,
      accent:tr.stage==='lost'?0xb69734:gant?0x9a6f53:0xe69736});
  }
}
