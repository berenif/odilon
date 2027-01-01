import {ankleAt,ankleDepth,blend,clamp,ease,hideout,hipShift,mix,place,rail,smooth} from './odilon-stage.js';
import {arrive,notice,readTask,settle,track} from './odilon-world.js';
import {actions,allowed,choose,events,routines} from './odilon-intentions.js';
import {gustAt,hash,passage,timeOutside} from './odilon-paris.js';
import {Watch,blinkSweep,bowCall,call,peck,ruffle,pulse as interval} from './odilon-attitude.js';
import {launchPose,leap} from './odilon-launch.js';
import {balanceFlight,flightStroke,returnPath} from './odilon-flight.js';
import {balconyHop,placement,stepArc} from './odilon-stride.js';
import {flockCenter,flockPeriod} from './odilon-faune.js';
import {pigeonVisit,refitVisit,watchPigeon} from './odilon-visite.js';
import {basin,dampFeathers,exposure,heatLoad,needCover,refuge} from './odilon-abri.js';
import {cadrage} from './odilon-optique.js';
import {sensor,streetBox} from './odilon-voie.js';

const PI=Math.PI;
// Au bord il regarde au-dehors, le corps de trois quarts. Pendant
// un demi-tour prendre l'arc le plus court, y compris au passage de π.
const turnFor=(face,edge=false,from=0,oblique=.29)=>{
  const angle=edge?-1.02:oblique;
  const delta=(face===1?angle:PI-angle)-from;
  return from+Math.atan2(Math.sin(delta),Math.cos(delta));
};
const still={lean:0,crouch:0,wing:0,flap:0,shake:0,look:0,nod:0,roll:0,
  eyes:1,open:0,crest:0,gaze:0,aim:0,squint:0,tail:0,preen:0,puff:0,fold:0,scratch:0,
  stretch:0,tuck:0,flight:0,beat:0,flex:0,fan:0,legs:0,bob:0,surge:0,
  comb:0,patch:0,draw:0,preenWing:0};
const fields=Object.keys(still);
const pose=(a,b,t)=>{
  const v={};
  for(const key of fields)v[key]=mix(a[key],b[key]??still[key],t);
  return v;
};
const sleeping={eyes:0,tuck:1,puff:1,crouch:.89,lean:.06};
const arrival=trip=>trip.touched?'Odilon se pose sur le rebord de la fenêtre.':
  trip.banked?'Il vire au-dessus de la rue et revient de l’autre côté.':'Odilon approche de la fenêtre.';

const regards={
  familier:{hold:1.75,line:'Odilon baisse la tête et suit une silhouette dans la rue.'},
  retour:{hold:2.55,line:'Odilon se redresse puis se penche vers le trottoir.'},
  attente:{hold:3.1,line:'Odilon observe une silhouette, regarde à côté puis revient vers elle.'},
  changement:{hold:2.35,line:'Odilon incline la tête pour examiner une silhouette sous un autre angle.'}
};

const streetX=(f,x)=>cadrage(f).x+(x-sensor.width/2)*f.seam/sensor.height;
function inWindow(f,p){
  if(!(p.x>=streetBox.x&&p.x<streetBox.x+streetBox.w&&p.y>=streetBox.y&&p.y<sensor.height))return false;
  const screen=streetX(f,p.x);
  return screen>=f.left&&screen<=f.right;
}

// L’œil précède le bec, puis le cou se tend. Conserver la cible dans le
// repère de la rue pour la retrouver après un changement de format.
function watchNeighbour(a,life,eye,turn){
  const {attention:{cue,x,y,up},frame:f,w}=life;
  const {kind}=cue,age=life.t-up,side=w.bird.face;
  const scan=kind==='attente'?interval(age,.54,.79,1.52,1.8):0;
  const tilt=kind==='changement'?interval(age,.32,.61,1.13,1.47):0;
  const rise=kind==='retour'?interval(age,-.27,-.04,.18,.52):0;
  const dx=clamp((streetX(f,x)-life.feet.x)/f.span,-1,1);
  const pitch=.31+.24*(y-streetBox.y)/streetBox.h-.23*rise-.16*scan+.07*tilt;
  // Mesurer l’angle depuis le profil du corps pour que le cou ne change
  // pas de sens au passage de π. Un œil reste tourné vers le trottoir.
  const facing=Math.atan2(Math.sin(a.turn),side*Math.cos(a.turn));
  const yaw=clamp(side*(-PI/2+.24-facing)+.92*dx-.28*scan,-2.16,2.16);
  a.gaze=mix(a.gaze,.83*dx-.17*scan,eye);
  a.aim=mix(a.aim,-pitch,eye);
  a.look=mix(a.look,yaw,turn);
  a.nod=mix(a.nod,pitch,turn);
  a.roll=mix(a.roll,side*(.14+.26*tilt-.25*scan),turn);
  const reach=turn*smooth(-.09,.24,age);
  a.lean=mix(a.lean,.15-.1*rise,reach);
  a.lift=mix(a.lift??0,13*rise-6*reach,turn);
  a.surge=mix(a.surge,10*reach,turn);
}

// Découpler l'orientation rapide du regard du déplacement des épaules.
// Un grand retournement (sortie de toilette) exige plus de temps.
function settlePose(from,act,elapsed){
  const {pose:to,pace=Math.min(.57,act.time*.58)}=act;
  const entry=smooth(0,pace,elapsed),a=pose(from,to,entry);
  if(act.fixation){
    const change=Math.hypot((to.look??0)-from.look,(to.nod??0)-from.nod);
    const snap=pace+.044*change+.29*from.preen;
    const shift=(key,start,end)=>mix(from[key],to[key]??still[key],smooth(start,end,elapsed));
    a.gaze=shift('gaze',0,.055);
    a.aim=shift('aim',0,.059);
    a.look=shift('look',.018,snap);
    a.nod=shift('nod',.027,snap+.017);
    a.roll=shift('roll',.042,snap+.086);
    a.lean=shift('lean',.037,snap+.21);
    a.crouch=shift('crouch',.05,snap+.24);
    a.preen=shift('preen',0,snap);
    const dip=smooth(.04,.44,(to.nod??0)-from.nod);
    const probe=interval(elapsed,.04,snap+.027,snap+.09,snap+.31);
    a.surge+=(4.2*Math.min(1,change)+10*dip)*probe;
    a.lift=-6*dip*probe;
  }
  if(act.stroke){
    const part=elapsed/pace;
    // Garder le bec au-dessus de la couverture pendant la rotation.
    // Plus le bec pique, plus la nuque doit se dégager. La prise sur
    // l'aile en mouvement prend ensuite le relais de cette hauteur.
    const turn=smooth(.064,.56,part);
    a.preen=mix(from.preen,to.preen,turn);
    // Au premier retournement, le menton se lève et passe au-dessus
    // de l'épaule. Dans la même série la tête en est déjà toute proche.
    a.nod-=(.79+.085*act.patch)*interval(part,.112,.41,.526,.71)*(1-from.preen);
    a.lift=(39+14*act.patch)*turn*(1-.52*from.preen);
    // Le bec passe derrière l'épaule. L'aile se soulève ensuite et
    // suit la traction de la mandibule sur la couverture.
    a.preenWing=mix(from.preenWing,to.preenWing,smooth(.75,1.07,part));
    a.preenWrist=mix(from.preenWing,to.preenWing,smooth(.85,1.19,part));
    a.comb=smooth(.52,.735,part);
    a.draw=smooth(.83,act.time/pace-.025,part);
    a.patch=act.patch;
    a.open+=.043*interval(part,.32,.6,.77,.94);
    a.roll+=.095*entry;
  }else if(from.comb){
    // Desserrer la prise avant la descente. La tête reste blottie
    // contre les plumes jusqu'à ce que le poignet se soit rabattu.
    const free=smooth(.22,.52,elapsed);
    a.comb=from.comb*(1-.076*smooth(0,.12,elapsed))*(1-free);
    a.preen=mix(from.preen,to.preen??0,free);
    a.nod=mix(from.nod,to.nod??0,free);
    a.look=mix(from.look,to.look??0,free);
    a.lift=7*interval(elapsed,0,.11,.13,pace);
    a.preenWing=mix(from.preenWing,to.preenWing??0,smooth(.055,.37,elapsed));
    a.preenWrist=mix(from.preenWing,to.preenWing??0,smooth(.12,.45,elapsed));
    if(act.peek){
      a.eyes=mix(from.eyes,1,smooth(.03,.14,elapsed));
      a.lift+=12*interval(elapsed,.13,.36,.41,act.time);
    }
    a.patch=from.patch;
    a.draw=from.draw;
  }
  return a;
}

