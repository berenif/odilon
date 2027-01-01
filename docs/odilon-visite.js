// Un biset se détache du trafic de la rue. Les dates sont rapportées
// au premier contact des doigts et au dernier appui du décollage.
import {clamp,hideout,mix,rail,smooth} from './odilon-stage.js';
import {gustAt,hash} from './odilon-vent.js';
import {pulse} from './odilon-attitude.js';
import {flockPeriod} from './odilon-faune.js';

const {PI,sin,cos,abs}=Math;
const approach=1.65;
const departure=1.92;

// Le vol et le modèle partagent la portée des rémiges, du sternum
// à la pointe de la plus longue primaire.
export const pigeonWing={
  shoulder:32,arm:98,
  primaries:Array.from({length:10},(_,i)=>{
    const r=i/9;
    return {r,length:146+23*sin(PI*r)-83*r*r};
  })
};
const halfSpan=pigeonWing.shoulder+pigeonWing.arm+Math.max(...pigeonWing.primaries.map(p=>p.length));

function landing(life,seed,sign){
  const {w,frame:f}=life,{x,s}=life.feet;
  const edge=sign===1?f.right:f.left;
  const target=s*(474+196*hash(seed+10));
  // De trois quarts, l'encombrement de la queue diminue. La séparation
  // tient compte du côté où se trouve le bec et de la pose d'Odilon.
  const inset=f.scaleAtCenter*mix(185,84,f.portrait);
  const limit=sign*(edge-x)-inset;
  const room=sign===w.bird.face?mix(376,262,f.portrait):mix(425,340,f.portrait);
  const safety=rail(w.bird)?mix(324,233,f.portrait):room;
  const aim=Math.min(limit,target);
  for(const delta of [0,54,-54,92,-92]){
    const stop=Math.min(limit,aim+delta*s);
    if(stop<safety*s)continue;
    const spot={...f.ground({x:x+sign*stop,y:f.mid}),site:'fer',face:-sign};
    const foot=f.at(spot),distance=sign*(foot.x-x)/s;
    if(distance<safety)continue;
    if(abs(foot.x-f.floor(w.cache??hideout).x)<68*foot.s)continue;
    const blocked=Object.entries(w.items).some(([id,item])=>{
      if(!item.active)return false;
      const prop=f.prop(id,item);
      return Math.abs(foot.x-prop.x)<prop.w*.48+31*foot.s&&prop.y-prop.h<foot.y+3*s;
    });
    if(!blocked)return {spot,close:1-smooth(350,645,distance)};
  }
}

export function refitVisit(life){
  const v=life.guest,place=landing(life,v.seed,v.sign);
  if(place)Object.assign(v,place);
  else life.guest=null;
}

export function pigeonVisit(life){
  const {w,t,weather,task,current}=life;
  if(life.guest||life.absent||life.sleeping||life.trip||life.carry||life.visitor||
    life.attention||life.skyLook.follow>.05||weather.h<weather.dawn||weather.h>weather.dusk||
    weather.rain>.63||w.settings.motion==='oui')return;
  if(task&&(!['guet','ecoute','bord'].includes(task.kind)||current?.go||current?.reach||current?.jump))return;
  const seed=w.seed+Math.floor(t/flockPeriod)*67;
  const face=w.bird.face;
  const sides=[face,-face];
  if(hash(seed+38)<.26)sides.reverse();
  for(const sign of sides){
    const place=landing(life,seed,sign);
    if(!place)continue;
    const {spot,close}=place;
    const touch=t+approach;
    const lift=touch+3.4+1.55*hash(seed+2)-.82*close;
    return {spot,sign,seed,close,touch,lift,end:lift+departure,notice:t+.17+.19*hash(seed+76)};
  }
}

