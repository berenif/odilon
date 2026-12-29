import {ankleAt,ankleDepth,blend,clamp,ease,mix,place,rail,smooth} from './odilon-stage.js';
import {arrive,notice,readTask,settle,track} from './odilon-world.js';
import {actions,allowed,choose,events,routines} from './odilon-intentions.js';
import {gustAt,hash,passage,timeOutside} from './odilon-paris.js';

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
  stretch:0,tuck:0,flight:0,beat:0,flex:0,fan:0,legs:0,bob:0,surge:0};
const fields=Object.keys(still);
const pose=(a,b,t)=>{
  const v={};
  for(const key of fields)v[key]=mix(a[key],b[key]??still[key],t);
  return v;
};
const sleeping={eyes:0,tuck:1,puff:1,crouch:.89,lean:.06};
const returning=at=>({x:.26*at,z:0,face:-at,site:'fer'});
const interval=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));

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
}

// Une fenêtre n'est pas une souris. Le seul geste susceptible d'être
// remarqué est l'arrivée d'une personne après une vraie absence.
export class Odilon {
  constructor(w,frame,{now=Date.now,random=Math.random,sound=()=>{},notify=()=>{},observe=true}={}){
    this.w=w;this.frame=frame;this.now=now;this.random=random;this.notify=notify;this.sound=sound;
    this.t=0;
    this.steps=0;
    this.finished=[];this.contacts=[];
    this.visitor=null;
    this.skyLook={follow:0,x:.5};
    this.headTurn=turnFor(w.bird.face,rail(w.bird));
    this.stride=this.step=this.reach=0;
    this.expression={...still,...(this.sleeping?sleeping:{})};
    this.blink=1.5+random()*6;
    this.glance={at:1,until:0,side:0,height:0};
    this.check=0;
    this.delay=2.8+random()*5.13;
    this.doze=12+random()*34;
    this.streetAt=8+random()*17;
    this.attention=null;
    this.weather=timeOutside(this.now());
    if(!this.absent)Object.assign(w.bird,frame.safe(w.bird,w.bird.face));
    if(w.pending){
      const p=readTask(w.pending);
      if(p&&w.mode==='balcon'&&(p.carrying&&!rail(w.bird)||allowed(w,p.kind,this.weather)))this.begin(p);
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
  get summary(){
    if(this.attention)return events.rue;
    if(this.visitor&&this.t>this.visitor.at)return events.arrivee;
    const k=this.trip?.kind??this.task?.kind;
    if(k)return routines[k]?.[1]??events[k];
    if(this.sleeping&&this.waking)return events.veille;
    return events[this.w.mode];
  }
  windowOpened(){
    if(this.absent||this.sleeping||this.trip||this.carry||this.visitor||this.attention||this.task?.kind==='dortoir')return;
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
  // La rue ne dépend ni du déverrouillage audio ni d'un geste. Un bruit
  // continue d'exister en l'absence de l'oiseau, ou s'il n'y répond pas.
  street(){
    const {w,t,weather,random}=this;
    this.streetAt=t+(8.3+29*random()**1.62)*(1+1.5*weather.night);
    const x=random()*1.82-.91,level=.46+random()*.54;
    this.sound('street',x,level*weather.street);
    const grooming=this.current?.pose?.preen>0&&this.expression.preen>.21;
    const watching=!this.current||['ecoute','guet','bord'].includes(this.task?.kind);
    if(this.absent||this.sleeping||this.trip||this.visitor||this.carry||this.skyLook.follow>.03||
      (watching&&passage(t).visible)||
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
      const o=this.trip.bird;
      Object.assign(o,f.safe(o,o.face));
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
  }
  project(target,anchor){
    const {w,frame:f}=this;
    if(target==='pierre'){
      const {x,y,s}=this.feet;
      const cx=x+216*Math.cos(this.headTurn)*s;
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
    const steps=Math.max(1,Math.ceil(pixels/(rail(origin)?32:54)));
    const duration=pixels<1?.09:clamp(steps*(act.slow?.239:.178),.47,5.3);
    // Si la trouvaille est juste sous ses pieds, il doit d'abord
    // s'en écarter, puis pivoter sur place avant de baisser la tête.
    const from=this.headTurn;
    const reverse=target&&(a.x-b.x)*face>61*a.s;
    const direction=reverse?-face:face;
    // Au départ d'une prise de biais, attendre d'avoir la place de
    // déployer la queue avant de se remettre tout à fait de profil.
    let walkingAngle=angle;
    if(!rail(origin)&&!act.pivot){
      const clearance=direction>0?a.x-f.left:f.right-a.x;
      const along=clamp((clearance/a.s-47)/252,.407,Math.cos(angle));
      walkingAngle=Math.acos(along);
    }
    const heading=turnFor(direction,rail(origin)&&!act.launch,from,walkingAngle);
    const end=turnFor(face,rail(origin)&&!act.launch,heading,angle);
    const turn=Math.abs(heading-from)>.21?(act.slow||act.pivot?.57:.41):.14;
    const finish=reverse?.5:Math.abs(end-heading)>.001?.39:0;
    this.path={origin,to:endpoint,steps,face:direction,turn,finish,from,heading,end,
      count:0,phase:0,step:this.step,reach:clamp(pixels/30)};
    if(resize)this.elapsed=0;
    act.time=duration+turn+finish;
  }
  begin(p){
    this.task=this.w.pending=p;
    this.start=this.t;
    this.visitor=this.attention=null;
    this.sequence=actions(this.w,p,this.weather);
    if(p.carrying)this.carry=p.id;
    this.notify(this.summary);
    this.advance();
  }
  advance(){
    let act=this.sequence.shift();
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
      return;
    }
    if(act.go)this.walk(act);
    if(act.jump)this.startJump(act);
    if(act.sound)this.sound(act.sound,this.w.bird.x);
  }
  move(a){
    const path=this.path;
    const {face,turn,origin,to,from,heading,end,steps,finish}=path;
    const spin=ease(clamp(this.elapsed/turn));
    path.spin=spin;
    const u=clamp((this.elapsed-turn)/(a.time-turn-finish));
    const pivot=path.pivot=finish?clamp((this.elapsed-a.time+finish)/finish):0;
    const phase=path.phase=mix(u,ease(u),.24)*(steps+1);
    const s=clamp((phase-.5)/steps);
    this.headTurn=mix(mix(from,heading,spin),end,ease(pivot));
    this.w.bird.face=pivot>.5?to.face:face;
    Object.assign(this.w.bird,blend(origin,to,s));
    this.step=path.step+phase*PI;
    this.stride=clamp(Math.sin(u*PI)*3.2)*path.reach;
    const x=this.expression;
    const bounce=Math.abs(Math.sin(this.step))*this.stride;
    const delta=pivot?(end-heading)*Math.sin(pivot*PI):(heading-from)*Math.sin(spin*PI);
    x.look+=delta*.38;
    x.roll+=delta*.065;
    x.lean+=this.stride*(this.carry?-.02:.086);
    x.nod+=bounce*.039;
    x.wing+=this.stride*(rail(origin)?.083:.052);
    x.bob=bounce*(a.slow?2.74:3.47);
    // La tête reste en retrait une fraction de seconde avant de rattraper
    // le corps. La démarche n'impose pas de sinusoïde au regard.
    const beat=phase-Math.floor(phase);
    const thrust=ease(clamp((beat-.56)/.38))-beat+.21;
    const px=this.frame.at(to).x-this.frame.at(origin).x;
    const length=px/(this.scale*steps)*face;
    x.surge=this.stride*(thrust*length*.68-4.1*Math.cos(this.step*2));
    // Transférer le poids vers le pied qui va rester au sol. Sur une
    // marche, ce transfert précède de peu chaque levée de l'autre patte.
    const shift=spin<1?-face*Math.sin(2*PI*spin)*clamp(Math.abs(heading-from)):
      -to.face*Math.sin(2*PI*pivot)*clamp(Math.abs(end-heading));
    const lead=smooth(turn-.12,turn,this.elapsed)*(1-smooth(steps+.46,steps+1,phase));
    path.weight=shift-.91*Math.cos(PI*(phase-.27))*lead*path.reach;
    if(Math.floor(phase)>path.count&&path.reach>.15){
      path.count=Math.floor(phase);
      this.steps++;
      this.sound('step',this.w.bird.x,.74);
    }
  }
  turningFeet(from,to,turn,progress,first){
    const height=clamp(Math.abs(to-from)/1.45)*11.8;
    return [-1,1].map(side=>{
      const u=smooth(.12,.97,progress*2-(side===first?0:1));
      const spot=mix(ankleAt(from,side),ankleAt(to,side),ease(u));
      const depth=mix(ankleDepth(from,side),ankleDepth(to,side),ease(u))-ankleDepth(turn,side);
      return {x:spot-ankleAt(turn,side),depth:rail(this.w.bird)?0:depth,lift:Math.sin(PI*u)*height,
        yaw:turn-mix(from,to,u),planted:u===0||u===1};
    });
  }
  footwork(turn){
    if(!this.current?.go||!this.path)return;
    const {phase,steps,origin,to,reach,from:initial,spin=0,face,heading,end}=this.path;
    if(spin<1)return this.turningFeet(initial,heading,turn,spin,face);
    if(this.path.pivot)return this.turningFeet(heading,end,turn,this.path.pivot,to.face);
    const beat=Math.min(steps,Math.floor(phase)),fraction=phase-beat;
    const mark=n=>this.frame.at({...blend(origin,to,clamp(n/steps)),site:origin.site});
    const from=mark(beat-1),dest=mark(beat+1),support=mark(beat);
    const swing=ease(fraction),arc=Math.sin(PI*fraction);
    const lift=(this.current.slow?18.5:15)*reach;
    return [-1,1].map(side=>{
      const raised=side===(beat%2?-1:1);
      const width=ankleAt(heading,side);
      const x=raised?mix(from.x+width*from.s,dest.x+width*dest.s,swing):support.x+width*support.s;
      const dy=rail(origin)?0:ankleDepth(turn,side);
      const y=raised?mix(from.y-dy*from.s,dest.y-dy*dest.s,swing):support.y-dy*support.s;
      return {x:(x-this.feet.x)/this.scale-ankleAt(turn,side),depth:(this.feet.y-y)/this.scale-dy,
        lift:raised?arc*lift:0,planted:!raised||arc<1e-6};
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
    const from=this.frame.at(a.from),to=this.frame.at(a.to);
    const span=Math.abs(to.x-from.x)/from.s;
    a.effort=clamp(span/220);
    a.time=.78+.00155*span;
    if(rail(a.to))this.sequence.unshift({go:a.to,face:a.to.face,pivot:true,pose:{}});
  }
  // Sur le même appui, une détente des pattes suffit. Les ailes
  // s'écartent légèrement pour équilibrer le saut sans se déployer.
  jumpPose(a,u){
    const t=clamp((u-.22)/.54);
    const from=this.frame.at(a.from),to=this.frame.at(a.to);
    const s=mix(from.s,to.s,t),down=to.y>from.y;
    const height=s*(24+19*a.effort);
    const x=mix(from.x,to.x,t);
    const y=mix(from.y,to.y,t)-4*height*t*(1-t);
    const spread=interval(u,.156,.35,.64,.94);
    const land=interval(u,.61,.725,.75,.91);
    const grip=rail(a.from)?1-smooth(.16,.22,u):smooth(.76,.842,u);
    return {x,y,s,turn:a.angle,air:t>0&&t<1,railMix:mix(+rail(a.from),+rail(a.to),smooth(.22,.74,u)),
      more:{grip,crouch:.44*interval(u,.01,.16,.17,.31)+.46*interval(u,.715,.795,.816,.977),
        lean:.135*interval(u,0,.2,.44,.66)-.055*land,
        nod:(down?.093:-.071)*spread+this.expression.nod*(1-smooth(0,.29,u)),
        wing:spread*(.14+.15*a.effort),fan:spread*.13,
        legs:interval(t,0,.27,.46,.88)*.16,tail:land*.13-.058*interval(u,.786,.878,.902,.998)}};
  }
  startTrip(kind){
    const out=kind==='depart',w=this.w;
    const sign=out?w.bird.face:(this.random()<.54?1:-1);
    const bird=out?{...w.bird}:returning(sign);
    if(!out)Object.assign(bird,this.frame.safe(bird,bird.face));
    this.waking=null;
    const angle=out?this.headTurn:turnFor(bird.face,rail(bird));
    this.trip={kind,start:this.t,duration:out?2.16:2.72,sign,bird,angle};
    this.visitor=this.attention=null;
    this.notify(events[kind]);
  }
  flightPose(u){
    const {kind,bird,sign}=this.trip,out=kind==='depart';
    const f=this.frame,perch=f.at(bird),start=out?.18:.02,end=out?.98:.78;
    const a=clamp((u-start)/(end-start));
    // Plus la corneille est éloignée, moins un battement déplace sa
    // silhouette dans l'image. Le poignet suit l'épaule avec retard.
    // La détente des tarses donne l'impulsion initiale. La vitesse
    // et la profondeur augmentent de façon continue en quittant l'appui.
    const u1=out?a:1-a;
    const dist=u1<.048?u1*u1*(2-u1/.048)/.048:u1;
    const s=perch.s/(1+(out?3.96:3.46)*dist);
    const travel=out?dist*(1.68-.68*dist):Math.pow(dist,1.19);
    const x=mix(perch.x,sign>0?f.w+s*438:-s*438,travel);
    const y0=perch.y;
    const u0=clamp(dist*(out?2.45:2.09));
    // La dernière oscillation s'amortit avant le contact avec la pierre.
    const up=out?1-(1-u0)**1.39:smooth(0,1,u0)+.31*u0*(1-u0)**3;
    const beatPhase=a*PI*(out?14.34:15.72)+.26*Math.sin(6.7*a);
    const brakes=out?0:interval(u,.427,.684,.742,.805);
    // Au poser la dernière poussée se dissipe. Le carpe repart vers la
    // queue avant que le bras revienne contre le corps, un côté à la fois.
    const flare=out?smooth(.14,.234,u):1-smooth(.741,.982,u);
    const settle=out?0:smooth(.772,.882,u);
    const beat=mix(Math.sin(beatPhase+.76)*(.85-.29*brakes)+.35*brakes,-.31,settle);
    const flex=mix(Math.cos(beatPhase+.76)*(.84-.42*brakes),.68,settle);
    const ripple=s*8.6*Math.cos(beatPhase-.31)*Math.sin(a*PI)+.027*f.h*Math.sin(PI*dist*2);
    const y=mix(y0,f.h*(out?.308:.24),up)+smooth(0,.15,dist)*ripple;
    const lean=interval(a,0,.29,.86,1)*.58*(1-.98*brakes);
    const crouch=out?.82*interval(u,.012,.108,.13,.224):.74*interval(u,.747,.801,.824,.919);
    const angle=this.trip.angle;
    const grip=rail(bird)?(out?1-smooth(.135,.18,u):smooth(.78,.838,u)):0;
    const heading=turnFor(bird.face,false,angle)-.57*bird.face;
    return {x,y,s,turn:mix(angle,heading,smooth(0,.35,dist)),
      railMix:+rail(bird),air:dist>0,
      more:{crouch,lean:lean+.26*crouch-.14*brakes,flight:flare,beat,flex,fan:flare*(.59+.4*brakes),
        folding:out?0:sign*interval(u,.748,.815,.872,.978),
        legs:smooth(.006,.21,dist),grip,nod:-lean*.82+.16*brakes,
        tail:.16*brakes-(out?0:.124*interval(u,.772,.855,.888,.99)),open:.014*flare}};
  }
  transition(target){
    const w=this.w;
    if(target==='absent'&&!this.sleeping)this.startTrip('depart');
    else if(this.absent)this.startTrip('retour');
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
  update(dt){
    if(!(dt>0&&Number.isFinite(dt)))return;
    for(let n=0;n<dt;n+=.032)this.tick(Math.min(.032,dt-n));
  }
  tick(dt){
    this.t+=dt;
    const {t,w}=this;
    if(t>=this.check){
      this.check=t+.8;
      this.weather=timeOutside(this.now());
      const target=arrive(w,this.now());
      if(!this.task&&!this.trip&&!this.attention&&target!==w.mode)this.transition(target);
    }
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
      const out=o.kind==='depart';
      if(!o.called&&u>(out?.155:.31)){
        this.sound(out?'out':'in',o.sign*.56);
        o.called=true;
      }
      if(!out&&!o.touched&&u>=.78){
        this.sound('step',o.bird.x);
        o.touched=true;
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
    if(t>this.blink+.154)this.blink=t+1.63+this.random()**1.35*11.83;
    if(t>this.glance.until){
      const at=t+1.51+this.random()**1.3*9.67;
      this.glance={at,until:at+.47+this.random()*1.73,side:2*this.random()-1,height:this.random()-.5};
    }
    if(this.loose&&this.loose.at+this.loose.duration<t)this.loose=null;
    const bird=passage(t),look=this.skyLook;
    const see=bird.visible&&!this.carry&&!this.visitor&&!this.current?.go&&
      (!this.task||['guet','vent','ecoute'].includes(this.task.kind))&&this.weather.night<.66;
    const seek=see?interval(bird.at,.08,.28,.7,.98):0;
    look.follow+=clamp(seek-look.follow,-dt*3.6,dt*3.1);
    if(see)look.x=bird.x;
    if(!this.current){
      this.expression=pose(this.expression,still,Math.min(dt*4.2,1));
      this.delay-=dt;
      if(this.delay<=0){
        const target=arrive(w,this.now());
        if(w.mode!==target)this.transition(target);
        else this.begin(choose(w,this.now(),this.random,this.weather));
      }
      return;
    }
    const a=this.current;
    this.elapsed+=dt;
    const fraction=clamp(this.elapsed/a.time);
    const entry=ease(clamp(this.elapsed/(a.pace??Math.min(.57,a.time*.58))));
    const x=this.expression=pose(this.from,a.pose,entry);
    if(a.stroke&&!a.called&&entry>.72){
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
    if(a.scratch)x.scratchBeat=Math.sin(this.t*31)*.5+.5;
    if(a.pose.shake)x.shake*=Math.sin(PI*fraction);
    if(a.reach){
      const k=interval(fraction,.095,.46,.62,.977);
      x.nod+=k*.927;
      x.lean+=k*.79;
      x.crouch+=k*.84;
      x.wing+=k*.136;
      x.eyes-=k*.16;
      x.gaze=k*.74;
      if(a.mode==='wipe')x.roll+=k*.58;
      if(['take','put','drink','pick'].includes(a.mode))x.open+=.092*k;
      this.reach=k;
      if(!a.hit&&fraction>=.51){
        a.hit=true;
        this.contact(a);
      }
    }
    if(fraction>=1)this.advance();
  }

  sample(rig,reduce=false){
    if(this.absent)return null;
    const {w,t,expression:e}=this,side=w.bird.face;
    const k=reduce?.19:1;
    const wave=respiration(t,w.seed)*(this.sleeping?1:.51+.19*Math.sin(t*.39+w.seed));
    const shake=k*e.shake*Math.sin(32*t);
    const lid=clamp((t-this.blink)/.154);
    const blink=k*ease(clamp(Math.min(lid/.37,(1-lid)/.59)));
    const g=this.glance;
    const glance=k*interval(t,g.at,g.at+.098,g.until-.16,g.until)*
      (1-this.stride)*(1-e.preen)*e.eyes*(this.carry||this.current?.reach||this.sleeping||
        this.task?.kind==='toilette'?0:1);
    let foot=this.feet;
    const a={...e,step:this.step,stride:this.stride,turn:this.headTurn,breath:wave*k,
      hop:0,perch:Number(rail(w.bird)),grip:Number(rail(w.bird)),weight:this.path?.weight??0,
      flap:e.flap+shake*.29,
      roll:e.roll+shake*.19+.074*g.side*glance,look:e.look+e.preen*2.79*side+shake*.34+.21*g.side*glance,
      nod:e.nod+e.preen*.65+.013*k*wave+.042*shake+.13*g.height*glance,crest:e.crest+shake*.32,
      open:this.carry?.078:e.open,tail:e.tail+.007*k*wave+shake*.094,
      surge:e.surge*k+glance*3.4,eyes:e.eyes*(1-blink*.12),membrane:blink,
      gaze:e.gaze+.62*glance*g.side,aim:e.aim-glance*g.height};
    a.feet=this.footwork(a.turn);
    if(this.trip||this.current?.jump){
      const o=this.trip,flight=o?this.flightPose(clamp((t-o.start)/o.duration)):
        this.jumpPose(this.current,clamp(this.elapsed/this.current.time));
      foot=flight;
      Object.assign(a,flight.more,{turn:flight.turn,perch:flight.railMix*(1-flight.more.legs)});
      if(reduce){
        a.beat*=.19;
        a.flex*=.19;
        a.flight*=.7;
      }
    }else if(this.sleeping){
      roost(a,t,w.seed,side,this.waking,k);
    }else if(this.attention){
      const {x,at,up,back,until}=this.attention;
      const target=clamp(x-w.bird.x,-1,1);
      const listen=interval(t,at,up,back,until)*(reduce?.36:1);
      const eye=interval(t,at,at+.08,back,until);
      a.preen*=1-listen;
      a.open*=1-listen;
      a.look=mix(a.look,-.58*side+.58*target,listen);
      a.nod=mix(a.nod,.18,listen);
      a.roll=mix(a.roll,.27*side,listen);
      a.eyes=mix(a.eyes,1,eye);
      a.gaze=mix(a.gaze,.88*target,eye);
      a.aim=mix(a.aim,-.53,eye);
    }else if(this.visitor){
      const v=this.visitor;
      const interest=interval(t,v.at,v.at+(reduce?.52:.17),v.until-.49,v.until);
      a.look+=side*(.91-.28*v.trust)*interest*(reduce?.55:1);
      a.roll+=interest*.11;
      a.nod-=interest*.07;
      a.surge+=interest*(v.trust-.54)*12;
      a.gaze+=side*interest*.85;
    }else if(!reduce&&this.skyLook.follow){
      const {x,follow}=this.skyLook;
      a.nod=mix(a.nod,-.54+.15*Math.abs(x-.5),follow);
      a.look=mix(a.look,side*(.28+side*(.5-x)*1.32),follow);
      a.aim+=follow*.69;
    }
    const s=foot.s;
    // Le corps reste de trois quarts quand il présente son profil.
    // Lors du lissage, c'est l'aile qui commande l'angle du bec.
    const profile=a.perch*clamp((.286-Math.sin(a.turn))/1.138)*(1-smooth(.06,.89,a.preen));
    a.look+=.91*profile*clamp(Math.cos(a.turn)/.523,-1,1);
    a.near=Math.cos(a.turn)<0?-1:1;
    a.gust=reduce?0:gustAt(t,this.weather.wind)*(1-.66*this.weather.wet)
      *(1-a.flight)*(1-a.stretch)*(1-.53*a.preen);
    if(this.current?.reach&&this.reach){
      const r=this.reach,b=this.project(this.current.reach,this.current.anchor);
      a.look*=1-r;
      a.roll*=this.current.mode==='wipe'?1:1-r;
      a.reach={x:(b.cx-foot.x)/s/Math.cos(a.turn),y:(foot.y-b.cy)/s,z:0,amount:r};
    }
    rig.pose(a);
    const screen=p=>({x:foot.x+p.x*s,y:foot.y-p.y*s});
    this.tip=screen(rig.tip());
    return {a,feet:{x:foot.x,y:foot.y},s,tip:this.tip,head:screen(rig.head()),body:screen(rig.body()),
      eye:screen(rig.eye()),wings:rig.wings().map(screen),toes:rig.feet().map(screen),air:!!foot.air};
  }
}