// L'inspiration est plus brève que l'expiration. Durée, amplitude et
// pause changent à chaque souffle, sans tirer dans la série des actions.
function respiration(t,seed){
  const phase=.08+.331*t+.048*Math.sin(.63*t+seed)+.105*Math.sin(.314*t);
  const i=Math.floor(phase),u=phase-i,n=seed+3*i;
  const inhale=.294+.103*hash(n);
  return -.73+(.99+.78*hash(n+1))*interval(u,0,inhale,inhale+.03,.79+.19*hash(n+2));
}

function roost(a,t,seed,side,waking,k){
  const m=waking;
  const stir=m?interval(t,m.at,m.at+1.23,m.until-1.45,m.until):0;
  const drowsy=m&&m.until-m.at>3.7?interval(t,m.at+1.61,m.at+1.81,m.at+1.93,m.at+2.32):0;
  // Le bec quitte à peine le creux de l'aile pendant une brève veille.
  const glance=stir*k;
  const drift=k*Math.sin(.079*t+.32+.000587*seed);
  // De temps en temps il replace l'aile sous la joue, les yeux fermés.
  // Le poignet se replie un peu après l'épaule, puis la nuque s'enfonce.
  const n=seed+Math.floor(t/18)*13;
  const u=(t%18-3.9-9.4*hash(n+7))*(.84+.53*hash(n+8));
  const strength=(1-stir)*k*(.42+.58*hash(n+9));
  a.settle=strength*interval(u,.14,.53,.61,1.19);
  a.wrist=strength*interval(u,.27,.68,.76,1.43);
  const lift=strength*interval(u,0,.45,.68,1.37);
  const nest=strength*interval(u,.89,1.45,1.76,2.77);
  Object.assign(a,sleeping);
  a.eyes=.62*stir*(1-.83*drowsy*k);
  a.look=side*(.073*(1-stir)*drift+.085*glance-.061*lift);
  a.gaze=side*glance*(.75-1.28*smooth(.37,.58,m?(t-m.at)/(m.until-m.at):0));
  a.membrane=0;
  a.tuck=1-.197*glance-.054*lift+.022*nest;
  a.crouch-=.31*glance+.116*lift-.063*nest;
  a.nod=-.112*glance-.061*lift+.043*nest+.012*a.breath;
  a.roll=side*(.098*glance-.079*lift+.043*nest);
  a.puff+=.07*a.breath+.08*a.settle;
  a.weight=side*(.66*lift-.31*nest);
}

