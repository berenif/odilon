// Une révolution d'épaule. Les pistes partagent une horloge mais les
// poignets remontent avant la main et les rémiges finissent le geste.
// Les angles du poignet sont relatifs à l'avant-bras, en radians.
import {clamp,mix,smooth} from './odilon-stage.js';

// Le point le plus éloigné latéralement dépend de la perspective, du vent
// et des deux appuis. Le retrouver une seule fois par vol et par cadrage,
// sans dépendre de l'image précédente ni du sens de lecture.
const reversals=new WeakMap();
function reversal(trip,frame,xAt){
  const cached=reversals.get(trip);
  if(cached?.frame===frame)return cached.time;
  let lo=1.09,hi=2.15;
  const ratio=(Math.sqrt(5)-1)/2;
  let a=mix(hi,lo,ratio),b=mix(lo,hi,ratio),x=xAt(a),y=xAt(b);
  for(let i=0;i<16;i++){
    if((x-y)*trip.sign<0){
      hi=b;b=a;y=x;a=mix(hi,lo,ratio);x=xAt(a);
    }else{
      lo=a;a=b;x=y;b=mix(lo,hi,ratio);y=xAt(b);
    }
  }
  const time=(lo+hi)*.5;
  reversals.set(trip,{frame,time});
  return time;
}

// La distance et la taille dérivent de la même profondeur. Sur une passe
// manquée, prolonger l'abscisse au-delà du point visé, mais arrondir la
// descente au-dessus du vide avant que les doigts ne puissent toucher.
export function returnPath(trip,f,elapsed){
  const {sign,wind,variation,drift,approachTime,touchdown,breakaway,missed}=trip;
  const range=3.74+.33*variation;
  const pass=(target,side,time,abort)=>{
    const perch=f.at(target);
    const brake=1-clamp(time/(trip.approach==='powered'?.36:.257));
    const d=clamp(time/approachTime,abort?-1:0,1)*(abort?1:1-.53*brake*brake);
    const lift=abort?smooth(breakaway-.14,breakaway+.37,approachTime-time):0;
    const distance=abort?Math.hypot(d,.163*lift):d;
    const depth=distance*(.62+.38*distance);
    const s=perch.s/(1+range*depth);
    const perspective=depth*(1+range)/(1+range*depth);
    const curve=Math.sin(Math.PI*perspective);
    const horizon=f.h*((trip.approach==='powered'?.39:.29)+.046*variation);
    const forward=d*(.62+.38*Math.abs(d));
    const travel=forward*(1.73-.73*Math.abs(forward))-1.75*Math.max(0,forward-.14)**2*(1-forward);
    const gust=smooth(.82,.43,time)*smooth(.035,.31,time);
    const slip=(missed&&!abort?Math.sign(drift)*.12:drift)*gust;
    const x=mix(perch.x,side>0?f.w+s*476:-s*476,travel)+curve*f.w*.025*wind+slip*97*s;
    const y=mix(perch.y,horizon,perspective)-curve*f.h*.026;
    return {x,y,s,curve,slip};
  };
  const remaining=touchdown-elapsed;
  const final=pass(trip.bird,missed?-sign:sign,remaining<1e-10?0:remaining,false);
  if(!missed)return final;
  const t=elapsed-breakaway;
  // Recoller les deux arcs bien au large, avec une tangente commune.
  const weight=u=>smooth(touchdown-approachTime-breakaway,2.15,u);
  const blend=weight(t);
  if(blend<1){
    const first=pass(trip.first,sign,approachTime-elapsed,true);
    for(const k in final)final[k]=mix(first[k],final[k],blend);
  }
  const apex=reversal(trip,f,u=>{
    const first=pass(trip.first,sign,approachTime-breakaway-u,true);
    const last=pass(trip.bird,-sign,touchdown-breakaway-u,false);
    return mix(first.x,last.x,weight(u));
  });
  // Passer de profil au début du dégagement, présenter le dos exactement
  // au changement de direction puis reprendre le cap de la seconde passe.
  const radius=Math.min(.68,2.3-apex),sweep=smooth(-radius,radius,t-apex);
  const oblique=.77+.12*variation+.18*final.curve;
  final.bank=sign*(.39*smooth(0,.4,t)*(1-smooth(.53,1.05,t))+
    .51*smooth(apex-.69,apex-.12,t)*(1-smooth(apex+.03,2.34,t)));
  final.turn=-sign*(Math.PI*(1-sweep)+oblique*(2-smooth(.05,.81,t)-smooth(apex,2.3,t)));
  return final;
}

// Spline cubique périodique. Les quatre contrôles voisins donnent une
// vitesse et une accélération continues, y compris au retour en haut.
function cycleAt(cycles){
  const t=(cycles-Math.floor(cycles))*16,i=Math.floor(t),u=t-i,v=1-u;
  const a=v*v*v/6,b=(4-6*u*u+3*u*u*u)/6,c=(4-6*v*v+3*v*v*v)/6,d=u*u*u/6;
  return p=>a*p[(i+15)%16]+b*p[i]+c*p[(i+1)%16]+d*p[(i+2)%16];
}

