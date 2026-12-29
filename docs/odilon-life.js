import {ankleAt,ankleDepth,blend,clamp,ease,mix,place,rail,smooth} from './odilon-stage.js';
import {arrive,notice,readTask,settle,track} from './odilon-world.js';
import {actions,allowed,choose,events,routines} from './odilon-intentions.js';
import {passage,timeOutside} from './odilon-paris.js';

const PI=Math.PI, turnFor=face=>face>0?.29:PI-.29;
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
    this.headTurn=turnFor(w.bird.face);
    this.stride=this.step=this.reach=0;
    this.expression={...still,...(this.sleeping?sleeping:{})};
    this.blink=1.5+random()*3;
    this.glance={at:.93,until:1.55,side:.42,height:-.24};
    this.check=0;
    this.delay=.69+random()*1.27;
    this.doze=12+random()*34;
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
    if(this.visitor&&this.t>this.visitor.at)return events.arrivee;
    const k=this.trip?.kind??this.task?.kind;
    if(k)return routines[k]?.[1]??events[k];
    if(this.sleeping&&this.waking)return events.veille;
    return events[this.w.mode];
  }
  windowOpened(){
    if(this.absent||this.sleeping||this.trip||this.carry||this.visitor||this.task?.kind==='dortoir')return;
    if(this.current&&(this.current.jump||this.current.go||this.current.reach||this.current.scratch||
      this.expression.fold>.2||this.expression.eyes<.42||
      this.expression.preen>.21||this.expression.scratch>.13||this.expression.stretch>.3))return;
    const t=this.t,trust=this.w.bond.trust;
    // Le même retour n'est pas compté deux fois après un rechargement.
    if(this.w.bond.history.some(m=>m.kind==='regard'&&Math.abs(m.at-this.now())<60000))return;
    if(this.random()<trust*.21)return;
    const at=t+.43+this.random()*.56;
    this.visitor={at,until:at+2.63-trust*1.41,trust};
    this.delay=Math.max(this.delay,this.visitor.until-t+.36);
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
      const {to,face}=this.approach(this.mark.target,this.mark.at);
      Object.assign(this.w.bird,to,{face});
      this.headTurn=turnFor(face);
    }else Object.assign(this.w.bird,f.safe(this.w.bird,this.w.bird.face));
  }
  project(target,anchor){
    const {w,frame:f}=this;
    if(target==='pierre'){
      const {x,y,s}=this.feet;
      const at=f.ground({x:x+w.bird.face*211*s,y});
      return {at,cx:x+w.bird.face*211*s,cy:y};
    }
    const at=anchor??(target==='dest'?this.task.dest:w.items[this.task.id]);
    return {...f.prop(this.task.id,at),at};
  }
  approach(target,anchor){
    const {at,x}=this.project(target,anchor);
    const f=this.frame,k=f.scaleAtCenter*f.scale(at.z);
    const face=x<f.w/2?-1:1;
    const gap=mix(217,201,f.portrait)*k;
    return {to:f.ground({x:x-face*gap,y:f.floor(at).y}),face};
  }
  walk(act,resize=false){
    const {w,frame:f}=this;
    const origin={...w.bird};
    this.mark=null;
    const target=typeof act.go==='string';
    const {to,face}=target?this.approach(act.go):
      {to:act.go,face:act.face||Math.sign(act.go.x-origin.x)||w.bird.face};
    const endpoint={...to,site:origin.site,face};
    if(!target)Object.assign(endpoint,f.safe(endpoint,face));
    const a=f.at(origin),b=f.at(endpoint);
    const pixels=Math.hypot(a.x-b.x,(a.y-b.y)*2.65)/a.s;
    const steps=Math.max(1,Math.ceil(pixels/(rail(origin)?32:54)));
    const duration=pixels<1?.09:clamp(steps*(act.slow?.239:.178),.47,5.3);
    // Si la trouvaille est juste sous ses pieds, il doit d'abord
    // s'en écarter, puis pivoter sur place avant de baisser la tête.
    const from=this.headTurn;
    const reverse=target&&(a.x-b.x)*face>61*a.s;
    const direction=reverse?-face:face;
    const turn=Math.abs(turnFor(direction)-from)>.21?(act.slow?.57:.41):.065;
    const finish=reverse?.5:0;
    this.path={origin,to:endpoint,steps,face:direction,turn,finish,from,
      count:0,phase:0,step:this.step,reach:clamp(pixels/30)};
    if(resize)this.elapsed=0;
    act.time=duration+turn+finish;
  }
  begin(p){
    this.task=this.w.pending=p;
    this.start=this.t;
    this.visitor=null;
    this.sequence=actions(this.w,p,this.weather);
    if(p.carrying)this.carry=p.id;
    this.notify(this.summary);
    this.advance();
  }
  advance(){
    const act=this.sequence.shift();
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
      this.delay=.83+this.random()*2.58;
      return;
    }
    if(act.go)this.walk(act);
    if(act.jump)this.startJump(act);
    if(act.sound)this.sound(act.sound,this.w.bird.x);
  }
  move(a){
    const path=this.path;
    const {face,turn,origin,to,from,steps,finish}=path;
    const spin=ease(clamp(this.elapsed/turn));
    path.spin=spin;
    const u=clamp((this.elapsed-turn)/(a.time-turn-finish));
    const pivot=path.pivot=finish?clamp((this.elapsed-a.time+finish)/finish):0;
    const phase=path.phase=mix(u,ease(u),.24)*(steps+1);
    const s=clamp((phase-.5)/steps);
    this.headTurn=mix(mix(from,turnFor(face),spin),turnFor(to.face),ease(pivot));
    this.w.bird.face=pivot>.5?to.face:face;
    Object.assign(this.w.bird,blend(origin,to,s));
    this.step=path.step+phase*PI;
    this.stride=clamp(Math.sin(u*PI)*3.2)*path.reach;
    const x=this.expression;
    const bounce=Math.abs(Math.sin(this.step))*this.stride;
    const delta=pivot?(turnFor(to.face)-turnFor(face))*Math.sin(pivot*PI):
      (turnFor(face)-from)*Math.sin(spin*PI);
    x.look+=delta*.38;
    x.roll+=delta*.065;
    x.lean+=this.stride*(this.carry?-.02:.086);
    x.nod+=bounce*.039;
    x.wing+=this.stride*(rail(origin)?.16:.052);
    x.bob=bounce*(a.slow?2.74:3.47);
    // La tête reste en retrait une fraction de seconde avant de rattraper
    // le corps. La démarche n'impose pas de sinusoïde au regard.
    const beat=phase-Math.floor(phase);
    const thrust=ease(clamp((beat-.56)/.38))-beat+.21;
    const px=this.frame.at(to).x-this.frame.at(origin).x;
    const length=px/(this.scale*steps)*face;
    x.surge=this.stride*(thrust*length*.68-4.1*Math.cos(this.step*2));
    if(Math.floor(phase)>path.count&&path.reach>.15){
      path.count=Math.floor(phase);
      this.steps++;
      this.sound(rail(origin)?'iron':'step',this.w.bird.x,.74);
    }
  }
  turningFeet(from,to,turn,progress,first){
    const height=clamp(Math.abs(to-from)/1.8)*10.7+1.1;
    return [-1,1].map(side=>{
      const u=clamp(progress*2-(side===first?0:1));
      const spot=mix(ankleAt(from,side),ankleAt(to,side),ease(u));
      const depth=mix(ankleDepth(from,side),ankleDepth(to,side),ease(u))-ankleDepth(turn,side);
      return {x:spot-ankleAt(turn,side),depth:rail(this.w.bird)?0:depth,lift:Math.sin(PI*u)*height,
        planted:u===0||u===1};
    });
  }
  footwork(turn){
    if(!this.current?.go||!this.path)return;
    const {phase,steps,origin,to,reach,from:initial,spin=0,face}=this.path;
    if(spin<1)return this.turningFeet(initial,turnFor(face),turn,spin,face);
    if(this.path.pivot)return this.turningFeet(turnFor(face),turnFor(to.face),turn,this.path.pivot,to.face);
    const beat=Math.min(steps,Math.floor(phase)),fraction=phase-beat;
    const mark=n=>this.frame.at({...blend(origin,to,clamp(n/steps)),site:origin.site});
    const from=mark(beat-1),dest=mark(beat+1),support=mark(beat);
    const swing=ease(fraction),arc=Math.sin(PI*fraction);
    const lift=(this.current.slow?18.5:15)*reach;
    return [-1,1].map(side=>{
      const raised=side===(beat%2?-1:1);
      const width=ankleAt(turnFor(face),side);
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
    if(mode!=='drink')this.sound(mode==='wipe'?'scratch':'beak',w.bird.x,mode==='put'?.4:.64);
  }
  startJump(a){
    a.from={...this.w.bird};
    a.to={...a.jump,face:Math.sign(a.jump.x-this.w.bird.x)||this.w.bird.face};
    Object.assign(a.to,this.frame.safe(a.to,a.to.face));
    a.angle=this.headTurn;
  }
  // Trajectoires du centre de gravité entre deux vraies surfaces,
  // propulsion des pattes au départ, amortissement à la réception.
  jumpPose(a,u){
    const t=clamp((u-.22)/.54);
    const from=this.frame.at(a.from),to=this.frame.at(a.to);
    const s=mix(from.s,to.s,t),down=to.y>from.y;
    const height=Math.min(this.frame.h*(down?.139:.128),s*(down?102:87));
    const x=mix(from.x,to.x,t);
    const y=mix(from.y,to.y,t)-4*height*t*(1-t);
    const beat=2*PI*(t*(down?1.52:2.41)-.02);
    const spread=interval(u,.156,.32,.704,.96);
    const land=interval(u,.61,.725,.75,.91);
    const turn=mix(a.angle,turnFor(a.to.face),smooth(.2,.48,u));
    return {x,y,s,turn,air:t>0&&t<1,railMix:mix(+rail(a.from),+rail(a.to),smooth(.22,.74,u)),
      more:{crouch:.78*interval(u,.01,.16,.17,.265)+.69*interval(u,.717,.793,.817,.96),
        lean:.29*interval(u,0,.2,.44,.66)-.12*land,
        nod:(down?.21:-.21)*spread+this.expression.nod*(1-smooth(0,.29,u)),
        flight:spread*(down?.75:.96),beat:Math.sin(beat)*.71+.28*land,
        flex:Math.cos(beat)*.71,fan:spread*.71,
        legs:interval(t,0,.22,.46,.88)*.62,tail:land*.33}};
  }
  startTrip(kind){
    const out=kind==='depart',w=this.w;
    const sign=out?w.bird.face:(this.random()<.54?1:-1);
    const bird=out?{...w.bird}:returning(sign);
    if(!out)Object.assign(bird,this.frame.safe(bird,bird.face));
    this.waking=null;
    this.trip={kind,start:this.t,duration:out?2.16:2.72,sign,bird};
    this.visitor=null;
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
    const up=out?1-(1-u0)**1.39:smooth(0,1,u0);
    const beatPhase=a*PI*(out?14.34:15.72)+.26*Math.sin(6.7*a);
    const brakes=out?0:interval(u,.427,.684,.742,.805);
    const flare=out?smooth(.14,.234,u):1-smooth(.756,.931,u);
    const beat=Math.sin(beatPhase+.76)*(.85-.29*brakes)+.35*brakes;
    const flex=Math.cos(beatPhase+.76)*(.84-.42*brakes);
    const y=mix(y0,f.h*(out?.308:.24),up)+s*8.6*Math.cos(beatPhase-.31)*Math.sin(a*PI)
      +.027*f.h*Math.sin(PI*dist*2);
    const lean=interval(a,0,.29,.86,1)*.58*(1-.98*brakes);
    const crouch=out?.82*interval(u,.012,.108,.13,.224):.74*interval(u,.747,.801,.824,.919);
    return {x,y,s,turn:turnFor(bird.face)+(out?sign:-sign)*(-.5+.55*brakes)*smooth(0,.35,dist),
      railMix:+rail(bird),air:dist>0,
      more:{crouch,lean:lean+.26*crouch-.14*brakes,flight:flare,beat,flex,fan:flare*(.59+.4*brakes),
        legs:smooth(.006,.21,dist),nod:-lean*.82+.16*brakes,tail:.16*brakes,open:.014*flare}};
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
      this.sequence=rail(w.bird)?
        [{jump:{x,z:-.28,site:'pierre'},pose:{},time:1.55}]:
        [{go:{x,z:-.28},face:1,slow:true,pose:{}}];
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
      if(!this.task&&!this.trip&&target!==w.mode)this.transition(target);
    }
    if(this.trip){
      const o=this.trip,u=(t-o.start)/o.duration;
      const out=o.kind==='depart';
      if(!o.called&&u>(out?.155:.31)){
        this.sound(out?'out':'in',o.sign*.56);
        o.called=true;
      }
      if(!out&&!o.touched&&u>=.78){
        this.sound('iron',o.bird.x);
        o.touched=true;
      }
      if(u>=1){
        this.trip=null;
        w.mode=out?'absent':'balcon';
        if(!out){
          w.bird=o.bird;
          this.headTurn=turnFor(w.bird.face);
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
    if(t>this.blink+.154)this.blink=t+2.73+this.random()*4.17;
    if(t>this.glance.until){
      const at=t+1.23+this.random()*3.92;
      this.glance={at,until:at+.55+this.random()*1.14,side:2*this.random()-1,height:this.random()-.5};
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
    if(a.go){
      this.move(a);
      if(fraction>=1&&typeof a.go==='string'){
        const {at}=this.project(a.go);
        this.mark={target:a.go,at:place(at.x,at.z)};
      }
    }
    if(a.jump){
      if(fraction>=.2&&!a.called){a.called=true;this.sound('flutter',w.bird.x,.76)}
      if(fraction>=.76&&!a.touched){a.touched=true;this.sound(rail(a.to)?'iron':'step',a.to.x)}
      if(fraction>=1){
        w.bird=a.to;this.headTurn=turnFor(w.bird.face);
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
    const wave=Math.sin(t*2.39+.31*Math.sin(t*.79))*.75+.23*Math.sin(t*4.77-.48);
    const shake=k*e.shake*Math.sin(32*t);
    const lid=clamp((t-this.blink)/.154);
    const blink=k*ease(clamp(Math.min(lid/.37,(1-lid)/.59)));
    const g=this.glance;
    const glance=k*interval(t,g.at,g.at+.098,g.until-.16,g.until)*
      (1-this.stride)*(1-e.preen)*e.eyes*(this.carry||this.current?.reach||this.sleeping?0:1);
    let foot=this.feet;
    const a={...e,step:this.step,stride:this.stride,turn:this.headTurn,breath:wave*k,
      hop:0,perch:Number(rail(w.bird)),flap:e.flap+shake*.29,
      roll:e.roll+shake*.19+.074*g.side*glance,look:e.look+e.preen*2.79*side+shake*.34+.21*g.side*glance,
      nod:e.nod+e.preen*.65+.013*k*wave+.042*shake+.13*g.height*glance,crest:e.crest+shake*.32,
      open:this.carry?.078:e.open,tail:e.tail+.013*k*Math.sin(t*2.25-.77)+shake*.094,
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
      const m=this.waking;
      const stir=m?interval(t,m.at,m.at+1.23,m.until-1.45,m.until):0;
      Object.assign(a,sleeping);
      a.eyes=stir*.62;
      a.look=side*.073*(1-stir)*k*Math.sin(.079*t+.32+.000587*w.seed);
      a.membrane=0;
      a.tuck=1-stir*.97;
      a.crouch-=stir*.36;
      a.nod=stir*.22;
      a.roll=stir*.19;
      a.puff+=.06*wave*k;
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
    a.near=Math.cos(a.turn)<0?-1:1;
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