// Une fenêtre n'est pas une souris. Le seul geste susceptible d'être
// remarqué est l'arrivée d'une personne après une vraie absence.
export class Odilon {
  constructor(w,frame,{now=Date.now,random=Math.random,sound=()=>{},notify=()=>{},observe=true,station}={}){
    this.w=w;this.frame=frame;this.now=now;this.random=random;this.notify=notify;this.sound=sound;
    this.t=0;
    this.steps=0;
    this.finished=[];this.contacts=[];
    this.visitor=null;
    this.guest=null;
    this.pigeonUntil=0;
    this.skyLook={follow:0,x:.5};
    this.headTurn=turnFor(w.bird.face,rail(w.bird));
    this.stride=this.step=this.reach=0;
    this.expression={...still,...(this.sleeping?sleeping:{})};
    this.blink=1.5+random()*6;
    this.watch=new Watch(w.seed+w.bond.visits*191);
    this.check=0;
    this.delay=2.8+random()*5.13;
    this.doze=12+random()*34;
    this.streetAt=8+random()*17;
    this.attention=null;
    this.station=station;
    this.weather=timeOutside(this.now(),station);
    if(!this.absent)Object.assign(w.bird,frame.safe(w.bird,w.bird.face));
    const saved=w.feathers;
    this.wetness=saved?.wet??this.weather.rain*this.exposureAt(w.bird)*.64;
    this.water=saved?.water??this.weather.wet;
    if(saved&&!w.paused)this.moisture(Math.max(0,(this.now()-saved.at)/1000));
    this.cover=needCover(this.weather);
    this.outsideFor=0;
    if(w.pending){
      const p=readTask(w.pending);
      if(p&&w.mode==='balcon'&&(p.carrying&&!rail(w.bird)||allowed(w,p.kind,this.conditions())))this.begin(p);
      else w.pending=null;
    }
    if(observe)this.windowOpened();
  }
  get absent(){return this.w.mode==='absent'&&!this.trip}
  get sleeping(){return this.w.mode==='repos'&&!this.trip}
  get phase(){return this.weather.phase}
  get site(){return this.absent?'absent':this.trip||this.current?.jump?'vol':this.w.bird.site}
  get feet(){return this.frame.at(this.w.bird)}
  get scale(){return this.feet.s}
  exposureAt(p){return exposure(p,this.weather)}
  conditions(){
    const seekCover=this.outsideFor>=3?this.cover:0;
    return {...this.weather,featherWet:this.wetness,drop:this.water>=.18,
      sheltered:this.cover>.42&&this.exposureAt(this.w.bird)<=.45,seekCover};
  }
  moisture(dt,exposed=this.exposureAt(this.w.bird)){
    const {weather}=this;
    const amount=this.trip?1:this.absent?.36:exposed;
    this.wetness=dampFeathers(this.wetness,weather,amount,dt);
    const inflow=.074*weather.rain*this.exposureAt(basin);
    this.water=clamp(this.water+dt*(inflow-.003-.009*weather.sunlit));
  }
  outside(dt){
    const {w,weather}=this;
    const exposed=this.exposureAt(w.bird);
    this.moisture(dt,exposed);
    this.cover+=(needCover(weather)-this.cover)*-Math.expm1(-dt/3);
    this.outsideFor=this.cover>.48&&exposed>.45&&!this.absent&&!this.trip?this.outsideFor+dt:0;
  }
  get summary(){
    if(this.guest){
      if(this.t<this.guest.touch)return 'Un pigeon biset approche. Odilon lève la tête.';
      if(this.t<this.guest.lift)return 'Le pigeon se pose sur le bord. Odilon l’observe.';
      return 'Le pigeon s’envole. Odilon le suit du regard.';
    }
    if(this.attention)return this.attention.cue?regards[this.attention.cue.kind].line:events.rue;
    if(this.visitor&&this.t>this.visitor.at)return events.arrivee;
    if(this.trip?.kind==='retour')return arrival(this.trip);
    const k=this.trip?.kind??this.task?.kind;
    if(k)return routines[k]?.[1]??events[k];
    if(this.sleeping&&this.waking)return events.veille;
    return events[this.w.mode];
  }
  windowOpened(){
    if(this.absent||this.sleeping||this.trip||this.carry||this.visitor||this.attention||this.guest||this.task?.kind==='dortoir')return;
    if(this.current&&(this.current.jump||this.current.go||this.current.reach||this.current.scratch||
      this.expression.fold>.2||this.expression.eyes<.42||
      this.expression.preen>.21||this.expression.scratch>.13||this.expression.stretch>.3))return;
    const t=this.t,trust=this.w.bond.trust;
    // Le même retour n'est pas compté deux fois après un rechargement.
    if(this.w.bond.history.some(m=>m.kind==='regard'&&Math.abs(m.at-this.now())<60000))return;
    if(this.random()<.38+trust*.31)return;
    const at=t+.21+this.random()*1.73;
    this.visitor={at,until:at+2.63-trust*1.41,trust};
    this.delay=Math.max(this.delay,this.visitor.until-t+.36);
  }
  canWatchStreet(){
    const {w,t,weather,current,task}=this;
    if(w.mode!=='balcon'||w.paused||this.reduced||w.settings.motion==='oui'||this.trip||
      this.visitor||this.guest||this.attention||this.carry||this.skyLook.follow>.03||
      current?.go||current?.jump||current?.reach||current?.scratch)return false;
    if(task?.kind==='toilette')return current?.pose?.preen>0&&this.expression.preen>.21;
    if((task||current)&&!['ecoute','guet','bord'].includes(task?.kind))return false;
    return !passage(t,weather,this.frame).visible;
  }
  watchStreet(cue){
    if(!cue||!Object.hasOwn(regards,cue.kind)||!cue.who||cue.trip==null||
      !inWindow(this.frame,cue)||!this.canWatchStreet())return false;
    const {t}=this,grooming=this.task?.kind==='toilette';
    const at=t+.12,up=at+(grooming?.56:.26),back=up+regards[cue.kind].hold;
    this.attention={cue:{...cue},x:cue.x,y:cue.y,seen:t,at,up,back,until:back+(grooming?.64:.43)};
    this.notify(this.summary);
    return true;
  }
  followStreet(visible){
    const {attention:v,t}=this;
    if(!v?.cue||t>=v.back)return;
    const p=visible.find(row=>row.who===v.cue.who&&row.trip===v.cue.trip);
    if(p&&inWindow(this.frame,p)){
      const gain=-Math.expm1(-(t-v.seen)/.08);
      v.x=mix(v.x,p.x,gain);
      v.y=mix(v.y,p.y,gain);
      v.seen=t;
    }else if(t-v.seen>.22){
      // Une occultation brève n’interrompt pas la fixation. Au-delà,
      // relâcher le regard sans inventer la suite de la trajectoire.
      v.until=t+(v.until-v.back);
      v.back=t;
    }
  }
  // La rue ne dépend ni du déverrouillage audio ni d'un geste. Un bruit
  // continue d'exister en l'absence de l'oiseau, ou s'il n'y répond pas.
  street(){
    const {w,t,weather,random}=this;
    this.streetAt=t+(8.3+29*random()**1.62)*(1+1.5*weather.night);
    const x=random()*1.82-.91,level=.46+random()*.54;
    this.sound('street',x,level*weather.street);
    if(this.attention)return;
    const grooming=this.current?.pose?.preen>0&&this.expression.preen>.21;
    const watching=!this.current||['ecoute','guet','bord'].includes(this.task?.kind);
    if(this.absent||this.sleeping||this.trip||this.visitor||this.guest||this.carry||this.skyLook.follow>.03||
      (watching&&passage(t,weather,this.frame).visible)||
      this.current?.go||this.current?.jump||this.current?.reach||!(grooming||watching))return;
    if(random()>.23+level*.59-.23*weather.rain)return;
    const at=t+.087+.14*random(),up=at+(grooming?.39:.18)+.12*random();
    const back=up+.75+random()*2;
    this.attention={x,at,up,back,until:back+(grooming?.58:.34)};
    this.notify(events.rue);
  }
  setFrame(f){
    if(f.w===this.frame.w&&f.h===this.frame.h)return;
    this.frame=f;
    if(this.absent)return;
    if(this.trip){
      const trip=this.trip;
      if(trip.kind==='retour'&&!trip.touched){
        // Garder les deux caps, la décision de virer et les instants.
        // En portrait, une cible intérieure peut perdre son dégagement.
        const {sign,variation,site,conditions}=trip;
        Object.assign(trip.first,this.landing(sign,variation,site,conditions));
        Object.assign(trip.alternative,this.landing(-sign,-variation,site,conditions));
        trip.angle=turnFor(trip.bird.face,rail(trip.bird));
        trip.seekCover=rail(trip.bird)&&this.cover>.48;
      }else Object.assign(trip.bird,f.safe(trip.bird,trip.bird.face));
      return;
    }
    const a=this.current;
    if(a?.go)this.walk(a,true);
    else if(a?.jump){
      for(const p of [a.from,a.to])Object.assign(p,f.safe(p,p.face));
    }else if(this.mark){
      // Rester à portée pendant l'inspection ET pendant la prise. La
      // branche peut avoir quitté sa place depuis le premier contact.
      const {to,face,angle}=this.approach(this.mark.target,this.mark.at);
      Object.assign(this.w.bird,to,{face});
      this.headTurn=turnFor(face,false,this.headTurn,angle);
    }else Object.assign(this.w.bird,f.safe(this.w.bird,this.w.bird.face));
    if(this.guest)refitVisit(this);
  }
  project(target,anchor){
    const {w,frame:f}=this;
    if(target==='goutte'){
      const {x,y}=f.floor(basin);
      return {at:basin,x,y,cx:x,cy:y};
    }
    if(target==='pierre'){
      const {x,y,s}=this.feet;
      const wipe=this.current?.mode==='wipe'?23*smooth(.55,.706,this.elapsed/this.current.time):0;
      const cx=x+(216-wipe)*Math.cos(this.headTurn)*s;
      return {at:f.ground({x:cx,y}),cx,cy:y};
    }
    const at=anchor??(target==='dest'?this.task.dest:w.items[this.task.id]);
    return {...f.prop(this.task.id,at),at};
  }
  approach(target,anchor){
    const {at,x}=this.project(target,anchor);
    const f=this.frame,k=f.scaleAtCenter*f.scale(at.z);
    const face=x<f.w/2?-1:1;
    // Dans le petit axe de la fenêtre, aborder la trouvaille de biais.
    // Projeter ensemble les 216 unités jusqu'au bec, la longueur de la
    // queue et sa largeur laisse les rectrices en deçà du montant.
    const room=(face>0?x-f.left:f.right-x)/k;
    const along=clamp((room-61)/470,.407,Math.cos(.29));
    const gap=216*along*k;
    return {to:f.ground({x:x-face*gap,y:f.floor(at).y}),face,angle:Math.acos(along)};
  }
  walk(act,resize=false){
    const {w,frame:f}=this;
    const origin={...w.bird};
    this.mark=null;
    const target=typeof act.go==='string';
    const {to,face,angle=act.launch??.29}=target?this.approach(act.go):
      {to:act.go,face:act.face||Math.sign(act.go.x-origin.x)||w.bird.face};
    const endpoint={...to,site:origin.site,face};
    if(act.pivot)Object.assign(endpoint,origin,{face});
    else if(!target)Object.assign(endpoint,f.safe(endpoint,face));
    const a=f.at(origin),b=f.at(endpoint);
    const pixels=Math.hypot(a.x-b.x,(a.y-b.y)*2.65)/a.s;
    const edge=rail(origin);
    // Au bord, ouvrir avec le pied en tête puis ramener l'autre.
    // Un nombre pair d'appuis évite de croiser les griffes au dernier pas.
    const rhythm=w.seed+this.steps*1.93+origin.x*11;
    // Décider une fois au départ. Un redimensionnement ne relance pas le choix.
    const gait=act.gait??={
      care:clamp(.65*this.weather.wet+.35*Math.abs(this.weather.wind)*this.exposureAt(origin)),
      drive:hash(rhythm+17),
      inspect:!this.carry&&!act.pivot&&this.task?.kind!=='abri'&&
        hash(rhythm+(this.task?.alt??0)*71+5)<(target?.42:.23)
    };
    const {care,drive}=gait;
    const length=(edge?27:act.slow?63:68)*(1-.19*care-.083*(1-drive));
    let steps=Math.max(1,Math.ceil(pixels/length));
    if(edge&&steps%2===0)steps++;
    // Préparer les intervalles une fois. Le départ et le dernier appui
    // prennent plus de temps, le pied qui suit rattrape le premier au bord.
    const beats=[0],marks=[0];
    for(let i=0;i<=steps;i++){
      const variation=.09*Math.sin(rhythm+i*2.23)+.053*Math.sin(i*1.17-rhythm);
      const pair=edge?(i%2?-.12:.12):0;
      const pause=i===0?.12:i===steps?.19:0;
      beats.push(beats[i]+1+variation+pair+pause);
      // Les deux derniers appuis raccourcissent à l'approche du but.
      // La position finale reste exactement celle de la cible.
      if(i<steps){
        const bias=edge?0:.052*Math.sin(rhythm+i*2.7)+.043*(i===steps-1?-1:1);
        marks.push(i+1===steps?steps:i+1+bias);
      }
    }
    const period=(act.slow?.238:.19)*(1.08-.165*drive+.12*care);
    const duration=pixels<1?.06:clamp(beats.at(-1)*period*(edge?1:1.142),.43,5.6);
    const wait=gait.inspect&&steps>=3?.32+.62*drive:0;
    const pauseAt=duration*beats[Math.ceil(steps*.55)]/beats.at(-1);
    // Si la trouvaille est juste sous ses pieds, il doit d'abord
    // s'en écarter, puis pivoter sur place avant de baisser la tête.
    const from=this.headTurn;
    const reverse=(target||this.task?.kind==='abri')&&(a.x-b.x)*face>61*a.s;
    const direction=reverse?-face:face;
    // Au départ d'une prise de biais, attendre d'avoir la place de
    // déployer la queue avant de se remettre tout à fait de profil.
    let walkingAngle=angle;
    if(!edge&&!act.pivot){
      const clearance=direction>0?a.x-f.left:f.right-a.x;
      const along=clamp((clearance/a.s-47)/252,.407,Math.cos(angle));
      walkingAngle=Math.acos(along);
    }
    const heading=turnFor(direction,edge&&act.launch==null,from,walkingAngle);
    const end=turnFor(face,edge&&act.launch==null,heading,angle);
    const pivotTime=angle=>angle<.1?.13:(act.slow||act.pivot?.31:.24)+.162*angle;
    const turn=pivotTime(Math.abs(heading-from));
    const finish=Math.abs(end-heading)>.001?pivotTime(Math.abs(end-heading)):0;
    const first=edge?direction:(Math.sin(rhythm)<0?-1:1);
    this.path={origin,to:endpoint,steps,face:direction,turn,finish,from,heading,end,
      beats,marks,first,care,wait,pauseAt,count:0,phase:0,reach:clamp(pixels/30)};
    if(resize)this.elapsed=0;
    act.time=duration+turn+finish+wait;
  }
  begin(p){
    this.task=this.w.pending=p;
    if(p.kind==='abri')p.shelter=refuge(this.w,this.frame,this.weather);
    this.start=this.t;
    this.visitor=this.attention=null;
    this.sequence=actions(this.w,p,this.weather);
    if(p.carrying)this.carry=p.id;
    this.notify(this.summary);
    this.advance();
  }
  advance(){
    let act=this.sequence.shift();
    if(act?.mode==='drink'&&this.water<.18){
      // La goutte s'est évaporée pendant la marche.
      if(this.sequence[0]?.swallow)this.sequence.shift();
      act=this.sequence.shift();
    }
    // Changer l'angle des deux pieds sur place avant l'impulsion.
    // La trajectoire elle-même garde alors la même orientation.
    if(act?.jump){
      const face=Math.sign(act.jump.x-this.w.bird.x)||this.w.bird.face;
      const launch=rail(act.jump)?-.44:.29;
      if(Math.abs(turnFor(face,false,this.headTurn,launch)-this.headTurn)>.001){
        this.sequence.unshift(act);
        act={go:{...this.w.bird},face,launch,pivot:true,pose:{}};
      }
    }
    this.elapsed=0;
    this.path=null;
    this.current=act;
    if(!act||act.jump)this.mark=null;
    this.from=this.expression;
    this.reach=this.stride=0;
    if(!act){
      const p=this.task;
      if(routines[p.kind]){
        track(this.w,p);
        this.finished.unshift({kind:p.kind,at:this.t,started:this.start,id:p.id});
        this.finished.length=Math.min(12,this.finished.length);
      }else if(p.kind==='dortoir'){
        this.w.mode='repos';
        this.expression={...still,...sleeping};
        this.notify(events.repos);
      }
      this.task=this.w.pending=null;
      this.delay=1.1+this.random()**1.9*11.7;
      // Quand le soleil chauffe la pierre, prolonger l'arrêt au fond de la baie.
      this.delay*=1+heatLoad(this.weather)*smooth(.45,.12,this.exposureAt(this.w.bird));
      return;
    }
    if(act.go)this.walk(act);
    if(act.jump)this.startJump(act);
    if(act.sound)this.sound(act.sound,this.w.bird.x);
  }
  move(a){
    const path=this.path;
    const {face,turn,origin,to,from,heading,end,steps,finish,beats,first}=path;
    const spin=path.spin=clamp(this.elapsed/turn);
    // Suspendre la marche au double appui. Ralentir avant le temps
    // d'observation et repartir sans déplacer une griffe pendant l'arrêt.
    const {wait,pauseAt}=path,elapsed=this.elapsed-turn;
    let clock=elapsed;
    if(wait){
      const gap=elapsed-pauseAt;
      const d=gap<0?gap:Math.max(0,gap-wait);
      clock=pauseAt+d*(1-(1-clamp(Math.abs(d)/.13))**2);
      const glance=interval(gap,-.12,.11,wait-.09,wait+.13);
      this.expression.nod+=.21*glance;
      this.expression.roll+=.115*face*glance;
    }
    const u=clamp(clock/(a.time-turn-finish-wait));
    const pivot=path.pivot=finish?clamp((this.elapsed-a.time+finish)/finish):0;
    const time=u*beats.at(-1);
    let i=0;
    while(i<steps&&beats[i+1]<=time)i++;
    // Interpolation d'Hermite à vitesse commune aux deux bouts. Un pas
    // court peut en suivre un long sans à-coup à la pose des griffes.
    const span=beats[i+1]-beats[i],v=clamp((time-beats[i])/span);
    const phase=path.phase=i+v+(span-1)*v*(1-v)*(1-2*v);
    // Le bassin passe entre les appuis, avec une accélération continue
    // à la mise en marche et un freinage progressif avant l'arrêt.
    const center=phase<1?.5*phase**2:phase>steps?steps-.5*(steps+1-phase)**2:phase-.5;
    this.headTurn=mix(mix(from,heading,ease(spin)),end,ease(pivot));
    this.w.bird.face=pivot>.5?to.face:face;
    Object.assign(this.w.bird,blend(origin,to,center/steps));
    this.step=(phase+(first===1?0:1))*PI;
    this.stride=smooth(0,1.02,phase)*smooth(0,1.04,steps+1-phase)*path.reach;
    const x=this.expression;
    const stride=this.stride;
    // La tête repère la sortie du virage avant le bassin. Un grand
    // demi-tour se fait en deux reprises, chaque fois sur un seul pied.
    const angle=pivot?end-heading:heading-from,p=pivot||spin;
    const arc=p*(Math.abs(angle)>1.65?2:1),effort=clamp(Math.abs(angle));
    const lead=angle*(smooth(.02,.61,p)-ease(p));
    x.look+=lead;
    x.roll+=lead*.16;
    x.gaze+=clamp(lead,-1,1)*.68;
    const transfer=-(pivot?to.face:face)*Math.sin(2*PI*arc)*effort;
    const load=smooth(turn-.105,turn,this.elapsed)*smooth(0,.61,steps+1-phase);
    // Le bassin passe sur la patte qui reste au sol. Le pied libre se
    // dégage ensuite, le poids ne change de côté qu'au double appui.
    const side=Math.sin(this.step);
    path.weight=transfer-(1.26*side+.13*Math.cos(this.step))*load*path.reach;
    const bounce=side**2*stride;
    x.lean+=stride*(this.carry?.023:.069)+.035*path.care*stride;
    x.crouch+=.085*path.care*stride;
    x.nod+=.013*bounce;
    x.wing+=stride*(rail(origin)?.16:.052)+.085*Math.abs(transfer);
    x.bob=bounce*(a.slow?4.18:4.83)-2.65*transfer**2-1.52*stride;
    x.tail+=(.026+.037*path.care)*stride*Math.sin(this.step*2-.69);
    // Pendant l'appui simple le regard se fixe sur le monde. La tête
    // avance autour du double appui, d'un repère au suivant. Le cou
    // compense aussi la bascule du bréchet et le déport latéral du corps.
    const mark=Math.round(phase);
    const cadence=mark?beats[mark]-beats[mark-1]:1;
    const width=.206+.09*(cadence-1)+(this.carry?.043:0);
    const advance=smooth(-width-.041,width-.018,phase-mark);
    const focus=mix(path.marks[Math.max(0,mark-1)],path.marks[Math.min(steps,mark)],advance);
    const px=this.frame.at(to).x-this.frame.at(origin).x;
    const hold=(focus-center)*px/(steps*this.scale*Math.cos(heading));
    const sway=(5.4*stride*side+hipShift(path.weight,stride,rail(origin)))*Math.tan(heading);
    const rock=stride*Math.cos(this.step*2);
    x.surge=clamp(hold*(this.carry?.78:.985)+stride*sway-3.8*rock,-24,24);
    // À hauteur d'œil, amortir le tangage du thorax sans bloquer la
    // respiration ni le léger transfert vertical qui accompagne le pas.
    const pitch=(rail(origin)?.133:.081)-.87*x.lean-.023*rock;
    const dart=4*advance*(1-advance)*stride;
    path.gaitLift=1.73*rock-.31*x.bob-x.surge*Math.sin(pitch)*.91-2.95*dart;
    x.nod+=.046*dart;
    // Le son se déclenche au posé des doigts, avant le prochain départ.
    if(phase>=path.count+.91&&path.count<=steps&&path.reach>.15){
      path.count++;
      this.steps++;
      this.sound('step',this.w.bird.x,.76/span);
    }
  }
  turningFeet(from,to,turn,progress,first){
    const parts=Math.abs(to-from)>1.65?2:1;
    const part=Math.min(parts-1,Math.floor(progress*parts));
    const height=clamp(Math.abs(to-from)/parts/1.26)*13.4;
    return [-1,1].map(side=>{
      const u=smooth(.12,.95,(progress*parts-part)*2-(side===first?0:1));
      const bearing=mix(from,to,(part+u)/parts);
      const depth=ankleDepth(bearing,side)-ankleDepth(turn,side);
      return {x:ankleAt(bearing,side)-ankleAt(turn,side),depth:rail(this.w.bird)?0:depth,
        lift:Math.sin(PI*u)*height,yaw:turn-bearing,planted:u===0||u===1};
    });
  }
  footwork(turn){
    if(!this.current?.go||!this.path)return;
    const {phase,steps,origin,to,reach,from:initial,spin=0,face,heading,end,first}=this.path;
    if(spin<1)return this.turningFeet(initial,heading,turn,spin,face)
      .map(foot=>({...foot,extension:reach*smooth(.65,1,spin)}));
    if(this.path.pivot)return this.turningFeet(heading,end,turn,this.path.pivot,to.face);
    const beat=Math.min(steps,Math.floor(phase)),fraction=phase-beat;
    const mark=n=>({...this.frame.at({...blend(origin,to,this.path.marks[clamp(n,0,steps)]/steps),
      site:origin.site}),edge:+rail(origin),walking:!rail(origin)&&n>0&&n<steps});
    const from=mark(beat-1),dest=mark(beat+1),support=mark(beat);
    const root={...this.feet,edge:+rail(origin)};
    const step=stepArc(this.path,beat,fraction,this.current.slow);
    const extension=reach*smooth(.17,1,spin)*smooth(0,.31,steps+1-phase);
    return [-1,1].map(side=>{
      const raised=side===(beat%2?-first:first);
      const mode=raised?step:{swing:0,lift:0,planted:true,touch:true};
      return {...placement(side,turn,raised?from:support,dest,root,mode),extension};
    });
  }