// À partir du même rendez-vous on peut échantillonner le vol à n'importe
// quelle cadence, sans intégrer le vent ni tirer un nouveau hasard.
export function pigeonPose(visit,t,f,weather){
  const {spot,sign,seed,touch,lift}=visit;
  const at=t-touch,out=t-lift,goal=f.at(spot);
  const a=clamp(-at/approach),b=clamp(out/departure);
  const breeze=gustAt(t,weather.wind,weather.turbulence)*sign;
  const yaw=.32+.89*f.portrait;
  const inFlight=1-smooth(-.38,.06,at),away=smooth(-.06,.22,out);
  const flight=inFlight+away;
  const incoming=sign>0?f.right:f.left,exit=sign>0?f.left:f.right;
  const entry=a*(.44+a*(1.68-1.12*a)),leave=b*(.37+1.44*b-.81*b*b);
  const x=goal.x+(incoming+sign*38*f.sy-goal.x)*entry+
    (exit-sign*76*f.sy-goal.x)*leave+sign*f.sy*sin(PI*a)*(-43+17*breeze);
  const depth=1/(1+6.8*a**2+8.8*b**2);
  const s=goal.s*depth;
  const descent=f.h*(.22*a+1.22*a*a-.765*a**3);
  const climb=f.h*(.82*b-.245*b*b+.06*sin(PI*b));
  const y=goal.y-descent-climb;
  const angle=mix(yaw,1.24,smooth(.02,.57,a))-smooth(0,.27,b)*(yaw+.84)+.52*smooth(.28,.92,b);
  const turn=sign<0?angle:PI-angle;
  // Les deux derniers coups freinent. Après le contact, le carpe
  // remonte une dernière fois avant de rentrer contre le flanc.
  const braking=pulse(at,-.47,-.09,.014,.29);
  const beat=2*PI*(at<1?at*6.58+.32*smooth(-.54,-.055,at)+.48:
    out*6.88+.23*smooth(.1,.45,out)+.31);
  const opening=1-smooth(.047,.284,at)+smooth(-.149,-.012,out);
  const bounce=sin(beat-.4)*5.1*flight;
  const press=pulse(at,-.012,.094,.135,.39),push=pulse(out,-.32,-.124,-.102,.015);
  const spring=pulse(out,-.091,.018,.06,.24);
  const settle=pulse(at,.32,.49,.515,.69);
  const check=pulse(at,.72,.81,1.29,1.48);
  const dip=pulse(at,1.64,1.83,1.93,2.14)*(.43+.57*hash(seed+16))*(1-.46*visit.close);
  const awayLook=pulse(out,-.78,-.66,-.28,-.11);
  const shift=pulse(at,1.12,1.43,1.91,2.36);
  const breath=sin(t*3.4+seed)*.82;
  const bodyX=-19*pulse(at,-.34,-.063,-.015,.169)+8*press+13*spring+2*shift;
  const bodyY=86+breath+bounce-16*press-4*settle-19*push+13*spring+5*braking;
  // Mesurer la hauteur du sternum dans le repère du biset. Réintroduire
  // le roulis progressivement autour d'une demi-envergure de dégagement.
  const clearance=(f.seam-y)/s+bodyY;
  const roll=smooth(.75,1.25,clearance/halfSpan);
  const bank=roll*(.18*sin(5.3*a+5*b)+.16*breeze+.33*sin(PI*b));
  const pitch=.21-.26*inFlight+.43*braking-.135*press-.31*push-.2*away+.06*spring;
  const tail=.04+.18*braking-.115*press-.16*push+.02*breeze;
  const eye=1-Math.max(pulse(at,.12,.161,.178,.225),pulse(at,1.41,1.44,1.47,1.52));
  const peer=pulse(at,.27,.39,.66,.82)+pulse(at,2.24,2.34,2.69,2.82);
  const headX=bodyX+68+49*flight-27*braking+8*press+10*dip-8*check+11*push;
  const headY=bodyY+77-55*flight+20*braking-9*press-4*settle+6*peer-19*dip-14*push-.65*bounce-.68*breath;
  const look=sign*(.16+.5*check+.97*awayLook-.22*peer+.12*dip)*(1-flight);
  const nod=.07+.17*braking+.32*press+.51*dip-.15*check+.13*push-.21*away;
  return {x,y,s,floor:goal.y,turn,at,out,flight,opening,braking,beat,bank,press,pitch,tail,eye,
    look,nod,bodyX,bodyY,headX,headY,shift,air:at<0||out>0};
}

// Odilon laisse passer le premier mouvement, regarde, puis se rassoit.
// En cas de proximité, le retrait précède l'inspection du nouveau voisin.
export function watchPigeon(a,life){
  const {guest:v,t,w,frame:f}=life;
  const p=pigeonPose(v,t,f,life.weather);
  const {at,out}=p,age=t-v.notice,side=w.bird.face;
  const eye=smooth(0,.064,age)*(1-smooth(1.11,1.48,out));
  const turn=smooth(.038,.257,age)*(1-smooth(1.16,1.72,out));
  const startle=pulse(at,-.26,.043,.115,.536);
  const lean=pulse(at,.56,.82,1.26,1.56);
  const glance=pulse(at,1.56,1.66,2.08,2.24);
  // Le changement d'appui du biset précède l'envol. De près, Odilon
  // redresse déjà le bec à la flexion du voisin.
  const follow=pulse(out,-.06-.18*v.close,.137-.08*v.close,.29,.71);
  const near=.52+.48*v.close;
  const {x,y,s}=life.feet;
  const dx=p.x+p.headX*p.s*cos(p.turn)-x-85*s*cos(a.turn);
  const dy=p.y-p.headY*p.s-y+246*s;
  // Passer devant le poitrail pour regarder derrière l'épaule, sans
  // sauter de +π à -π quand le voisin recroise l'axe du corps.
  const base=Math.atan2(sin(a.turn),side*cos(a.turn));
  const azimuth=Math.atan2(86*s,side*dx);
  const angle=rail(w.bird)?-azimuth:azimuth-.53*smooth(0,320*s,side*dx);
  const target=side*clamp(angle-base,-2.16,2.16);
  const pitch=clamp(Math.atan2(dy,Math.max(260*s,abs(dx))),-.68,.54);
  a.gaze=mix(a.gaze,clamp(dx/(228*s),-1,1)*.86,eye);
  a.aim=mix(a.aim,-pitch,eye);
  const forward=v.sign*side;
  a.look=mix(a.look,target+.25*side*(lean-glance)+.1*side*startle,turn);
  a.nod=mix(a.nod,pitch+.14*glance-.092*startle-.068*follow,turn);
  a.roll=mix(a.roll,side*(.21*lean-.12*glance+.07*follow),turn);
  a.lean=mix(a.lean,forward*(-.106*startle*near+.098*lean-.035*follow),turn);
  a.lift=(a.lift??0)*(1-turn)+turn*(6+10*near*startle-7*lean+7*follow);
  a.surge=mix(a.surge,forward*(-14*near*startle+10*lean-5*follow),turn);
  a.crouch=mix(a.crouch,.11*startle+.042*lean,turn);
  a.weight+=v.sign*(.34*lean-.46*startle)*near;
  a.tail+=.039*startle-.03*lean;
}