//      sommet                 milieu de descente           point bas             remontée
const height=[ .79, .76, .64, .48, .26, .03,-.21,-.44,-.64,-.79,-.79,-.56,-.11, .38, .68, .80];
const speed= [-.09,-.46,-.75,-.91,-.99,-1.0,-.96,-.85,-.63,-.25, .31, .87,1.08, .93, .57, .22];
const hinge= [ .37, .08,-.06,-.09,-.08,-.06,-.04,-.05,-.09,-.14,-.11, .28, .93,1.46,1.38, .91];
const sweep= [ .33, .18, .08,-.01,-.04,-.04,-.03,-.02, .02, .12, .25, .39, .50, .43, .46, .48];
const gather=[ .30, .11, .02,   0,   0,   0,   0,   0,   0, .03, .19, .45, .78,1.05, .87, .56];
const load=  [-.33, .05, .42, .70, .91,1.03,1.04, .94, .75, .48, .10,-.38,-.72,-.83,-.76,-.60];

export function flightStroke(trip,time,effort){
  const {kind,bird,variation,wind}=trip,out=kind==='depart';
  const cruise=out?smooth(.17,.37,time):smooth(.152,.414,time);
  const air=wind*bird.face;
  const hz=3.81+.105*variation-.09*air;
  // Le premier sommet coïncide presque avec le lâcher. Rendre l'avance
  // pendant la descente pour laisser au bassin le temps de dégager l'appui.
  const lead=out?.155*(1-smooth(.055,.165,time)):0;
  const cycles=(out?1:-1)*(hz*time+.233*(1-effort))+(out?(trip.launch==='climb'?-.135:-.195):.302)+lead;
  const f=cycles-Math.floor(cycles),split=.66-.092*effort;
  const phase=Math.PI*(f<split?f/split:1+(f-split)/(1-split));
  const beat=Math.cos(phase)*(.74+.21*effort)-.13+.18*effort;
  const v=-Math.sin(phase),flex=v*(2*Math.abs(v)-v*v);
  if(!cruise)return {beat,flex,glide:0};

  // La variation de cadence est bornée et calculée à partir du temps
  // absolu. Une sous-image ou une pause ne décale jamais la battue.
  const breeze=Math.sin(6.31*time+3*variation);
  const clock=cycles+.036*cruise*breeze;
  const at=cycleAt(clock);
  // Au retour il plane en perdant de l'altitude. À l'aller, il continue
  // à battre contre le vent. Partir du bas d'une battue, déployer la
  // main à hauteur du corps, puis repartir en levant les deux carpes.
  const sail=out?air>-.14:trip.approach==='glide';
  const entry=out?2.54:-4.46,exit=(out?3.66:-2.34)+.05*variation;
  const resume=smooth(exit,exit+.34,clock);
  const glide=sail?smooth(entry,entry+.27,clock)*(1-resume):0;
  const open=sail?smooth(entry-.09,entry+.07,clock)*(1-smooth(exit+.11,exit+.45,clock)):0;
  const trim=Math.sin(8.7*time+variation*4.4);
  const depth=1+.088*effort+.046*Math.sin(9.2*time-variation)-.047*air;
  const lift=mix(at(height)*depth,-.042+.018*trim,glide);
  const fold=at(gather)*(1-open);
  const gatherTips=cycleAt(clock-.041)(gather)*(1-open);
  const drive=at(speed)*(1-glide);
  const pressure=mix(at(load),.49+.063*breeze,glide);
  const earlier=mix(cycleAt(clock-.078)(load),.49+.063*breeze,glide);
  // Le bord libre reste relevé quand le bras entame déjà la descente.
  const recoil=(1-glide)*(.5+.5*at(height))*(1-at(speed))*.5;
  return {beat:mix(beat,lift,cruise),flex:mix(flex,drive,cruise),glide,
    wing:{cruise,fold,gatherTips,pressure,earlier,recoil,glide,
      hinge:mix(at(hinge),.037+.018*trim,open),
      sweep:mix(at(sweep),.054,open),
      twist:drive*.219-.069*lift,
      trim:.014*trim+.021*wind+.016*glide*breeze},
    roll:cruise*(.036*breeze+.023*variation*trim+.069*glide*trim),
    carry:cruise*(.047*pressure+.079*glide),
    heave:mix(beat,1.47*lift-.31*pressure,cruise)};
}

// Le bassin oscille un peu plus que le regard. Les rectrices amortissent
// le tangage et restent légèrement ouvertes lors du passage au plané.
export function balanceFlight(pose,stroke){
  if(!stroke.wing)return pose;
  const {cruise,fold,pressure,glide}=stroke.wing;
  pose.wingMotion=stroke.wing;
  pose.bank+=stroke.roll;
  pose.lean+=cruise*(.031*pose.flex+.011*pressure);
  pose.fan+=stroke.carry-.064*fold*cruise;
  pose.tail+=cruise*(.055*pose.beat-.051*pose.flex-.04*glide);
  pose.lift=cruise*(6.1*stroke.heave+3.4*pose.flex);
  pose.nod+=cruise*(.032*pose.flex+.024*glide);
  return pose;
}