  contact(act){
    const {w,t}=this,id=this.task.id,mode=act.mode;
    const b=this.project(act.reach);
    act.anchor=place(b.at.x,b.at.z);
    this.contacts.unshift({kind:mode,at:t,x:b.cx,y:b.cy,id});
    this.contacts.length=Math.min(12,this.contacts.length);
    if(mode==='take'){
      this.carry=id;
      this.task.carrying=true;
      if(id==='noisette')w.cache=null;
      w.items[id].active=false;
    }else if(mode==='drink'){
      this.water=0;
      w.pending=null;
    }else if(mode==='put'){
      this.carry=null;
      settle(w,this.task);
      w.pending=null;
    }else if(mode==='pick'){
      w.items[id].active=false;
      w.pending=null;
    }else if(mode==='nudge'){
      const item=w.items[id],from=place(item.x,item.z);
      Object.assign(item,place(clamp(item.x+w.bird.face*.134,-.82,.82),item.z+.095));
      this.loose={id,at:t,from,duration:.64};
      w.pending=null;
    }
    if(id==='feuille'&&mode==='nudge')this.sound('leaf',b.at.x,.72);
    else if(mode!=='drink')this.sound(mode==='wipe'?'scratch':'beak',b.at.x,mode==='put'?.4:.64);
  }
  startJump(a){
    a.from={...this.w.bird};
    a.to={...a.jump,face:Math.sign(a.jump.x-this.w.bird.x)||this.w.bird.face};
    Object.assign(a.to,this.frame.safe(a.to,a.to.face));
    a.angle=this.headTurn;
    // Le temps de suspension dépend de l'écart réel entre les appuis.
    // Le garder fixe si la fenêtre change de taille en plein saut.
    const from=this.frame.at(a.from),to=this.frame.at(a.to);
    const span=Math.hypot(to.x-from.x,to.y-from.y)/from.s;
    a.effort=clamp(span/220);
    a.time=clamp(.235+.00049*span,.255,.57)/.54;
    if(rail(a.to))this.sequence.unshift({go:a.to,face:a.to.face,pivot:true,pose:{}});
  }
  jumpPose(a,u){
    return balconyHop(a,u,this.frame,this.expression.nod);
  }
  landingObstacles(){
    const {w,frame:f}=this;
    const obstacles=[f.prop('feuille',w.cache??hideout)];
    for(const [id,p] of Object.entries(w.items)){
      if(p.active)obstacles.push(f.prop(id,p));
    }
    return obstacles;
  }
  landing(sign,variation,site='fer',conditions=this.weather){
    const f=this.frame,obstacles=this.landingObstacles();
    // Chercher près du point visé une place pour les deux pattes. Si
    // l'appui est encombré, conserver le plus grand dégagement possible.
    let best,score=-Infinity;
    const aim=sign*(.26+.094*variation);
    for(const surface of site==='pierre'?['pierre','fer']:['fer']){
      const edge=surface==='fer';
      for(let i=0;i<35;i++){
        const x=aim+(i%2?-1:1)*Math.ceil(i/2)*.072;
        const spot=f.safe({x,z:edge?0:.35+.23*variation,face:-sign,site:surface},-sign);
        const feet=f.at(spot);
        const room=Math.min(feet.x-f.left,f.right-feet.x)/feet.s;
        // À l'intérieur, laisser la place aux pointes déployées. Au bord,
        // les ailes passent devant les montants, du côté de la rue.
        if(!edge&&room<489)continue;
        const space=Math.min(...obstacles.map(p=>(Math.abs(p.cx-feet.x)-p.w*.5)/feet.s));
        const shelter=(conditions.rain+.25*Math.abs(conditions.wind))*(1-exposure(spot,conditions));
        const value=Math.min(75,space)-Math.abs(spot.x-aim)*9+8*shelter+(edge?0:4)-(space<68?90:0);
        if(value>score){best=spot;score=value}
      }
    }
    return best;
  }
  missesFooting(first,drift){
    // Marge de correction avant la prise d'appui, en unités du modèle.
    // Le vent résiduel doit laisser les deux doigts arrière dans la
    // zone libre, y compris si un objet en occupe déjà une partie.
    const foot=this.frame.at(first);
    const miss=Math.sign(drift)*Math.max(0,97*Math.abs(drift)-67);
    if(Math.abs(miss)>24)return true;
    if(!miss)return false;
    const x=foot.x+miss*foot.s;
    return this.landingObstacles().some(p=>Math.abs(p.cx-x)<p.w/2+57*foot.s);
  }
  startTrip(kind,options={}){
    const out=kind==='depart',w=this.w;
    const {wind,gustiness,turbulence,rain,h,dusk,dawn,cross,along}=this.weather;
    const sign=out?w.bird.face:options.sign??(this.random()<.54+.19*wind?1:-1);
    // Figer ces paramètres à l'envol pour éviter un changement d'allure
    // au milieu d'un battement si l'heure ou le vent change.
    this.flightNumber=(this.flightNumber??0)+1;
    const seed=w.seed+this.flightNumber*73+this.weather.yearDay*13;
    const variation=2*hash(seed)-1;
    const launch=out?(options.launch??(hash(seed+1)<.45+.15*Math.abs(wind)?'climb':'low')):null;
    const approach=out?null:(options.approach??(hash(seed+2)<.47+.24*rain-.16*wind*sign?'powered':'glide'));
    const site=out?null:options.site??(this.random()>.79-.28*rain?'pierre':'fer');
    const first=out?null:this.landing(sign,variation,site);
    const alternative=out?null:this.landing(-sign,-variation,site);
    const direct=options.reduced||w.settings.motion==='oui'||h>dusk-.63||h<dawn;
    const approachTime=out?null:(approach==='glide'?2.16:1.99)+.082*variation;
    const pressure=out?0:gustAt(this.t+approachTime-.43,wind,turbulence);
    const limit=direct?.62:1.6;
    const drift=out?0:clamp(options.drift??pressure*(.23+gustiness*.94),-limit,limit);
    const missed=!out&&!direct&&this.missesFooting(first,drift);
    const bird=out?{...w.bird}:missed?alternative:first;
    this.waking=null;
    const facing=out?this.headTurn:turnFor(bird.face,rail(bird));
    const feet=this.frame.at(bird);
    const room=(sign>0?this.frame.right-feet.x:feet.x-this.frame.left)/feet.s;
    // Près d'un montant, orienter les appuis vers la rue avant de pousser.
    const angle=out&&!rail(bird)&&(room<336||launch==='climb')?turnFor(sign,true,facing):facing;
    const release=out?(launch==='climb'?.49:.397)+.024*variation:null;
    const breakaway=missed?approachTime-.43:null;
    const touchdown=out?null:approachTime+(missed?2.58:0);
    const duration=out?release+1.72+.05*variation:touchdown+.61;
    this.trip={kind,start:this.t,duration,sign,bird,first,alternative,angle,facing,wind,variation,
      approach,launch,release,approachTime,breakaway,touchdown,missed,drift,site,
      conditions:{wind,rain,cross,along},seekCover:!out&&rail(bird)&&this.cover>.48};
    if(!out)this.skyLook.follow=0;
    this.visitor=this.attention=null;
    this.notify(out?events.depart:arrival(this.trip));
  }
  flightPose(u){
    const {kind,bird,sign,angle,duration,wind,variation,release,touchdown,launch,approach}=this.trip,out=kind==='depart';
    const f=this.frame,perch=f.at(bird);
    const elapsed=u*duration;
    const delta=out?elapsed-release:touchdown-elapsed;
    const time=Math.abs(delta)<1e-10?0:delta;
    // Fréquence de croisière de Corvus corone proche de 3,8 Hz.
    // L'intégrale de la pointe d'effort initiale garde la phase continue.
    const effort=Math.exp(-Math.max(0,time)*2.65);
    const stroke=flightStroke(this.trip,time,effort);
    const skew=.027*variation+.009*wind;
    const heading=turnFor(bird.face,false,angle,(out?-.93:.77)+.12*variation);
    const steer=smooth(0,out?.55:.69,time);
    const heave=7.1*smooth(0,.16,time)*(stroke.heave??stroke.beat);
    if(out){
      const jump=leap(time,launch),climb=launch==='climb';
      const d=clamp(time/(duration-release-.037));
      const depth=d*(.62+.38*d),range=4.1+.33*variation;
      const away=smooth(0,.229,time);
      const s=perch.s/(1+range*depth*away),distance=depth*(1+range)/(1+range*depth);
      const curve=Math.sin(PI*distance);
      const horizon=f.h*((climb?.24:.42)+.046*variation);
      const travel=depth*(1.73-.73*depth)-.89*Math.max(0,depth-.14)**2*(1-depth);
      let x=mix(perch.x,sign>0?f.w+s*476:-s*476,travel)+curve*f.w*.025*wind;
      const path=mix(perch.y,horizon,distance)-curve*f.h*(climb?.087:.049);
      const bank=bird.face*.15*Math.sin(PI*steer)+.062*wind*curve;
      let turn=mix(angle,heading,steer)+.18*bird.face*curve*steer;
      // À la séparation, poursuivre la vitesse du saut dans la direction
      // du corps. Le virage et la fuite en profondeur viennent ensuite.
      const more=balanceFlight(launchPose(time,jump,stroke,effort,steer,skew,rail(bird),bank),stroke);
      const {facing}=this.trip;
      if(facing!==angle&&time<-.139){
        const pivot=clamp(elapsed/(release-.139));
        turn=mix(facing,angle,ease(pivot));
        more.feet=this.turningFeet(facing,angle,turn,pivot,sign);
      }
      x=mix(perch.x+perch.s*jump.dx*Math.cos(angle),x,away);
      const y=mix(perch.y-perch.s*jump.dy,path,away)+s*heave;
      return {x,y,s,turn,railMix:+rail(bird),air:time>0,more};
    }
    const route=returnPath(this.trip,f,elapsed);
    const {x,s,curve,slip}=route;
    const turn=mix(angle,heading,steer)+.18*bird.face*curve*steer+(route.turn??0)-slip*.11;
    const bank=-bird.face*.23*Math.sin(PI*steer)+.062*wind*curve+(route.bank??0)-.16*slip;
    // Horloge relative à la prise d'appui, en secondes. Les ailes sont
    // encore ouvertes au poser. Le corps bascule sur les doigts avant
    // que les rémiges ne remontent le long de la queue.
    const contact=-time;
    const flare=1-smooth(.046,.499+Math.abs(skew),contact);
    const brakes=interval(contact,approach==='powered'?-.72:-.604,-.177,-.052,.139);
    const recover=smooth(-.147,0,contact);
    const over=interval(contact,-.019,.182,.239,.55);
    const press=interval(contact,-.051,.122,.222,.502);
    const sight=interval(contact,-.194,-.049,.021,.205);
    const bow=interval(contact,-.024,.185,.326,.588);
    const reach=interval(contact,-.271,-.114,-.065,.105);
    const catchAir=interval(contact,-.251,-.128,-.085,.003);
    const beat=mix(mix(stroke.beat,.58,brakes*.61),.132,recover)+.39*catchAir;
    const flex=mix(stroke.flex*(1-.69*brakes),0,recover);
    const y=route.y+s*heave;
    const crouch=.76*interval(contact,-.019,.071,.101,.433);
    const lean=.846*smooth(.022,.52,time);
    const grip=rail(bird)?smooth(0,.158,contact):0;
    return {x,y,s,turn,
      railMix:+rail(bird),air:time>0,
      more:balanceFlight({crouch,lean:lean+.158*crouch-.072*brakes+.365*over+.061*sight,flight:flare,beat,flex,bank,
        travel:-45*reach+25*press,surge:19*press+13*sight,
        settle:.44*interval(contact,.343,.412,.421,.56),
        wrist:.46*interval(contact,.386,.455,.472,.585),
        fan:flare*(.18+.36*effort+.43*brakes+.14*Math.abs(slip)+.3*press)
          *(1-.74*smooth(.104,.321,contact)),contact,skew,
        legs:smooth(.096,.322,time),grip,nod:.071*steer+.108*brakes+.314*sight+.509*bow,
        clearance:Math.max(0,(perch.y-y)/s),
        tail:.89*lean+.72*brakes+.35*interval(contact,-.051,.122,.153,.322)
          +.29*interval(contact,.018,.11,.15,.278)-.096*interval(contact,-.019,.279,.338,.55),
        open:.014*flare},stroke)};
  }
  transition(target,reduced=false){
    const w=this.w;
    if(target==='absent'&&!this.sleeping)this.startTrip('depart');
    else if(this.absent)this.startTrip('retour',{reduced});
    else if(target==='repos'){
      const x=-.22-.08*this.random();
      this.task={kind:'dortoir'};
      this.visitor=null;
      this.doze=this.t+42+this.random()*37;
      this.start=this.t;
      this.sequence=[];
      if(rail(w.bird)){
        const near=w.bird.x+clamp(x-w.bird.x,-.17,.17);
        this.sequence.push({jump:{x:near,z:-.28,site:'pierre'},pose:{}});
      }
      // Rejoindre l'abri dans le sens de la marche avant de prendre
      // l'orientation de repos, même si le trajet vient de la droite.
      this.sequence.push({go:{x,z:-.28},slow:true,pose:{}},
        {go:{x,z:-.28},face:1,pivot:true,slow:true,pose:{}});
      this.sequence.push({time:3.37,pose:{crouch:.51,puff:.68,eyes:.61}},
        {time:4.7,pace:2.48,pose:sleeping});
      this.notify(events.dortoir);
      this.advance();
    }else{
      w.mode='balcon';
      this.waking=null;
      this.delay=2.3;
      this.sound('rustle',w.bird.x,.55);
    }
  }
  invitePigeon(){
    const visit=pigeonVisit(this);
    if(!visit)return false;
    this.guest=visit;
    this.pigeonUntil=0;
    this.notify(this.summary);
    return true;
  }
  // Une fenêtre de quelques secondes après certaines volées. Si Odilon
  // est occupé, le visiteur poursuit sa route sans réserver la pierre.
  neighbours(dt,reduced){
    const {w,t}=this;
    if(reduced||w.settings.motion==='oui'){
      this.guest=null;
      this.pigeonUntil=0;
      return;
    }
    const cycle=Math.floor(t/flockPeriod),start=flockPeriod*cycle+flockCenter(cycle)+3.27;
    if(t>=start&&t-dt<start&&hash(w.seed+17*cycle+402)<(cycle?.51:.79)){
      this.pigeonUntil=start+9.4;
    }
    if(t<this.pigeonUntil&&!this.guest)this.invitePigeon();
    if(!this.guest)return;
    const {touch,lift,end,spot}=this.guest;
    const crossed=at=>t>=at&&t-dt<at;
    if(crossed(touch-.86))this.sound('in',spot.x,.39);
    if(crossed(touch)){
      this.sound('step',spot.x,.59);
      this.notify(this.summary);
    }
    if(crossed(lift)){
      this.sound('out',spot.x,.38);
      this.notify(this.summary);
    }
    if(t>=end){
      this.guest=null;
      this.notify(this.summary);
    }
  }
  update(dt,reduced=false){
    if(!(dt>0&&Number.isFinite(dt)))return;
    this.reduced=reduced;
    if(this.attention?.cue&&(reduced||this.w.settings.motion==='oui')){
      this.attention=null;
      this.notify(this.summary);
    }
    // Un bulletin peut modifier rapidement le contraste lors d’une éclaircie.
    // Échantillonner le fondu une seule fois par image, même si le mouvement
    // de la corneille demande plusieurs pas de simulation.
    if(this.station)this.weather=timeOutside(this.now(),this.station);
    for(let n=0;n<dt;n+=.032)this.tick(Math.min(.032,dt-n),reduced);
    this.w.feathers={at:this.now(),wet:this.wetness,water:this.water};
  }
  tick(dt,reduced){
    this.t+=dt;
    const {t,w}=this;
    this.outside(dt);
    if(t>=this.check){
      this.check=t+.8;
      const now=this.now();
      if(!this.station)this.weather=timeOutside(now);
      const target=arrive(w,now,this.weather);
      if(!this.task&&!this.trip&&!this.attention&&!this.guest&&target!==w.mode)this.transition(target,reduced);
    }
    this.neighbours(dt,reduced);
    if(t>=this.streetAt)this.street();
    // L'action, son avancement et la cible du bec restent intacts. Seuls
    // le temps extérieur et le mouvement d'écoute progressent.
    if(this.attention){
      if(t<this.attention.until)return;
      this.attention=null;
      this.notify(this.summary);
      return;
    }
    if(this.trip){
      const o=this.trip,u=(t-o.start)/o.duration;
      this.watch.update(dt,false,false);
      this.skyLook.follow=Math.max(0,this.skyLook.follow-dt*6.4);
      const out=o.kind==='depart';
      const elapsed=t-o.start;
      if(!o.called&&elapsed>=(out?o.release-.055:o.approachTime-.92)){
        this.sound(out?'out':'in',o.sign*.56);
        o.called=true;
      }
      if(o.missed&&!o.banked&&elapsed>=o.breakaway){
        o.banked=true;
        this.notify(arrival(o));
      }
      if(!out&&!o.touched&&elapsed>=o.touchdown){
        this.sound('step',o.bird.x);
        o.touched=true;
        this.notify(arrival(o));
      }
      if(u>=1){
        this.trip=null;
        w.mode=out?'absent':'balcon';
        if(!out){
          w.bird=o.bird;
          this.headTurn=o.angle;
        }
        this.expression={...still};
        this.delay=1.38;
        if(o.seekCover&&this.cover>.48)this.outsideFor=3;
        this.check=0;
        this.notify(events[w.mode]);
      }
      return;
    }
    if(this.absent)return;
    if(this.sleeping){
      if(t>=this.doze){
        this.waking={at:t,until:t+2.7+this.random()*4.21};
        this.doze=t+56+this.random()*119;
        this.sound('rustle',w.bird.x,.26);
        this.notify(events.veille);
      }
      if(this.waking&&t>=this.waking.until){
        this.waking=null;
        this.notify(events.repos);
      }
      return;
    }
    if(this.visitor&&t>=this.visitor.at&&!this.visitor.seen){
      this.visitor.seen=true;
      notice(w,this.now());
      this.notify(events.arrivee);
    }
    if(this.visitor&&t>=this.visitor.until){
      this.visitor=null;
      if(this.current)this.notify(this.summary);
    }
    if(this.visitor&&this.current)return;
    if(t>this.blink+.154)this.blink=t+2.29+this.random()**1.35*12.46;
    if(this.loose&&this.loose.at+this.loose.duration<t)this.loose=null;
    const bird=passage(t,this.weather,this.frame),look=this.skyLook;
    const see=!this.guest&&bird.visible&&bird.kind!=='pipistrelle'&&!this.carry&&!this.visitor&&!this.current?.go&&
      (!this.task||['guet','vent','ecoute'].includes(this.task.kind))&&this.weather.night<.66;
    const seek=see?interval(bird.at,.08,.28,.7,.98):0;
    look.follow+=clamp(seek-look.follow,-dt*3.6,dt*3.1);
    if(see){
      look.x=bird.x;
      look.y=bird.y;
    }
    const surveying=!this.current||this.current.fixation&&this.elapsed>.43&&
      this.task?.kind!=='toilette'&&this.current.time-this.elapsed>.19;
    const watching=this.guest&&t>=this.guest.notice;
    this.watch.update(dt,surveying&&!watching&&!this.carry&&!this.visitor&&look.follow<.08,rail(w.bird));
    if(this.guest)return;
    if(!this.current){
      this.expression=pose(this.expression,still,1-Math.exp(-dt*4.2));
      this.delay-=dt;
      if(this.delay<=0){
        const target=arrive(w,this.now(),this.weather);
        if(w.mode!==target)this.transition(target,reduced);
        else this.begin(choose(w,this.now(),this.random,this.conditions()));
      }
      return;
    }
    const a=this.current;
    this.elapsed+=dt;
    const fraction=clamp(this.elapsed/a.time);
    const x=this.expression=settlePose(this.from,a,this.elapsed);
    if(a.sound==='caw')call(x,fraction);
    if(a.stroke&&!a.called&&x.comb>.62){
      a.called=true;
      this.sound('preen',w.bird.x,.6);
    }
    if(a.go){
      this.move(a);
      if(fraction>=1&&typeof a.go==='string'){
        const {at}=this.project(a.go);
        this.mark={target:a.go,at:place(at.x,at.z)};
      }
    }
    if(a.jump){
      if(fraction>=.2&&!a.called){a.called=true;this.sound('rustle',w.bird.x,.29)}
      if(fraction>=.76&&!a.touched){a.touched=true;this.sound('step',a.to.x)}
      if(fraction>=1){
        w.bird=a.to;this.headTurn=a.angle;
        w.pending=null;
      }
    }
    if(a.scratch){
      const t=this.elapsed;
      const strokes=smooth(.12,.22,t)*(1-interval(fraction,.36,.43,.49,.59));
      x.scratchBeat=.5+.5*strokes*Math.sin(t*37+.69*Math.sin(t*9.4));
      x.roll+=.058*(x.scratchBeat-.5);
    }
    if(a.pose.shake){
      x.shake*=Math.sin(PI*fraction);
      if(this.task?.kind==='pluie'&&a.pose.shake===1){
        this.wetness*=Math.exp(-1.3*x.shake*dt);
      }
    }
    if(a.reach){
      this.reach=peck(x,a,fraction,a.mode==='take'||a.mode==='put');
      if(!a.hit&&fraction>=.51){
        a.hit=true;
        if(a.mode==='drink'&&this.water<.18){
          if(this.sequence[0]?.swallow)this.sequence.shift();
        }else this.contact(a);
      }
    }
    if(fraction>=1)this.advance();
  }

