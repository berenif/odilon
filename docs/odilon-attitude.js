// Les petits mouvements ne consomment pas le hasard qui décide des
// visites et des activités. Le dessin d'une seconde vue reste sans effet.
import {clamp,mix,smooth} from './odilon-stage.js';
import {hash} from './odilon-paris.js';

export const pulse=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
// Passage bref du voile nictitant, indépendant des paupières de repos.
export const blinkSweep=t=>pulse(t,0,.038,.043,.09);
const neutral={yaw:0,pitch:0,tilt:0,reach:0,height:0,load:0};
const magnitude=(a,b)=>Math.hypot(a.yaw-b.yaw,a.pitch-b.pitch,a.tilt-b.tilt);

// Une série de fixations peut revenir sur le même point sous un autre
// angle. L’œil part en premier, le poids ne se déplace qu'après l'arrêt
// du bec. Les valeurs sont des choix d'animation, en secondes et radians.
export class Watch {
  constructor(seed){
    this.seed=seed;
    this.from=this.to=neutral;
    this.time=this.at=this.gain=0;
    this.pace=.12;
    this.next=.47+hash(seed)*1.47;
    this.remaining=0;
    this.blink=-1;
  }
  update(dt,free,edge){
    this.gain=clamp(this.gain+dt*(free?3.9:-6.4));
    if(!free){
      if(!this.gain&&this.to!==neutral){
        this.from=this.to=neutral;
        this.remaining=0;
        this.next=this.time+.51+hash(this.seed+8)*1.68;
      }
      return;
    }
    this.time+=dt;
    if(this.time<this.next)return;
    const seed=this.seed+=13,r=i=>hash(seed+i);
    this.at=this.next;
    const old=this.from=this.to;
    if(old!==neutral&&this.remaining===0){
      this.to=neutral;
      this.next+=1.36+r(9)**1.32*5.7;
    }else{
      const again=this.remaining>0&&r(1)<.53;
      if(!this.remaining)this.remaining=1+Math.floor(r(0)*3);
      this.remaining--;
      const low=r(2)<(edge?.37:.25),side=r(3)<.5?-1:1;
      this.to={
        yaw:again?old.yaw*.82+.16*side:side*(.21+.53*r(4)),
        pitch:again?old.pitch+.13*(r(5)-.5):low?.23+.17*r(5):.21*r(5)-.175,
        tilt:side*(again?.18+.14*r(6):low?.26:.03+.084*r(6)),
        reach:again?3+7*r(7):low?11:2-7*r(7),
        height:low?-5:2+8*r(8),
        load:side*(.28+.47*r(9))
      };
      this.next+=.46+1.23*r(10)**1.74+(this.remaining?0:.32);
    }
    const turn=magnitude(old,this.to);
    this.pace=.073+.057*turn+.022*r(11);
    if(turn>.45&&this.time-this.blink>1.3&&r(12)<.69)this.blink=this.at;
  }
  apply(a,side,k){
    const w=k*smooth(0,1,this.gain);
    if(!w)return;
    const t=this.time-this.at,d=this.pace;
    const shift=(key,u)=>mix(this.from[key],this.to[key],u)*w;
    const eye=smooth(0,.061,t),turn=smooth(.022,d+.022,t);
    const head=smooth(.032,d+.043,t),neck=smooth(.024,d+.125,t);
    const body=smooth(.103,d+.33,t);
    const yaw=shift('yaw',turn),pitch=shift('pitch',head);
    const load=shift('load',body);
    a.gaze+=side*(shift('yaw',eye)-.58*yaw)*1.42;
    a.aim+=pitch-1.6*shift('pitch',eye);
    a.look+=side*yaw;
    a.nod+=pitch;
    a.roll+=side*shift('tilt',smooth(.043,d+.092,t));
    // Le cou accompagne une nouvelle cible basse puis se détend un peu
    // pendant que la tête reste orientée vers elle.
    const probe=w*smooth(.06,.32,this.to.pitch-this.from.pitch)*
      pulse(t,.028,d+.035,d+.087,d+.273);
    a.surge+=shift('reach',neck)+6*probe;
    a.lift=(a.lift??0)+shift('height',neck)-3.4*probe;
    a.weight+=side*load;
    a.lean+=.052*shift('pitch',body);
    a.tail-=.039*shift('load',smooth(.16,d+.365,t));
    a.membrane=Math.max(a.membrane,w*blinkSweep(this.time-this.blink));
  }
}

// Les couvertures suivent le déplacement du dos. Après la secousse,
// le poignet et les rectrices reviennent au repos en dernier.
export function ruffle(a,time,k){
  if(a.shake<=0)return;
  const phase=time*34+1.32*Math.sin(time*5.16);
  const strength=k*a.shake;
  const ripple=lag=>strength*Math.sin(phase-lag);
  a.roll+=.24*ripple(0);
  a.look+=.39*ripple(.23);
  a.nod+=.063*ripple(.68);
  a.crest+=.29*ripple(.59);
  a.flap+=.31*ripple(1.34);
  a.quiver=.124*ripple(1.89);
  a.tail+=.093*ripple(2.42);
  a.fan+=strength*.19;
  a.eyes*=1-.59*strength;
}

// Le bassin descend avant le coup de bec. Le recul est plus lent si la
// prise est lourde. Le court palier central sert de contrainte de contact.
export function peck(a,act,u,carried){
  const wipe=act.mode==='wipe',drink=act.mode==='drink';
  const touch=wipe||drink?.40:.47;
  const leave=wipe?.71:drink?.65:act.mode==='tap'?.545:.593;
  const lead=pulse(u,.016,.367,leave+.061,.989);
  const reach=pulse(u,wipe?.09:.18,touch,leave,carried?.962:.87);
  const tip=pulse(u,.105,touch-.025,leave,.932);
  a.nod=mix(a.nod,.985,tip);
  a.lean=mix(a.lean,.55,lead)+.23*tip;
  a.crouch=mix(a.crouch,.78,lead)+.06*tip;
  a.wing+=.138*lead;
  a.tail+=.116*pulse(u,.134,.50,.66,.998);
  a.eyes-=reach*.16;
  a.gaze=.81*tip;
  if(wipe)a.roll+=.53*tip;
  if(['take','put','drink','pick'].includes(act.mode))a.open+=.092*pulse(u,.24,.433,.53,.76);
  return reach;
}

// Le bec s'ouvre au début du cri. Le cou s'allonge pendant l'expiration,
// puis les mandibules se rapprochent avant le retour de la queue.
export function call(a,t){
  const effort=pulse(t,.04,.39,.5,1);
  a.open*=1-.76*smooth(.52,1,t);
  a.nod+=.17*smooth(.27,1,t);
  a.surge+=11*effort;
  a.lean+=.079*smooth(.14,.79,t);
  a.tail+=.086*pulse(t,.19,.57,.72,1);
  a.crest+=.31*effort;
  a.puff+=.18*effort;
}

// Certains appels mobilisent tout l'avant du corps. Le cou se projette,
// le bréchet descend, les rectrices accompagnent le retour avec retard.
export function bowCall(a,seconds,strength){
  const thrust=strength*pulse(seconds,.014,.151,.245,.523);
  const dip=strength*pulse(seconds,.073,.305,.388,.716);
  const brace=strength*pulse(seconds,.11,.345,.421,.784);
  a.surge+=12*thrust;
  a.lean+=.31*dip;
  a.nod+=.57*dip;
  a.crouch+=.19*brace;
  a.fan+=.118*brace;
  a.tail-=.074*brace;
}