  sample(rig,reduce=false,offset=0){
    if(this.absent)return null;
    const {w,t,trip}=this,side=w.bird.face;
    // Au départ le regard décroche de la cible pendant la flexion des
    // pattes. Éviter de reprendre la dernière attitude au vol de retour.
    const launch=trip?.kind==='depart'?smooth(0,.172,t-trip.start):1;
    const e=trip?launch<1?pose(this.expression,still,launch):still:this.expression;
    const k=reduce?.19:1;
    const wave=respiration(t,w.seed)*(this.sleeping?1:.51+.19*Math.sin(t*.39+w.seed));
    const sweep=this.current?.fixation&&this.current.blink?blinkSweep(this.elapsed-.006):0;
    const blink=k*Math.max(sweep,blinkSweep(t-this.blink));
    let foot=this.feet;
    const a={...e,step:this.step,stride:this.stride,turn:this.headTurn,breath:wave*k,
      hop:0,perch:Number(rail(w.bird)),grip:Number(rail(w.bird)),weight:this.path?.weight??0,
      gaitLift:(this.path?.gaitLift??0)*k,look:e.look+e.preen*(2.79-.58*e.patch*e.comb)*side,
      nod:e.nod+e.preen*(.65-.34*e.patch*e.comb)+.005*k*wave,open:this.carry?.078:e.open,
      tail:e.tail+.007*k*wave,surge:e.surge*k,eyes:e.eyes,membrane:blink};
    if(this.current?.bow)bowCall(a,this.elapsed+(this.current.recovery?.44:0),this.current.bow*k);
    if(this.current?.fixation)a.lift=(a.lift??0)*k;
    ruffle(a,this.elapsed??0,k);
    this.watch.apply(a,side,k);
    if(!reduce&&this.skyLook.follow&&!this.sleeping&&!this.attention&&!this.visitor&&!this.current?.jump){
      const {x,y=.25,follow}=this.skyLook;
      a.nod=mix(a.nod,-.54+.15*Math.abs(x-.5)+.57*(y-.25),follow);
      a.look=mix(a.look,side*.28+(.5-x)*1.32,follow);
      a.lift=(a.lift??0)+7*follow;
      a.aim+=follow*.69;
    }
    a.feet=this.footwork(a.turn);
    let eye=0,listen=0;
    if(this.trip||this.current?.jump){
      const o=this.trip,flight=o?this.flightPose(clamp((t+offset-o.start)/o.duration)):
        this.jumpPose(this.current,clamp(this.elapsed/this.current.time));
      foot=flight;
      if(launch<1)for(const key of ['nod','lean','tail','crouch','open','surge']){
        flight.more[key]+=a[key]*(1-launch);
      }
      Object.assign(a,flight.more,{turn:flight.turn,perch:flight.railMix*(1-flight.more.legs)});
      if(reduce){
        a.contact=null;
        a.reduceWings=true;
        a.wingMotion=null;
        a.beat*=.19;
        a.flex*=.19;
        a.flight*=.7;
        a.bank*=.35;
      }
    }else if(this.sleeping){
      roost(a,t,w.seed,side,this.waking,k);
    }else if(this.attention&&!(reduce&&this.attention.cue)){
      const {x,at,up,back,until,cue}=this.attention;
      listen=interval(t,cue?at+.038:at,up,back,until)*(reduce?.36:1);
      eye=interval(t,at,at+.08,back,until);
      a.preen*=1-listen;
      a.comb*=1-listen;
      a.preenWing*=1-smooth(.2,1,listen);
      if(a.preenWrist!=null)a.preenWrist*=1-smooth(.36,1,listen);
      a.open*=1-listen;
      a.eyes=mix(a.eyes,1,eye);
      if(!cue){
        const target=clamp(x-w.bird.x,-1,1);
        a.look=mix(a.look,-.58*side+.58*target,listen);
        a.nod=mix(a.nod,.18,listen);
        a.roll=mix(a.roll,.27*side,listen);
        if(e.lift)a.lift*=1-listen;
        a.lift=(a.lift??0)+8*listen;
        a.gaze=mix(a.gaze,.88*target,eye);
        a.aim=mix(a.aim,-.53,eye);
      }
    }else if(this.visitor){
      const v=this.visitor;
      const interest=interval(t,v.at,v.at+(reduce?.52:.143),v.until-.33,v.until);
      a.look+=side*(.91-.28*v.trust)*interest*(reduce?.55:1);
      a.roll+=interest*.11;
      a.nod-=interest*.07;
      a.surge+=interest*(v.trust-.54)*12;
      a.lift=(a.lift??0)+interest*(8-6*v.trust)*k;
      a.gaze+=side*interest*.85;
    }
    const s=foot.s;
    if(!this.trip){
      a.left=(this.frame.left-foot.x)/s+5;
      a.right=(this.frame.right-foot.x)/s-5;
    }
    // Le corps reste de trois quarts quand il présente son profil.
    // Lors du lissage, c'est l'aile qui commande l'angle du bec.
    const profile=a.perch*clamp((.286-Math.sin(a.turn))/1.138)*(1-smooth(.06,.89,a.preen));
    const release=a.launch==null?0:.57*smooth(-.32,-.087,a.launch)+.43*smooth(-.127,.074,a.launch);
    a.look+=.91*profile*(1-release)*clamp(Math.cos(a.turn)/.523,-1,1);
    if(this.attention?.cue&&!reduce)watchNeighbour(a,this,eye,listen);
    if(this.guest&&!reduce)watchPigeon(a,this);
    a.near=Math.cos(a.turn)<0?-1:1;
    a.preenWrist=(a.preenWrist??a.preenWing)*k;
    a.preenWing*=k;
    a.wetness=this.wetness;
    a.cold=(1-smooth(-4,11,this.weather.temperature))*(1-a.flight);
    a.gust=reduce?0:gustAt(t,this.weather.wind,this.weather.turbulence)*(1-.66*this.wetness)
      *(.4+.6*this.exposureAt(trip?.bird??w.bird))
      *(1-a.flight)*(1-a.stretch)*(1-.53*a.preen);
    const support=trip?(trip.kind==='depart'?1-launch:smooth(.4,.61,t-trip.start-trip.touchdown)):
      this.current?.jump?1-interval(this.elapsed/this.current.time,0,.17,.82,1):1;
    if(!this.sleeping&&this.weather.gust>9){
      // S'abaisser au passage du front d'air, sans contrarier la prise du bec.
      // L'impulsion prend progressivement le relais de cette posture.
      const brace=smooth(9,17,this.weather.gust)*support*a.gust*(1-a.preen)*(1-this.reach);
      a.lean-=.052*brace*Math.cos(a.turn);
      a.crouch+=.085*Math.abs(brace);
    }
    if(this.current?.reach&&this.reach){
      const r=this.reach,b=this.project(this.current.reach,this.current.anchor);
      a.look*=1-r;
      a.roll*=this.current.mode==='wipe'?1:1-r;
      a.reach={x:(b.cx-foot.x)/s/Math.cos(a.turn),y:(foot.y-b.cy)/s,z:0,amount:r};
    }
    // La posture de veille s'efface avant de tendre le cou, de se
    // ramasser pour sauter ou d'enfouir le bec dans l'aile.
    a.stance=support*(1-smooth(.11,.54,Math.max(a.lean,a.preen,a.crouch,a.scratch,a.tuck,a.stretch)))
      *(1-(a.reach?.amount??0));
    rig.pose(a);
    const screen=p=>({x:foot.x+p.x*s,y:foot.y-p.y*s});
    const tip=screen(rig.tip());
    if(!offset)this.tip=tip;
    return {a,feet:{x:foot.x,y:foot.y},s,tip,head:screen(rig.head()),body:screen(rig.body()),
      eye:screen(rig.eye()),wings:rig.wings().map(screen),toes:rig.feet().map(screen),air:!!foot.air,
      claws:(a.launch!=null&&a.launch<.04)||a.feet?.some(f=>f.pitch)?rig.claws().map(screen):null};
  }
}
